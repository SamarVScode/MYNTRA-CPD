import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { RotateCcw, Sparkles } from 'lucide-react';
import MultiSelect from './MultiSelect.jsx';
import { subtractDays } from '../utils/format.js';

const PRESETS = [
  { id: '1d', label: 'Latest', days: 0 },
  { id: '7d', label: '7D', days: 6 },
  { id: '30d', label: '30D', days: 29 },
  { id: '45d', label: '45D', days: 44 },
];

const SMART_CHIPS = [
  { id: 'all', label: 'All Breaches', match: () => [] },
  {
    id: 'heavy',
    label: 'HeavyLoad',
    match: (all) => all.filter((s) => s.toLowerCase().includes('heavy')),
  },
  {
    id: 'not_attended',
    label: 'Not Attended',
    match: (all) => all.filter((s) => s.toLowerCase().includes('not_attended')),
  },
  {
    id: 'misroute',
    label: 'Misroutes',
    match: (all) => all.filter((s) => s.toLowerCase().includes('misroute')),
  },
  {
    id: 'untraceable',
    label: 'Untraceable',
    match: (all) => all.filter((s) => s.toLowerCase().includes('untraceable')),
  },
];

export default function FilterBar({ filters, onChange, onReset, filterOptions, maxDate, minDate }) {
  const hierarchy = filterOptions?.hierarchy || [];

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
  }, [
    hierarchy,
    filterOptions,
    filters.zones,
    filters.mensa_cls,
    filters.mensa_als,
    filters.source_dcs,
  ]);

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
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="panel p-3.5 sm:p-4 space-y-3"
    >
      {/* Top row: Date range pill + Smart status chips + Reset */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Animated layoutId date range switcher */}
          <div className="inline-flex items-center rounded-lg border border-line bg-elevated p-0.5">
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
                  className={`relative px-2.5 py-1 text-xs font-mono font-medium rounded-md transition-colors ${
                    isActive ? 'text-white' : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="datePresetPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-md"
                      style={{ backgroundColor: 'var(--accent-signal)' }}
                    />
                  )}
                  <span className="relative z-10">{p.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 text-xs font-mono">
            <input
              type="date"
              value={filters.start_date}
              min={minDate || undefined}
              max={filters.end_date || maxDate || undefined}
              onChange={(e) => onChange({ start_date: e.target.value })}
              className="px-2 py-1 text-xs border border-line rounded-lg bg-elevated text-ink-primary focus:outline-none focus:ring-2 focus:ring-signal/40"
            />
            <span className="text-ink-muted">→</span>
            <input
              type="date"
              value={filters.end_date}
              min={filters.start_date || minDate || undefined}
              max={maxDate || undefined}
              onChange={(e) => onChange({ end_date: e.target.value })}
              className="px-2 py-1 text-xs border border-line rounded-lg bg-elevated text-ink-primary focus:outline-none focus:ring-2 focus:ring-signal/40"
            />
          </div>
        </div>

        {/* Smart one-click status chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-ink-muted mr-0.5 hidden sm:block" />
          {SMART_CHIPS.map((chip) => {
            const matched = chip.match(cascading.statuses);
            const active =
              chip.id === 'all'
                ? filters.statuses.length === 0
                : matched.length > 0 &&
                  matched.length === filters.statuses.length &&
                  matched.every((m) => filters.statuses.includes(m));
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => onChange({ statuses: matched })}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-all ${
                  active
                    ? 'border-signal bg-signal-soft text-signal font-semibold'
                    : 'border-line bg-surface text-ink-secondary hover:border-ink-muted/50'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium text-ink-muted hover:text-ink-primary hover:bg-elevated ml-1"
            >
              <RotateCcw className="w-3 h-3" />
              Reset ({activeFilterCount})
            </button>
          )}
        </div>
      </div>

      {/* Cascading dropdown grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-2 border-t border-line">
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
    </motion.div>
  );
}
