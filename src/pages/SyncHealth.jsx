import React, { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Clock,
  UploadCloud,
  FileSpreadsheet,
  KeyRound,
  Loader2,
  Zap,
} from 'lucide-react';
import { api } from '../api/client.js';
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

function FastExcelUploadCard({ maxDate }) {
  const queryClient = useQueryClient();
  const fileRef = useRef(null);
  const [file, setFile] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [reportDate, setReportDate] = useState(maxDate || new Date().toISOString().slice(0, 10));
  const [adminKey, setAdminKey] = useState(() => sessionStorage.getItem('cpd_admin_key') || '');
  const [result, setResult] = useState(null);

  const uploadMutation = useMutation({
    mutationFn: () => api.ingestExcel(file, reportDate, adminKey.trim()),
    onSuccess: (data) => {
      sessionStorage.setItem('cpd_admin_key', adminKey.trim());
      setResult({ ok: true, data });
      setFile(null);
      queryClient.invalidateQueries();
    },
    onError: (err) => {
      setResult({ ok: false, message: err.message });
    },
  });

  const onDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) {
      setFile(f);
      setResult(null);
    }
  };

  return (
    <div className="panel p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-bold text-ink-primary flex items-center gap-2">
            <Zap className="w-4 h-4 text-signal" />
            Direct Excel / ODS Fast Ingest
          </h2>
          <p className="text-xs text-ink-muted">
            Powered by Rust <code>python-calamine</code> on Render — parses ~8.8 MB in ~5s, excludes Delivered, saves atomically to Supabase
          </p>
        </div>
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        onClick={() => fileRef.current?.click()}
        className={`rounded-xl border-2 border-dashed p-5 text-center cursor-pointer transition-all ${
          dragOver
            ? 'border-signal bg-signal-soft'
            : file
            ? 'border-emerald-500/60 bg-emerald-500/5'
            : 'border-line bg-elevated hover:border-ink-muted/60'
        }`}
      >
        <input
          ref={fileRef}
          type="file"
          accept=".xlsx,.xlsm,.xlsb,.xls,.ods"
          className="hidden"
          onChange={(e) => {
            setFile(e.target.files?.[0] || null);
            setResult(null);
          }}
        />
        {file ? (
          <div className="inline-flex items-center gap-2.5 text-sm font-medium text-ink-primary">
            <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
            <span>{file.name}</span>
            <span className="font-mono text-xs text-ink-muted">
              ({(file.size / (1024 * 1024)).toFixed(2)} MB)
            </span>
          </div>
        ) : (
          <div className="space-y-1">
            <UploadCloud className="w-6 h-6 text-ink-muted mx-auto" />
            <p className="text-xs font-medium text-ink-secondary">
              Drop daily <code>.xlsx</code> or <code>.ods</code> file here, or click to browse
            </p>
            <p className="text-[11px] text-ink-muted">Max 50 MB · Only aggregated counts leave memory</p>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-[10px] font-mono font-semibold uppercase tracking-widest text-ink-muted mb-1">
            Report Date
          </label>
          <input
            type="date"
            value={reportDate}
            onChange={(e) => setReportDate(e.target.value)}
            className="px-2.5 py-1.5 text-xs font-mono border border-line rounded-lg bg-elevated text-ink-primary focus:outline-none focus:ring-2 focus:ring-signal/40"
          />
        </div>
        <div>
          <label className="block text-[10px] font-mono font-semibold uppercase tracking-widest text-ink-muted mb-1">
            Admin Key
          </label>
          <div className="relative">
            <KeyRound className="w-3.5 h-3.5 text-ink-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              value={adminKey}
              onChange={(e) => setAdminKey(e.target.value)}
              placeholder="ADMIN_TRIGGER_KEY"
              className="pl-8 pr-3 py-1.5 text-xs font-mono border border-line rounded-lg bg-elevated text-ink-primary w-48 focus:outline-none focus:ring-2 focus:ring-signal/40"
            />
          </div>
        </div>
        <button
          type="button"
          disabled={!file || !adminKey.trim() || !reportDate || uploadMutation.isPending}
          onClick={() => uploadMutation.mutate()}
          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold text-white disabled:opacity-45 transition-opacity"
          style={{ backgroundColor: 'var(--accent-signal)' }}
        >
          {uploadMutation.isPending ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Parsing &amp; Saving...
            </>
          ) : (
            <>
              <UploadCloud className="w-3.5 h-3.5" />
              Parse &amp; Ingest
            </>
          )}
        </button>
      </div>

      {result && (
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className={`px-3.5 py-2.5 rounded-xl text-xs border ${
            result.ok
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-200'
          }`}
        >
          {result.ok ? (
            <div className="space-y-1">
              <div>
                <strong>{fmtFullDate(result.data.report_date)}</strong> ingested in{' '}
                <strong className="font-mono">{(result.data.parse_ms / 1000).toFixed(2)}s</strong> ·{' '}
                <strong className="font-mono">{fmtNum(result.data.db?.total_breaches)}</strong> breaches ·{' '}
                <strong className="font-mono">{fmtNum(result.data.db?.aggregated_rows_saved)}</strong> rows saved ·{' '}
                <strong className="font-mono">{fmtNum(result.data.excluded_delivered_count)}</strong> Delivered excluded
              </div>
              {result.data.by_region && (
                <div className="font-mono text-[11px] opacity-85">
                  East: {fmtNum(result.data.by_region.East)} · North: {fmtNum(result.data.by_region.North)} · West: {fmtNum(result.data.by_region.West)} · South: {fmtNum(result.data.by_region.South)}
                </div>
              )}
            </div>
          ) : (
            result.message
          )}
        </motion.div>
      )}
    </div>
  );
}

export default function SyncHealth({ meta, filters }) {
  const recentRuns = meta?.recent_runs || [];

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
      {/* Timeline Strip */}
      {recentRuns.length > 0 && (
        <div className="panel p-4">
          <div className="flex items-center justify-between mb-2.5">
            <span className="font-display text-sm font-bold text-ink-primary">
              Sync Health Timeline
            </span>
            <span className="font-mono text-[10px] uppercase tracking-widest text-ink-muted">
              Last {recentRuns.length} runs (newest left)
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

      {/* Fast Direct Excel Upload */}
      <FastExcelUploadCard maxDate={meta?.max_date} />

      {/* Unmapped DCs QA table */}
      <div className="panel overflow-hidden">
        <div className="p-4 border-b border-line flex items-center justify-between">
          <div>
            <h2 className="font-display text-sm font-bold text-ink-primary">
              Unmapped DCs (Selected Range)
            </h2>
            <p className="text-[11px] text-ink-muted">
              DCs appearing in reports that are missing from Supabase <code>dc_mapping</code>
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

      {/* Recent runs table */}
      <div className="panel overflow-hidden">
        <div className="p-4 border-b border-line">
          <h2 className="font-display text-sm font-bold text-ink-primary">Recent Ingestion Runs</h2>
          <p className="text-[11px] text-ink-muted">
            Last 20 runs — click Source Sheet link for raw AWB drill-down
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
                <th className="py-2.5 px-4">Source / Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {recentRuns.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-sm text-ink-muted">
                    No runs logged yet. Upload a workbook above or run GAS.
                  </td>
                </tr>
              ) : (
                recentRuns.map((run) => (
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
                          {run.email_subject || run.error_message || '—'}
                        </span>
                      )}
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
