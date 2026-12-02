import {
  Activity,
  Building2,
  Info,
  Map as MapIcon,
  Menu,
  Moon,
  Plane,
  Radio,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { FeedResponse } from '../types/aviation';

export type NavTab = 'map' | 'search' | 'airports' | 'dashboard' | 'about';

interface NavbarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  feed: FeedResponse | null;
  wsConnected: boolean;
  quickSearch: string;
  onQuickSearchChange: (val: string) => void;
  onQuickSearchSubmit: () => void;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof MapIcon }> = [
  { id: 'map', label: 'Live Map', icon: MapIcon },
  { id: 'search', label: 'Search Flights', icon: Search },
  { id: 'airports', label: 'Airports', icon: Building2 },
  { id: 'dashboard', label: 'Dashboard', icon: Activity },
  { id: 'about', label: 'About', icon: Info },
];

export function Navbar({
  activeTab,
  onSelectTab,
  darkMode,
  onToggleDarkMode,
  feed,
  wsConnected,
  quickSearch,
  onQuickSearchChange,
  onQuickSearchSubmit,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const statusColor =
    feed?.status === 'live'
      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
      : feed?.status === 'cached'
      ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
      : 'bg-rose-500/15 text-rose-400 border-rose-500/30';

  const statusDot =
    feed?.status === 'live'
      ? 'bg-emerald-400 animate-pulse'
      : feed?.status === 'cached'
      ? 'bg-amber-400'
      : 'bg-rose-400';

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-sky-900/50 bg-white/95 dark:bg-navy-900/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-3 px-3 sm:px-5">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onSelectTab('map')}
          className="flex items-center gap-2.5 text-left shrink-0"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-radar-amber to-amber-500 text-navy-950 shadow-md shadow-amber-500/20">
            <Plane className="h-5 w-5 -rotate-45" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 font-bold tracking-tight text-slate-900 dark:text-white text-sm sm:text-base leading-none">
              SkyTrack
              <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-600 dark:text-radar-cyan uppercase tracking-wider">
                Live
              </span>
            </div>
            <p className="hidden sm:block text-[11px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
              Real-Time Aviation Radar
            </p>
          </div>
        </button>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-sky-500/15 text-sky-700 dark:bg-sky-500/20 dark:text-radar-cyan border border-sky-500/30'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Quick Search + Status + Theme */}
        <div className="flex items-center gap-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onQuickSearchSubmit();
            }}
            className="hidden md:flex items-center relative"
          >
            <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={quickSearch}
              onChange={(e) => onQuickSearchChange(e.target.value)}
              placeholder="Flight, ICAO24, reg, airport..."
              className="w-52 xl:w-64 rounded-lg border border-slate-200 dark:border-navy-600 bg-slate-100 dark:bg-navy-800/90 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
            />
          </form>

          {/* Feed Status Pill */}
          <div
            title={`Provider: ${feed?.provider ?? 'Connecting'} | WebSocket: ${wsConnected ? 'Connected' : 'Polling'}`}
            className={`hidden sm:flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${statusColor}`}
          >
            <span className={`h-2 w-2 rounded-full ${statusDot}`} />
            <Radio className="h-3 w-3" />
            <span>
              {feed?.status === 'live'
                ? `${feed.totalInFeed.toLocaleString()} in feed`
                : feed?.status === 'cached'
                ? `Cached (${feed.ageSeconds}s)`
                : 'Feed Offline'}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleDarkMode}
            title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-navy-600 bg-slate-100 dark:bg-navy-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-navy-700 transition-colors"
          >
            {darkMode ? <Sun className="h-4 w-4 text-radar-amber" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="flex lg:hidden h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-navy-600 bg-slate-100 dark:bg-navy-800 text-slate-700 dark:text-slate-200"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-900 px-3 py-3 space-y-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onQuickSearchSubmit();
              setMobileOpen(false);
            }}
            className="flex items-center relative"
          >
            <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={quickSearch}
              onChange={(e) => onQuickSearchChange(e.target.value)}
              placeholder="Search flight, ICAO24, reg, airport..."
              className="w-full rounded-lg border border-slate-200 dark:border-navy-600 bg-slate-100 dark:bg-navy-800 pl-8 pr-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </form>
          <div className="grid grid-cols-2 gap-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectTab(item.id);
                    setMobileOpen(false);
                  }}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium ${
                    active
                      ? 'bg-sky-500/20 text-sky-700 dark:text-radar-cyan'
                      : 'text-slate-700 dark:text-slate-300 bg-slate-100/70 dark:bg-navy-800/70'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
