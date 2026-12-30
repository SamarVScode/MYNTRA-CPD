import React, { useEffect, useState } from 'react';
import { useIsFetching, useQuery, useQueryClient } from '@tanstack/react-query';
import { LayoutDashboard, Building2, Tags, ShieldCheck, Loader2, AlertCircle } from 'lucide-react';
import { api } from './api/client.js';
import DataHealthBadge from './components/DataHealthBadge.jsx';
import FilterBar from './components/FilterBar.jsx';
import Overview from './pages/Overview.jsx';
import HubExplorer from './pages/HubExplorer.jsx';
import StatusBreakdown from './pages/StatusBreakdown.jsx';
import SyncHealth from './pages/SyncHealth.jsx';
import { subtractDays } from './utils/format.js';

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'hubs', label: 'Hub Explorer', icon: Building2 },
  { id: 'statuses', label: 'Status Breakdown', icon: Tags },
  { id: 'health', label: 'Sync Health', icon: ShieldCheck },
];

const EMPTY_FILTERS = {
  start_date: '',
  end_date: '',
  zones: [],
  mensa_cls: [],
  mensa_als: [],
  source_dcs: [],
  dc_codes: [],
  statuses: [],
};

export default function App() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('overview');
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [slowWake, setSlowWake] = useState(false);

  const metaQuery = useQuery({
    queryKey: ['meta'],
    queryFn: api.meta,
  });

  const filtersQuery = useQuery({
    queryKey: ['filters'],
    queryFn: api.filters,
  });

  // Initialize default range to latest available date (or last 7 days if multi-day exists)
  useEffect(() => {
    const maxDate = metaQuery.data?.max_date;
    const minDate = metaQuery.data?.min_date;
    if (maxDate && !filters.end_date) {
      let start = subtractDays(maxDate, 6);
      if (minDate && start < minDate) start = minDate;
      setFilters((prev) => ({
        ...prev,
        start_date: start,
        end_date: maxDate,
      }));
    }
  }, [metaQuery.data, filters.end_date]);

  // Show friendly banner if API takes >3s (e.g. cold restart)
  useEffect(() => {
    if (!metaQuery.isLoading) {
      setSlowWake(false);
      return undefined;
    }
    const t = setTimeout(() => setSlowWake(true), 3000);
    return () => clearTimeout(t);
  }, [metaQuery.isLoading]);

  const updateFilters = (patch) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  };

  const resetFilters = () => {
    const maxDate = metaQuery.data?.max_date || filters.end_date;
    const minDate = metaQuery.data?.min_date || filters.start_date;
    let start = maxDate ? subtractDays(maxDate, 6) : '';
    if (minDate && start < minDate) start = minDate;
    setFilters({ ...EMPTY_FILTERS, start_date: start, end_date: maxDate });
  };

  const handleRefresh = () => {
    queryClient.invalidateQueries();
  };

  const isFetchingAny = useIsFetching() > 0;
  const maxDate = metaQuery.data?.max_date;
  const minDate = metaQuery.data?.min_date;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="h-14 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-blue-700 text-white flex items-center justify-center font-bold text-sm shrink-0">
                CB
              </div>
              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-bold text-slate-900 leading-tight truncate">
                  CPD Breach Monitor
                </h1>
                <p className="text-[11px] text-slate-500 hidden sm:block leading-tight">
                  Daily aggregated breaches · Delivered excluded
                </p>
              </div>
            </div>

            <DataHealthBadge
              meta={metaQuery.data}
              onRefresh={handleRefresh}
              isFetching={isFetchingAny}
            />
          </div>

          {/* Nav Tabs */}
          <nav className="flex items-center gap-1 -mb-px overflow-x-auto">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs sm:text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
                    active
                      ? 'border-blue-700 text-blue-700'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 sm:py-5 space-y-4">
        {metaQuery.isLoading && (
          <div className="card p-6 flex items-center justify-center gap-3 text-sm text-slate-600">
            <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
            <span>
              {slowWake
                ? 'Connecting to analytics server (first wake-up may take ~30s)...'
                : 'Loading dashboard metadata...'}
            </span>
          </div>
        )}

        {metaQuery.isError && (
          <div className="card p-5 border-red-200 bg-red-50 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-red-900">Unable to reach API</h2>
              <p className="text-xs text-red-700 mt-0.5">{metaQuery.error.message}</p>
            </div>
          </div>
        )}

        {metaQuery.data && !maxDate && (
          <div className="card p-8 text-center">
            <h2 className="text-base font-semibold text-slate-900">No breach data ingested yet</h2>
            <p className="text-sm text-slate-500 mt-1">
              Run <code>testRunDec28()</code> or <code>startBackfill(...)</code> in Google Apps Script to load your first snapshot.
            </p>
          </div>
        )}

        {maxDate && filters.start_date && (
          <>
            {activeTab !== 'health' && (
              <FilterBar
                filters={filters}
                onChange={updateFilters}
                onReset={resetFilters}
                filterOptions={filtersQuery.data}
                maxDate={maxDate}
                minDate={minDate}
              />
            )}

            {activeTab === 'overview' && (
              <Overview
                filters={filters}
                onSelectZone={(z) => updateFilters({ zones: [z] })}
                onSelectStatus={(s) => {
                  updateFilters({ statuses: [s] });
                  setActiveTab('hubs');
                }}
              />
            )}
            {activeTab === 'hubs' && <HubExplorer filters={filters} />}
            {activeTab === 'statuses' && (
              <StatusBreakdown
                filters={filters}
                onDrillToHubs={(s) => {
                  updateFilters({ statuses: [s] });
                  setActiveTab('hubs');
                }}
              />
            )}
            {activeTab === 'health' && <SyncHealth meta={metaQuery.data} filters={filters} />}
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-3 text-center text-[11px] text-slate-400">
        CPD Breach Monitor · Aggregated daily tracking counts (Delivered excluded) · Raw AWBs stay in source Google Sheets
      </footer>
    </div>
  );
}
