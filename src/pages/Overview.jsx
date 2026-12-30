import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  Flame,
  Activity,
  Users,
  ChevronRight,
} from 'lucide-react';
import { api } from '../api/client.js';
import AnimatedCounter from '../components/AnimatedCounter.jsx';
import RadialRing from '../components/RadialRing.jsx';
import ChartTooltip from '../components/ChartTooltip.jsx';
import {
  aggregateTrend,
  fmtCompact,
  fmtNum,
  fmtPct,
  fmtShortDate,
  prettyStatus,
  STATUS_COLORS,
  ZONE_COLORS,
} from '../utils/format.js';

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.055 } },
};
const item = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] } },
};

export default function Overview({
  filters,
  totalMappedDcs = 1108,
  onSelectZone,
  onSelectStatus,
  onSelectHub,
  onSelectLead,
}) {
  const [trendMode, setTrendMode] = useState('total'); // 'total' | 'zone'
  const [granularity, setGranularity] = useState('daily'); // 'daily' | 'rolling7' | 'weekly' | 'monthly'

  const kpiQuery = useQuery({
    queryKey: ['kpis', filters],
    queryFn: () => api.kpis(filters),
    enabled: Boolean(filters.start_date && filters.end_date),
  });

  const trendQuery = useQuery({
    queryKey: ['trend', filters],
    queryFn: () => api.trend(filters),
    enabled: Boolean(filters.start_date && filters.end_date),
  });

  const zoneTrendQuery = useQuery({
    queryKey: ['zone-trend', filters],
    queryFn: () => api.zoneTrend(filters),
    enabled: Boolean(filters.start_date && filters.end_date && trendMode === 'zone'),
  });

  const statusQuery = useQuery({
    queryKey: ['statuses', filters],
    queryFn: () => api.statuses(filters),
    enabled: Boolean(filters.start_date && filters.end_date),
  });

  const topHubsQuery = useQuery({
    queryKey: ['top-hubs', filters],
    queryFn: () => api.hubs({ ...filters, group_by: 'dc_code', sort_dir: 'desc', limit: 10, offset: 0 }),
    enabled: Boolean(filters.start_date && filters.end_date),
  });

  const topLeadsQuery = useQuery({
    queryKey: ['top-leads', filters],
    queryFn: () => api.hubs({ ...filters, group_by: 'mensa_al', sort_dir: 'desc', limit: 8, offset: 0 }),
    enabled: Boolean(filters.start_date && filters.end_date),
  });

  const kpis = kpiQuery.data;
  const trendData = aggregateTrend(trendQuery.data || [], granularity);
  const zoneTrendData = (zoneTrendQuery.data || []).map((d) => ({
    ...d,
    label: fmtShortDate(d.report_date),
  }));
  const allStatuses = statusQuery.data || [];
  const zoneSplit = kpis?.zone_split || [];
  const topHubs = topHubsQuery.data?.rows || [];
  const topLeads = topLeadsQuery.data?.rows || [];

  // Build Donut data: Top 5 + Other
  const donutData = (() => {
    if (allStatuses.length <= 6) {
      return allStatuses.map((s) => ({
        name: s.latest_status,
        value: Number(s.breach_count),
      }));
    }
    const top5 = allStatuses.slice(0, 5).map((s) => ({
      name: s.latest_status,
      value: Number(s.breach_count),
    }));
    const otherSum = allStatuses.slice(5).reduce((acc, s) => acc + Number(s.breach_count), 0);
    if (otherSum > 0) top5.push({ name: 'Other_Statuses', value: otherSum });
    return top5;
  })();

  const deltaPct =
    kpis && kpis.prev_period_breaches > 0
      ? ((kpis.total_breaches - kpis.prev_period_breaches) / kpis.prev_period_breaches) * 100
      : null;
  const impactedPct = totalMappedDcs > 0 ? ((kpis?.distinct_dcs || 0) / totalMappedDcs) * 100 : 0;
  const topStatusPct =
    kpis && kpis.total_breaches > 0
      ? (Number(kpis.top_status_count || 0) / Number(kpis.total_breaches)) * 100
      : 0;
  const maxHubCount = topHubs[0]?.breach_count || 1;
  const maxLeadCount = topLeads[0]?.breach_count || 1;

  if (kpiQuery.isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="panel p-5 h-32 animate-pulse bg-elevated" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 panel h-80 animate-pulse bg-elevated" />
          <div className="lg:col-span-4 panel h-80 animate-pulse bg-elevated" />
        </div>
      </div>
    );
  }

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-4">
      {/* KPI Hero Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* KPI 1: Total Breaches + inline sparkline */}
        <motion.div variants={item} className="panel p-4 relative overflow-hidden">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-mono font-semibold uppercase tracking-widest text-ink-muted">
                Total Breaches
              </div>
              <div className="font-display text-3xl font-bold text-ink-primary mt-1 leading-none">
                <AnimatedCounter value={kpis?.total_breaches || 0} />
              </div>
            </div>
            <span className="p-2 rounded-lg bg-signal-soft text-signal">
              <Flame className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <div className="text-xs text-ink-muted flex items-center gap-1.5 min-w-0">
              {deltaPct !== null && (
                <span
                  className={`inline-flex items-center gap-0.5 font-mono font-semibold ${
                    deltaPct > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {deltaPct > 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                  {deltaPct > 0 ? '+' : ''}
                  {deltaPct.toFixed(1)}%
                </span>
              )}
              <span className="truncate">
                {deltaPct !== null ? 'vs prev' : `${kpis?.days_with_data || 0} day(s)`}
              </span>
            </div>
            {trendData.length > 1 && (
              <div className="w-20 h-7 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData}>
                    <Area
                      type="monotone"
                      dataKey="total_breaches"
                      stroke="var(--accent-signal)"
                      strokeWidth={1.8}
                      fill="var(--accent-signal)"
                      fillOpacity={0.14}
                      isAnimationActive
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </motion.div>

        {/* KPI 2: Avg Daily */}
        <motion.div variants={item} className="panel p-4 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-mono font-semibold uppercase tracking-widest text-ink-muted">
                Avg / Day
              </div>
              <div className="font-display text-3xl font-bold text-ink-primary mt-1 leading-none">
                <AnimatedCounter value={kpis?.avg_daily_breaches || 0} decimals={1} />
              </div>
            </div>
            <span className="p-2 rounded-lg bg-elevated text-ink-secondary border border-line">
              <Activity className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 text-xs text-ink-muted font-mono">
            {kpis?.days_with_data || 0} day(s) in window · Excl. Delivered
          </div>
        </motion.div>

        {/* KPI 3: Impacted DCs + Radial Progress Ring */}
        <motion.div variants={item} className="panel p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10px] font-mono font-semibold uppercase tracking-widest text-ink-muted">
              Impacted DCs
            </div>
            <div className="font-display text-3xl font-bold text-ink-primary mt-1 leading-none">
              <AnimatedCounter value={kpis?.distinct_dcs || 0} />
            </div>
            <div className="mt-2.5 text-xs text-ink-muted font-mono truncate">
              {fmtNum(kpis?.distinct_source_dcs)} src · {impactedPct.toFixed(0)}% of {fmtNum(totalMappedDcs)}
            </div>
          </div>
          <div className="relative flex items-center justify-center shrink-0">
            <RadialRing pct={impactedPct} size={52} stroke={5} color="#0284c7" />
            <span className="absolute font-mono text-[10px] font-bold text-ink-primary">
              {Math.round(impactedPct)}%
            </span>
          </div>
        </motion.div>

        {/* KPI 4: #1 Bottleneck Status */}
        <motion.div variants={item} className="panel p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10px] font-mono font-semibold uppercase tracking-widest text-ink-muted">
              #1 Bottleneck
            </div>
            <div className="font-display text-3xl font-bold text-ink-primary mt-1 leading-none">
              <AnimatedCounter value={kpis?.top_status_count || 0} />
            </div>
            <button
              type="button"
              onClick={() => kpis?.top_status && onSelectStatus(kpis.top_status)}
              className="mt-2.5 text-xs text-signal font-medium hover:underline truncate max-w-[180px] block text-left"
              title={prettyStatus(kpis?.top_status)}
            >
              {prettyStatus(kpis?.top_status)}
            </button>
          </div>
          <div className="relative flex items-center justify-center shrink-0">
            <RadialRing pct={topStatusPct} size={52} stroke={5} color="var(--accent-signal)" />
            <span className="absolute font-mono text-[10px] font-bold text-ink-primary">
              {Math.round(topStatusPct)}%
            </span>
          </div>
        </motion.div>
      </div>

      {/* Primary Asymmetric Visual Row (70 / 30) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Daily Trend (8 cols) */}
        <motion.div variants={item} className="lg:col-span-8 panel p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-base font-bold text-ink-primary">
                Daily Breach Trajectory
              </h2>
              <p className="text-xs text-ink-muted">
                {trendMode === 'zone'
                  ? 'Daily volume stacked by Zone (North · South · West · East)'
                  : granularity === 'daily'
                  ? 'Day-by-day breach volume'
                  : granularity === 'rolling7'
                  ? 'Daily bars with 7-day rolling average line'
                  : granularity === 'weekly'
                  ? 'Aggregated ISO weekly totals'
                  : 'Aggregated monthly totals'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {trendMode === 'total' && (
                <div className="inline-flex rounded-lg border border-line bg-elevated p-0.5">
                  {[
                    { id: 'daily', label: 'Daily' },
                    { id: 'rolling7', label: '7D Avg' },
                    { id: 'weekly', label: 'Weekly' },
                    { id: 'monthly', label: 'Monthly' },
                  ].map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setGranularity(g.id)}
                      className={`relative px-2 py-1 text-[11px] font-mono font-medium rounded-md transition-colors ${
                        granularity === g.id ? 'text-white' : 'text-ink-muted hover:text-ink-primary'
                      }`}
                    >
                      {granularity === g.id && (
                        <motion.span
                          layoutId="granularityPill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-md"
                          style={{ backgroundColor: 'var(--text-primary)' }}
                        />
                      )}
                      <span className="relative z-10">{g.label}</span>
                    </button>
                  ))}
                </div>
              )}
              <div className="inline-flex rounded-lg border border-line bg-elevated p-0.5">
              {[
                { id: 'total', label: 'Total' },
                { id: 'zone', label: 'By Zone' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setTrendMode(m.id)}
                  className={`relative px-2.5 py-1 text-xs font-mono font-medium rounded-md transition-colors ${
                    trendMode === m.id ? 'text-white' : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  {trendMode === m.id && (
                    <motion.span
                      layoutId="trendModePill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-md"
                      style={{ backgroundColor: 'var(--accent-signal)' }}
                    />
                  )}
                  <span className="relative z-10">{m.label}</span>
                </button>
              ))}
            </div>
            </div>
          </div>

          <div className="h-64 sm:h-72">
            {trendMode === 'total' ? (
              trendData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-sm text-ink-muted">
                  No data in selected window
                </div>
              ) : granularity === 'weekly' || granularity === 'monthly' ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trendData} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} tickFormatter={fmtCompact} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar
                      dataKey="total_breaches"
                      name={granularity === 'weekly' ? 'Weekly Breaches' : 'Monthly Breaches'}
                      fill="var(--accent-signal)"
                      radius={[6, 6, 0, 0]}
                      barSize={42}
                      animationDuration={750}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                    <defs>
                      <linearGradient id="signalArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#e11d48" stopOpacity={0.28} />
                        <stop offset="100%" stopColor="#e11d48" stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} tickFormatter={fmtCompact} />
                    <Tooltip content={<ChartTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="total_breaches"
                      name="Daily Breaches"
                      stroke="var(--accent-signal)"
                      strokeWidth={granularity === 'rolling7' ? 1.5 : 2.4}
                      fill="url(#signalArea)"
                      animationDuration={750}
                      dot={trendData.length <= 16 ? { r: 3.5, fill: 'var(--accent-signal)', strokeWidth: 0 } : false}
                      activeDot={{ r: 5.5, fill: 'var(--accent-signal)', stroke: 'var(--bg-surface)', strokeWidth: 2 }}
                    />
                    {granularity === 'rolling7' && (
                      <Area
                        type="monotone"
                        dataKey="rolling_avg"
                        name="7D Rolling Avg"
                        stroke="#0284c7"
                        strokeWidth={2.5}
                        fill="none"
                        animationDuration={800}
                      />
                    )}
                  </AreaChart>
                </ResponsiveContainer>
              )
            ) : zoneTrendQuery.isLoading ? (
              <div className="h-full rounded-xl bg-elevated animate-pulse" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={zoneTrendData} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} tickFormatter={fmtCompact} />
                  <Tooltip content={<ChartTooltip />} />
                  {['North', 'South', 'West', 'East'].map((z) => (
                    <Area
                      key={z}
                      type="monotone"
                      stackId="zones"
                      dataKey={z}
                      name={z}
                      stroke={ZONE_COLORS[z]}
                      fill={ZONE_COLORS[z]}
                      fillOpacity={0.25}
                      strokeWidth={1.8}
                      animationDuration={700}
                    />
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </motion.div>

        {/* Status Mix Donut (4 cols) */}
        <motion.div variants={item} className="lg:col-span-4 panel p-4 sm:p-5 flex flex-col">
          <div className="mb-2">
            <h2 className="font-display text-base font-bold text-ink-primary">Status Mix</h2>
            <p className="text-xs text-ink-muted">Click any slice to drill into hubs</p>
          </div>
          {donutData.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-sm text-ink-muted">No data</div>
          ) : (
            <>
              <div className="relative h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={56}
                      outerRadius={80}
                      paddingAngle={2.5}
                      strokeWidth={0}
                      animationDuration={800}
                      onClick={(entry) =>
                        entry?.name && entry.name !== 'Other_Statuses' && onSelectStatus(entry.name)
                      }
                      className="cursor-pointer outline-none"
                    >
                      {donutData.map((entry, idx) => (
                        <Cell key={entry.name} fill={STATUS_COLORS[idx % STATUS_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="font-display text-xl font-bold text-ink-primary">
                    <AnimatedCounter value={kpis?.total_breaches || 0} />
                  </span>
                  <span className="text-[10px] font-mono uppercase tracking-widest text-ink-muted">
                    breaches
                  </span>
                </div>
              </div>

              <div className="mt-2 space-y-1.5 flex-1">
                {donutData.map((entry, idx) => {
                  const pct =
                    kpis?.total_breaches > 0 ? (entry.value / kpis.total_breaches) * 100 : 0;
                  return (
                    <button
                      key={entry.name}
                      type="button"
                      disabled={entry.name === 'Other_Statuses'}
                      onClick={() => onSelectStatus(entry.name)}
                      className="w-full flex items-center justify-between gap-2 text-xs py-0.5 rounded hover:bg-elevated px-1 disabled:cursor-default"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0 text-ink-secondary">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: STATUS_COLORS[idx % STATUS_COLORS.length] }}
                        />
                        <span className="truncate">{prettyStatus(entry.name)}</span>
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-ink-primary shrink-0">
                        {fmtPct(pct)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </motion.div>
      </div>

      {/* Action Breakdown Row (3 panels) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Zone Intensity (3 cols) */}
        <motion.div variants={item} className="lg:col-span-3 panel p-4">
          <h2 className="font-display text-sm font-bold text-ink-primary">Zone Intensity</h2>
          <p className="text-[11px] text-ink-muted mb-3">Click a zone to filter</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={zoneSplit}
                layout="vertical"
                margin={{ top: 4, right: 16, left: -12, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} tickFormatter={fmtCompact} />
                <YAxis type="category" dataKey="zone" tick={{ fontSize: 12, fill: 'var(--text-primary)', fontWeight: 600 }} axisLine={false} tickLine={false} width={56} />
                <Tooltip content={<ChartTooltip />} />
                <Bar
                  dataKey="breach_count"
                  name="Breaches"
                  radius={[0, 6, 6, 0]}
                  barSize={24}
                  className="cursor-pointer"
                  animationDuration={750}
                  onClick={(d) => d?.zone && onSelectZone(d.zone)}
                >
                  {zoneSplit.map((entry) => (
                    <Cell key={entry.zone} fill={ZONE_COLORS[entry.zone] || '#475569'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Top 10 Hubs Leaderboard (5 cols) */}
        <motion.div variants={item} className="lg:col-span-5 panel p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-display text-sm font-bold text-ink-primary">Top 10 Impacted Hubs</h2>
              <p className="text-[11px] text-ink-muted">Click any hub to inspect telemetry</p>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-widest text-ink-muted">DC Code</span>
          </div>
          <div className="space-y-2">
            {topHubs.length === 0 ? (
              <div className="py-10 text-center text-xs text-ink-muted">No hubs in range</div>
            ) : (
              topHubs.map((hub, idx) => {
                const widthPct = Math.max(4, (Number(hub.breach_count) / maxHubCount) * 100);
                return (
                  <button
                    key={hub.group_key}
                    type="button"
                    onClick={() => onSelectHub(hub)}
                    className="w-full text-left group"
                  >
                    <div className="flex items-center justify-between text-xs mb-0.5 gap-2">
                      <span className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-[10px] text-ink-muted w-4">{idx + 1}</span>
                        <span className="font-mono font-semibold text-ink-primary group-hover:text-signal transition-colors">
                          {hub.group_key}
                        </span>
                        <span className="text-[11px] text-ink-muted truncate hidden sm:inline">
                          {hub.mensa_al}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono font-semibold text-ink-primary tabular-nums shrink-0">
                        {fmtNum(hub.breach_count)}
                        <ChevronRight className="w-3 h-3 text-ink-muted opacity-0 group-hover:opacity-100 transition-opacity" />
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-elevated overflow-hidden ml-6">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${widthPct}%` }}
                        transition={{ duration: 0.65, delay: idx * 0.03 }}
                        className="h-full rounded-full"
                        style={{ backgroundColor: ZONE_COLORS[hub.zone] || 'var(--accent-signal)' }}
                      />
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </motion.div>

        {/* Top 8 Area Leads (4 cols) */}
        <motion.div variants={item} className="lg:col-span-4 panel p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-display text-sm font-bold text-ink-primary">Top Area Leads</h2>
              <p className="text-[11px] text-ink-muted">Click a lead to filter dashboard</p>
            </div>
            <Users className="w-4 h-4 text-ink-muted" />
          </div>
          <div className="space-y-2.5">
            {topLeads.length === 0 ? (
              <div className="py-10 text-center text-xs text-ink-muted">No leads in range</div>
            ) : (
              topLeads.map((lead, idx) => {
                const widthPct = Math.max(4, (Number(lead.breach_count) / maxLeadCount) * 100);
                return (
                  <button
                    key={lead.group_key}
                    type="button"
                    onClick={() => onSelectLead(lead.group_key)}
                    className="w-full text-left group"
                  >
                    <div className="flex items-center justify-between text-xs mb-1 gap-2">
                      <span className="font-medium text-ink-primary group-hover:text-signal truncate transition-colors">
                        {lead.group_key}
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-ink-primary tabular-nums shrink-0">
                        {fmtNum(lead.breach_count)}{' '}
                        <span className="text-ink-muted font-normal">({lead.dc_count})</span>
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-elevated overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${widthPct}%` }}
                        transition={{ duration: 0.65, delay: idx * 0.035 }}
                        className="h-full rounded-full"
                        style={{ backgroundColor: ZONE_COLORS[lead.zone] || '#475569' }}
                      />
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
