import React from 'react';
import { RefreshCw } from 'lucide-react';
import AnimatedCounter from './AnimatedCounter.jsx';
import { fmtFullDate, fmtNum } from '../utils/format.js';

export default function DataHealthBadge({ meta, onRefresh, isFetching }) {
  const latest = meta?.latest_success;
  const unmapped = latest?.unmapped_dcs_count || 0;
  const healthy = latest && unmapped === 0;

  return (
    <div className="flex items-center gap-2">
      {latest ? (
        <div
          className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full text-[11px] font-mono font-medium border border-line bg-elevated text-ink-secondary"
          title={`Excluded Delivered rows: ${fmtNum(latest.excluded_delivered_count)}`}
        >
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: healthy ? 'var(--status-ok)' : 'var(--status-warn)' }}
          />
          <span>{fmtFullDate(latest.report_date)}</span>
          <span className="text-ink-muted">·</span>
          <span className="text-ink-primary font-semibold">
            <AnimatedCounter value={latest.total_breaches} duration={500} />
          </span>
          {unmapped > 0 && (
            <>
              <span className="text-ink-muted">·</span>
              <span className="text-amber-600 dark:text-amber-400">{unmapped} unmapped</span>
            </>
          )}
        </div>
      ) : (
        <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-mono border border-line bg-elevated text-ink-muted">
          Awaiting sync
        </div>
      )}
      <button
        type="button"
        onClick={onRefresh}
        disabled={isFetching}
        className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg border border-line bg-elevated text-xs font-medium text-ink-secondary hover:text-ink-primary disabled:opacity-60 transition-colors"
        title="Refresh cached data"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin text-signal' : ''}`} />
        <span className="hidden sm:inline">Refresh</span>
      </button>
    </div>
  );
}
