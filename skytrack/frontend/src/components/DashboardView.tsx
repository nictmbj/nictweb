import {
  Activity,
  Bookmark,
  Building2,
  Clock,
  Database,
  Globe2,
  Loader2,
  Plane,
  Radio,
  RefreshCw,
  Search,
  Star,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { AirportInfo, DashboardSummary } from '../types/aviation';
import { fetchDashboardSummary } from '../utils/api';
import { formatDateTime } from '../utils/format';

interface DashboardViewProps {
  onOpenFlightByHex: (icao24: string) => void;
  onOpenAirport: (code: string) => void;
  onRunSearch: (q: string) => void;
}

export function DashboardView({
  onOpenFlightByHex,
  onOpenAirport,
  onRunSearch,
}: DashboardViewProps) {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchDashboardSummary();
      setSummary(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard summary');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Operations Dashboard</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Real-time telemetry metrics from the currently connected aviation feed (not a global aircraft total).
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-navy-800"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-radar-cyan' : ''}`} />
          Refresh Telemetry
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-300">
          {error}
        </div>
      )}

      {loading && !summary ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-7 w-7 animate-spin text-radar-cyan" />
        </div>
      ) : summary ? (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-900 p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Visible in Active Feed</span>
                <Globe2 className="h-4 w-4 text-radar-cyan" />
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-white">
                {summary.visibleAircraftInFeed.toLocaleString()}
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                Reported by {summary.provider} ({summary.authMode})
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-900 p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Currently Airborne</span>
                <Plane className="h-4 w-4 text-radar-amber" />
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-white">
                {summary.airborneCount !== null ? summary.airborneCount.toLocaleString() : 'Unavailable'}
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                On ground:{' '}
                {summary.onGroundCount !== null ? summary.onGroundCount.toLocaleString() : 'Unavailable'}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-900 p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Airlines Represented</span>
                <Activity className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-white">
                {summary.airlinesRepresented.toLocaleString()}
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                {summary.airportsDirectoryCount.toLocaleString()} airports indexed
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-900 p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Feed Connection Status</span>
                <Radio className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="mt-2 flex items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    summary.feedStatus === 'live'
                      ? 'bg-emerald-400'
                      : summary.feedStatus === 'cached'
                      ? 'bg-amber-400'
                      : 'bg-rose-400'
                  }`}
                />
                <span className="font-mono text-lg font-bold uppercase text-slate-900 dark:text-white">
                  {summary.feedStatus}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400 flex items-center gap-1">
                <Clock className="h-3 w-3" /> Last OK: {formatDateTime(summary.lastSuccessfulUpdateIso)}
              </p>
            </div>
          </div>

          {/* Middle Row: Top Airlines + System Health + Featured Airports */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="rounded-2xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-900 p-4 shadow-sm space-y-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Top Airlines in Active Feed
              </h2>
              {summary.topAirlinesInFeed.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No active airline callsigns parsed from current feed.
                </p>
              ) : (
                <div className="space-y-2">
                  {summary.topAirlinesInFeed.map((a) => (
                    <button
                      key={a.icao}
                      type="button"
                      onClick={() => onRunSearch(a.name)}
                      className="w-full flex items-center justify-between rounded-xl bg-slate-50 dark:bg-navy-950/70 px-3 py-2 text-xs hover:bg-slate-100 dark:hover:bg-navy-800 transition-colors"
                    >
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {a.name}{' '}
                        <span className="font-mono text-[11px] text-slate-400">
                          ({a.iata || a.icao})
                        </span>
                      </span>
                      <span className="font-mono font-semibold text-radar-cyan">{a.count}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-900 p-4 shadow-sm space-y-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Search className="h-4 w-4 text-radar-cyan" /> Recently Searched Flights
              </h2>
              {summary.recentSearches.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No searches recorded yet in this session.
                </p>
              ) : (
                <div className="space-y-2">
                  {summary.recentSearches.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() =>
                        s.matchedIcao ? onOpenFlightByHex(s.matchedIcao) : onRunSearch(s.query)
                      }
                      className="w-full flex items-center justify-between rounded-xl bg-slate-50 dark:bg-navy-950/70 px-3 py-2 text-xs hover:bg-slate-100 dark:hover:bg-navy-800 text-left"
                    >
                      <div>
                        <div className="font-mono font-semibold text-slate-900 dark:text-white">
                          {s.callsign || s.query}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {s.airlineName || s.searchType}
                        </div>
                      </div>
                      <span className="text-[10px] text-slate-400">
                        {formatDateTime(s.searchedAt)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-900 p-4 shadow-sm space-y-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Building2 className="h-4 w-4 text-radar-amber" /> Major Hub Airports
              </h2>
              <div className="grid grid-cols-2 gap-2">
                {summary.featuredAirports.slice(0, 6).map((ap: AirportInfo) => (
                  <button
                    key={ap.icao}
                    type="button"
                    onClick={() => onOpenAirport(ap.icao)}
                    className="rounded-xl bg-slate-50 dark:bg-navy-950/70 p-2.5 text-left hover:bg-slate-100 dark:hover:bg-navy-800 border border-slate-200/70 dark:border-navy-800"
                  >
                    <div className="font-mono text-xs font-bold text-radar-cyan">
                      {ap.iata || ap.icao}
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                      {ap.city || ap.name}
                    </div>
                  </button>
                ))}
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-navy-800 bg-slate-50 dark:bg-navy-950/60 p-3 text-[11px] space-y-1">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
                    <Database className="h-3.5 w-3.5" /> PostgreSQL + PostGIS
                  </span>
                  <span
                    className={`font-semibold ${
                      summary.database.connected ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {summary.database.connected ? 'Connected' : 'Memory Fallback'}
                  </span>
                </div>
                {summary.database.error && (
                  <p className="text-[10px] text-slate-400 truncate" title={summary.database.error}>
                    {summary.database.error}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Saved Flights & Favourite Airports */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-900 p-4 shadow-sm space-y-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Bookmark className="h-4 w-4 text-radar-amber" /> Saved Flights
              </h2>
              {summary.savedFlights.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Bookmark any flight from the Live Map panel to monitor it here.
                </p>
              ) : (
                <div className="space-y-2">
                  {summary.savedFlights.map((f) => (
                    <button
                      key={f.icao24}
                      type="button"
                      onClick={() => onOpenFlightByHex(f.icao24)}
                      className="w-full flex items-center justify-between rounded-xl bg-slate-50 dark:bg-navy-950/70 px-3 py-2 text-xs hover:bg-slate-100 dark:hover:bg-navy-800"
                    >
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        {f.flightIata || f.callsign || f.icao24.toUpperCase()}
                      </span>
                      <span className="text-slate-400">{f.airlineName || f.icao24}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-900 p-4 shadow-sm space-y-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Star className="h-4 w-4 text-radar-amber" /> Favourite Airports
              </h2>
              {summary.favouriteAirports.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Star any airport in the Airports directory to pin quick access here.
                </p>
              ) : (
                <div className="space-y-2">
                  {summary.favouriteAirports.map((fav) => (
                    <button
                      key={fav.airportIcao}
                      type="button"
                      onClick={() => onOpenAirport(fav.airportIcao)}
                      className="w-full flex items-center justify-between rounded-xl bg-slate-50 dark:bg-navy-950/70 px-3 py-2 text-xs hover:bg-slate-100 dark:hover:bg-navy-800"
                    >
                      <span className="font-mono font-bold text-radar-cyan">
                        {fav.airport?.iata || fav.airportIcao} ({fav.airportIcao})
                      </span>
                      <span className="text-slate-400 truncate max-w-[220px]">
                        {fav.airport?.name || fav.airportIcao}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
