import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  LineChart,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { ArrowRight } from 'lucide-react';
import { api } from '../api/client.js';
import ChartTooltip from '../components/ChartTooltip.jsx';
import { fmtCompact, fmtNum, fmtPct, fmtShortDate, prettyStatus, STATUS_COLORS } from '../utils/format.js';

export default function StatusBreakdown({ filters, onDrillToHubs }) {
  const statusQuery = useQuery({
    queryKey: ['statuses', filters],
    queryFn: () => api.statuses(filters),
    enabled: Boolean(filters.start_date && filters.end_date),
  });

  const trendQuery = useQuery({
    queryKey: ['status-trend', filters],
    queryFn: () => api.statusTrend(filters),
    enabled: Boolean(filters.start_date && filters.end_date),
  });

  const rows = statusQuery.data || [];

  // Pareto dataset (Top 10 statuses + cumulative % line)
  const paretoData = useMemo(() => {
    let cumulative = 0;
    return rows.slice(0, 10).map((r) => {
      cumulative += Number(r.share_pct || 0);
      return {
        name: prettyStatus(r.latest_status).replace(/^Undelivered /, 'Undeliv. '),
        fullName: r.latest_status,
        count: Number(r.breach_count),
        cumPct: Math.min(100, Number(cumulative.toFixed(1))),
      };
    });
  }, [rows]);

  // Multi-day line trend pivot
  const { chartData, seriesKeys } = useMemo(() => {
    const raw = trendQuery.data || [];
    const byDate = new Map();
    const keySet = new Set();
    raw.forEach((r) => {
      keySet.add(r.latest_status);
      if (!byDate.has(r.report_date)) {
        byDate.set(r.report_date, {
          report_date: r.report_date,
          label: fmtShortDate(r.report_date),
        });
      }
      byDate.get(r.report_date)[r.latest_status] = Number(r.breach_count);
    });
    const sortedDates = [...byDate.keys()].sort();
    return {
      chartData: sortedDates.map((d) => byDate.get(d)),
      seriesKeys: [...keySet].slice(0, 6),
    };
  }, [trendQuery.data]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28 }}
      className="space-y-4"
    >
      {/* Pareto Chart */}
      <div className="panel p-4 sm:p-5">
        <div className="mb-3">
          <h2 className="font-display text-base font-bold text-ink-primary">
            Status Pareto (Vital Few)
          </h2>
          <p className="text-xs text-ink-muted">
            Breach volume bars with cumulative % share line — pinpoints which few statuses drive most delays
          </p>
        </div>
        {paretoData.length === 0 ? (
          <div className="h-60 flex items-center justify-center text-sm text-ink-muted">No data</div>
        ) : (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={paretoData} margin={{ top: 10, right: 12, left: -8, bottom: 28 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" vertical={false} />
                <XAxis
                  dataKey="name"
                  angle={-22}
                  textAnchor="end"
                  interval={0}
                  height={62}
                  tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="left"
                  tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={fmtCompact}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ChartTooltip />} />
                <Bar
                  yAxisId="left"
                  dataKey="count"
                  name="Breaches"
                  fill="var(--accent-signal)"
                  radius={[5, 5, 0, 0]}
                  barSize={28}
                  animationDuration={750}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="cumPct"
                  name="Cumulative %"
                  unit="%"
                  stroke="#0284c7"
                  strokeWidth={2.4}
                  dot={{ r: 3, fill: '#0284c7' }}
                  animationDuration={900}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Multi-day Status Trend */}
      <div className="panel p-4 sm:p-5">
        <div className="mb-3">
          <h2 className="font-display text-base font-bold text-ink-primary">
            Status Trend Over Time
          </h2>
          <p className="text-xs text-ink-muted">
            {filters.statuses.length > 0
              ? 'Showing selected Latest Status categories'
              : 'Auto-tracking top 6 statuses (pick specific ones in the filter bar above)'}
          </p>
        </div>
        {chartData.length <= 1 ? (
          <div className="h-44 flex items-center justify-center text-sm text-ink-muted">
            Select a 7D / 30D / 45D range to compare multi-day status curves.
          </div>
        ) : (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 16, left: -8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} tickFormatter={fmtCompact} />
                <Tooltip content={<ChartTooltip />} />
                <Legend formatter={(v) => prettyStatus(v)} wrapperStyle={{ fontSize: 11 }} />
                {seriesKeys.map((key, idx) => (
                  <Line
                    key={key}
                    type="monotone"
                    dataKey={key}
                    name={key}
                    stroke={STATUS_COLORS[idx % STATUS_COLORS.length]}
                    strokeWidth={2.2}
                    dot={false}
                    animationDuration={800}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Full Status Table */}
      <div className="panel overflow-hidden">
        <div className="p-4 border-b border-line flex items-center justify-between">
          <div>
            <h2 className="font-display text-sm font-bold text-ink-primary">
              All Latest Status Categories ({rows.length})
            </h2>
            <p className="text-[11px] text-ink-muted">Delivered rows are strictly excluded</p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-[10px] font-mono font-semibold uppercase tracking-widest text-ink-muted bg-elevated/60">
                <th className="py-2.5 px-4">Latest Status</th>
                <th className="py-2.5 px-3 text-right">Breaches</th>
                <th className="py-2.5 px-3 text-right">Impacted DCs</th>
                <th className="py-2.5 px-3 text-right">Share</th>
                <th className="py-2.5 px-4 w-52">Distribution</th>
                <th className="py-2.5 px-4 text-right">Drill-down</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {statusQuery.isLoading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-ink-muted">Loading...</td>
                </tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={r.latest_status} className="hover:bg-elevated/70 transition-colors">
                    <td className="py-2.5 px-4 font-mono text-xs font-semibold text-ink-primary">
                      {r.latest_status}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs font-bold text-ink-primary tabular-nums">
                      {fmtNum(r.breach_count)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs text-ink-muted tabular-nums">
                      {fmtNum(r.distinct_dcs)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs text-ink-muted tabular-nums">
                      {fmtPct(r.share_pct, 2)}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="h-2 rounded-full bg-elevated overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.min(100, Math.max(1.5, Number(r.share_pct)))}%` }}
                          transition={{ duration: 0.65, delay: idx * 0.02 }}
                          className="h-full rounded-full"
                          style={{ backgroundColor: STATUS_COLORS[idx % STATUS_COLORS.length] }}
                        />
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onDrillToHubs(r.latest_status)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-signal hover:underline"
                      >
                        Hubs <ArrowRight className="w-3 h-3" />
                      </button>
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
