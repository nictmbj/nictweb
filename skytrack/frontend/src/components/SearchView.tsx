import {
  AlertCircle,
  ArrowRight,
  Compass,
  Gauge,
  Loader2,
  MapPin,
  Plane,
  Search,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { AircraftState } from '../types/aviation';
import { searchFlightsApi } from '../utils/api';
import { formatAltitude, formatHeading, formatSpeed, formatTimestamp } from '../utils/format';

interface SearchViewProps {
  initialQuery?: string;
  onInspectFlight: (ac: AircraftState) => void;
}

export function SearchView({ initialQuery = '', onInspectFlight }: SearchViewProps) {
  const [query, setQuery] = useState(initialQuery);
  const [airline, setAirline] = useState('');
  const [airport, setAirport] = useState('');
  const [registration, setRegistration] = useState('');
  const [icao24, setIcao24] = useState('');
  const [results, setResults] = useState<AircraftState[]>([]);
  const [meta, setMeta] = useState<{
    status: string;
    provider: string;
    totalInFeed: number;
    fetchedAtIso: string;
    message?: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runSearch = async (overrideQ?: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await searchFlightsApi({
        q: overrideQ ?? query,
        airline,
        airport,
        registration,
        icao24,
      });
      setResults(res.results);
      setMeta({
        status: res.status,
        provider: res.provider,
        totalInFeed: res.totalInFeed,
        fetchedAtIso: res.fetchedAtIso,
        message: res.message,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setQuery(initialQuery);
    void runSearch(initialQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runSearch();
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Search Live Flights</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Search across live ADS-B transmissions by flight number, callsign, airline, registration, ICAO24 hex, or nearby airport.
        </p>
      </div>

      {/* Search Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-900 p-4 sm:p-5 shadow-lg space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Flight Number, Callsign, Airline, or Keyword
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. AIC101, EK202, UAE, 800739, Air India"
                className="w-full rounded-xl border border-slate-200 dark:border-navy-600 bg-slate-50 dark:bg-navy-950 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Airport (Dep / Arr / Nearby)
            </label>
            <input
              type="text"
              value={airport}
              onChange={(e) => setAirport(e.target.value)}
              placeholder="IATA or ICAO (e.g. DEL, VIDP, JFK)"
              className="w-full rounded-xl border border-slate-200 dark:border-navy-600 bg-slate-50 dark:bg-navy-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Airline Filter
            </label>
            <input
              type="text"
              value={airline}
              onChange={(e) => setAirline(e.target.value)}
              placeholder="e.g. Emirates, IndiGo, Lufthansa"
              className="w-full rounded-xl border border-slate-200 dark:border-navy-600 bg-slate-50 dark:bg-navy-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Aircraft Registration
            </label>
            <input
              type="text"
              value={registration}
              onChange={(e) => setRegistration(e.target.value)}
              placeholder="e.g. VT-ANS, N123AA"
              className="w-full rounded-xl border border-slate-200 dark:border-navy-600 bg-slate-50 dark:bg-navy-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              ICAO24 Hex Address
            </label>
            <input
              type="text"
              value={icao24}
              onChange={(e) => setIcao24(e.target.value)}
              placeholder="e.g. 800739, a00001"
              className="w-full rounded-xl border border-slate-200 dark:border-navy-600 bg-slate-50 dark:bg-navy-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {meta ? (
              <>
                Source: <span className="text-radar-cyan font-medium">{meta.provider}</span> •{' '}
                {meta.totalInFeed.toLocaleString()} live aircraft in feed • Updated{' '}
                {formatTimestamp(meta.fetchedAtIso)}
              </>
            ) : (
              'Ready to query real-time feed'
            )}
          </div>
          <button
            type="submit"
            disabled={loading}
            className="flex items-center gap-2 rounded-xl bg-sky-500 hover:bg-sky-400 px-5 py-2 text-sm font-semibold text-navy-950 transition-colors disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            Search Live Feed
          </button>
        </div>
      </form>

      {/* Error / Feed Unavailable */}
      {(error || meta?.status === 'unavailable') && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-300">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
          <div>{error || meta?.message}</div>
        </div>
      )}

      {/* Results */}
      <div className="space-y-2.5">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {loading ? 'Searching...' : `${results.length} matching flights`}
        </div>

        {!loading && results.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-900 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No matching live aircraft found in the current ADS-B feed. Try another callsign, airline, or clear filters.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {results.map((ac) => (
              <button
                key={ac.icao24}
                type="button"
                onClick={() => onInspectFlight(ac)}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-900 p-4 text-left hover:border-sky-500/60 transition-all shadow-sm hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    {ac.airline?.logoUrl ? (
                      <img
                        src={ac.airline.logoUrl}
                        alt={ac.airline.name}
                        className="h-8 w-8 rounded-lg bg-white p-0.5 object-contain border border-slate-200 dark:border-navy-600"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/15 text-radar-cyan">
                        <Plane className="h-4 w-4" />
                      </div>
                    )}
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          {ac.flightNumber || ac.callsign || ac.icao24.toUpperCase()}
                        </span>
                        {ac.callsign && ac.flightNumber && ac.callsign !== ac.flightNumber && (
                          <span className="font-mono text-[11px] text-slate-400">{ac.callsign}</span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {ac.airline?.name || ac.originCountry || 'Unknown Operator'} • ICAO24{' '}
                        <span className="font-mono uppercase">{ac.icao24}</span>
                      </p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      ac.flightStatus === 'airborne'
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : ac.flightStatus === 'on_ground'
                        ? 'bg-amber-500/15 text-amber-400'
                        : 'bg-slate-500/15 text-slate-400'
                    }`}
                  >
                    {ac.flightStatus === 'airborne' ? 'Airborne' : ac.flightStatus === 'on_ground' ? 'On Ground' : 'Unknown'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 border-t border-slate-100 dark:border-navy-800 pt-2.5 text-[11px]">
                  <div className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                    <MapPin className="h-3 w-3 text-radar-cyan shrink-0" />
                    <span className="truncate">{formatAltitude(ac.altitudeM)}</span>
                  </div>
                  <div className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                    <Gauge className="h-3 w-3 text-radar-amber shrink-0" />
                    <span className="truncate">{formatSpeed(ac.velocityMs)}</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                    <span className="flex items-center gap-1">
                      <Compass className="h-3 w-3 text-emerald-400" />
                      {formatHeading(ac.headingDeg)}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-sky-400" />
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
