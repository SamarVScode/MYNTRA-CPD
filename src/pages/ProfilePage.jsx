import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LabelList,
} from 'recharts';
import {
  ArrowLeft,
  ChevronRight,
  Link2,
  Check,
  Download,
  TrendingUp,
  TrendingDown,
  Layers,
  MapPin,
} from 'lucide-react';
import { api } from '../api/client.js';
import AnimatedCounter from '../components/AnimatedCounter.jsx';
import RadialRing from '../components/RadialRing.jsx';
import ChartTooltip from '../components/ChartTooltip.jsx';
import Pagination from '../components/Pagination.jsx';
import {
  aggregateTrend,
  downloadCsv,
  fmtCompact,
  fmtDelta,
  fmtFullDate,
  fmtNum,
  fmtPct,
  prettyStatus,
  STATUS_COLORS,
  subtractDays,
  ZONE_COLORS,
} from '../utils/format.js';

export const LEVEL_META = {
  zone: { label: 'Region', short: 'Region', children: ['mensa_cl', 'mensa_al', 'source_dc', 'dc_code'], color: '#e11d48' },
  mensa_cl: { label: 'Cluster Lead', short: 'CL', children: ['mensa_al', 'source_dc', 'dc_code'], color: '#0284c7' },
  mensa_al: { label: 'Area Lead', short: 'AL', children: ['source_dc', 'dc_code'], color: '#d97706' },
  source_dc: { label: 'Source DC', short: 'Source DC', children: ['dc_code'], color: '#0d9488' },
  dc_code: { label: 'Dexter Hub', short: 'Dexter', children: [], color: '#475569' },
};

const DATE_PRESETS = [
  { id: '1d', label: 'Latest', days: 0 },
  { id: '7d', label: '7D', days: 6 },
  { id: '30d', label: '30D', days: 29 },
  { id: '45d', label: '45D', days: 44 },
];

