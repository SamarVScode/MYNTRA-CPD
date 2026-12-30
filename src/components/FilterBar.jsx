import React, { useMemo } from 'react';
import { RotateCcw } from 'lucide-react';
import MultiSelect from './MultiSelect.jsx';
import { subtractDays } from '../utils/format.js';

const PRESETS = [
  { id: '1d', label: 'Latest', days: 0 },
  { id: '7d', label: '7D', days: 6 },
  { id: '30d', label: '30D', days: 29 },
  { id: '45d', label: '45D', days: 44 },
];

export default function FilterBar({ filters, onChange, onReset, filterOptions, maxDate, minDate }) {
  const hierarchy = filterOptions?.hierarchy || [];

  // Instant client-side cascading dropdowns from the compact dc_mapping hierarchy
  const cascading = useMemo(() => {
    const byZone = filters.zones.length
      ? hierarchy.filter((h) => filters.zones.includes(h.zone))
      : hierarchy;
    const byCl = filters.mensa_cls.length
      ? byZone.filter((h) => filters.mensa_cls.includes(h.mensa_cl))
      : byZone;
    const byAl = filters.mensa_als.length
      ? byCl.filter((h) => filters.mensa_als.includes(h.mensa_al))
      : byCl;
    const bySrc = filters.source_dcs.length
      ? byAl.filter((h) => filters.source_dcs.includes(h.source_dc))
      : byAl;

    const uniq = (arr) => [...new Set(arr)].filter(Boolean).sort();
    return {
      zones: filterOptions?.zones || uniq(hierarchy.map((h) => h.zone)),
      mensa_cls: uniq(byZone.map((h) => h.mensa_cl)),
      mensa_als: uniq(byCl.map((h) => h.mensa_al)),
      source_dcs: uniq(byAl.map((h) => h.source_dc)),
      dc_codes: uniq(bySrc.map((h) => h.dc_code)),
      statuses: filterOptions?.statuses || [],
    };
  }, [hierarchy, filterOptions, filters.zones, filters.mensa_cls, filters.mensa_als, filters.source_dcs]);

  const activeFilterCount =
    filters.zones.length +
    filters.mensa_cls.length +
    filters.mensa_als.length +
    filters.source_dcs.length +
    filters.dc_codes.length +
    filters.statuses.length;

  const applyPreset = (days) => {
    if (!maxDate) return;
    let start = subtractDays(maxDate, days);
    if (minDate && start < minDate) start = minDate;
    onChange({ start_date: start, end_date: maxDate });
  };

  return (
    <div className="card p-3.5 sm:p-4 space-y-3">
      {/* Row 1: Date range presets + custom date inputs */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <span className="block text-[11px] font-medium text-slate-500 mb-1 uppercase tracking-wide">
              Quick Range
            </span>
            <div className="inline-flex rounded-lg border border-slate-300 bg-slate-50 p-0.5">
              {PRESETS.map((p) => {
                const targetStart = maxDate
                  ? minDate && subtractDays(maxDate, p.days) < minDate
                    ? minDate
                    : subtractDays(maxDate, p.days)
                  : '';
                const isActive =
                  maxDate && filters.end_date === maxDate && filters.start_date === targetStart;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPreset(p.days)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                      isActive
                        ? 'bg-blue-700 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1 uppercase tracking-wide">
              From
            </label>
            <input
              type="date"
              value={filters.start_date}
              min={minDate || undefined}
              max={filters.end_date || maxDate || undefined}
              onChange={(e) => onChange({ start_date: e.target.value })}
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1 uppercase tracking-wide">
              To
            </label>
            <input
              type="date"
              value={filters.end_date}
              min={filters.start_date || minDate || undefined}
              max={maxDate || undefined}
              onChange={(e) => onChange({ end_date: e.target.value })}
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset filters ({activeFilterCount})
          </button>
        )}
      </div>

      {/* Row 2: Cascading hierarchy & status filters */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        <MultiSelect
          label="Zone"
          options={cascading.zones}
          selected={filters.zones}
          onChange={(zones) => onChange({ zones })}
        />
        <MultiSelect
          label="Mensa CL"
          options={cascading.mensa_cls}
          selected={filters.mensa_cls}
          onChange={(mensa_cls) => onChange({ mensa_cls })}
        />
        <MultiSelect
          label="Mensa AL"
          options={cascading.mensa_als}
          selected={filters.mensa_als}
          onChange={(mensa_als) => onChange({ mensa_als })}
        />
        <MultiSelect
          label="Source DC"
          options={cascading.source_dcs}
          selected={filters.source_dcs}
          onChange={(source_dcs) => onChange({ source_dcs })}
        />
        <MultiSelect
          label="DC Code"
          options={cascading.dc_codes}
          selected={filters.dc_codes}
          onChange={(dc_codes) => onChange({ dc_codes })}
        />
        <MultiSelect
          label="Latest Status"
          options={cascading.statuses}
          selected={filters.statuses}
          onChange={(statuses) => onChange({ statuses })}
        />
      </div>
    </div>
  );
}
