import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Search, Download, ArrowUpDown, ExternalLink } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LabelList,
} from 'recharts';
import { api } from '../api/client.js';
import ChartTooltip from '../components/ChartTooltip.jsx';
import Pagination from '../components/Pagination.jsx';
import { downloadCsv, fmtCompact, fmtNum, fmtPct, prettyStatus, ZONE_COLORS } from '../utils/format.js';

const GROUP_OPTIONS = [
  { id: 'zone', label: 'Region' },
  { id: 'mensa_cl', label: 'Cluster Lead (CL)' },
  { id: 'mensa_al', label: 'Area Lead (AL)' },
  { id: 'source_dc', label: 'Source DC' },
  { id: 'dc_code', label: 'Dexter (DC)' },
];

export default function HubExplorer({ filters, onNavigateProfile }) {
  const [groupBy, setGroupBy] = useState('zone');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);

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
  const maxOnPage = rows.reduce((m, r) => Math.max(m, Number(r.breach_count || 0)), 1);
  const topChartRows = rows.slice(0, 12);

  const handleExport = async () => {
    const full = await api.hubs({
      ...filters,
      group_by: groupBy,
      search,
      sort_dir: sortDir,
      limit: 500,
      offset: 0,
    });
    downloadCsv(
      `cpd_breaches_${groupBy}_${filters.start_date}_to_${filters.end_date}.csv`,
      [groupBy, 'source_dc', 'mensa_al', 'mensa_cl', 'zone', 'dc_count', 'days_reported', 'breach_count', 'share_pct'],
      (full.rows || []).map((r) => [
        r.group_key,
        r.source_dc || '',
        r.mensa_al || '',
        r.mensa_cl || '',
        r.zone || '',
        r.dc_count,
        r.days_reported,
        r.breach_count,
        r.share_pct,
      ])
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-4"
    >
      {/* Hierarchy Level Selector */}
      <div className="panel p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-mono font-semibold uppercase tracking-widest text-ink-muted mr-1">
            Hierarchy:
          </span>
          <div className="inline-flex flex-wrap items-center rounded-lg border border-line bg-elevated p-0.5">
            {GROUP_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setGroupBy(opt.id)}
                className={`relative px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  groupBy === opt.id ? 'text-white' : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                {groupBy === opt.id && (
                  <motion.span
                    layoutId="hubGroupPill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-md bg-signal"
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
              placeholder="Search name or code..."
              className="pl-8 pr-3 py-1.5 text-xs border border-line rounded-lg bg-elevated text-ink-primary placeholder:text-ink-muted w-48 sm:w-56 focus:outline-none focus:ring-2 focus:ring-signal/40"
            />
          </div>
          <button
            type="button"
            onClick={handleExport}
            disabled={rows.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-line rounded-lg bg-elevated text-ink-secondary hover:text-ink-primary disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
        </div>
      </div>

      {/* Label-Safe Horizontal Bar Graph */}
      {topChartRows.length > 0 && (
        <div className="panel p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="font-display text-base font-bold text-ink-primary">
                Top {topChartRows.length} — {GROUP_OPTIONS.find((g) => g.id === groupBy)?.label}
              </h2>
              <p className="text-xs text-ink-muted">Click any bar to open that individual profile page</p>
            </div>
            <span className="font-mono text-xs text-ink-muted">
              Total: <strong className="text-ink-primary">{fmtNum(totalBreaches)}</strong>
            </span>
          </div>
          <div style={{ height: Math.max(190, topChartRows.length * 32 + 28) }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topChartRows} layout="vertical" margin={{ top: 4, right: 64, left: 10, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} tickFormatter={fmtCompact} />
                <YAxis
                  type="category"
                  dataKey="group_key"
                  width={150}
                  tick={{ fontSize: 11.5, fill: 'var(--text-primary)', fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ChartTooltip />} wrapperStyle={{ zIndex: 40 }} />
                <Bar
                  dataKey="breach_count"
                  name="Breaches"
                  radius={[0, 6, 6, 0]}
                  barSize={21}
                  className="cursor-pointer"
                  onClick={(d) => d?.group_key && onNavigateProfile(groupBy, d.group_key)}
                >
                  {topChartRows.map((entry) => (
                    <Cell key={entry.group_key} fill={ZONE_COLORS[entry.zone] || 'var(--accent-signal)'} />
                  ))}
                  <LabelList
                    dataKey="breach_count"
                    position="right"
                    formatter={(v) => fmtNum(v)}
                    style={{ fontSize: 11, fontWeight: 600, fill: 'var(--text-secondary)', fontFamily: 'JetBrains Mono' }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Full Directory Table */}
      <div className="panel overflow-hidden">
        <div className="px-4 py-2 bg-elevated/70 border-b border-line flex items-center justify-between text-[11px] font-mono text-ink-muted">
          <span>
            Showing <strong className="text-ink-primary">{fmtNum(totalGroups)}</strong> profiles · click any row to open full profile page
          </span>
          {isFetching && <span className="text-signal">Updating...</span>}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line bg-elevated text-left text-[10px] font-mono font-semibold uppercase tracking-widest text-ink-muted">
                <th className="py-2.5 px-4">{GROUP_OPTIONS.find((g) => g.id === groupBy)?.label}</th>
                {groupBy === 'dc_code' && <th className="py-2.5 px-3">Source DC</th>}
                {['dc_code', 'source_dc'].includes(groupBy) && <th className="py-2.5 px-3">Area Lead</th>}
                {['dc_code', 'source_dc', 'mensa_al'].includes(groupBy) && <th className="py-2.5 px-3">Cluster Lead</th>}
                <th className="py-2.5 px-3">Region</th>
                {groupBy !== 'dc_code' && <th className="py-2.5 px-3 text-right">Dexters</th>}
                <th className="py-2.5 px-3 text-right">Days</th>
                <th className="py-2.5 px-3 text-right w-44">
                  <button
                    type="button"
                    onClick={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
                    className="inline-flex items-center gap-1 hover:text-ink-primary"
                  >
                    Breaches <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3 text-right">Share</th>
                <th className="py-2.5 px-4">Top Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {isLoading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-sm text-ink-muted">Loading profiles...</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-sm text-ink-muted">No matches.</td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr
                    key={`${r.group_key}-${r.source_dc || ''}`}
                    onClick={() => onNavigateProfile(groupBy, r.group_key)}
                    className={`cursor-pointer hover:bg-elevated/80 transition-colors ${!r.is_mapped ? 'bg-amber-500/10' : ''}`}
                  >
                    <td className="py-2.5 px-4 font-mono text-xs font-semibold text-signal hover:underline whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        {r.group_key}
                        <ExternalLink className="w-3 h-3 opacity-50" />
                        {!r.is_mapped && (
                          <span className="px-1.5 py-0.5 text-[9px] font-bold rounded bg-amber-500/20 text-amber-700 dark:text-amber-300">
                            UNMAPPED
                          </span>
                        )}
                      </span>
                    </td>
                    {groupBy === 'dc_code' && (
                      <td className="py-2.5 px-3 font-mono text-xs text-ink-secondary whitespace-nowrap">{r.source_dc}</td>
                    )}
                    {['dc_code', 'source_dc'].includes(groupBy) && (
                      <td className="py-2.5 px-3 text-xs text-ink-secondary whitespace-nowrap">{r.mensa_al}</td>
                    )}
                    {['dc_code', 'source_dc', 'mensa_al'].includes(groupBy) && (
                      <td className="py-2.5 px-3 text-xs text-ink-muted whitespace-nowrap">{r.mensa_cl}</td>
                    )}
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-xs text-ink-secondary">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: ZONE_COLORS[r.zone] || '#64748b' }} />
                        {r.zone}
                      </span>
                    </td>
                    {groupBy !== 'dc_code' && (
                      <td className="py-2.5 px-3 text-right font-mono text-xs text-ink-muted tabular-nums">{fmtNum(r.dc_count)}</td>
                    )}
                    <td className="py-2.5 px-3 text-right font-mono text-xs text-ink-muted tabular-nums">{fmtNum(r.days_reported)}</td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div className="w-16 h-1.5 rounded-full bg-elevated overflow-hidden hidden sm:block">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.max(3, (Number(r.breach_count) / maxOnPage) * 100)}%`,
                              backgroundColor: ZONE_COLORS[r.zone] || 'var(--accent-signal)',
                            }}
                          />
                        </div>
                        <span className="font-mono text-xs font-bold text-ink-primary tabular-nums min-w-[38px]">
                          {fmtNum(r.breach_count)}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs text-ink-muted tabular-nums">{fmtPct(r.share_pct, 2)}</td>
                    <td className="py-2.5 px-4 text-xs text-ink-secondary max-w-[200px] truncate">{prettyStatus(r.top_status_sample)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={page}
          pageSize={pageSize}
          totalItems={totalGroups}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          label="profiles"
        />
      </div>
    </motion.div>
  );
}
