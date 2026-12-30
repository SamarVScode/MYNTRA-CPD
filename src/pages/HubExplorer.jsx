import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, Download, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '../api/client.js';
import { downloadCsv, fmtNum, fmtPct, prettyStatus } from '../utils/format.js';

const GROUP_OPTIONS = [
  { id: 'dc_code', label: 'DC Code' },
  { id: 'source_dc', label: 'Source DC' },
  { id: 'mensa_al', label: 'Area Lead' },
  { id: 'mensa_cl', label: 'Cluster Lead' },
  { id: 'zone', label: 'Zone' },
];

export default function HubExplorer({ filters }) {
  const [groupBy, setGroupBy] = useState('dc_code');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(0);
  const pageSize = 50;

  // Debounce search so 50 users typing don't spam the API
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(0);
    }, 300);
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
    <div className="card overflow-hidden">
      {/* Toolbar */}
      <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500 uppercase tracking-wide">Group by</span>
          <div className="inline-flex flex-wrap rounded-lg border border-slate-300 bg-slate-50 p-0.5">
            {GROUP_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setGroupBy(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                  groupBy === opt.id ? 'bg-blue-700 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search hub or lead..."
              className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white w-48 sm:w-56 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button
            type="button"
            onClick={handleExport}
            disabled={rows.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
        </div>
      </div>

      {/* Summary strip */}
      <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs text-slate-600">
        <span>
          Showing <strong className="text-slate-900 tabular-nums">{fmtNum(totalGroups)}</strong>{' '}
          {GROUP_OPTIONS.find((g) => g.id === groupBy)?.label.toLowerCase()} row(s) · Total:{' '}
          <strong className="text-slate-900 tabular-nums">{fmtNum(totalBreaches)}</strong> breaches
        </span>
        {isFetching && <span className="text-blue-600">Updating...</span>}
      </div>

      {/* Data table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-2.5 px-4">{GROUP_OPTIONS.find((g) => g.id === groupBy)?.label}</th>
              {groupBy === 'dc_code' && <th className="py-2.5 px-3">Source DC</th>}
              {(groupBy === 'dc_code' || groupBy === 'source_dc') && <th className="py-2.5 px-3">Area Lead</th>}
              {(groupBy === 'dc_code' || groupBy === 'source_dc' || groupBy === 'mensa_al') && (
                <th className="py-2.5 px-3">Cluster Lead</th>
              )}
              <th className="py-2.5 px-3">Zone</th>
              {groupBy !== 'dc_code' && <th className="py-2.5 px-3 text-right">DCs</th>}
              <th className="py-2.5 px-3 text-right">Days</th>
              <th className="py-2.5 px-3 text-right">
                <button
                  type="button"
                  onClick={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
                  className="inline-flex items-center gap-1 hover:text-slate-900"
                >
                  Breaches
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="py-2.5 px-3 text-right">Share</th>
              <th className="py-2.5 px-4">Top Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td colSpan={10} className="py-10 text-center text-sm text-slate-400">
                  Loading hubs...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-10 text-center text-sm text-slate-400">
                  No matching hubs for the selected filters.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr
                  key={`${r.group_key}-${r.source_dc || ''}`}
                  className={`hover:bg-slate-50 transition-colors ${!r.is_mapped ? 'bg-amber-50/50' : ''}`}
                >
                  <td className="py-2.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      {r.group_key}
                      {!r.is_mapped && (
                        <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-amber-100 text-amber-800 border border-amber-200">
                          UNMAPPED
                        </span>
                      )}
                    </span>
                  </td>
                  {groupBy === 'dc_code' && (
                    <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">{r.source_dc}</td>
                  )}
                  {(groupBy === 'dc_code' || groupBy === 'source_dc') && (
                    <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">{r.mensa_al}</td>
                  )}
                  {(groupBy === 'dc_code' || groupBy === 'source_dc' || groupBy === 'mensa_al') && (
                    <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">{r.mensa_cl}</td>
                  )}
                  <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">{r.zone}</td>
                  {groupBy !== 'dc_code' && (
                    <td className="py-2.5 px-3 text-right tabular-nums text-slate-600">
                      {fmtNum(r.dc_count)}
                    </td>
                  )}
                  <td className="py-2.5 px-3 text-right tabular-nums text-slate-600">
                    {fmtNum(r.days_reported)}
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-slate-900">
                    {fmtNum(r.breach_count)}
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums text-slate-600">
                    {fmtPct(r.share_pct, 2)}
                  </td>
                  <td className="py-2.5 px-4 text-xs text-slate-600 max-w-[220px] truncate">
                    {prettyStatus(r.top_status_sample)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span>
            Page {page + 1} of {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={page + 1 >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
