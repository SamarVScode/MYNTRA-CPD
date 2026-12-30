import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  Cell,
} from 'recharts';
import { TrendingUp, TrendingDown, AlertOctagon, Building2, MapPin, Activity } from 'lucide-react';
import { api } from '../api/client.js';
import { fmtNum, fmtPct, fmtShortDate, prettyStatus, STATUS_COLORS } from '../utils/format.js';

function KpiCard({ label, value, sub, icon: Icon, deltaPct }) {
  return (
    <div className="card p-4 flex flex-col justify-between gap-2">
      <div className="flex items-center justify-between text-slate-500">
        <span className="text-xs font-medium uppercase tracking-wide">{label}</span>
        {Icon && <Icon className="w-4 h-4 text-slate-400" />}
      </div>
      <div className="text-2xl font-bold text-slate-900 tabular-nums">{value}</div>
      <div className="flex items-center gap-2 text-xs text-slate-500 min-h-[18px]">
        {deltaPct !== null && deltaPct !== undefined && (
          <span
            className={`inline-flex items-center gap-0.5 font-medium ${
              deltaPct > 0 ? 'text-red-600' : deltaPct < 0 ? 'text-emerald-600' : 'text-slate-500'
            }`}
          >
            {deltaPct > 0 ? <TrendingUp className="w-3 h-3" /> : deltaPct < 0 ? <TrendingDown className="w-3 h-3" /> : null}
            {deltaPct > 0 ? '+' : ''}
            {deltaPct.toFixed(1)}%
          </span>
        )}
        <span className="truncate">{sub}</span>
      </div>
    </div>
  );
}

export default function Overview({ filters, onSelectStatus, onSelectZone }) {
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

  const statusQuery = useQuery({
    queryKey: ['statuses', filters],
    queryFn: () => api.statuses(filters),
    enabled: Boolean(filters.start_date && filters.end_date),
  });

  const kpis = kpiQuery.data;
  const trendData = (trendQuery.data || []).map((d) => ({
    ...d,
    label: fmtShortDate(d.report_date),
  }));
  const topStatuses = (statusQuery.data || []).slice(0, 8);
  const zoneSplit = kpis?.zone_split || [];

  const deltaPct =
    kpis && kpis.prev_period_breaches > 0
      ? ((kpis.total_breaches - kpis.prev_period_breaches) / kpis.prev_period_breaches) * 100
      : null;

  if (kpiQuery.isLoading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="card p-4 h-28 animate-pulse bg-slate-100" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          label="Total Breaches"
          value={fmtNum(kpis?.total_breaches)}
          deltaPct={deltaPct}
          sub={
            kpis?.prev_period_breaches > 0
              ? `vs ${fmtNum(kpis.prev_period_breaches)} prev period`
              : `${kpis?.days_with_data || 0} day(s) reported`
          }
          icon={AlertOctagon}
        />
        <KpiCard
          label="Avg Daily Breaches"
          value={fmtNum(kpis?.avg_daily_breaches)}
          sub={`across ${kpis?.days_with_data || 0} day(s)`}
          icon={Activity}
        />
        <KpiCard
          label="Impacted DCs"
          value={fmtNum(kpis?.distinct_dcs)}
          sub={`${fmtNum(kpis?.distinct_source_dcs)} Source DCs`}
          icon={Building2}
        />
        <KpiCard
          label="Top Status"
          value={fmtNum(kpis?.top_status_count)}
          sub={prettyStatus(kpis?.top_status)}
          icon={MapPin}
        />
      </div>

      {/* Daily Trend */}
      <div className="card p-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Daily Breach Trend</h2>
            <p className="text-xs text-slate-500">
              Distinct tracking IDs breached per day (Delivered rows excluded)
            </p>
          </div>
          <span className="text-xs text-slate-400 tabular-nums">{trendData.length} day(s)</span>
        </div>
        {trendData.length === 0 ? (
          <div className="h-56 flex items-center justify-center text-sm text-slate-400">
            No data for the selected filters.
          </div>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="breachGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1e40af" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#1e40af" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v) => fmtNum(v)} />
                <Tooltip
                  formatter={(v) => [fmtNum(v), 'Breaches']}
                  contentStyle={{ borderRadius: 10, borderColor: '#cbd5e1', fontSize: 12 }}
                />
                <Area
                  type="monotone"
                  dataKey="total_breaches"
                  stroke="#1e40af"
                  strokeWidth={2}
                  fill="url(#breachGrad)"
                  dot={trendData.length <= 15}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Zone Split + Top Statuses */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card p-4">
          <h2 className="text-sm font-semibold text-slate-900 mb-0.5">Breaches by Zone</h2>
          <p className="text-xs text-slate-500 mb-3">Click a bar to filter by zone</p>
          {zoneSplit.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-sm text-slate-400">No data</div>
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={zoneSplit} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="zone" tick={{ fontSize: 12, fill: '#334155' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v) => fmtNum(v)} />
                  <Tooltip
                    formatter={(v) => [fmtNum(v), 'Breaches']}
                    contentStyle={{ borderRadius: 10, borderColor: '#cbd5e1', fontSize: 12 }}
                  />
                  <Bar
                    dataKey="breach_count"
                    radius={[6, 6, 0, 0]}
                    className="cursor-pointer"
                    onClick={(d) => d?.zone && onSelectZone(d.zone)}
                  >
                    {zoneSplit.map((entry, idx) => (
                      <Cell key={entry.zone} fill={STATUS_COLORS[idx % STATUS_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card p-4">
          <h2 className="text-sm font-semibold text-slate-900 mb-0.5">Top Latest Statuses</h2>
          <p className="text-xs text-slate-500 mb-3">Click a status to inspect impacted hubs</p>
          {topStatuses.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-sm text-slate-400">No data</div>
          ) : (
            <div className="space-y-2.5">
              {topStatuses.map((s, idx) => (
                <button
                  key={s.latest_status}
                  type="button"
                  onClick={() => onSelectStatus(s.latest_status)}
                  className="w-full text-left group"
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700 group-hover:text-blue-700 truncate pr-2">
                      {prettyStatus(s.latest_status)}
                    </span>
                    <span className="tabular-nums text-slate-600 shrink-0">
                      <strong className="text-slate-900">{fmtNum(s.breach_count)}</strong>{' '}
                      <span className="text-slate-400">({fmtPct(s.share_pct)})</span>
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.min(100, Math.max(1, Number(s.share_pct)))}%`,
                        backgroundColor: STATUS_COLORS[idx % STATUS_COLORS.length],
                      }}
                    />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
