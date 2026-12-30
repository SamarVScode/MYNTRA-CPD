import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Search, Download, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { api } from '../api/client.js';
import ChartTooltip from '../components/ChartTooltip.jsx';
import HubDetailDrawer from '../components/HubDetailDrawer.jsx';
import { downloadCsv, fmtCompact, fmtNum, fmtPct, prettyStatus, ZONE_COLORS } from '../utils/format.js';

const GROUP_OPTIONS = [
  { id: 'dc_code', label: 'DC Code' },
  { id: 'source_dc', label: 'Source DC' },
  { id: 'mensa_al', label: 'Area Lead' },
  { id: 'mensa_cl', label: 'Cluster Lead' },
  { id: 'zone', label: 'Zone' },
];

export default function HubExplorer({ filters, onApplyFilter }) {
  const [groupBy, setGroupBy] = useState('dc_code');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(0);
  const [selectedItem, setSelectedItem] = useState(null);
  const pageSize = 50;

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(0);
    }, 280);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    setPage(0);
  }, [filters, groupBy, sortDir]);

  const queryParams = {
    ...filters,
    group_by: groupBy,
    search,
    sort_dir: sortDir,
    limit: pageSize,
    offset: page * pageSize,
  };

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['hubs', queryParams],
    queryFn: () => api.hubs(queryParams),
    enabled: Boolean(filters.start_date && filters.end_date),
    placeholderData: (prev) => prev,
  });

  const rows = data?.rows || [];
  const totalGroups = data?.total_groups || 0;
  const totalBreaches = data?.total_breaches || 0;
  const totalPages = Math.max(1, Math.ceil(totalGroups / pageSize));
  const maxOnPage = rows.reduce((m, r) => Math.max(m, Number(r.breach_count || 0)), 1);

  const handleExport = async () => {
    const full = await api.hubs({
      ...filters,
      group_by: groupBy,
      search,
      sort_dir: sortDir,
      limit: 500,
      offset: 0,
    });
    const headers = [
      groupBy,
      'source_dc',
      'mensa_al',
      'mensa_cl',
      'zone',
      'dc_count',
      'days_reported',
      'breach_count',
      'share_pct',
      'is_mapped',
    ];
    const csvRows = (full.rows || []).map((r) => [
      r.group_key,
      r.source_dc || '',
      r.mensa_al || '',
      r.mensa_cl || '',
      r.zone || '',
      r.dc_count,
      r.days_reported,
      r.breach_count,
      r.share_pct,
      r.is_mapped ? 'YES' : 'UNMAPPED',
    ]);
    downloadCsv(`cpd_breaches_${groupBy}_${filters.start_date}_to_${filters.end_date}.csv`, headers, csvRows);
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        className="panel overflow-hidden"
      >
        {/* Toolbar */}
        <div className="p-4 border-b border-line flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-mono font-semibold uppercase tracking-widest text-ink-muted">
              Group By
            </span>
            <div className="inline-flex flex-wrap rounded-lg border border-line bg-elevated p-0.5">
              {GROUP_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setGroupBy(opt.id)}
                  className={`relative px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                    groupBy === opt.id ? 'text-white' : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  {groupBy === opt.id && (
                    <motion.span
                      layoutId="hubGroupPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-md"
                      style={{ backgroundColor: 'var(--accent-signal)' }}
                    />
                  )}
                  <span className="relative z-10">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-ink-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search hub or lead..."
                className="pl-8 pr-3 py-1.5 text-xs border border-line rounded-lg bg-elevated text-ink-primary placeholder:text-ink-muted w-48 sm:w-56 focus:outline-none focus:ring-2 focus:ring-signal/40"
              />
            </div>
            <button
              type="button"
              onClick={handleExport}
              disabled={rows.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-line rounded-lg bg-elevated text-ink-secondary hover:text-ink-primary disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
          </div>
        </div>

        {/* Dynamic Top-12 Bar Graph for selected hierarchy level */}
        {rows.length > 0 && (
          <div className="p-4 border-b border-line">
            <div className="flex items-center justify-between mb-2">
              <span className="font-display text-xs font-bold uppercase tracking-wider text-ink-secondary">
                Top {Math.min(12, rows.length)} by {GROUP_OPTIONS.find((g) => g.id === groupBy)?.label}
              </span>
              <span className="font-mono text-[10px] text-ink-muted">Click a bar to open detail drawer</span>
            </div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={rows.slice(0, 12)} margin={{ top: 6, right: 12, left: -10, bottom: 26 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" vertical={false} />
                  <XAxis
                    dataKey="group_key"
                    angle={-22}
                    textAnchor="end"
                    interval={0}
                    height={54}
                    tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} tickFormatter={fmtCompact} />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar
                    dataKey="breach_count"
                    name="Breaches"
                    radius={[5, 5, 0, 0]}
                    barSize={28}
                    className="cursor-pointer"
                    animationDuration={700}
                    onClick={(d) => d?.payload && setSelectedItem(d.payload)}
                  >
                    {rows.slice(0, 12).map((entry) => (
                      <Cell key={entry.group_key} fill={ZONE_COLORS[entry.zone] || 'var(--accent-signal)'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Summary strip */}
        <div className="px-4 py-2 bg-elevated border-b border-line flex items-center justify-between text-[11px] font-mono text-ink-muted">
          <span>
            <strong className="text-ink-primary">{fmtNum(totalGroups)}</strong> rows ·{' '}
            <strong className="text-ink-primary">{fmtNum(totalBreaches)}</strong> total breaches · click any row for detail drawer
          </span>
          {isFetching && <span className="text-signal">Syncing...</span>}
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-[10px] font-mono font-semibold uppercase tracking-widest text-ink-muted bg-elevated/60">
                <th className="py-2.5 px-4">{GROUP_OPTIONS.find((g) => g.id === groupBy)?.label}</th>
                {groupBy === 'dc_code' && <th className="py-2.5 px-3">Source DC</th>}
                {(groupBy === 'dc_code' || groupBy === 'source_dc') && <th className="py-2.5 px-3">Area Lead</th>}
                {(groupBy === 'dc_code' || groupBy === 'source_dc' || groupBy === 'mensa_al') && (
                  <th className="py-2.5 px-3">Cluster Lead</th>
                )}
                <th className="py-2.5 px-3">Zone</th>
                {groupBy !== 'dc_code' && <th className="py-2.5 px-3 text-right">DCs</th>}
                <th className="py-2.5 px-3 text-right">Days</th>
                <th className="py-2.5 px-3 text-right w-44">
                  <button
                    type="button"
                    onClick={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
                    className="inline-flex items-center gap-1 hover:text-ink-primary"
                  >
                    Breaches
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3 text-right">Share</th>
                <th className="py-2.5 px-4">Top Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {isLoading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-sm text-ink-muted">
                    Loading telemetry...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-sm text-ink-muted">
                    No matching hubs for active filters.
                  </td>
                </tr>
              ) : (
                rows.map((r) => {
                  const magPct = Math.max(3, (Number(r.breach_count) / maxOnPage) * 100);
                  return (
                    <tr
                      key={`${r.group_key}-${r.source_dc || ''}`}
                      onClick={() => setSelectedItem(r)}
                      className={`cursor-pointer transition-colors hover:bg-elevated/80 ${
                        !r.is_mapped ? 'bg-amber-500/10' : ''
                      }`}
                    >
                      <td className="py-2.5 px-4 font-mono text-xs font-semibold text-ink-primary whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          {r.group_key}
                          {!r.is_mapped && (
                            <span className="px-1.5 py-0.5 text-[9px] font-bold rounded bg-amber-500/20 text-amber-700 dark:text-amber-300">
                              UNMAPPED
                            </span>
                          )}
                        </span>
                      </td>
                      {groupBy === 'dc_code' && (
                        <td className="py-2.5 px-3 font-mono text-xs text-ink-secondary whitespace-nowrap">
                          {r.source_dc}
                        </td>
                      )}
                      {(groupBy === 'dc_code' || groupBy === 'source_dc') && (
                        <td className="py-2.5 px-3 text-xs text-ink-secondary whitespace-nowrap">
                          {r.mensa_al}
                        </td>
                      )}
                      {(groupBy === 'dc_code' || groupBy === 'source_dc' || groupBy === 'mensa_al') && (
                        <td className="py-2.5 px-3 text-xs text-ink-muted whitespace-nowrap">
                          {r.mensa_cl}
                        </td>
                      )}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-xs text-ink-secondary">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: ZONE_COLORS[r.zone] || '#64748b' }}
                          />
                          {r.zone}
                        </span>
                      </td>
                      {groupBy !== 'dc_code' && (
                        <td className="py-2.5 px-3 text-right font-mono text-xs text-ink-muted tabular-nums">
                          {fmtNum(r.dc_count)}
                        </td>
                      )}
                      <td className="py-2.5 px-3 text-right font-mono text-xs text-ink-muted tabular-nums">
                        {fmtNum(r.days_reported)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <div className="w-16 h-1.5 rounded-full bg-elevated overflow-hidden hidden sm:block">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${magPct}%`,
                                backgroundColor: ZONE_COLORS[r.zone] || 'var(--accent-signal)',
                              }}
                            />
                          </div>
                          <span className="font-mono text-xs font-bold text-ink-primary tabular-nums min-w-[38px]">
                            {fmtNum(r.breach_count)}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs text-ink-muted tabular-nums">
                        {fmtPct(r.share_pct, 2)}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-ink-secondary max-w-[210px] truncate">
                        {prettyStatus(r.top_status_sample)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-line flex items-center justify-between text-xs font-mono text-ink-muted">
            <span>
              Page {page + 1} / {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-line bg-elevated text-ink-secondary hover:text-ink-primary disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-line bg-elevated text-ink-secondary hover:text-ink-primary disabled:opacity-40"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </motion.div>

      <HubDetailDrawer
        item={selectedItem}
        groupBy={groupBy}
        baseFilters={filters}
        onClose={() => setSelectedItem(null)}
        onApplyFilter={onApplyFilter}
      />
    </>
  );
}
