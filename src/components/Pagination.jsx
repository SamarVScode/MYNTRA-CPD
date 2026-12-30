import React from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { fmtNum } from '../utils/format.js';

/**
 * Reusable numbered pagination control with page size selector & First/Prev/Next/Last.
 * Works with both 0-indexed server pagination and client-side sliced arrays.
 */
export default function Pagination({
  page, // 0-indexed current page
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
  pageSizes = [15, 25, 50, 100],
  label = 'rows',
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const start = totalItems === 0 ? 0 : safePage * pageSize + 1;
  const end = Math.min(totalItems, (safePage + 1) * pageSize);

  // Build compact page button list: [0, '...', p-1, p, p+1, '...', last]
  const pageButtons = [];
  if (totalPages <= 7) {
    for (let i = 0; i < totalPages; i++) pageButtons.push(i);
  } else {
    pageButtons.push(0);
    if (safePage > 2) pageButtons.push('dots-l');
    const winStart = Math.max(1, safePage - 1);
    const winEnd = Math.min(totalPages - 2, safePage + 1);
    for (let i = winStart; i <= winEnd; i++) pageButtons.push(i);
    if (safePage < totalPages - 3) pageButtons.push('dots-r');
    pageButtons.push(totalPages - 1);
  }

  return (
    <div className="px-4 py-3 border-t border-line bg-elevated/50 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
      <div className="flex flex-wrap items-center gap-3 text-ink-muted">
        <span>
          Showing <strong className="text-ink-primary">{fmtNum(start)}–{fmtNum(end)}</strong> of{' '}
          <strong className="text-ink-primary">{fmtNum(totalItems)}</strong> {label}
        </span>
        {onPageSizeChange && (
          <label className="inline-flex items-center gap-1.5">
            <span className="hidden sm:inline">Per page:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                onPageSizeChange(Number(e.target.value));
                onPageChange(0);
              }}
              className="px-2 py-1 rounded-md border border-line bg-surface text-ink-primary text-xs focus:outline-none focus:ring-2 focus:ring-signal/40"
            >
              {pageSizes.map((sz) => (
                <option key={sz} value={sz}>
                  {sz}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={safePage === 0}
            onClick={() => onPageChange(0)}
            aria-label="First page"
            className="p-1.5 rounded-md border border-line bg-surface text-ink-secondary hover:text-ink-primary hover:bg-elevated disabled:opacity-35 disabled:cursor-not-allowed"
          >
            <ChevronsLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={safePage === 0}
            onClick={() => onPageChange(Math.max(0, safePage - 1))}
            aria-label="Previous page"
            className="p-1.5 rounded-md border border-line bg-surface text-ink-secondary hover:text-ink-primary hover:bg-elevated disabled:opacity-35 disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>

          {pageButtons.map((btn) =>
            typeof btn === 'string' ? (
              <span key={btn} className="px-1.5 text-ink-muted select-none">
                …
              </span>
            ) : (
              <button
                key={btn}
                type="button"
                onClick={() => onPageChange(btn)}
                className={`min-w-[28px] h-7 px-2 rounded-md text-xs font-semibold transition-colors ${
                  btn === safePage
                    ? 'bg-signal text-white'
                    : 'border border-line bg-surface text-ink-secondary hover:text-ink-primary hover:bg-elevated'
                }`}
              >
                {btn + 1}
              </button>
            )
          )}

          <button
            type="button"
            disabled={safePage >= totalPages - 1}
            onClick={() => onPageChange(Math.min(totalPages - 1, safePage + 1))}
            aria-label="Next page"
            className="p-1.5 rounded-md border border-line bg-surface text-ink-secondary hover:text-ink-primary hover:bg-elevated disabled:opacity-35 disabled:cursor-not-allowed"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={safePage >= totalPages - 1}
            onClick={() => onPageChange(totalPages - 1)}
            aria-label="Last page"
            className="p-1.5 rounded-md border border-line bg-surface text-ink-secondary hover:text-ink-primary hover:bg-elevated disabled:opacity-35 disabled:cursor-not-allowed"
          >
            <ChevronsRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
