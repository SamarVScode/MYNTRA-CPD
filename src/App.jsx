import React, { Suspense, lazy, useEffect, useState } from 'react';
import { useIsFetching, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { LayoutDashboard, Building2, Tags, ShieldCheck, Loader2, AlertCircle, Activity } from 'lucide-react';
import { api } from './api/client.js';
import DataHealthBadge from './components/DataHealthBadge.jsx';
import ThemeToggle from './components/ThemeToggle.jsx';
import FilterBar from './components/FilterBar.jsx';
import HubDetailDrawer from './components/HubDetailDrawer.jsx';
import { subtractDays } from './utils/format.js';

// Code-split heavy tabs so initial paint is ultra-fast
const Overview = lazy(() => import('./pages/Overview.jsx'));
const HubExplorer = lazy(() => import('./pages/HubExplorer.jsx'));
const StatusBreakdown = lazy(() => import('./pages/StatusBreakdown.jsx'));
const SyncHealth = lazy(() => import('./pages/SyncHealth.jsx'));

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'hubs', label: 'Hub Explorer', icon: Building2 },
  { id: 'statuses', label: 'Status Analytics', icon: Tags },
  { id: 'health', label: 'Sync & Upload', icon: ShieldCheck },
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

function TabLoader() {
  return (
    <div className="panel p-8 flex items-center justify-center gap-2.5 text-xs font-mono text-ink-muted">
      <Loader2 className="w-4 h-4 animate-spin text-signal" />
      Loading module...
    </div>
  );
}

