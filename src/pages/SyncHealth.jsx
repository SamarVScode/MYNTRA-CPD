import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ExternalLink, CheckCircle2, AlertTriangle, Clock } from 'lucide-react';
import { api } from '../api/client.js';
import Pagination from '../components/Pagination.jsx';
import { fmtDateTime, fmtFullDate, fmtNum } from '../utils/format.js';

function StatusPill({ status }) {
  if (status === 'success') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
        <CheckCircle2 className="w-3 h-3" /> success
      </span>
    );
  }
  if (status === 'missing_email') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300">
        <Clock className="w-3 h-3" /> missing
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-rose-500/15 text-rose-700 dark:text-rose-300">
      <AlertTriangle className="w-3 h-3" /> {status}
    </span>
  );
}

/**
 * Pure read-only Data Status page (no uploads, no admin keys, no triggers).
 */
export default function SyncHealth({ meta, filters }) {
  const recentRuns = meta?.recent_runs || [];
  const [runsPage, setRunsPage] = useState(0);
  const [runsPageSize, setRunsPageSize] = useState(10);
  const pagedRuns = recentRuns.slice(runsPage * runsPageSize, (runsPage + 1) * runsPageSize);

  const unmappedQuery = useQuery({
    queryKey: ['unmapped', filters.start_date, filters.end_date],
    queryFn: () => api.unmapped({ start_date: filters.start_date, end_date: filters.end_date }),
    enabled: Boolean(filters.start_date && filters.end_date),
  });

  const unmapped = unmappedQuery.data || [];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28 }}
      className="space-y-4"
    >
      {/* Sync Health Timeline Strip */}
      {recentRuns.length > 0 && (
        <div className="panel p-4">
          <div className="flex items-center justify-between mb-2.5">
            <span className="font-display text-sm font-bold text-ink-primary">
              Pipeline Sync Timeline
            </span>
            <span className="font-mono text-[10px] uppercase tracking-widest text-ink-muted">
              Last {recentRuns.length} syncs (newest left)
            </span>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {recentRuns.map((run) => (
              <div
                key={run.id}
                title={`${fmtFullDate(run.report_date)} · ${run.status} · ${fmtNum(run.total_breaches)} breaches`}
                className="flex-1 min-w-[16px] h-7 rounded-md transition-transform hover:scale-y-110"
                style={{
                  backgroundColor:
                    run.status === 'success'
                      ? 'var(--status-ok)'
                      : run.status === 'missing_email'
                      ? 'var(--status-warn)'
                      : 'var(--status-danger)',
                  opacity: run.status === 'success' ? 0.85 : 0.95,
                }}
              />
            ))}
          </div>
        </div>
      )}

      {/* Unmapped DCs QA table */}
      <div className="panel overflow-hidden">
        <div className="p-4 border-b border-line flex items-center justify-between">
          <div>
            <h2 className="font-display text-sm font-bold text-ink-primary">
              Unmapped DCs (Selected Range)
            </h2>
            <p className="text-[11px] text-ink-muted">
              DCs appearing in daily reports that are not yet mapped in <code>dc_mapping</code>
            </p>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold ${
              unmapped.length === 0
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
            }`}
          >
            {unmapped.length === 0 ? 'All mapped' : `${unmapped.length} unmapped`}
          </span>
        </div>
        {unmapped.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-[10px] font-mono font-semibold uppercase tracking-widest text-ink-muted bg-elevated/60">
                  <th className="py-2.5 px-4">Sheet Region</th>
                  <th className="py-2.5 px-3">DC Code</th>
                  <th className="py-2.5 px-3">Source DC</th>
                  <th className="py-2.5 px-3 text-right">Breaches</th>
                  <th className="py-2.5 px-4">Last Seen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {unmapped.map((u) => (
                  <tr key={`${u.sheet_region}-${u.dc_code}-${u.source_dc}`}>
                    <td className="py-2.5 px-4 text-xs text-ink-secondary">{u.sheet_region}</td>
                    <td className="py-2.5 px-3 font-mono text-xs font-semibold text-amber-700 dark:text-amber-300">
                      {u.dc_code}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-ink-muted">{u.source_dc}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs font-bold tabular-nums">
                      {fmtNum(u.breach_count)}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-ink-muted">{fmtFullDate(u.last_seen_date)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recent runs table (read-only) */}
      <div className="panel overflow-hidden">
        <div className="p-4 border-b border-line">
          <h2 className="font-display text-sm font-bold text-ink-primary">Data Freshness Log</h2>
          <p className="text-[11px] text-ink-muted">
            Last 20 automated updates — click Source Sheet link to view raw AWBs
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-[10px] font-mono font-semibold uppercase tracking-widest text-ink-muted bg-elevated/60">
                <th className="py-2.5 px-4">Report Date</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Raw Rows</th>
                <th className="py-2.5 px-3 text-right">Excl. Deliv.</th>
                <th className="py-2.5 px-3 text-right">Breaches</th>
                <th className="py-2.5 px-3 text-right">DB Rows</th>
                <th className="py-2.5 px-3 text-right">Unmapped</th>
                <th className="py-2.5 px-3">Processed</th>
                <th className="py-2.5 px-4">Source Sheet</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {recentRuns.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-sm text-ink-muted">
                    No data snapshots logged yet.
                  </td>
                </tr>
              ) : (
                pagedRuns.map((run) => (
                  <tr key={run.id} className="hover:bg-elevated/70 transition-colors">
                    <td className="py-2.5 px-4 font-mono text-xs font-medium whitespace-nowrap">
                      {fmtFullDate(run.report_date)}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <StatusPill status={run.status} />
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs text-ink-muted tabular-nums">
                      {fmtNum(run.raw_rows_read)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs text-ink-muted tabular-nums">
                      {fmtNum(run.excluded_delivered_count)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs font-bold text-ink-primary tabular-nums">
                      {fmtNum(run.total_breaches)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs text-ink-muted tabular-nums">
                      {fmtNum(run.aggregated_rows_saved)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">
                      <span className={run.unmapped_dcs_count > 0 ? 'text-amber-600 font-bold' : 'text-ink-muted'}>
                        {fmtNum(run.unmapped_dcs_count)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-ink-muted whitespace-nowrap">
                      {fmtDateTime(run.processed_at)}
                    </td>
                    <td className="py-2.5 px-4 text-xs max-w-[220px] truncate">
                      {run.sheet_id ? (
                        <a
                          href={`https://docs.google.com/spreadsheets/d/${run.sheet_id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-signal font-medium hover:underline"
                        >
                          Open sheet <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-ink-muted font-mono text-[11px]">
                          {run.error_message || '—'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          page={runsPage}
          pageSize={runsPageSize}
          totalItems={recentRuns.length}
          onPageChange={setRunsPage}
          onPageSizeChange={setRunsPageSize}
          pageSizes={[10, 20]}
          label="syncs"
        />
      </div>
    </motion.div>
  );
}
