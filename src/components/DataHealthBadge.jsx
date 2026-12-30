import React from 'react';
import { CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';
import { fmtFullDate, fmtNum } from '../utils/format.js';

export default function DataHealthBadge({ meta, onRefresh, isFetching }) {
  const latest = meta?.latest_success;
  const unmapped = latest?.unmapped_dcs_count || 0;

  return (
    <div className="flex items-center gap-2">
      {latest ? (
        <div
          className={`hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border ${
            unmapped > 0
              ? 'bg-amber-50 border-amber-200 text-amber-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
          title={`Excluded Delivered rows: ${fmtNum(latest.excluded_delivered_count)}`}
        >
          {unmapped > 0 ? (
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>
            Data: {fmtFullDate(latest.report_date)} · {fmtNum(latest.total_breaches)} breaches
            {unmapped > 0 ? ` · ${unmapped} unmapped` : ''}
          </span>
        </div>
      ) : (
        <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border bg-slate-100 border-slate-200 text-slate-600">
          Waiting for first sync
        </div>
      )}
      <button
        type="button"
        onClick={onRefresh}
        disabled={isFetching}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        title="Refresh data"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
        <span className="hidden md:inline">Refresh</span>
      </button>
    </div>
  );
}
