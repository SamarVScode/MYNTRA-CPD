import React, { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { X, Filter, MapPin, Layers } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from 'recharts';
import { api } from '../api/client.js';
import AnimatedCounter from './AnimatedCounter.jsx';
import ChartTooltip from './ChartTooltip.jsx';
import { fmtNum, fmtPct, fmtShortDate, prettyStatus, STATUS_COLORS } from '../utils/format.js';

/**
 * Slide-over inspection drawer for any hub, Source DC, Area Lead, Cluster Lead, or Zone.
 * Reuses cached /trend and /statuses endpoints (zero new SQL RPCs).
 */
export default function HubDetailDrawer({ item, groupBy, baseFilters, onClose, onApplyFilter }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    if (item) document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  const drawerFilters = item
    ? {
        ...baseFilters,
        zones: groupBy === 'zone' ? [item.group_key] : baseFilters.zones,
        mensa_cls: groupBy === 'mensa_cl' ? [item.group_key] : baseFilters.mensa_cls,
        mensa_als: groupBy === 'mensa_al' ? [item.group_key] : baseFilters.mensa_als,
        source_dcs: groupBy === 'source_dc' ? [item.group_key] : baseFilters.source_dcs,
        dc_codes: groupBy === 'dc_code' ? [item.group_key] : baseFilters.dc_codes,
      }
    : null;

  const trendQuery = useQuery({
    queryKey: ['drawer-trend', drawerFilters],
    queryFn: () => api.trend(drawerFilters),
    enabled: Boolean(drawerFilters?.start_date && drawerFilters?.end_date),
  });

  const statusQuery = useQuery({
    queryKey: ['drawer-statuses', drawerFilters],
    queryFn: () => api.statuses(drawerFilters),
    enabled: Boolean(drawerFilters?.start_date && drawerFilters?.end_date),
  });

  const trendData = (trendQuery.data || []).map((d) => ({
    ...d,
    label: fmtShortDate(d.report_date),
  }));
  const statuses = statusQuery.data || [];

  const handleApply = () => {
    if (!item) return;
    const patch = {};
    if (groupBy === 'zone') patch.zones = [item.group_key];
    if (groupBy === 'mensa_cl') patch.mensa_cls = [item.group_key];
    if (groupBy === 'mensa_al') patch.mensa_als = [item.group_key];
    if (groupBy === 'source_dc') patch.source_dcs = [item.group_key];
    if (groupBy === 'dc_code') patch.dc_codes = [item.group_key];
    onApplyFilter(patch);
    onClose();
  };

  return (
    <AnimatePresence>
      {item && (
        <>
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-slate-950/35 backdrop-blur-[2px]"
          />
          <motion.aside
            key="drawer"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-md bg-surface border-l border-line shadow-float flex flex-col"
          >
            {/* Header */}
            <div className="p-5 border-b border-line flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 text-[10px] font-mono font-semibold uppercase tracking-widest text-signal mb-1">
                  <MapPin className="w-3 h-3" />
                  {groupBy.replace('_', ' ')} Telemetry
                </div>
                <h2 className="font-display text-xl font-bold text-ink-primary truncate">
                  {item.group_key}
                </h2>
                <p className="text-xs text-ink-muted mt-0.5 truncate">
                  {[item.zone, item.mensa_cl, item.mensa_al, item.source_dc]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-elevated"
                aria-label="Close detail drawer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Highlight stat */}
              <div className="p-4 rounded-xl bg-elevated border border-line flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                    Total Breaches
                  </div>
                  <div className="font-display text-3xl font-bold text-ink-primary mt-0.5">
                    <AnimatedCounter value={item.breach_count} />
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                    Share
                  </div>
                  <div className="font-mono text-lg font-semibold text-signal mt-0.5">
                    {fmtPct(item.share_pct, 2)}
                  </div>
                </div>
              </div>

              {/* Trend sparkline */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-2">
                  Daily Trend
                </h3>
                {trendQuery.isLoading ? (
                  <div className="h-36 rounded-xl bg-elevated animate-pulse" />
                ) : trendData.length === 0 ? (
                  <div className="h-24 rounded-xl bg-elevated flex items-center justify-center text-xs text-ink-muted">
                    No trend data
                  </div>
                ) : (
                  <div className="h-36 rounded-xl border border-line p-2 bg-surface">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={trendData} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
                        <defs>
                          <linearGradient id="drawerGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#e11d48" stopOpacity={0.28} />
                            <stop offset="95%" stopColor="#e11d48" stopOpacity={0.0} />
                          </linearGradient>
                        </defs>
                        <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#667085' }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 10, fill: '#667085' }} axisLine={false} tickLine={false} />
                        <Tooltip content={<ChartTooltip />} />
                        <Area
                          type="monotone"
                          dataKey="total_breaches"
                          name="Breaches"
                          stroke="#e11d48"
                          strokeWidth={2}
                          fill="url(#drawerGrad)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {/* Status breakdown */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-2.5 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" />
                  Latest Status Breakdown ({statuses.length})
                </h3>
                {statusQuery.isLoading ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-8 rounded-lg bg-elevated animate-pulse" />
                    ))}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {statuses.map((s, idx) => (
                      <div key={s.latest_status}>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-ink-secondary font-medium truncate pr-2">
                            {prettyStatus(s.latest_status)}
                          </span>
                          <span className="font-mono tabular-nums text-ink-primary shrink-0">
                            <strong>{fmtNum(s.breach_count)}</strong>{' '}
                            <span className="text-ink-muted text-[11px]">({fmtPct(s.share_pct)})</span>
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-elevated overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.min(100, Math.max(2, Number(s.share_pct)))}%` }}
                            transition={{ duration: 0.6, delay: idx * 0.03 }}
                            className="h-full rounded-full"
                            style={{ backgroundColor: STATUS_COLORS[idx % STATUS_COLORS.length] }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-line bg-elevated flex items-center gap-2">
              <button
                type="button"
                onClick={handleApply}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white transition-colors"
                style={{ backgroundColor: 'var(--accent-signal)' }}
              >
                <Filter className="w-3.5 h-3.5" />
                Filter entire dashboard to {item.group_key}
              </button>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
