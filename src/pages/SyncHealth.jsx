import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, CheckCircle2, AlertTriangle, Clock, Play, Loader2, KeyRound } from 'lucide-react';
import { api } from '../api/client.js';
import { fmtDateTime, fmtFullDate, fmtNum, subtractDays } from '../utils/format.js';

function StatusPill({ status }) {
  if (status === 'success') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
        <CheckCircle2 className="w-3 h-3" /> success
      </span>
    );
  }
  if (status === 'missing_email') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
        <Clock className="w-3 h-3" /> missing email
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200">
      <AlertTriangle className="w-3 h-3" /> {status}
    </span>
  );
}

function ManualIngestionCard({ maxDate }) {
  const queryClient = useQueryClient();
  const defaultDate = maxDate || new Date().toISOString().slice(0, 10);
  const [mode, setMode] = useState('date');
  const [targetDate, setTargetDate] = useState(defaultDate);
  const [startDate, setStartDate] = useState(subtractDays(defaultDate, 6));
  const [endDate, setEndDate] = useState(defaultDate);
  const [force, setForce] = useState(true);
  const [adminKey, setAdminKey] = useState(() => sessionStorage.getItem('cpd_admin_key') || '');
  const [result, setResult] = useState(null);

  const mutation = useMutation({
    mutationFn: () => {
      const payload =
        mode === 'backfill'
          ? { action: 'backfill', start_date: startDate, end_date: endDate, force: false }
          : { action: 'date', date: targetDate, force };
      return api.triggerIngest(payload, adminKey.trim());
    },
    onSuccess: (data) => {
      sessionStorage.setItem('cpd_admin_key', adminKey.trim());
      setResult({ ok: true, data });
      if (data.status === 'success') {
        queryClient.invalidateQueries();
      } else {
        queryClient.invalidateQueries({ queryKey: ['meta'] });
      }
    },
    onError: (err) => {
      setResult({ ok: false, message: err.message });
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setResult(null);
    mutation.mutate();
  };

  return (
    <div className="card p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Manual Ingestion Trigger</h2>
          <p className="text-xs text-slate-500">
            Calls Render API → GAS Web App to pull Gmail, aggregate (excluding Delivered), and update Supabase
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-slate-300 bg-slate-50 p-0.5">
          {[
            { id: 'date', label: 'Single Date' },
            { id: 'backfill', label: 'Backfill Range' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setMode(opt.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                mode === opt.id ? 'bg-blue-700 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3">
        {mode === 'date' ? (
          <>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1 uppercase tracking-wide">
                Report Date
              </label>
              <input
                type="date"
                required
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 pb-2 cursor-pointer">
              <input
                type="checkbox"
                checked={force}
                onChange={(e) => setForce(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              Force re-run (replace existing)
            </label>
          </>
        ) : (
          <>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1 uppercase tracking-wide">
                Start Date
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1 uppercase tracking-wide">
                End Date
              </label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </>
        )}

        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1 uppercase tracking-wide">
            Admin Key
          </label>
          <div className="relative">
            <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              required
              value={adminKey}
              onChange={(e) => setAdminKey(e.target.value)}
              placeholder="ADMIN_TRIGGER_KEY"
              className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white w-44 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={mutation.isPending || !adminKey.trim()}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium disabled:opacity-50"
        >
          {mutation.isPending ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Running...
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5" />
              {mode === 'backfill' ? 'Queue Backfill' : 'Run Ingestion'}
            </>
          )}
        </button>
      </form>

      {result && (
        <div
          className={`px-3 py-2 rounded-lg text-xs border ${
            result.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {result.ok ? (
            result.data.status === 'queued' ? (
              <span>
                Queued <strong>{result.data.queued_days}</strong> day(s) ({result.data.start_date} →{' '}
                {result.data.end_date}). {result.data.message}
              </span>
            ) : result.data.status === 'skipped' ? (
              <span>
                Skipped <strong>{result.data.report_date}</strong> — already ingested (enable "Force re-run" to replace).
              </span>
            ) : (
              <span>
                Ingested <strong>{result.data.report_date}</strong> in {result.data.elapsed_sec}s ·{' '}
                <strong>{fmtNum(result.data.db?.total_breaches)}</strong> breaches saved (
                {fmtNum(result.data.db?.aggregated_rows_saved)} rows,{' '}
                {fmtNum(result.data.db?.unmapped_dcs_count)} unmapped).
              </span>
            )
          ) : (
            <span>{result.message}</span>
          )}
        </div>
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
    <div className="space-y-4">
      <ManualIngestionCard maxDate={meta?.max_date} />

      {/* Unmapped DCs QA table */}
      <div className="card overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Unmapped DCs (Selected Range)</h2>
            <p className="text-xs text-slate-500">
              DCs appearing in daily sheets that are missing from Supabase <code>dc_mapping</code>
            </p>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
              unmapped.length === 0
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}
          >
            {unmapped.length === 0 ? 'All mapped' : `${unmapped.length} unmapped`}
          </span>
        </div>
        {unmapped.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-4">Sheet Region</th>
                  <th className="py-2.5 px-3">DC Code</th>
                  <th className="py-2.5 px-3">Source DC</th>
                  <th className="py-2.5 px-3 text-right">Breaches</th>
                  <th className="py-2.5 px-4">Last Seen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {unmapped.map((u) => (
                  <tr key={`${u.sheet_region}-${u.dc_code}-${u.source_dc}`}>
                    <td className="py-2.5 px-4 text-slate-700">{u.sheet_region}</td>
                    <td className="py-2.5 px-3 font-medium text-amber-900">{u.dc_code}</td>
                    <td className="py-2.5 px-3 text-slate-600">{u.source_dc}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-semibold">
                      {fmtNum(u.breach_count)}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">{fmtFullDate(u.last_seen_date)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recent GAS pipeline runs */}
      <div className="card overflow-hidden">
        <div className="p-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">Recent Pipeline Syncs</h2>
          <p className="text-xs text-slate-500">
            Last 20 runs from Google Apps Script. Use Source Sheet link for raw AWB/tracking ID drill-down.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-4">Report Date</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Raw Rows</th>
                <th className="py-2.5 px-3 text-right">Excl. Delivered</th>
                <th className="py-2.5 px-3 text-right">Breaches</th>
                <th className="py-2.5 px-3 text-right">DB Rows</th>
                <th className="py-2.5 px-3 text-right">Unmapped</th>
                <th className="py-2.5 px-3">Processed</th>
                <th className="py-2.5 px-4">Source / Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentRuns.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-sm text-slate-400">
                    No pipeline runs logged yet.
                  </td>
                </tr>
              ) : (
                recentRuns.map((run) => (
                  <tr key={run.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-medium whitespace-nowrap">
                      {fmtFullDate(run.report_date)}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <StatusPill status={run.status} />
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-slate-600">
                      {fmtNum(run.raw_rows_read)}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-slate-500">
                      {fmtNum(run.excluded_delivered_count)}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-slate-900">
                      {fmtNum(run.total_breaches)}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-slate-600">
                      {fmtNum(run.aggregated_rows_saved)}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums">
                      <span className={run.unmapped_dcs_count > 0 ? 'text-amber-700 font-semibold' : 'text-slate-500'}>
                        {fmtNum(run.unmapped_dcs_count)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-500 whitespace-nowrap">
                      {fmtDateTime(run.processed_at)}
                    </td>
                    <td className="py-2.5 px-4 text-xs max-w-[240px] truncate">
                      {run.sheet_id ? (
                        <a
                          href={`https://docs.google.com/spreadsheets/d/${run.sheet_id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-blue-700 hover:underline"
                        >
                          Open sheet <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-slate-500">{run.error_message || '—'}</span>
                      )}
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
