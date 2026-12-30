export function fmtNum(n) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '0';
  return Number(n).toLocaleString('en-IN');
}

export function fmtCompact(n) {
  const num = Number(n || 0);
  if (num >= 100000) return `${(num / 100000).toFixed(1)}L`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}k`;
  return String(Math.round(num));
}

export function fmtPct(n, digits = 1) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '0.0%';
  return `${Number(n).toFixed(digits)}%`;
}

export function fmtDelta(curr, prev) {
  const c = Number(curr || 0);
  const p = Number(prev || 0);
  if (p === 0) return null;
  return ((c - p) / p) * 100;
}

export function fmtShortDate(iso) {
  if (!iso) return '—';
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'UTC' });
}

export function fmtFullDate(iso) {
  if (!iso) return '—';
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function fmtDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function subtractDays(iso, days) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

/** ISO week label like 'W52 (22 Dec)' for weekly aggregation. */
function getWeekKey(iso) {
  const d = new Date(`${iso}T00:00:00Z`);
  const day = d.getUTCDay() || 7; // Monday = 1
  const monday = new Date(d);
  monday.setUTCDate(d.getUTCDate() - (day - 1));
  const jan4 = new Date(Date.UTC(monday.getUTCFullYear(), 0, 4));
  const weekNo = Math.ceil(((monday - jan4) / 86400000 + jan4.getUTCDay() + 1) / 7);
  const monLabel = monday.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'UTC' });
  return {
    key: `${monday.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`,
    label: `W${weekNo} · ${monLabel}`,
  };
}

function getMonthKey(iso) {
  const d = new Date(`${iso}T00:00:00Z`);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const label = d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' });
  return { key: `${y}-${m}`, label };
}

/**
 * Aggregate a daily trend array into: 'daily' | 'rolling7' | 'weekly' | 'monthly'
 * Zero extra API calls!
 */
export function aggregateTrend(dailyRows = [], granularity = 'daily') {
  if (!dailyRows || dailyRows.length === 0) return [];
  const sorted = [...dailyRows].sort((a, b) => a.report_date.localeCompare(b.report_date));

  if (granularity === 'daily') {
    return sorted.map((d) => ({
      ...d,
      label: fmtShortDate(d.report_date),
      total_breaches: Number(d.total_breaches || 0),
    }));
  }

  if (granularity === 'rolling7') {
    return sorted.map((d, idx) => {
      const start = Math.max(0, idx - 6);
      const slice = sorted.slice(start, idx + 1);
      const sum = slice.reduce((acc, x) => acc + Number(x.total_breaches || 0), 0);
      return {
        report_date: d.report_date,
        label: fmtShortDate(d.report_date),
        total_breaches: Number(d.total_breaches || 0),
        rolling_avg: Math.round(sum / slice.length),
      };
    });
  }

  const bucketFn = granularity === 'weekly' ? getWeekKey : getMonthKey;
  const map = new Map();
  sorted.forEach((d) => {
    const { key, label } = bucketFn(d.report_date);
    if (!map.has(key)) {
      map.set(key, { key, label, total_breaches: 0, days: 0, distinct_dcs: 0 });
    }
    const b = map.get(key);
    b.total_breaches += Number(d.total_breaches || 0);
    b.days += 1;
    b.distinct_dcs = Math.max(b.distinct_dcs, Number(d.distinct_dcs || 0));
  });

  return [...map.values()].sort((a, b) => a.key.localeCompare(b.key)).map((b) => ({
    ...b,
    avg_per_day: b.days > 0 ? Math.round(b.total_breaches / b.days) : 0,
  }));
}

export function prettyStatus(status) {
  if (!status) return '—';
  return String(status).replace(/_/g, ' ');
}

export function downloadCsv(filename, headers, rows) {
  const esc = (val) => {
    const s = val === null || val === undefined ? '' : String(val);
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const ZONE_COLORS = {
  North: '#e11d48',
  South: '#0284c7',
  West: '#d97706',
  East: '#0d9488',
};

export const STATUS_COLORS = [
  '#e11d48',
  '#f59e0b',
  '#0284c7',
  '#0d9488',
  '#475569',
  '#be123c',
  '#0f766e',
  '#64748b',
];
