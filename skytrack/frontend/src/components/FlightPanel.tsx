import {
  ArrowDownRight,
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  Clock,
  Compass,
  Gauge,
  Globe2,
  Loader2,
  MapPin,
  Plane,
  Route,
  Share2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import { FlightDetailsResponse } from '../types/aviation';
import {
  buildGreatCircleArc,
  formatAltitude,
  formatDateTime,
  formatHeading,
  formatSpeed,
  formatTimestamp,
  formatVerticalSpeed,
} from '../utils/format';

interface FlightPanelProps {
  details: FlightDetailsResponse | null;
  loading: boolean;
  isSaved: boolean;
  onToggleSave: () => void;
  onSelectAirport: (code: string) => void;
  onClose: () => void;
}

export function FlightPanel({
  details,
  loading,
  isSaved,
  onToggleSave,
  onSelectAirport,
  onClose,
}: FlightPanelProps) {
  const [copied, setCopied] = useState(false);
  const miniMapContainerRef = useRef<HTMLDivElement | null>(null);
  const miniMapRef = useRef<maplibregl.Map | null>(null);

  const ac = details?.aircraft ?? null;
  const meta = details?.metadata ?? null;
  const route = details?.route ?? null;
  const trail = details?.trail ?? [];

  // Mini route map inside the Flight Information Panel
  useEffect(() => {
    if (!miniMapContainerRef.current || !ac) return;

    const depLon = route?.departure?.longitude;
    const depLat = route?.departure?.latitude;
    const arrLon = route?.arrival?.longitude;
    const arrLat = route?.arrival?.latitude;

    const map = new maplibregl.Map({
      container: miniMapContainerRef.current,
      style: {
        version: 8,
        sources: {
          carto: {
            type: 'raster',
            tiles: ['https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png'],
            tileSize: 256,
          },
        },
        layers: [{ id: 'carto-layer', type: 'raster', source: 'carto' }],
      },
      center: [ac.longitude, ac.latitude],
      zoom: 4,
      interactive: true,
      attributionControl: false,
    });
    miniMapRef.current = map;

    map.on('load', () => {
      const bounds = new maplibregl.LngLatBounds();
      bounds.extend([ac.longitude, ac.latitude]);

      if (typeof depLon === 'number' && typeof depLat === 'number' && typeof arrLon === 'number' && typeof arrLat === 'number') {
        bounds.extend([depLon, depLat]);
        bounds.extend([arrLon, arrLat]);
        const arc = buildGreatCircleArc([depLon, depLat], [arrLon, arrLat], 48);
        map.addSource('mini-route', {
          type: 'geojson',
          data: {
            type: 'Feature',
            properties: {},
            geometry: { type: 'LineString', coordinates: arc },
          },
        });
        map.addLayer({
          id: 'mini-route-line',
          type: 'line',
          source: 'mini-route',
          paint: {
            'line-color': '#f5b700',
            'line-width': 2,
            'line-dasharray': [2, 2],
          },
        });
      }

      if (trail.length > 1) {
        const coords = trail.map((t) => [t.longitude, t.latitude] as [number, number]);
        for (const c of coords) bounds.extend(c);
        map.addSource('mini-trail', {
          type: 'geojson',
          data: {
            type: 'Feature',
            properties: {},
            geometry: { type: 'LineString', coordinates: coords },
          },
        });
        map.addLayer({
          id: 'mini-trail-line',
          type: 'line',
          source: 'mini-trail',
          paint: { 'line-color': '#22d3ee', 'line-width': 2.5 },
        });
      }

      map.addSource('mini-plane', {
        type: 'geojson',
        data: {
          type: 'Feature',
          properties: {},
          geometry: { type: 'Point', coordinates: [ac.longitude, ac.latitude] },
        },
      });
      map.addLayer({
        id: 'mini-plane-dot',
        type: 'circle',
        source: 'mini-plane',
        paint: {
          'circle-radius': 6,
          'circle-color': '#f5b700',
          'circle-stroke-color': '#040914',
          'circle-stroke-width': 2,
        },
      });

      if (!bounds.isEmpty()) {
        map.fitBounds(bounds, { padding: 30, maxZoom: 6, duration: 0 });
      }
    });

    return () => {
      map.remove();
      miniMapRef.current = null;
    };
  }, [ac?.icao24, ac?.latitude, ac?.longitude, route?.departure?.latitude, route?.arrival?.latitude, trail.length]);

  const handleShare = async () => {
    if (!ac) return;
    const url = `${window.location.origin}/?flight=${encodeURIComponent(ac.icao24)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.history.replaceState(null, '', `?flight=${encodeURIComponent(ac.icao24)}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <aside className="flex h-full w-full flex-col bg-white dark:bg-navy-900 border-l border-slate-200 dark:border-sky-900/50 shadow-2xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-950/70 px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          {ac?.airline?.logoUrl ? (
            <img
              src={ac.airline.logoUrl}
              alt={ac.airline.name}
              className="h-9 w-9 rounded-lg bg-white p-1 object-contain border border-slate-200 dark:border-navy-600 shrink-0"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-500/15 text-radar-cyan shrink-0">
              <Plane className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-mono text-base font-bold text-slate-900 dark:text-white truncate">
                {ac?.flightNumber || ac?.callsign || ac?.icao24.toUpperCase() || 'Flight Details'}
              </h2>
              {ac && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                    ac.flightStatus === 'airborne'
                      ? 'bg-emerald-500/15 text-emerald-500'
                      : ac.flightStatus === 'on_ground'
                      ? 'bg-amber-500/15 text-amber-400'
                      : 'bg-slate-500/15 text-slate-400'
                  }`}
                >
                  {ac.flightStatus === 'airborne'
                    ? 'Airborne'
                    : ac.flightStatus === 'on_ground'
                    ? 'On Ground'
                    : 'Unknown'}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {ac?.airline?.name || meta?.operator || ac?.originCountry || 'Operator unavailable'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {ac && (
            <>
              <button
                type="button"
                onClick={onToggleSave}
                title={isSaved ? 'Remove from saved flights' : 'Save flight'}
                className={`rounded-lg p-1.5 transition-colors ${
                  isSaved
                    ? 'bg-amber-500/20 text-radar-amber'
                    : 'text-slate-500 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-navy-800'
                }`}
              >
                {isSaved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={handleShare}
                title="Copy shareable flight link"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-navy-800"
              >
                <Share2 className="h-4 w-4" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-navy-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {copied && (
        <div className="bg-emerald-500/15 border-b border-emerald-500/30 px-4 py-1.5 text-xs text-emerald-400 font-medium">
          Shareable link copied to clipboard!
        </div>
      )}

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {loading && !ac ? (
          <div className="flex flex-col items-center justify-center py-14 text-slate-400 gap-2">
            <Loader2 className="h-6 w-6 animate-spin text-radar-cyan" />
            <span className="text-xs">Loading live telemetry & route enrichment...</span>
          </div>
        ) : !ac ? (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-300">
            {details?.unavailableReason || 'Aircraft telemetry unavailable in the current live feed.'}
          </div>
        ) : (
          <>
            {/* Route Mini-Map */}
            <div className="relative h-40 w-full overflow-hidden rounded-xl border border-slate-200 dark:border-navy-700 bg-navy-950">
              <div ref={miniMapContainerRef} className="h-full w-full" />
              <div className="pointer-events-none absolute bottom-2 left-2 rounded bg-navy-950/80 px-2 py-0.5 text-[10px] font-mono text-slate-300 border border-navy-700">
                {ac.latitude.toFixed(4)}°, {ac.longitude.toFixed(4)}°
              </div>
              {loading && (
                <div className="absolute top-2 right-2 flex items-center gap-1 rounded bg-navy-950/85 px-2 py-0.5 text-[10px] text-radar-cyan">
                  <Loader2 className="h-3 w-3 animate-spin" /> Enriching...
                </div>
              )}
            </div>

            {/* Route Card */}
            <div className="rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800/50 p-3.5">
              <div className="flex items-center justify-between mb-2">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <Route className="h-3.5 w-3.5 text-radar-amber" /> Flight Route
                </span>
                <span className="text-[10px] text-slate-400">
                  {route?.source || 'No route in live feed'}
                </span>
              </div>

              {route && (route.departure || route.arrival) ? (
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                  <button
                    type="button"
                    disabled={!route.departure?.icao && !route.departure?.iata}
                    onClick={() => {
                      const code = route.departure?.icao || route.departure?.iata;
                      if (code) onSelectAirport(code);
                    }}
                    className="text-left group disabled:cursor-default"
                  >
                    <div className="font-mono text-lg font-bold text-slate-900 dark:text-white group-hover:text-radar-cyan transition-colors">
                      {route.departure?.iata || route.departure?.icao || '—'}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {route.departure?.city || route.departure?.name || 'Departure unavailable'}
                    </div>
                    {(route.departure?.estimatedTime || route.departure?.scheduledTime) && (
                      <div className="text-[10px] text-emerald-400 mt-0.5">
                        Dep: {formatDateTime(route.departure.estimatedTime || route.departure.scheduledTime)}
                      </div>
                    )}
                  </button>

                  <div className="flex flex-col items-center px-1">
                    <Plane className="h-4 w-4 text-radar-amber rotate-90" />
                    <div className="h-px w-8 bg-slate-300 dark:bg-navy-600 mt-1" />
                  </div>

                  <button
                    type="button"
                    disabled={!route.arrival?.icao && !route.arrival?.iata}
                    onClick={() => {
                      const code = route.arrival?.icao || route.arrival?.iata;
                      if (code) onSelectAirport(code);
                    }}
                    className="text-right group disabled:cursor-default"
                  >
                    <div className="font-mono text-lg font-bold text-slate-900 dark:text-white group-hover:text-radar-cyan transition-colors">
                      {route.arrival?.iata || route.arrival?.icao || '—'}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {route.arrival?.city || route.arrival?.name || 'Destination unavailable'}
                    </div>
                    {(route.arrival?.estimatedTime || route.arrival?.scheduledTime) && (
                      <div className="text-[10px] text-sky-400 mt-0.5">
                        Est Arr: {formatDateTime(route.arrival.estimatedTime || route.arrival.scheduledTime)}
                      </div>
                    )}
                  </button>
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Origin/destination airports are not broadcast via ADS-B and no schedule record matched this callsign.
                </p>
              )}
            </div>

            {/* Live Telemetry Grid */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800/40 p-3">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <ArrowUpRight className="h-3.5 w-3.5 text-radar-cyan" /> Altitude
                </div>
                <div className="mt-1 font-mono text-xs font-semibold text-slate-900 dark:text-white">
                  {formatAltitude(ac.altitudeM)}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800/40 p-3">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <Gauge className="h-3.5 w-3.5 text-radar-amber" /> Ground Speed
                </div>
                <div className="mt-1 font-mono text-xs font-semibold text-slate-900 dark:text-white">
                  {formatSpeed(ac.velocityMs)}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800/40 p-3">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <Compass className="h-3.5 w-3.5 text-emerald-400" /> Heading (Track)
                </div>
                <div className="mt-1 font-mono text-xs font-semibold text-slate-900 dark:text-white">
                  {formatHeading(ac.headingDeg)}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800/40 p-3">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <ArrowDownRight className="h-3.5 w-3.5 text-purple-400" /> Vertical Speed
                </div>
                <div className="mt-1 font-mono text-xs font-semibold text-slate-900 dark:text-white">
                  {formatVerticalSpeed(ac.verticalRateMs)}
                </div>
              </div>
            </div>

            {/* Aircraft & Transponder Metadata */}
            <div className="rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800/40 divide-y divide-slate-200 dark:divide-navy-700 text-xs">
              <div className="flex justify-between px-3.5 py-2">
                <span className="text-slate-500 dark:text-slate-400">Flight Number</span>
                <span className="font-mono font-medium text-slate-900 dark:text-white">
                  {ac.flightNumber || 'Unavailable'}
                </span>
              </div>
              <div className="flex justify-between px-3.5 py-2">
                <span className="text-slate-500 dark:text-slate-400">Callsign</span>
                <span className="font-mono font-medium text-slate-900 dark:text-white">
                  {ac.callsign || 'Unavailable'}
                </span>
              </div>
              <div className="flex justify-between px-3.5 py-2">
                <span className="text-slate-500 dark:text-slate-400">Aircraft Model</span>
                <span className="font-medium text-slate-900 dark:text-white text-right">
                  {ac.aircraftModel || meta?.model
                    ? `${ac.manufacturer ?? meta?.manufacturer ?? ''} ${ac.aircraftModel ?? meta?.model}`.trim()
                    : ac.categoryLabel || 'Unavailable'}
                </span>
              </div>
              <div className="flex justify-between px-3.5 py-2">
                <span className="text-slate-500 dark:text-slate-400">Type Code (ICAO)</span>
                <span className="font-mono font-medium text-slate-900 dark:text-white">
                  {ac.aircraftTypecode || meta?.typecode || 'Unavailable'}
                </span>
              </div>
              <div className="flex justify-between px-3.5 py-2">
                <span className="text-slate-500 dark:text-slate-400">Registration</span>
                <span className="font-mono font-medium text-slate-900 dark:text-white">
                  {ac.registration || meta?.registration || 'Unavailable'}
                </span>
              </div>
              <div className="flex justify-between px-3.5 py-2">
                <span className="text-slate-500 dark:text-slate-400">ICAO24 Hex</span>
                <span className="font-mono font-medium text-slate-900 dark:text-white uppercase">
                  {ac.icao24}
                </span>
              </div>
              <div className="flex justify-between px-3.5 py-2">
                <span className="text-slate-500 dark:text-slate-400">Squawk</span>
                <span className="font-mono font-medium text-slate-900 dark:text-white">
                  {ac.squawk || 'Unavailable'}
                </span>
              </div>
              <div className="flex justify-between px-3.5 py-2">
                <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <MapPin className="h-3 w-3" /> Coordinates
                </span>
                <span className="font-mono font-medium text-slate-900 dark:text-white">
                  {ac.latitude.toFixed(4)}, {ac.longitude.toFixed(4)}
                </span>
              </div>
              <div className="flex justify-between px-3.5 py-2">
                <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <Globe2 className="h-3 w-3" /> Data Source
                </span>
                <span className="font-medium text-radar-cyan">{ac.dataSource}</span>
              </div>
              <div className="flex justify-between px-3.5 py-2">
                <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <Clock className="h-3 w-3" /> Last Position Update
                </span>
                <span className="font-mono text-slate-900 dark:text-white">
                  {formatTimestamp(ac.lastUpdatedIso)}
                </span>
              </div>
            </div>

            {/* Trail info */}
            <div className="rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800/30 p-3 text-[11px] text-slate-500 dark:text-slate-400">
              <strong className="text-slate-700 dark:text-slate-200">Flight Trail:</strong>{' '}
              {trail.length > 1
                ? `${trail.length} verified track waypoints (${details?.trailSource ?? 'Observed'}).`
                : 'No historical waypoints available yet for this aircraft in the current session/window.'}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
