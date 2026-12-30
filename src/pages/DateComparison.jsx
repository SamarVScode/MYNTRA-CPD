import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { TrendingUp, TrendingDown, Minus, ArrowRightLeft } from 'lucide-react';
import { api } from '../api/client.js';
import AnimatedCounter from '../components/AnimatedCounter.jsx';
import ChartTooltip from '../components/ChartTooltip.jsx';
import Pagination from '../components/Pagination.jsx';
import { fmtCompact, fmtDelta, fmtFullDate, fmtNum, prettyStatus, subtractDays } from '../utils/format.js';

const COMPARE_PRESETS = [
  { id: '1d', label: 'Day vs Prev', len: 1 },
  { id: '7d', label: '7D vs Prev 7D', len: 7 },
  { id: '14d', label: '14D vs Prev 14D', len: 14 },
  { id: '30d', label: '30D vs Prev 30D', len: 30 },
];

const GROUP_OPTIONS = [
  { id: 'zone', label: 'Region' },
  { id: 'mensa_cl', label: 'CL' },
  { id: 'mensa_al', label: 'AL' },
  { id: 'source_dc', label: 'Source DC' },
  { id: 'dc_code', label: 'Dexter' },
];

function DeltaBadge({ curr, prev }) {
  const pct = fmtDelta(curr, prev);
  if (pct === null) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[11px] font-mono text-ink-muted">
        <Minus className="w-3 h-3" /> new
      </span>
    );
  }
  const up = pct > 0;
  const flat = Math.abs(pct) < 0.1;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-[11px] font-mono font-semibold ${
        flat ? 'text-ink-muted' : up ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
      }`}
    >
      {!flat && (up ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />)}
      {up ? '+' : ''}
      {pct.toFixed(1)}%
    </span>
  );
}

export default function DateComparison({ filters, maxDate, minDate, onNavigateProfile }) {
  const safeMax = maxDate || filters.end_date;
  const [preset, setPreset] = useState('7d');
  const [periodA, setPeriodA] = useState(() => ({ start: subtractDays(safeMax, 6), end: safeMax }));
  const [periodB, setPeriodB] = useState(() => ({ start: subtractDays(safeMax, 13), end: subtractDays(safeMax, 7) }));
  const [groupBy, setGroupBy] = useState('mensa_al');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);

  React.useEffect(() => {
    setPage(0);
  }, [groupBy, periodA, periodB]);

  const applyPreset = (p) => {
    setPreset(p.id);
    const aEnd = safeMax;
    const aStart = subtractDays(aEnd, p.len - 1);
    const bEnd = subtractDays(aStart, 1);
    const bStart = subtractDays(bEnd, p.len - 1);
    setPeriodA({ start: aStart, end: aEnd });
    setPeriodB({ start: bStart, end: bEnd });
  };

  const baseNoDates = {
    zones: filters.zones,
    mensa_cls: filters.mensa_cls,
    mensa_als: filters.mensa_als,
    source_dcs: filters.source_dcs,
    dc_codes: filters.dc_codes,
    statuses: filters.statuses,
  };
  const filtersA = { ...baseNoDates, start_date: periodA.start, end_date: periodA.end };
  const filtersB = { ...baseNoDates, start_date: periodB.start, end_date: periodB.end };

  const kpiA = useQuery({ queryKey: ['cmp-kpi-a', filtersA], queryFn: () => api.kpis(filtersA) });
  const kpiB = useQuery({ queryKey: ['cmp-kpi-b', filtersB], queryFn: () => api.kpis(filtersB) });
  const stA = useQuery({ queryKey: ['cmp-st-a', filtersA], queryFn: () => api.statuses(filtersA) });
  const stB = useQuery({ queryKey: ['cmp-st-b', filtersB], queryFn: () => api.statuses(filtersB) });
  const hubA = useQuery({
    queryKey: ['cmp-hub-a', groupBy, filtersA],
    queryFn: () => api.hubs({ ...filtersA, group_by: groupBy, limit: 500, offset: 0 }),
  });
  const hubB = useQuery({
    queryKey: ['cmp-hub-b', groupBy, filtersB],
    queryFn: () => api.hubs({ ...filtersB, group_by: groupBy, limit: 500, offset: 0 }),
  });

  const totalA = Number(kpiA.data?.total_breaches || 0);
  const totalB = Number(kpiB.data?.total_breaches || 0);
  const diff = totalA - totalB;

  const zoneChart = useMemo(() => {
    const map = new Map();
    (kpiB.data?.zone_split || []).forEach((z) => {
      map.set(z.zone, { zone: z.zone, 'Previous (B)': Number(z.breach_count), 'Current (A)': 0 });
    });
    (kpiA.data?.zone_split || []).forEach((z) => {
      const cur = map.get(z.zone) || { zone: z.zone, 'Previous (B)': 0, 'Current (A)': 0 };
      cur['Current (A)'] = Number(z.breach_count);
      map.set(z.zone, cur);
    });
    return [...map.values()].sort((a, b) => b['Current (A)'] - a['Current (A)']);
  }, [kpiA.data, kpiB.data]);

  const statusChart = useMemo(() => {
    const map = new Map();
    (stB.data || []).forEach((s) => {
      map.set(s.latest_status, {
        name: prettyStatus(s.latest_status),
        'Previous (B)': Number(s.breach_count),
        'Current (A)': 0,
      });
    });
    (stA.data || []).forEach((s) => {
      const cur = map.get(s.latest_status) || {
        name: prettyStatus(s.latest_status),
        'Previous (B)': 0,
        'Current (A)': 0,
      };
      cur['Current (A)'] = Number(s.breach_count);
      map.set(s.latest_status, cur);
    });
    return [...map.values()]
      .sort((a, b) => b['Current (A)'] + b['Previous (B)'] - (a['Current (A)'] + a['Previous (B)']))
      .slice(0, 7);
  }, [stA.data, stB.data]);

  const hubDeltaRows = useMemo(() => {
    const map = new Map();
    (hubB.data?.rows || []).forEach((r) => {
      map.set(r.group_key, {
        key: r.group_key,
        source_dc: r.source_dc,
        mensa_al: r.mensa_al,
        mensa_cl: r.mensa_cl,
        zone: r.zone,
        prev: Number(r.breach_count),
        curr: 0,
      });
    });
    (hubA.data?.rows || []).forEach((r) => {
      const existing = map.get(r.group_key) || {
        key: r.group_key,
        source_dc: r.source_dc,
        mensa_al: r.mensa_al,
        mensa_cl: r.mensa_cl,
        zone: r.zone,
        prev: 0,
        curr: 0,
      };
      existing.curr = Number(r.breach_count);
      existing.source_dc = r.source_dc || existing.source_dc;
      existing.mensa_al = r.mensa_al || existing.mensa_al;
      existing.mensa_cl = r.mensa_cl || existing.mensa_cl;
      existing.zone = r.zone || existing.zone;
      map.set(r.group_key, existing);
    });
    return [...map.values()]
      .map((r) => ({ ...r, delta: r.curr - r.prev }))
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  }, [hubA.data, hubB.data]);
  const pagedMovers = hubDeltaRows.slice(page * pageSize, (page + 1) * pageSize);

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="space-y-4">
      {/* Period Selector */}
      <div className="panel p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-signal" />
            <h2 className="font-display text-base font-bold text-ink-primary">Period A vs Period B</h2>
          </div>
          <div className="inline-flex flex-wrap rounded-lg border border-line bg-elevated p-0.5">
            {COMPARE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p)}
                className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md transition-colors ${
                  preset === p.id ? 'bg-signal text-white' : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-signal" />
            <span className="text-ink-muted">A:</span>
            <input type="date" value={periodA.start} min={minDate || undefined} max={periodA.end} onChange={(e) => { setPreset('custom'); setPeriodA((p) => ({ ...p, start: e.target.value })); }} className="px-2 py-1 border border-line rounded-lg bg-elevated text-ink-primary" />
            <span className="text-ink-muted">→</span>
            <input type="date" value={periodA.end} min={periodA.start} max={safeMax} onChange={(e) => { setPreset('custom'); setPeriodA((p) => ({ ...p, end: e.target.value })); }} className="px-2 py-1 border border-line rounded-lg bg-elevated text-ink-primary" />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-slate-400" />
            <span className="text-ink-muted">B:</span>
            <input type="date" value={periodB.start} max={periodB.end} onChange={(e) => { setPreset('custom'); setPeriodB((p) => ({ ...p, start: e.target.value })); }} className="px-2 py-1 border border-line rounded-lg bg-elevated text-ink-primary" />
            <span className="text-ink-muted">→</span>
            <input type="date" value={periodB.end} min={periodB.start} max={safeMax} onChange={(e) => { setPreset('custom'); setPeriodB((p) => ({ ...p, end: e.target.value })); }} className="px-2 py-1 border border-line rounded-lg bg-elevated text-ink-primary" />
          </div>
        </div>
      </div>

      {/* KPI Delta Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="panel p-4">
          <div className="text-[10px] font-mono uppercase tracking-widest text-ink-muted">Period A (Current)</div>
          <div className="font-display text-2xl sm:text-3xl font-bold text-ink-primary mt-1"><AnimatedCounter value={totalA} /></div>
          <div className="text-[11px] font-mono text-ink-muted mt-1">{kpiA.data?.days_with_data || 0} day(s) · {fmtFullDate(periodA.end)}</div>
        </div>
        <div className="panel p-4">
          <div className="text-[10px] font-mono uppercase tracking-widest text-ink-muted">Period B (Previous)</div>
          <div className="font-display text-2xl sm:text-3xl font-bold text-ink-primary mt-1"><AnimatedCounter value={totalB} /></div>
          <div className="text-[11px] font-mono text-ink-muted mt-1">{kpiB.data?.days_with_data || 0} day(s) · {fmtFullDate(periodB.end)}</div>
        </div>
        <div className="panel p-4">
          <div className="text-[10px] font-mono uppercase tracking-widest text-ink-muted">Net Change (A − B)</div>
          <div className={`font-display text-2xl sm:text-3xl font-bold mt-1 ${diff > 0 ? 'text-rose-600 dark:text-rose-400' : diff < 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-ink-primary'}`}>
            {diff > 0 ? '+' : ''}<AnimatedCounter value={diff} />
          </div>
          <div className="mt-1"><DeltaBadge curr={totalA} prev={totalB} /></div>
        </div>
        <div className="panel p-4">
          <div className="text-[10px] font-mono uppercase tracking-widest text-ink-muted">Avg / Day (A)</div>
          <div className="font-display text-2xl sm:text-3xl font-bold text-ink-primary mt-1"><AnimatedCounter value={kpiA.data?.avg_daily_breaches || 0} decimals={1} /></div>
          <div className="text-[11px] font-mono text-ink-muted mt-1">vs {fmtNum(kpiB.data?.avg_daily_breaches || 0)} prev / day</div>
        </div>
      </div>

      {/* Charts: Zone + Horizontal Status Shift (no rotated labels!) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="panel p-4 sm:p-5">
          <h3 className="font-display text-sm font-bold text-ink-primary mb-0.5">Region Comparison (A vs B)</h3>
          <p className="text-[11px] text-ink-muted mb-3">Side-by-side volume by Region</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={zoneChart} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" vertical={false} />
                <XAxis dataKey="zone" tick={{ fontSize: 12, fill: 'var(--text-primary)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} tickFormatter={fmtCompact} />
                <Tooltip content={<ChartTooltip />} wrapperStyle={{ zIndex: 40 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Previous (B)" fill="#94a3b8" radius={[5, 5, 0, 0]} />
                <Bar dataKey="Current (A)" fill="var(--accent-signal)" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel p-4 sm:p-5">
          <h3 className="font-display text-sm font-bold text-ink-primary mb-0.5">Status Shift (Top 7)</h3>
          <p className="text-[11px] text-ink-muted mb-3">Horizontal bars so full status names stay readable</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusChart} layout="vertical" margin={{ top: 4, right: 16, left: 6, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} tickFormatter={fmtCompact} />
                <YAxis type="category" dataKey="name" width={165} tick={{ fontSize: 10, fill: 'var(--text-secondary)' }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip />} wrapperStyle={{ zIndex: 40 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Previous (B)" fill="#94a3b8" radius={[0, 4, 4, 0]} barSize={10} />
                <Bar dataKey="Current (A)" fill="var(--accent-signal)" radius={[0, 4, 4, 0]} barSize={10} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Biggest Movers Table (clickable -> ProfilePage!) */}
      <div className="panel overflow-hidden">
        <div className="p-4 border-b border-line flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-ink-primary">Biggest Movers</h3>
            <p className="text-[11px] text-ink-muted">Click any row to open its full profile page</p>
          </div>
          <div className="inline-flex flex-wrap rounded-lg border border-line bg-elevated p-0.5">
            {GROUP_OPTIONS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGroupBy(g.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                  groupBy === g.id ? 'bg-signal text-white' : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line bg-elevated text-left text-[10px] font-mono font-semibold uppercase tracking-widest text-ink-muted">
                <th className="py-2.5 px-4">{GROUP_OPTIONS.find((g) => g.id === groupBy)?.label}</th>
                {groupBy === 'dc_code' && <th className="py-2.5 px-3">Source DC</th>}
                {['dc_code', 'source_dc'].includes(groupBy) && <th className="py-2.5 px-3">AL</th>}
                {['dc_code', 'source_dc', 'mensa_al'].includes(groupBy) && <th className="py-2.5 px-3">CL</th>}
                <th className="py-2.5 px-3">Region</th>
                <th className="py-2.5 px-3 text-right">Prev (B)</th>
                <th className="py-2.5 px-3 text-right">Curr (A)</th>
                <th className="py-2.5 px-3 text-right">Net Shift</th>
                <th className="py-2.5 px-4 text-right">% Change</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {pagedMovers.map((r) => (
                <tr
                  key={r.key}
                  onClick={() => onNavigateProfile(groupBy, r.key)}
                  className="cursor-pointer hover:bg-elevated/80 transition-colors"
                >
                  <td className="py-2.5 px-4 font-mono text-xs font-semibold text-signal hover:underline">{r.key}</td>
                  {groupBy === 'dc_code' && <td className="py-2.5 px-3 font-mono text-xs text-ink-secondary">{r.source_dc || '—'}</td>}
                  {['dc_code', 'source_dc'].includes(groupBy) && <td className="py-2.5 px-3 text-xs text-ink-secondary">{r.mensa_al || '—'}</td>}
                  {['dc_code', 'source_dc', 'mensa_al'].includes(groupBy) && <td className="py-2.5 px-3 text-xs text-ink-muted">{r.mensa_cl || '—'}</td>}
                  <td className="py-2.5 px-3 text-xs text-ink-muted">{r.zone || '—'}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-xs text-ink-muted tabular-nums">{fmtNum(r.prev)}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-xs font-bold text-ink-primary tabular-nums">{fmtNum(r.curr)}</td>
                  <td className={`py-2.5 px-3 text-right font-mono text-xs font-semibold tabular-nums ${r.delta > 0 ? 'text-rose-600 dark:text-rose-400' : r.delta < 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-ink-muted'}`}>
                    {r.delta > 0 ? '+' : ''}{fmtNum(r.delta)}
                  </td>
                  <td className="py-2.5 px-4 text-right"><DeltaBadge curr={r.curr} prev={r.prev} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination
          page={page}
          pageSize={pageSize}
          totalItems={hubDeltaRows.length}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          pageSizes={[15, 25, 50, 100]}
          label="movers"
        />
      </div>
    </motion.div>
  );
}