export default function App() {
  const queryClient = useQueryClient();
  const isFetchingAny = useIsFetching() > 0;
  const [activeTab, setActiveTab] = useState('overview');
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [slowWake, setSlowWake] = useState(false);
  const [overviewDrawerItem, setOverviewDrawerItem] = useState(null);
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem('cpd_theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try {
      localStorage.setItem('cpd_theme', dark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [dark]);

  const metaQuery = useQuery({ queryKey: ['meta'], queryFn: api.meta });
  const filtersQuery = useQuery({ queryKey: ['filters'], queryFn: api.filters });

  useEffect(() => {
    const maxDate = metaQuery.data?.max_date;
    const minDate = metaQuery.data?.min_date;
    if (maxDate && !filters.end_date) {
      let start = subtractDays(maxDate, 6);
      if (minDate && start < minDate) start = minDate;
      setFilters((prev) => ({ ...prev, start_date: start, end_date: maxDate }));
    }
  }, [metaQuery.data, filters.end_date]);

  useEffect(() => {
    if (!metaQuery.isLoading) {
      setSlowWake(false);
      return undefined;
    }
    const t = setTimeout(() => setSlowWake(true), 3000);
    return () => clearTimeout(t);
  }, [metaQuery.isLoading]);

  const updateFilters = (patch) => setFilters((prev) => ({ ...prev, ...patch }));

  const resetFilters = () => {
    const maxDate = metaQuery.data?.max_date || filters.end_date;
    const minDate = metaQuery.data?.min_date || filters.start_date;
    let start = maxDate ? subtractDays(maxDate, 6) : '';
    if (minDate && start < minDate) start = minDate;
    setFilters({ ...EMPTY_FILTERS, start_date: start, end_date: maxDate });
  };

  const maxDate = metaQuery.data?.max_date;
  const minDate = metaQuery.data?.min_date;
  const totalMappedDcs = filtersQuery.data?.hierarchy?.length || 1108;

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col">
        {/* Sticky Top Command Header */}
        <header className="sticky top-0 z-30 bg-surface/90 backdrop-blur-md border-b border-line">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="h-14 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-8 h-8 rounded-lg text-white flex items-center justify-center shrink-0 shadow-sm"
                  style={{ backgroundColor: 'var(--accent-signal)' }}
                >
                  <Activity className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h1 className="font-display text-sm sm:text-base font-bold text-ink-primary tracking-tight leading-tight truncate">
                    CPD Breach Monitor
                  </h1>
                  <p className="font-mono text-[10px] uppercase tracking-widest text-ink-muted hidden sm:block leading-tight">
                    Signal Control Room · Delivered Excluded
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <DataHealthBadge
                  meta={metaQuery.data}
                  onRefresh={() => queryClient.invalidateQueries()}
                  isFetching={isFetchingAny}
                />
                <ThemeToggle dark={dark} onToggle={() => setDark((d) => !d)} />
              </div>
            </div>

            {/* Animated layoutId Navigation Tabs */}
            <nav className="flex items-center gap-1 -mb-px overflow-x-auto">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative inline-flex items-center gap-1.5 px-3 py-2.5 text-xs sm:text-sm font-medium whitespace-nowrap transition-colors ${
                      active ? 'text-signal' : 'text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{tab.label}</span>
                    {active && (
                      <motion.span
                        layoutId="navTabUnderline"
                        transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                        className="absolute bottom-0 left-0 right-0 h-[2.5px] rounded-t-full"
                        style={{ backgroundColor: 'var(--accent-signal)' }}
                      />
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 sm:py-5 space-y-4">
          {metaQuery.isLoading && (
            <div className="panel p-8 flex items-center justify-center gap-3 text-sm text-ink-muted">
              <Loader2 className="w-4 h-4 animate-spin text-signal" />
              <span className="font-mono text-xs">
                {slowWake
                  ? 'Connecting to Render Python API (~30s if waking)...'
                  : 'Initializing telemetry deck...'}
              </span>
            </div>
          )}

          {metaQuery.isError && (
            <div className="panel p-5 border border-rose-500/30 bg-rose-500/10 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-signal shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display text-sm font-bold text-ink-primary">Unable to reach API</h2>
                <p className="text-xs text-ink-secondary mt-0.5 font-mono">{metaQuery.error.message}</p>
              </div>
            </div>
          )}

          {/* Always allow Sync & Upload tab even if DB is empty so user can drop first Excel right away! */}
          {metaQuery.data && !maxDate && activeTab !== 'health' && (
            <div className="panel p-10 text-center space-y-3">
              <h2 className="font-display text-lg font-bold text-ink-primary">No breach snapshots yet</h2>
              <p className="text-sm text-ink-muted max-w-md mx-auto">
                Drop your daily <code>.xlsx</code> workbook in the <strong>Sync &amp; Upload</strong> tab or run{' '}
                <code>testRunDec28()</code> in Google Apps Script to populate the dashboard.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('health')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--accent-signal)' }}
              >
                Open Sync &amp; Upload
              </button>
            </div>
          )}

          {metaQuery.data && (maxDate || activeTab === 'health') && (
            <>
              {activeTab !== 'health' && maxDate && filters.start_date && (
                <FilterBar
                  filters={filters}
                  onChange={updateFilters}
                  onReset={resetFilters}
                  filterOptions={filtersQuery.data}
                  maxDate={maxDate}
                  minDate={minDate}
                />
              )}

              <AnimatePresence mode="wait">
                <Suspense key={activeTab} fallback={<TabLoader />}>
                  {activeTab === 'overview' && maxDate && filters.start_date && (
                    <Overview
                      filters={filters}
                      totalMappedDcs={totalMappedDcs}
                      onSelectZone={(z) => updateFilters({ zones: [z] })}
                      onSelectStatus={(s) => {
                        updateFilters({ statuses: [s] });
                        setActiveTab('hubs');
                      }}
                      onSelectHub={(hub) => setOverviewDrawerItem(hub)}
                      onSelectLead={(lead) => updateFilters({ mensa_als: [lead] })}
                    />
                  )}
                  {activeTab === 'hubs' && maxDate && filters.start_date && (
                    <HubExplorer filters={filters} onApplyFilter={updateFilters} />
                  )}
                  {activeTab === 'statuses' && maxDate && filters.start_date && (
                    <StatusBreakdown
                      filters={filters}
                      onDrillToHubs={(s) => {
                        updateFilters({ statuses: [s] });
                        setActiveTab('hubs');
                      }}
                    />
                  )}
                  {activeTab === 'health' && (
                    <SyncHealth meta={metaQuery.data} filters={filters} />
                  )}
                </Suspense>
              </AnimatePresence>
            </>
          )}
        </main>

        <footer className="border-t border-line bg-surface/60 py-3 text-center font-mono text-[10px] uppercase tracking-widest text-ink-muted">
          CPD Breach Monitor · FastAPI + python-calamine · Delivered Excluded
        </footer>

        <HubDetailDrawer
          item={overviewDrawerItem}
          groupBy="dc_code"
          baseFilters={filters}
          onClose={() => setOverviewDrawerItem(null)}
          onApplyFilter={updateFilters}
        />
      </div>
    </MotionConfig>
  );
}
