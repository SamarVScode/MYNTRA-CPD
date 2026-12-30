import React from 'react';
import { fmtNum, prettyStatus } from '../utils/format.js';

export default function ChartTooltip({ active, payload, label, labelFormatter }) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div
      className="rounded-xl px-3 py-2.5 text-xs shadow-float backdrop-blur-md"
      style={{
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-hairline)',
        color: 'var(--text-primary)',
      }}
    >
      {label !== undefined && (
        <div className="font-display font-semibold text-[11px] uppercase tracking-wider text-ink-muted mb-1.5">
          {labelFormatter ? labelFormatter(label) : label}
        </div>
      )}
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={entry.dataKey || entry.name} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-ink-secondary">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: entry.color || entry.payload?.fill || 'var(--accent-signal)' }}
              />
              {prettyStatus(entry.name || entry.dataKey)}
            </span>
            <span className="font-mono font-semibold tabular-nums">
              {entry.unit === '%' ? `${Number(entry.value).toFixed(1)}%` : fmtNum(entry.value)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
