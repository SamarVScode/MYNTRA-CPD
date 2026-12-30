import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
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
import { fmtNum, fmtPct, fmtShortDate, prettyStatus, STATUS_COLORS } from '../utils/format.js';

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

  // Pivot long status-trend rows into wide format for Recharts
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
    <div className="space-y-4">
      <div className="card p-4">
        <h2 className="text-sm font-semibold text-slate-900 mb-0.5">Status Trend Over Time</h2>
        <p className="text-xs text-slate-500 mb-3">
          {filters.statuses.length > 0
            ? 'Showing selected Latest Status categories'
            : 'Automatically showing top 6 statuses (filter above to inspect specific ones)'}
        </p>
        {chartData.length <= 1 ? (
          <div className="h-52 flex items-center justify-center text-sm text-slate-400">
            Select a 7D / 30D / 45D date range to view multi-day status trends.
          </div>
        ) : (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v) => fmtNum(v)} />
                <Tooltip
                  formatter={(v, name) => [fmtNum(v), prettyStatus(name)]}
                  contentStyle={{ borderRadius: 10, borderColor: '#cbd5e1', fontSize: 12 }}
                />
                <Legend formatter={(v) => prettyStatus(v)} wrapperStyle={{ fontSize: 11 }} />
                {seriesKeys.map((key, idx) => (
                  <Line
                    key={key}
                    type="monotone"
                    dataKey={key}
                    stroke={STATUS_COLORS[idx % STATUS_COLORS.length]}
                    strokeWidth={2}
                    dot={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="card overflow-hidden">
        <div className="p-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">All Latest Status Categories</h2>
          <p className="text-xs text-slate-500">
            {rows.length} categories found · Delivered rows are strictly excluded
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-4">Latest Status</th>
                <th className="py-2.5 px-3 text-right">Breaches</th>
                <th className="py-2.5 px-3 text-right">Impacted DCs</th>
                <th className="py-2.5 px-3 text-right">Share</th>
                <th className="py-2.5 px-4 w-48">Distribution</th>
                <th className="py-2.5 px-4 text-right">Drill-down</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {statusQuery.isLoading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-slate-400">
                    Loading statuses...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-slate-400">
                    No breaches in selected range.
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={r.latest_status} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-medium text-slate-900">{r.latest_status}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-slate-900">
                      {fmtNum(r.breach_count)}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-slate-600">
                      {fmtNum(r.distinct_dcs)}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-slate-600">
                      {fmtPct(r.share_pct, 2)}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, Math.max(1, Number(r.share_pct)))}%`,
                            backgroundColor: STATUS_COLORS[idx % STATUS_COLORS.length],
                          }}
                        />
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onDrillToHubs(r.latest_status)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900"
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
    </div>
  );
}
