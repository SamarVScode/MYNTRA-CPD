import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { ArrowRight } from 'lucide-react';
import { api } from '../api/client.js';
import ChartTooltip from '../components/ChartTooltip.jsx';
import Pagination from '../components/Pagination.jsx';
import { fmtCompact, fmtNum, fmtPct, fmtShortDate, prettyStatus, STATUS_COLORS } from '../utils/format.js';

export default function StatusBreakdown({ filters, onDrillToHubs }) {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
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

  const paretoRows = useMemo(() => {
    let cum = 0;
    return rows.map((r) => {
      cum += Number(r.share_pct || 0);
      return { ...r, cumPct: Math.min(100, cum) };
    });
  }, [rows]);
  const pagedStatuses = paretoRows.slice(page * pageSize, (page + 1) * pageSize);

  const { chartData, seriesKeys } = useMemo(() => {
    const raw = trendQuery.data || [];
    const byDate = new Map();
    const keySet = new Set();
    raw.forEach((r) => {
      keySet.add(r.latest_status);
      if (!byDate.has(r.report_date)) {
        byDate.set(r.report_date, { report_date: r.report_date, label: fmtShortDate(r.report_date) });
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
      transition={{ duration: 0.25 }}
      className="space-y-4"
    >
      {/* Clean Horizontal Pareto (Left) + Multi-Day Status Trend (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 panel p-4 sm:p-5">
          <h2 className="font-display text-base font-bold text-ink-primary">Top 10 Status Pareto</h2>
          <p className="text-xs text-ink-muted mb-3">
            Full readable failure names with exact share &amp; cumulative %
          </p>
          <div className="space-y-2.5">
            {paretoRows.slice(0, 10).map((r, idx) => (
              <button
                key={r.latest_status}
                type="button"
                onClick={() => onDrillToHubs(r.latest_status)}
                className="w-full text-left group"
              >
                <div className="flex items-center justify-between text-xs mb-1 gap-2">
                  <span className="font-medium text-ink-primary group-hover:text-signal truncate">
                    {prettyStatus(r.latest_status)}
                  </span>
                  <span className="font-mono text-[11px] tabular-nums shrink-0 text-ink-secondary">
                    <strong className="text-ink-primary">{fmtNum(r.breach_count)}</strong> · {fmtPct(r.share_pct)}{' '}
                    <span className="text-ink-muted">(cum {r.cumPct.toFixed(0)}%)</span>
                  </span>
                </div>
                <div className="h-2 rounded-full bg-elevated overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(100, Math.max(2, Number(r.share_pct)))}%` }}
                    transition={{ duration: 0.6, delay: idx * 0.03 }}
                    className="h-full rounded-full"
                    style={{ backgroundColor: STATUS_COLORS[idx % STATUS_COLORS.length] }}
                  />
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 panel p-4 sm:p-5">
          <h2 className="font-display text-base font-bold text-ink-primary">Status Trend Over Time</h2>
          <p className="text-xs text-ink-muted mb-3">
            {filters.statuses.length > 0 ? 'Selected statuses' : 'Top 6 statuses over active range'}
          </p>
          {chartData.length <= 1 ? (
            <div className="h-64 flex items-center justify-center text-sm text-ink-muted">
              Select a 7D / 30D / 45D range to compare multi-day status lines.
            </div>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} tickFormatter={fmtCompact} />
                  <Tooltip content={<ChartTooltip />} wrapperStyle={{ zIndex: 40 }} />
                  <Legend formatter={(v) => prettyStatus(v)} wrapperStyle={{ fontSize: 10.5 }} />
                  {seriesKeys.map((key, idx) => (
                    <Line
                      key={key}
                      type="monotone"
                      dataKey={key}
                      name={key}
                      stroke={STATUS_COLORS[idx % STATUS_COLORS.length]}
                      strokeWidth={2.1}
                      dot={false}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Full Status Table */}
      <div className="panel overflow-hidden">
        <div className="p-4 border-b border-line">
          <h2 className="font-display text-sm font-bold text-ink-primary">
            All Latest Status Categories ({rows.length})
          </h2>
          <p className="text-[11px] text-ink-muted">Delivered rows are strictly excluded</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line bg-elevated text-left text-[10px] font-mono font-semibold uppercase tracking-widest text-ink-muted">
                <th className="py-2.5 px-4">Latest Status</th>
                <th className="py-2.5 px-3 text-right">Breaches</th>
                <th className="py-2.5 px-3 text-right">Impacted Dexters</th>
                <th className="py-2.5 px-3 text-right">Share</th>
                <th className="py-2.5 px-3 text-right">Cum %</th>
                <th className="py-2.5 px-4 text-right">Explore</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {statusQuery.isLoading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-ink-muted">Loading...</td>
                </tr>
              ) : (
                pagedStatuses.map((r) => (
                  <tr key={r.latest_status} className="hover:bg-elevated/70 transition-colors">
                    <td className="py-2.5 px-4 font-mono text-xs font-semibold text-ink-primary">{r.latest_status}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs font-bold text-ink-primary tabular-nums">{fmtNum(r.breach_count)}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs text-ink-muted tabular-nums">{fmtNum(r.distinct_dcs)}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs text-ink-muted tabular-nums">{fmtPct(r.share_pct, 2)}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs text-ink-muted tabular-nums">{r.cumPct.toFixed(1)}%</td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onDrillToHubs(r.latest_status)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-signal hover:underline"
                      >
                        Profiles <ArrowRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          page={page}
          pageSize={pageSize}
          totalItems={paretoRows.length}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          pageSizes={[10, 20, 50]}
          label="statuses"
        />
      </div>
    </motion.div>
  );
}