export default function ProfilePage({
  level,
  entityKey,
  hierarchy = [],
  maxDate,
  minDate,
  onNavigateProfile,
  onBack,
}) {
  const meta = LEVEL_META[level] || LEVEL_META.dc_code;
  const [dateRange, setDateRange] = useState(() => {
    let start = maxDate ? subtractDays(maxDate, 6) : '';
    if (minDate && start < minDate) start = minDate;
    return { start, end: maxDate || '' };
  });
  const [granularity, setGranularity] = useState('daily');
  const [childLevel, setChildLevel] = useState(meta.children[0] || null);
  const [childPage, setChildPage] = useState(0);
  const [childPageSize, setChildPageSize] = useState(15);
  const [statusPage, setStatusPage] = useState(0);
  const [statusPageSize, setStatusPageSize] = useState(10);
  const [copied, setCopied] = useState(false);

  // Reset pagination & childLevel when navigating to a different profile
  React.useEffect(() => {
    setChildLevel(LEVEL_META[level]?.children[0] || null);
    setChildPage(0);
    setStatusPage(0);
  }, [level, entityKey]);

  React.useEffect(() => {
    setChildPage(0);
  }, [childLevel, dateRange]);

  // Compute hierarchy ancestors & exact child counts from map.ods hierarchy
  const entityInfo = useMemo(() => {
    const fieldMap = {
      zone: 'zone',
      mensa_cl: 'mensa_cl',
      mensa_al: 'mensa_al',
      source_dc: 'source_dc',
      dc_code: 'dc_code',
    };
    const rows = hierarchy.filter((h) => h[fieldMap[level]] === entityKey);
    const first = rows[0] || {};
    const uniq = (f) => new Set(rows.map((r) => r[f]).filter(Boolean)).size;

    const breadcrumbs = [];
    if (level === 'zone') {
      breadcrumbs.push({ level: 'zone', key: entityKey, label: entityKey });
    } else if (level === 'mensa_cl') {
      if (first.zone) breadcrumbs.push({ level: 'zone', key: first.zone, label: first.zone });
      breadcrumbs.push({ level: 'mensa_cl', key: entityKey, label: entityKey });
    } else if (level === 'mensa_al') {
      if (first.zone) breadcrumbs.push({ level: 'zone', key: first.zone, label: first.zone });
      if (first.mensa_cl) breadcrumbs.push({ level: 'mensa_cl', key: first.mensa_cl, label: first.mensa_cl });
      breadcrumbs.push({ level: 'mensa_al', key: entityKey, label: entityKey });
    } else if (level === 'source_dc') {
      if (first.zone) breadcrumbs.push({ level: 'zone', key: first.zone, label: first.zone });
      if (first.mensa_cl) breadcrumbs.push({ level: 'mensa_cl', key: first.mensa_cl, label: first.mensa_cl });
      if (first.mensa_al) breadcrumbs.push({ level: 'mensa_al', key: first.mensa_al, label: first.mensa_al });
      breadcrumbs.push({ level: 'source_dc', key: entityKey, label: entityKey });
    } else {
      if (first.zone) breadcrumbs.push({ level: 'zone', key: first.zone, label: first.zone });
      if (first.mensa_cl) breadcrumbs.push({ level: 'mensa_cl', key: first.mensa_cl, label: first.mensa_cl });
      if (first.mensa_al) breadcrumbs.push({ level: 'mensa_al', key: first.mensa_al, label: first.mensa_al });
      if (first.source_dc) breadcrumbs.push({ level: 'source_dc', key: first.source_dc, label: first.source_dc });
      breadcrumbs.push({ level: 'dc_code', key: entityKey, label: entityKey });
    }

    return {
      zone: first.zone || (level === 'zone' ? entityKey : null),
      breadcrumbs,
      counts: {
        mensa_cl: uniq('mensa_cl'),
        mensa_al: uniq('mensa_al'),
        source_dc: uniq('source_dc'),
        dc_code: uniq('dc_code'),
      },
    };
  }, [hierarchy, level, entityKey]);

  const queryFilters = useMemo(
    () => ({
      start_date: dateRange.start,
      end_date: dateRange.end,
      zones: level === 'zone' ? [entityKey] : [],
      mensa_cls: level === 'mensa_cl' ? [entityKey] : [],
      mensa_als: level === 'mensa_al' ? [entityKey] : [],
      source_dcs: level === 'source_dc' ? [entityKey] : [],
      dc_codes: level === 'dc_code' ? [entityKey] : [],
      statuses: [],
    }),
    [dateRange, level, entityKey]
  );

  const kpiQuery = useQuery({
    queryKey: ['profile-kpi', queryFilters],
    queryFn: () => api.kpis(queryFilters),
    enabled: Boolean(dateRange.start && dateRange.end),
  });

  const trendQuery = useQuery({
    queryKey: ['profile-trend', queryFilters],
    queryFn: () => api.trend(queryFilters),
    enabled: Boolean(dateRange.start && dateRange.end),
  });

  const statusQuery = useQuery({
    queryKey: ['profile-statuses', queryFilters],
    queryFn: () => api.statuses(queryFilters),
    enabled: Boolean(dateRange.start && dateRange.end),
  });

  const childrenQuery = useQuery({
    queryKey: ['profile-children', childLevel, queryFilters],
    queryFn: () =>
      api.hubs({ ...queryFilters, group_by: childLevel, sort_dir: 'desc', limit: 500, offset: 0 }),
    enabled: Boolean(childLevel && dateRange.start && dateRange.end),
  });

  const kpis = kpiQuery.data;
  const trendData = aggregateTrend(trendQuery.data || [], granularity);
  const statuses = statusQuery.data || [];
  const childRows = childrenQuery.data?.rows || [];
  const pagedChildren = childRows.slice(childPage * childPageSize, (childPage + 1) * childPageSize);
  const pagedStatuses = statuses.slice(statusPage * statusPageSize, (statusPage + 1) * statusPageSize);
  const maxChild = childRows[0]?.breach_count || 1;
  const deltaPct = fmtDelta(kpis?.total_breaches, kpis?.prev_period_breaches);
  const accentColor = ZONE_COLORS[entityInfo.zone] || meta.color;

  const donutData = useMemo(() => {
    if (statuses.length <= 6) {
      return statuses.map((s) => ({ name: s.latest_status, value: Number(s.breach_count) }));
    }
    const top5 = statuses.slice(0, 5).map((s) => ({
      name: s.latest_status,
      value: Number(s.breach_count),
    }));
    const other = statuses.slice(5).reduce((a, b) => a + Number(b.breach_count), 0);
    if (other > 0) top5.push({ name: 'Other_Statuses', value: other });
    return top5;
  }, [statuses]);

  const copyShareLink = () => {
    try {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const applyPreset = (days) => {
    if (!maxDate) return;
    let start = subtractDays(maxDate, days);
    if (minDate && start < minDate) start = minDate;
    setDateRange({ start, end: maxDate });
  };

  const topStatusPct =
    kpis && kpis.total_breaches > 0
      ? (Number(kpis.top_status_count || 0) / Number(kpis.total_breaches)) * 100
      : 0;

  return (
    <motion.div
      key={`${level}:${entityKey}`}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-4"
    >
      {/* Breadcrumb + Back */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1 font-mono text-ink-muted">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-elevated text-ink-secondary hover:text-ink-primary mr-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            All Regions
          </button>
          {entityInfo.breadcrumbs.map((bc, idx) => {
            const isLast = idx === entityInfo.breadcrumbs.length - 1;
            return (
              <React.Fragment key={`${bc.level}-${bc.key}`}>
                <ChevronRight className="w-3 h-3 opacity-50" />
                <button
                  type="button"
                  disabled={isLast}
                  onClick={() => onNavigateProfile(bc.level, bc.key)}
                  className={`px-1.5 py-0.5 rounded transition-colors ${
                    isLast
                      ? 'font-semibold text-ink-primary cursor-default'
                      : 'hover:bg-elevated hover:text-signal'
                  }`}
                >
                  {bc.label}
                </button>
              </React.Fragment>
            );
          })}
        </div>
        <button
          type="button"
          onClick={copyShareLink}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-line bg-surface text-xs font-medium text-ink-secondary hover:text-ink-primary"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Link2 className="w-3.5 h-3.5" />}
          {copied ? 'Link copied' : 'Copy profile link'}
        </button>
      </div>

      {/* Profile Hero Header */}
      <div className="panel p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 border-l-4" style={{ borderLeftColor: accentColor }}>
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-widest mb-1.5" style={{ backgroundColor: `${accentColor}1a`, color: accentColor }}>
            <MapPin className="w-3 h-3" />
            {meta.label} Profile
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-ink-primary tracking-tight">
            {entityKey}
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs font-mono text-ink-muted">
            {level === 'zone' && <span>{entityInfo.counts.mensa_cl} CLs</span>}
            {['zone', 'mensa_cl'].includes(level) && <span>{entityInfo.counts.mensa_al} ALs</span>}
            {['zone', 'mensa_cl', 'mensa_al'].includes(level) && <span>{entityInfo.counts.source_dc} Source DCs</span>}
            {level !== 'dc_code' && <span>{entityInfo.counts.dc_code} Dexters</span>}
            <span>{fmtFullDate(dateRange.start)} → {fmtFullDate(dateRange.end)}</span>
          </div>
        </div>

        {/* Date Controls scoped to Profile */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-line bg-elevated p-0.5">
            {DATE_PRESETS.map((p) => {
              const tStart = maxDate
                ? minDate && subtractDays(maxDate, p.days) < minDate
                  ? minDate
                  : subtractDays(maxDate, p.days)
                : '';
              const active = dateRange.end === maxDate && dateRange.start === tStart;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p.days)}
                  className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md transition-colors ${
                    active ? 'bg-signal text-white' : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-1 text-xs font-mono">
            <input
              type="date"
              value={dateRange.start}
              min={minDate || undefined}
              max={dateRange.end}
              onChange={(e) => setDateRange((r) => ({ ...r, start: e.target.value }))}
              className="px-2 py-1 border border-line rounded-lg bg-elevated text-ink-primary"
            />
            <span className="text-ink-muted">→</span>
            <input
              type="date"
              value={dateRange.end}
              min={dateRange.start}
              max={maxDate || undefined}
              onChange={(e) => setDateRange((r) => ({ ...r, end: e.target.value }))}
              className="px-2 py-1 border border-line rounded-lg bg-elevated text-ink-primary"
            />
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="panel p-4">
          <div className="text-[10px] font-mono uppercase tracking-widest text-ink-muted">Total Breaches</div>
          <div className="font-display text-2xl sm:text-3xl font-bold text-ink-primary mt-1">
            <AnimatedCounter value={kpis?.total_breaches || 0} />
          </div>
          <div className="mt-1.5 text-xs flex items-center gap-1.5">
            {deltaPct !== null && (
              <span className={`inline-flex items-center gap-0.5 font-mono font-semibold ${deltaPct > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                {deltaPct > 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                {deltaPct > 0 ? '+' : ''}{deltaPct.toFixed(1)}%
              </span>
            )}
            <span className="text-ink-muted">vs prev period</span>
          </div>
        </div>

        <div className="panel p-4">
          <div className="text-[10px] font-mono uppercase tracking-widest text-ink-muted">Avg / Day</div>
          <div className="font-display text-2xl sm:text-3xl font-bold text-ink-primary mt-1">
            <AnimatedCounter value={kpis?.avg_daily_breaches || 0} decimals={1} />
          </div>
          <div className="mt-1.5 text-xs font-mono text-ink-muted">
            {kpis?.days_with_data || 0} day(s) reported
          </div>
        </div>

        <div className="panel p-4">
          <div className="text-[10px] font-mono uppercase tracking-widest text-ink-muted">
            {level === 'dc_code' ? 'Active Statuses' : 'Impacted Dexters'}
          </div>
          <div className="font-display text-2xl sm:text-3xl font-bold text-ink-primary mt-1">
            <AnimatedCounter value={level === 'dc_code' ? statuses.length : kpis?.distinct_dcs || 0} />
          </div>
          <div className="mt-1.5 text-xs font-mono text-ink-muted">
            {level === 'dc_code'
              ? 'distinct failure modes'
              : `of ${entityInfo.counts.dc_code} mapped dexters`}
          </div>
        </div>

        <div className="panel p-4 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-mono uppercase tracking-widest text-ink-muted">#1 Status</div>
            <div className="font-display text-2xl sm:text-3xl font-bold text-ink-primary mt-1">
              <AnimatedCounter value={kpis?.top_status_count || 0} />
            </div>
            <div className="mt-1 text-xs text-signal font-medium truncate" title={prettyStatus(kpis?.top_status)}>
              {prettyStatus(kpis?.top_status)}
            </div>
          </div>
          <RadialRing pct={topStatusPct} size={48} stroke={5} color={accentColor} />
        </div>
      </div>

      {/* Primary Trend + Status Mix Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 panel p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="font-display text-base font-bold text-ink-primary">Breach Trend</h2>
              <p className="text-xs text-ink-muted">Scoped exclusively to {entityKey}</p>
            </div>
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
                  className={`px-2 py-1 text-[11px] font-mono font-medium rounded-md transition-colors ${
                    granularity === g.id ? 'bg-ink-primary text-surface' : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>
          <div className="h-64">
            {trendQuery.isLoading ? (
              <div className="h-full rounded-xl bg-elevated animate-pulse" />
            ) : trendData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-ink-muted">No breaches in window</div>
            ) : granularity === 'weekly' || granularity === 'monthly' ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trendData} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} tickFormatter={fmtCompact} />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="total_breaches" name="Breaches" fill={accentColor} radius={[6, 6, 0, 0]} barSize={40} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="profileGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={accentColor} stopOpacity={0.28} />
                      <stop offset="100%" stopColor={accentColor} stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} tickFormatter={fmtCompact} />
                  <Tooltip content={<ChartTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="total_breaches"
                    name="Breaches"
                    stroke={accentColor}
                    strokeWidth={2.2}
                    fill="url(#profileGrad)"
                    dot={trendData.length <= 16 ? { r: 3.5, fill: accentColor, strokeWidth: 0 } : false}
                  />
                  {granularity === 'rolling7' && (
                    <Area type="monotone" dataKey="rolling_avg" name="7D Avg" stroke="#0284c7" strokeWidth={2.2} fill="none" />
                  )}
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="lg:col-span-4 panel p-4 sm:p-5 flex flex-col">
          <h2 className="font-display text-base font-bold text-ink-primary">Status Mix</h2>
          <p className="text-xs text-ink-muted mb-2">Failure mode split for {entityKey}</p>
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
                      outerRadius={78}
                      paddingAngle={2}
                      strokeWidth={0}
                    >
                      {donutData.map((entry, idx) => (
                        <Cell key={entry.name} fill={STATUS_COLORS[idx % STATUS_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} wrapperStyle={{ zIndex: 40 }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="font-display text-xl font-bold text-ink-primary">
                    <AnimatedCounter value={kpis?.total_breaches || 0} />
                  </span>
                  <span className="text-[9px] font-mono uppercase tracking-widest text-ink-muted">total</span>
                </div>
              </div>
              <div className="space-y-1.5 mt-2">
                {donutData.map((entry, idx) => (
                  <div key={entry.name} className="flex items-center justify-between text-xs gap-2">
                    <span className="inline-flex items-center gap-1.5 min-w-0 text-ink-secondary">
                      <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: STATUS_COLORS[idx % STATUS_COLORS.length] }} />
                      <span className="truncate">{prettyStatus(entry.name)}</span>
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-ink-primary tabular-nums">
                      {fmtNum(entry.value)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Direct Children Section (clickable to drill into each child's own Profile Page!) */}
      {meta.children.length > 0 && childLevel && (
        <div className="panel overflow-hidden">
          <div className="p-4 border-b border-line flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-ink-primary">
                Children Under {entityKey}
              </h2>
              <p className="text-xs text-ink-muted">
                Click any bar or row to open that {LEVEL_META[childLevel]?.label.toLowerCase()}&apos;s profile page
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-lg border border-line bg-elevated p-0.5">
                {meta.children.map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setChildLevel(ch)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                      childLevel === ch ? 'bg-signal text-white' : 'text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    {LEVEL_META[ch].short}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={childRows.length === 0}
                onClick={() =>
                  downloadCsv(
                    `${level}_${entityKey}_${childLevel}.csv`,
                    [childLevel, 'breach_count', 'share_pct', 'days_reported', 'dc_count'],
                    childRows.map((r) => [r.group_key, r.breach_count, r.share_pct, r.days_reported, r.dc_count])
                  )
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border border-line rounded-lg bg-elevated text-ink-secondary hover:text-ink-primary disabled:opacity-40"
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
            </div>
          </div>

          {/* Label-safe Horizontal Bar Chart (Top 12 children) */}
          {childRows.length > 0 && (
            <div className="p-4 border-b border-line">
              <div style={{ height: Math.max(200, Math.min(12, childRows.length) * 32 + 30) }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={childRows.slice(0, 12)}
                    layout="vertical"
                    margin={{ top: 4, right: 56, left: 12, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} tickFormatter={fmtCompact} />
                    <YAxis
                      type="category"
                      dataKey="group_key"
                      width={135}
                      tick={{ fontSize: 11, fill: 'var(--text-primary)', fontWeight: 500 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<ChartTooltip />} wrapperStyle={{ zIndex: 40 }} />
                    <Bar
                      dataKey="breach_count"
                      name="Breaches"
                      fill={accentColor}
                      radius={[0, 6, 6, 0]}
                      barSize={20}
                      className="cursor-pointer"
                      onClick={(d) => d?.group_key && onNavigateProfile(childLevel, d.group_key)}
                    >
                      <LabelList dataKey="breach_count" position="right" formatter={(v) => fmtNum(v)} style={{ fontSize: 11, fill: 'var(--text-secondary)', fontFamily: 'JetBrains Mono' }} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Full Child Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line bg-elevated/70 text-left text-[10px] font-mono font-semibold uppercase tracking-widest text-ink-muted">
                  <th className="py-2.5 px-4">{LEVEL_META[childLevel].label}</th>
                  {childLevel === 'dc_code' && <th className="py-2.5 px-3">Source DC</th>}
                  {['dc_code', 'source_dc'].includes(childLevel) && <th className="py-2.5 px-3">Area Lead</th>}
                  {['dc_code', 'source_dc', 'mensa_al'].includes(childLevel) && <th className="py-2.5 px-3">Cluster Lead</th>}
                  {childLevel !== 'dc_code' && <th className="py-2.5 px-3 text-right">Dexters</th>}
                  <th className="py-2.5 px-3 text-right">Days</th>
                  <th className="py-2.5 px-3 text-right w-44">Breaches</th>
                  <th className="py-2.5 px-3 text-right">Share</th>
                  <th className="py-2.5 px-4">Top Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {childrenQuery.isLoading ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-sm text-ink-muted">Loading...</td>
                  </tr>
                ) : childRows.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-sm text-ink-muted">No breaches for this window.</td>
                  </tr>
                ) : (
                  pagedChildren.map((r) => (
                    <tr
                      key={r.group_key}
                      onClick={() => onNavigateProfile(childLevel, r.group_key)}
                      className="cursor-pointer hover:bg-elevated/80 transition-colors"
                    >
                      <td className="py-2.5 px-4 font-mono text-xs font-semibold text-signal hover:underline whitespace-nowrap">
                        {r.group_key}
                      </td>
                      {childLevel === 'dc_code' && (
                        <td className="py-2.5 px-3 font-mono text-xs text-ink-secondary whitespace-nowrap">{r.source_dc}</td>
                      )}
                      {['dc_code', 'source_dc'].includes(childLevel) && (
                        <td className="py-2.5 px-3 text-xs text-ink-secondary whitespace-nowrap">{r.mensa_al}</td>
                      )}
                      {['dc_code', 'source_dc', 'mensa_al'].includes(childLevel) && (
                        <td className="py-2.5 px-3 text-xs text-ink-muted whitespace-nowrap">{r.mensa_cl}</td>
                      )}
                      {childLevel !== 'dc_code' && (
                        <td className="py-2.5 px-3 text-right font-mono text-xs text-ink-muted tabular-nums">{fmtNum(r.dc_count)}</td>
                      )}
                      <td className="py-2.5 px-3 text-right font-mono text-xs text-ink-muted tabular-nums">{fmtNum(r.days_reported)}</td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <div className="w-16 h-1.5 rounded-full bg-elevated overflow-hidden hidden sm:block">
                            <div className="h-full rounded-full" style={{ width: `${Math.max(4, (r.breach_count / maxChild) * 100)}%`, backgroundColor: accentColor }} />
                          </div>
                          <span className="font-mono text-xs font-bold text-ink-primary tabular-nums">{fmtNum(r.breach_count)}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs text-ink-muted tabular-nums">{fmtPct(r.share_pct, 2)}</td>
                      <td className="py-2.5 px-4 text-xs text-ink-secondary truncate max-w-[200px]">{prettyStatus(r.top_status_sample)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            page={childPage}
            pageSize={childPageSize}
            totalItems={childRows.length}
            onPageChange={setChildPage}
            onPageSizeChange={setChildPageSize}
            pageSizes={[15, 25, 50, 100]}
            label={LEVEL_META[childLevel].short.toLowerCase() + 's'}
          />
        </div>
      )}

      {/* Full Status Table for this Profile */}
      <div className="panel overflow-hidden">
        <div className="p-4 border-b border-line flex items-center gap-2">
          <Layers className="w-4 h-4 text-ink-muted" />
          <div>
            <h2 className="font-display text-sm font-bold text-ink-primary">
              All Statuses Affecting {entityKey} ({statuses.length})
            </h2>
            <p className="text-[11px] text-ink-muted">Delivered excluded · ranked by breach volume</p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line bg-elevated/70 text-left text-[10px] font-mono font-semibold uppercase tracking-widest text-ink-muted">
                <th className="py-2.5 px-4">Latest Status</th>
                <th className="py-2.5 px-3 text-right">Breaches</th>
                <th className="py-2.5 px-3 text-right">Share</th>
                <th className="py-2.5 px-4 w-56">Distribution</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {pagedStatuses.map((s, idx) => (
                <tr key={s.latest_status} className="hover:bg-elevated/60 transition-colors">
                  <td className="py-2 px-4 font-mono text-xs font-medium text-ink-primary">{s.latest_status}</td>
                  <td className="py-2 px-3 text-right font-mono text-xs font-bold tabular-nums">{fmtNum(s.breach_count)}</td>
                  <td className="py-2 px-3 text-right font-mono text-xs text-ink-muted tabular-nums">{fmtPct(s.share_pct, 2)}</td>
                  <td className="py-2 px-4">
                    <div className="h-2 rounded-full bg-elevated overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${Math.min(100, Math.max(2, Number(s.share_pct)))}%`, backgroundColor: STATUS_COLORS[idx % STATUS_COLORS.length] }} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination
          page={statusPage}
          pageSize={statusPageSize}
          totalItems={statuses.length}
          onPageChange={setStatusPage}
          onPageSizeChange={setStatusPageSize}
          pageSizes={[10, 20, 50]}
          label="statuses"
        />
      </div>
    </motion.div>
  );
}
