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
import { fmtCompact, fmtDelta, fmtFullDate, fmtNum, prettyStatus, subtractDays } from '../utils/format.js';

const COMPARE_PRESETS = [
  { id: '1d', label: 'Day vs Prev Day', len: 1 },
  { id: '7d', label: '7D vs Prev 7D', len: 7 },
  { id: '14d', label: '14D vs Prev 14D', len: 14 },
  { id: '30d', label: '30D vs Prev 30D', len: 30 },
];

const GROUP_OPTIONS = [
  { id: 'zone', label: 'Zone' },
  { id: 'mensa_cl', label: 'Cluster Lead' },
  { id: 'mensa_al', label: 'Area Lead' },
  { id: 'source_dc', label: 'Source DC' },
  { id: 'dc_code', label: 'DC Code' },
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
        flat
          ? 'text-ink-muted'
          : up
          ? 'text-rose-600 dark:text-rose-400'
          : 'text-emerald-600 dark:text-emerald-400'
      }`}
    >
      {!flat && (up ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />)}
      {up ? '+' : ''}
      {pct.toFixed(1)}%
    </span>
  );
}

export default function DateComparison({ filters, maxDate, minDate }) {
  const safeMax = maxDate || filters.end_date;
  const [preset, setPreset] = useState('7d');
  const [periodA, setPeriodA] = useState(() => ({
    start: subtractDays(safeMax, 6),
    end: safeMax,
  }));
  const [periodB, setPeriodB] = useState(() => ({
    start: subtractDays(safeMax, 13),
    end: subtractDays(safeMax, 7),
  }));
  const [groupBy, setGroupBy] = useState('mensa_al');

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
    queryFn: () => api.hubs({ ...filtersA, group_by: groupBy, limit: 200, offset: 0 }),
  });
  const hubB = useQuery({
    queryKey: ['cmp-hub-b', groupBy, filtersB],
    queryFn: () => api.hubs({ ...filtersB, group_by: groupBy, limit: 200, offset: 0 }),
  });

  const totalA = Number(kpiA.data?.total_breaches || 0);
  const totalB = Number(kpiB.data?.total_breaches || 0);
  const diff = totalA - totalB;

  // Zone A vs B comparison chart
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

  // Status A vs B shift chart (top 8 by Period A + B)
  const statusChart = useMemo(() => {
    const map = new Map();
    (stB.data || []).forEach((s) => {
      map.set(s.latest_status, {
        raw: s.latest_status,
        name: prettyStatus(s.latest_status).replace(/^Undelivered /, 'Undeliv. '),
        'Previous (B)': Number(s.breach_count),
        'Current (A)': 0,
      });
    });
    (stA.data || []).forEach((s) => {
      const cur = map.get(s.latest_status) || {
        raw: s.latest_status,
        name: prettyStatus(s.latest_status).replace(/^Undelivered /, 'Undeliv. '),
        'Previous (B)': 0,
        'Current (A)': 0,
      };
      cur['Current (A)'] = Number(s.breach_count);
      map.set(s.latest_status, cur);
    });
    return [...map.values()]
      .sort((a, b) => b['Current (A)'] + b['Previous (B)'] - (a['Current (A)'] + a['Previous (B)']))
      .slice(0, 8);
  }, [stA.data, stB.data]);

  // Hierarchy comparison rows sorted by absolute shift
  const hubDeltaRows = useMemo(() => {
    const map = new Map();
    (hubB.data?.rows || []).forEach((r) => {
      map.set(r.group_key, {
        key: r.group_key,
        zone: r.zone,
        mensa_al: r.mensa_al,
        mensa_cl: r.mensa_cl,
        prev: Number(r.breach_count),
        curr: 0,
      });
    });
    (hubA.data?.rows || []).forEach((r) => {
      const existing = map.get(r.group_key) || {
        key: r.group_key,
        zone: r.zone,
        mensa_al: r.mensa_al,
        mensa_cl: r.mensa_cl,
        prev: 0,
        curr: 0,
      };
      existing.curr = Number(r.breach_count);
      existing.zone = r.zone || existing.zone;
      existing.mensa_al = r.mensa_al || existing.mensa_al;
      existing.mensa_cl = r.mensa_cl || existing.mensa_cl;
      map.set(r.group_key, existing);
    });
    return [...map.values()]
      .map((r) => ({ ...r, delta: r.curr - r.prev }))
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
      .slice(0, 50);
  }, [hubA.data, hubB.data]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28 }}
      className="space-y-4"
    >
      {/* Comparison Controls */}
      <div className="panel p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-signal" />
            <h2 className="font-display text-base font-bold text-ink-primary">
              Period A vs Period B Comparison
            </h2>
          </div>
          <div className="inline-flex flex-wrap rounded-lg border border-line bg-elevated p-0.5">
            {COMPARE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p)}
                className={`relative px-2.5 py-1 text-xs font-mono font-medium rounded-md transition-colors ${
                  preset === p.id ? 'text-white' : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                {preset === p.id && (
                  <motion.span
                    layoutId="comparePresetPill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-md"
                    style={{ backgroundColor: 'var(--accent-signal)' }}
                  />
                )}
                <span className="relative z-10">{p.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: 'var(--accent-signal)' }} />
            <span className="text-ink-muted uppercase">A (Current):</span>
            <input
              type="date"
              value={periodA.start}
              min={minDate || undefined}
              max={periodA.end}
              onChange={(e) => {
                setPreset('custom');
                setPeriodA((p) => ({ ...p, start: e.target.value }));
              }}
              className="px-2 py-1 border border-line rounded-lg bg-elevated text-ink-primary"
            />
            <span className="text-ink-muted">→</span>
            <input
              type="date"
              value={periodA.end}
              min={periodA.start}
              max={safeMax}
              onChange={(e) => {
                setPreset('custom');
                setPeriodA((p) => ({ ...p, end: e.target.value }));
              }}
              className="px-2 py-1 border border-line rounded-lg bg-elevated text-ink-primary"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-slate-400" />
            <span className="text-ink-muted uppercase">B (Previous):</span>
            <input
              type="date"
              value={periodB.start}
              max={periodB.end}
              onChange={(e) => {
                setPreset('custom');
                setPeriodB((p) => ({ ...p, start: e.target.value }));
              }}
              className="px-2 py-1 border border-line rounded-lg bg-elevated text-ink-primary"
            />
            <span className="text-ink-muted">→</span>
            <input
              type="date"
              value={periodB.end}
              min={periodB.start}
              max={safeMax}
              onChange={(e) => {
                setPreset('custom');
                setPeriodB((p) => ({ ...p, end: e.target.value }));
              }}
              className="px-2 py-1 border border-line rounded-lg bg-elevated text-ink-primary"
            />
          </div>
        </div>
      </div>

      {/* KPI Delta Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="panel p-4">
          <div className="text-[10px] font-mono uppercase tracking-widest text-ink-muted">
            Period A (Current)
          </div>
          <div className="font-display text-2xl sm:text-3xl font-bold text-ink-primary mt-1">
            <AnimatedCounter value={totalA} />
          </div>
          <div className="text-[11px] font-mono text-ink-muted mt-1">
            {fmtFullDate(periodA.start)} → {fmtFullDate(periodA.end)}
          </div>
        </div>

        <div className="panel p-4">
          <div className="text-[10px] font-mono uppercase tracking-widest text-ink-muted">
            Period B (Previous)
          </div>
          <div className="font-display text-2xl sm:text-3xl font-bold text-ink-primary mt-1">
            <AnimatedCounter value={totalB} />
          </div>
          <div className="text-[11px] font-mono text-ink-muted mt-1">
            {fmtFullDate(periodB.start)} → {fmtFullDate(periodB.end)}
          </div>
        </div>

        <div className="panel p-4">
          <div className="text-[10px] font-mono uppercase tracking-widest text-ink-muted">
            Net Change (A − B)
          </div>
          <div
            className={`font-display text-2xl sm:text-3xl font-bold mt-1 ${
              diff > 0
                ? 'text-rose-600 dark:text-rose-400'
                : diff < 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-ink-primary'
            }`}
          >
            {diff > 0 ? '+' : ''}
            <AnimatedCounter value={diff} />
          </div>
          <div className="mt-1">
            <DeltaBadge curr={totalA} prev={totalB} />
          </div>
        </div>

        <div className="panel p-4">
          <div className="text-[10px] font-mono uppercase tracking-widest text-ink-muted">
            Avg Daily (A vs B)
          </div>
          <div className="font-display text-2xl sm:text-3xl font-bold text-ink-primary mt-1">
            <AnimatedCounter value={kpiA.data?.avg_daily_breaches || 0} decimals={1} />
          </div>
          <div className="text-[11px] font-mono text-ink-muted mt-1">
            vs {fmtNum(kpiB.data?.avg_daily_breaches || 0)} prev / day
          </div>
        </div>
      </div>

      {/* Comparison Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="panel p-4 sm:p-5">
          <h3 className="font-display text-sm font-bold text-ink-primary mb-0.5">
            Zone Comparison (A vs B)
          </h3>
          <p className="text-[11px] text-ink-muted mb-3">Side-by-side breaches across regions</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={zoneChart} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" vertical={false} />
                <XAxis dataKey="zone" tick={{ fontSize: 12, fill: 'var(--text-primary)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} tickFormatter={fmtCompact} />
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Previous (B)" fill="#94a3b8" radius={[5, 5, 0, 0]} animationDuration={700} />
                <Bar dataKey="Current (A)" fill="var(--accent-signal)" radius={[5, 5, 0, 0]} animationDuration={750} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel p-4 sm:p-5">
          <h3 className="font-display text-sm font-bold text-ink-primary mb-0.5">
            Status Shift (Top 8 Categories)
          </h3>
          <p className="text-[11px] text-ink-muted mb-3">Which failure modes grew or shrank</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusChart} margin={{ top: 8, right: 12, left: -10, bottom: 26 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" vertical={false} />
                <XAxis
                  dataKey="name"
                  angle={-22}
                  textAnchor="end"
                  interval={0}
                  height={58}
                  tick={{ fontSize: 9.5, fill: 'var(--text-muted)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} tickFormatter={fmtCompact} />
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Previous (B)" fill="#94a3b8" radius={[4, 4, 0, 0]} animationDuration={700} />
                <Bar dataKey="Current (A)" fill="var(--accent-signal)" radius={[4, 4, 0, 0]} animationDuration={750} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Hierarchy Shift Table */}
      <div className="panel overflow-hidden">
        <div className="p-4 border-b border-line flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-ink-primary">
              Biggest Movers (Sorted by Absolute Shift)
            </h3>
            <p className="text-[11px] text-ink-muted">Compare across Zone, CL, AL, Source DC, or DC Code</p>
          </div>
          <div className="inline-flex flex-wrap rounded-lg border border-line bg-elevated p-0.5">
            {GROUP_OPTIONS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGroupBy(g.id)}
                className={`relative px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                  groupBy === g.id ? 'text-white' : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                {groupBy === g.id && (
                  <motion.span
                    layoutId="compareGroupPill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-md"
                    style={{ backgroundColor: 'var(--accent-signal)' }}
                  />
                )}
                <span className="relative z-10">{g.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-[10px] font-mono font-semibold uppercase tracking-widest text-ink-muted bg-elevated/60">
                <th className="py-2.5 px-4">{GROUP_OPTIONS.find((g) => g.id === groupBy)?.label}</th>
                <th className="py-2.5 px-3">Zone</th>
                <th className="py-2.5 px-3 text-right">Prev (B)</th>
                <th className="py-2.5 px-3 text-right">Curr (A)</th>
                <th className="py-2.5 px-3 text-right">Net Shift</th>
                <th className="py-2.5 px-4 text-right">% Change</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {hubDeltaRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-ink-muted">
                    No data to compare for these ranges.
                  </td>
                </tr>
              ) : (
                hubDeltaRows.map((r) => (
                  <tr key={r.key} className="hover:bg-elevated/70 transition-colors">
                    <td className="py-2.5 px-4 font-mono text-xs font-semibold text-ink-primary">
                      {r.key}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-ink-muted">{r.zone || '—'}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs text-ink-muted tabular-nums">
                      {fmtNum(r.prev)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs font-bold text-ink-primary tabular-nums">
                      {fmtNum(r.curr)}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono text-xs font-semibold tabular-nums ${
                        r.delta > 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : r.delta < 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-ink-muted'
                      }`}
                    >
                      {r.delta > 0 ? '+' : ''}
                      {fmtNum(r.delta)}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <DeltaBadge curr={r.curr} prev={r.prev} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </motion.div>
  );
}
