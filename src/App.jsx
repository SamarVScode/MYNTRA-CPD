import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { useIsFetching, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  LayoutDashboard,
  ArrowRightLeft,
  Building2,
  Tags,
  ShieldCheck,
  Loader2,
  AlertCircle,
  Activity,
} from 'lucide-react';
import { api } from './api/client.js';
import DataHealthBadge from './components/DataHealthBadge.jsx';
import ThemeToggle from './components/ThemeToggle.jsx';
import FilterBar from './components/FilterBar.jsx';
import { subtractDays } from './utils/format.js';

const Overview = lazy(() => import('./pages/Overview.jsx'));
const DateComparison = lazy(() => import('./pages/DateComparison.jsx'));
const HubExplorer = lazy(() => import('./pages/HubExplorer.jsx'));
const StatusBreakdown = lazy(() => import('./pages/StatusBreakdown.jsx'));
const SyncHealth = lazy(() => import('./pages/SyncHealth.jsx'));
const ProfilePage = lazy(() => import('./pages/ProfilePage.jsx'));

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'compare', label: 'Date Comparison', icon: ArrowRightLeft },
  { id: 'hubs', label: 'Region & Hierarchy', icon: Building2 },
  { id: 'statuses', label: 'Status Analytics', icon: Tags },
  { id: 'health', label: 'Data Status', icon: ShieldCheck },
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

const VALID_LEVELS = new Set(['zone', 'mensa_cl', 'mensa_al', 'source_dc', 'dc_code']);

function parseProfileHash() {
  const hash = window.location.hash || '';
  const m = /^#\/profile\/([^/]+)\/(.+)$/.exec(hash);
  if (!m) return null;
  const level = decodeURIComponent(m[1]);
  const key = decodeURIComponent(m[2]);
  if (!VALID_LEVELS.has(level) || !key) return null;
  return { level, key };
}

function TabLoader() {
  return (
    <div className="panel p-8 flex items-center justify-center gap-2.5 text-xs font-mono text-ink-muted">
      <Loader2 className="w-4 h-4 animate-spin text-signal" />
      Loading view...
    </div>
  );
}

export default function App() {
  const queryClient = useQueryClient();
  const isFetchingAny = useIsFetching() > 0;
  const [activeTab, setActiveTab] = useState('overview');
  const [profile, setProfile] = useState(() => parseProfileHash());
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [slowWake, setSlowWake] = useState(false);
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

  // Sync browser Back/Forward with shareable profile hash URLs
  useEffect(() => {
    const onHash = () => setProfile(parseProfileHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigateProfile = useCallback((level, key) => {
    const nextHash = `#/profile/${encodeURIComponent(level)}/${encodeURIComponent(key)}`;
    window.location.hash = nextHash;
    setProfile({ level, key });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const closeProfile = useCallback((targetTab) => {
    if (window.location.hash) {
      window.history.pushState('', document.title, window.location.pathname + window.location.search);
    }
    setProfile(null);
    if (targetTab) setActiveTab(targetTab);
  }, []);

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
  const hierarchy = filtersQuery.data?.hierarchy || [];
  const totalMappedDcs = hierarchy.length || 1108;

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col">
        {/* Crisp sticky top header */}
        <header className="sticky top-0 z-30 bg-surface/90 backdrop-blur-md border-b border-line">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="h-14 flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => closeProfile('overview')}
                className="flex items-center gap-2.5 min-w-0 text-left"
              >
                <div className="w-8 h-8 rounded-lg bg-signal text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Activity className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h1 className="font-display text-sm sm:text-base font-bold text-ink-primary tracking-tight leading-tight truncate">
                    CPD Breach Monitor
                  </h1>
                  <p className="font-mono text-[10px] uppercase tracking-widest text-ink-muted hidden sm:block leading-tight">
                    Region › CL › AL › Source DC › Dexter
                  </p>
                </div>
              </button>

              <div className="flex items-center gap-2">
                <DataHealthBadge
                  meta={metaQuery.data}
                  onRefresh={() => queryClient.invalidateQueries()}
                  isFetching={isFetchingAny}
                />
                <ThemeToggle dark={dark} onToggle={() => setDark((d) => !d)} />
              </div>
            </div>

            {/* Navigation Tabs */}
            <nav className="flex items-center gap-1 -mb-px overflow-x-auto">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const active = !profile && activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => closeProfile(tab.id)}
                    className={`relative inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium whitespace-nowrap transition-colors ${
                      active ? 'text-signal' : 'text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{tab.label}</span>
                    {active && (
                      <motion.span
                        layoutId="navTabUnderline"
                        transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                        className="absolute bottom-0 left-0 right-0 h-[2.5px] rounded-t-full bg-signal"
                      />
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 space-y-3.5">
          {metaQuery.isLoading && (
            <div className="panel p-8 flex items-center justify-center gap-3 text-sm text-ink-muted">
              <Loader2 className="w-4 h-4 animate-spin text-signal" />
              <span className="font-mono text-xs">
                {slowWake ? 'Connecting to analytics API (~30s if waking)...' : 'Loading analytics dashboard...'}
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

          {metaQuery.data && maxDate && filters.start_date && (
            <Suspense fallback={<TabLoader />}>
              {profile ? (
                <ProfilePage
                  level={profile.level}
                  entityKey={profile.key}
                  hierarchy={hierarchy}
                  maxDate={maxDate}
                  minDate={minDate}
                  onNavigateProfile={navigateProfile}
                  onBack={() => closeProfile('hubs')}
                />
              ) : (
                <>
                  {activeTab !== 'health' && (
                    <FilterBar
                      filters={filters}
                      onChange={updateFilters}
                      onReset={resetFilters}
                      filterOptions={filtersQuery.data}
                      maxDate={maxDate}
                      minDate={minDate}
                      hideDates={activeTab === 'compare'}
                    />
                  )}

                  <AnimatePresence mode="wait">
                    <div key={activeTab}>
                      {activeTab === 'overview' && (
                        <Overview
                          filters={filters}
                          totalMappedDcs={totalMappedDcs}
                          onNavigateProfile={navigateProfile}
                          onSelectStatus={(s) => {
                            updateFilters({ statuses: [s] });
                            setActiveTab('hubs');
                          }}
                        />
                      )}
                      {activeTab === 'compare' && (
                        <DateComparison
                          filters={filters}
                          maxDate={maxDate}
                          minDate={minDate}
                          onNavigateProfile={navigateProfile}
                        />
                      )}
                      {activeTab === 'hubs' && (
                        <HubExplorer filters={filters} onNavigateProfile={navigateProfile} />
                      )}
                      {activeTab === 'statuses' && (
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
                    </div>
                  </AnimatePresence>
                </>
              )}
            </Suspense>
          )}
        </main>

        <footer className="border-t border-line bg-surface/70 py-3 text-center font-mono text-[10px] uppercase tracking-widest text-ink-muted">
          CPD Breach Monitor · Region › CL › AL › Source DC › Dexter · Delivered Excluded
        </footer>
      </div>
    </MotionConfig>
  );
}
