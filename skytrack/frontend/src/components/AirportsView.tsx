import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  Loader2,
  MapPin,
  Plane,
  Search,
  Star,
} from 'lucide-react';
import maplibregl from 'maplibre-gl';
import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  AircraftState,
  AirportBoardsResponse,
  AirportInfo,
  AirportMovement,
} from '../types/aviation';
import { fetchAirportBoards, searchAirportsApi } from '../utils/api';
import { formatAltitude, formatDateTime, formatSpeed } from '../utils/format';

interface AirportsViewProps {
  initialAirportCode?: string | null;
  favouriteIcaoSet: Set<string>;
  onToggleFavouriteAirport: (ap: AirportInfo) => void;
  onFocusAirportOnMap: (ap: AirportInfo) => void;
  onInspectFlight: (ac: AircraftState) => void;
}

export function AirportsView({
  initialAirportCode,
  favouriteIcaoSet,
  onToggleFavouriteAirport,
  onFocusAirportOnMap,
  onInspectFlight,
}: AirportsViewProps) {
  const [query, setQuery] = useState(initialAirportCode || '');
  const [airports, setAirports] = useState<AirportInfo[]>([]);
  const [selected, setSelected] = useState<AirportBoardsResponse | null>(null);
  const [boardTab, setBoardTab] = useState<'arrivals' | 'departures' | 'nearby'>('arrivals');
  const [loadingList, setLoadingList] = useState(false);
  const [loadingBoard, setLoadingBoard] = useState(false);

  const mapRef = useRef<HTMLDivElement | null>(null);

  const loadList = async (q: string) => {
    setLoadingList(true);
    try {
      const res = await searchAirportsApi(q, 24);
      setAirports(res.airports);
    } finally {
      setLoadingList(false);
    }
  };

  const loadBoards = async (code: string) => {
    setLoadingBoard(true);
    try {
      const res = await fetchAirportBoards(code);
      setSelected(res);
      if (res.arrivals.length === 0 && res.departures.length === 0 && (res.nearbyTraffic?.count ?? 0) > 0) {
        setBoardTab('nearby');
      } else {
        setBoardTab('arrivals');
      }
    } catch {
      setSelected(null);
    } finally {
      setLoadingBoard(false);
    }
  };

  useEffect(() => {
    void loadList(initialAirportCode || '');
    if (initialAirportCode) {
      void loadBoards(initialAirportCode);
    } else {
      void loadBoards('VIDP');
    }
  }, [initialAirportCode]);

  useEffect(() => {
    if (!mapRef.current || !selected?.airport) return;
    const ap = selected.airport;
    const map = new maplibregl.Map({
      container: mapRef.current,
      style: {
        version: 8,
        sources: {
          carto: {
            type: 'raster',
            tiles: ['https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png'],
            tileSize: 256,
          },
        },
        layers: [{ id: 'carto', type: 'raster', source: 'carto' }],
      },
      center: [ap.longitude, ap.latitude],
      zoom: 10,
      attributionControl: false,
    });

    map.on('load', () => {
      map.addSource('ap-pin', {
        type: 'geojson',
        data: {
          type: 'Feature',
          properties: {},
          geometry: { type: 'Point', coordinates: [ap.longitude, ap.latitude] },
        },
      });
      map.addLayer({
        id: 'ap-pin-circle',
        type: 'circle',
        source: 'ap-pin',
        paint: {
          'circle-radius': 8,
          'circle-color': '#22d3ee',
          'circle-stroke-color': '#040914',
          'circle-stroke-width': 2.5,
        },
      });
    });

    return () => {
      map.remove();
    };
  }, [selected?.airport?.icao]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void loadList(query);
  };

  const renderMovements = (rows: AirportMovement[]) => {
    if (rows.length === 0) {
      return (
        <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
          {selected?.message || 'No schedule records available for this airport.'}
        </div>
      );
    }
    return (
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-950/60 text-[11px] uppercase text-slate-500 dark:text-slate-400">
            <tr>
              <th className="px-3 py-2.5">Flight</th>
              <th className="px-3 py-2.5">Airline</th>
              <th className="px-3 py-2.5">{boardTab === 'arrivals' ? 'Origin' : 'Destination'}</th>
              <th className="px-3 py-2.5">Scheduled</th>
              <th className="px-3 py-2.5">Estimated / Actual</th>
              <th className="px-3 py-2.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
            {rows.map((m, i) => (
              <tr key={`${m.flightIcao || m.flightIata || i}-${i}`} className="hover:bg-slate-50 dark:hover:bg-navy-800/40">
                <td className="px-3 py-2.5 font-mono font-semibold text-slate-900 dark:text-white">
                  {m.flightIata || m.flightIcao || m.callsign || '—'}
                </td>
                <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">
                  {m.airlineName || m.airlineIata || m.airlineIcao || '—'}
                </td>
                <td className="px-3 py-2.5">
                  <span className="font-mono font-medium text-radar-cyan">
                    {m.counterpartIata || m.counterpartIcao || '—'}
                  </span>
                  {m.counterpartName && (
                    <span className="ml-1.5 text-slate-500 dark:text-slate-400">{m.counterpartName}</span>
                  )}
                </td>
                <td className="px-3 py-2.5 font-mono text-slate-600 dark:text-slate-300">
                  {formatDateTime(m.scheduledTime)}
                </td>
                <td className="px-3 py-2.5 font-mono text-slate-600 dark:text-slate-300">
                  {formatDateTime(m.actualTime || m.estimatedTime)}
                </td>
                <td className="px-3 py-2.5">
                  <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-medium text-sky-400 capitalize">
                    {m.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Global Airports Directory</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Search 6,100+ worldwide airports, inspect coordinates, and monitor arrivals, departures, and live terminal airspace.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search IATA, ICAO, city, name..."
              className="w-full rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-sky-500 hover:bg-sky-400 px-4 py-2 text-sm font-semibold text-navy-950"
          >
            Find
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Airport Search Results List */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-900 overflow-hidden shadow-lg flex flex-col max-h-[680px]">
          <div className="border-b border-slate-200 dark:border-navy-700 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>Matching Airports</span>
            {loadingList && <Loader2 className="h-3.5 w-3.5 animate-spin text-radar-cyan" />}
          </div>
          <div className="divide-y divide-slate-100 dark:divide-navy-800 overflow-y-auto flex-1">
            {airports.map((ap) => {
              const active = selected?.airport.icao === ap.icao;
              return (
                <button
                  key={ap.icao}
                  type="button"
                  onClick={() => void loadBoards(ap.icao)}
                  className={`w-full px-4 py-3 text-left transition-colors flex items-center justify-between gap-2 ${
                    active
                      ? 'bg-sky-500/15 border-l-2 border-radar-cyan'
                      : 'hover:bg-slate-50 dark:hover:bg-navy-800/50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-sm text-slate-900 dark:text-white">
                        {ap.iata || ap.icao}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">{ap.icao}</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 truncate">{ap.name}</p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {ap.city ? `${ap.city}, ` : ''}
                      {ap.country}
                    </p>
                  </div>
                  <Building2 className="h-4 w-4 text-slate-400 shrink-0" />
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Airport Details + Boards */}
        <div className="lg:col-span-8 space-y-4">
          {loadingBoard && !selected ? (
            <div className="flex items-center justify-center rounded-2xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-900 p-16">
              <Loader2 className="h-6 w-6 animate-spin text-radar-cyan" />
            </div>
          ) : selected ? (
            <>
              {/* Airport Header + Map */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-2xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-900 p-4 shadow-lg">
                <div className="space-y-3 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-lg bg-sky-500/15 px-2.5 py-1 font-mono text-sm font-bold text-radar-cyan">
                        {selected.airport.iata || '—'} / {selected.airport.icao}
                      </span>
                      <span className="rounded bg-slate-100 dark:bg-navy-800 px-2 py-0.5 text-[10px] uppercase text-slate-500 dark:text-slate-400">
                        {selected.airport.type.replace('_', ' ')}
                      </span>
                    </div>
                    <h2 className="mt-2 text-lg font-bold text-slate-900 dark:text-white">
                      {selected.airport.name}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {selected.airport.city ? `${selected.airport.city}, ` : ''}
                      {selected.airport.country}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl bg-slate-50 dark:bg-navy-950 p-2.5 border border-slate-200 dark:border-navy-800">
                      <div className="text-[10px] text-slate-400">Coordinates</div>
                      <div className="font-mono text-slate-900 dark:text-white mt-0.5">
                        {selected.airport.latitude.toFixed(4)}, {selected.airport.longitude.toFixed(4)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-50 dark:bg-navy-950 p-2.5 border border-slate-200 dark:border-navy-800">
                      <div className="text-[10px] text-slate-400">Elevation</div>
                      <div className="font-mono text-slate-900 dark:text-white mt-0.5">
                        {selected.airport.elevationFt !== null
                          ? `${selected.airport.elevationFt.toLocaleString()} ft`
                          : 'Unavailable'}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleFavouriteAirport(selected.airport)}
                      className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium border transition-colors ${
                        favouriteIcaoSet.has(selected.airport.icao)
                          ? 'border-radar-amber bg-amber-500/15 text-radar-amber'
                          : 'border-slate-200 dark:border-navy-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-navy-800'
                      }`}
                    >
                      <Star className="h-3.5 w-3.5" />
                      {favouriteIcaoSet.has(selected.airport.icao) ? 'Favourited' : 'Favourite Airport'}
                    </button>

                    <button
                      type="button"
                      onClick={() => onFocusAirportOnMap(selected.airport)}
                      className="flex items-center gap-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 px-3 py-1.5 text-xs font-semibold text-navy-950"
                    >
                      <MapPin className="h-3.5 w-3.5" /> View on Live Map
                    </button>
                  </div>
                </div>

                <div className="h-48 md:h-auto min-h-[190px] overflow-hidden rounded-xl border border-slate-200 dark:border-navy-700">
                  <div ref={mapRef} className="h-full w-full" />
                </div>
              </div>

              {/* Arrivals / Departures / Live Nearby Traffic */}
              <div className="rounded-2xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-900 shadow-lg overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-navy-700 px-4 py-2.5">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setBoardTab('arrivals')}
                      className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                        boardTab === 'arrivals'
                          ? 'bg-sky-500/20 text-radar-cyan'
                          : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-navy-800'
                      }`}
                    >
                      <ArrowDownLeft className="h-3.5 w-3.5" /> Arrivals ({selected.arrivals.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setBoardTab('departures')}
                      className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                        boardTab === 'departures'
                          ? 'bg-sky-500/20 text-radar-cyan'
                          : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-navy-800'
                      }`}
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" /> Departures ({selected.departures.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setBoardTab('nearby')}
                      className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                        boardTab === 'nearby'
                          ? 'bg-sky-500/20 text-radar-cyan'
                          : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-navy-800'
                      }`}
                    >
                      <Plane className="h-3.5 w-3.5" /> Live Terminal Traffic (
                      {selected.nearbyTraffic?.count ?? 0})
                    </button>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    Board Source: {selected.source}
                  </span>
                </div>

                {boardTab === 'arrivals' && renderMovements(selected.arrivals)}
                {boardTab === 'departures' && renderMovements(selected.departures)}
                {boardTab === 'nearby' && (
                  <div className="divide-y divide-slate-100 dark:divide-navy-800">
                    {(selected.nearbyTraffic?.aircraft ?? []).length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                        No live ADS-B targets currently reported within ~55 km of {selected.airport.icao}.
                      </div>
                    ) : (
                      selected.nearbyTraffic!.aircraft.map((ac) => (
                        <button
                          key={ac.icao24}
                          type="button"
                          onClick={() => onInspectFlight(ac)}
                          className="w-full flex items-center justify-between px-4 py-3 text-left text-xs hover:bg-slate-50 dark:hover:bg-navy-800/40"
                        >
                          <div>
                            <span className="font-mono font-bold text-slate-900 dark:text-white">
                              {ac.flightNumber || ac.callsign || ac.icao24.toUpperCase()}
                            </span>
                            <span className="ml-2 text-slate-400">
                              {ac.airline?.name || ac.originCountry || 'Unknown Operator'}
                            </span>
                          </div>
                          <div className="flex items-center gap-4 font-mono text-[11px] text-slate-500 dark:text-slate-300">
                            <span>{formatAltitude(ac.altitudeM)}</span>
                            <span>{formatSpeed(ac.velocityMs)}</span>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
