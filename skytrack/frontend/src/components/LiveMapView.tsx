import {
  AlertTriangle,
  Building2,
  Filter,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  X,
} from 'lucide-react';
import maplibregl from 'maplibre-gl';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AircraftFilterState,
  AircraftState,
  AirportInfo,
  FeedResponse,
  FlightDetailsResponse,
} from '../types/aviation';
import { fetchAirportsInBbox } from '../utils/api';
import { buildGreatCircleArc, formatTimestamp, metersToFeet, msToKnots } from '../utils/format';
import { FlightPanel } from './FlightPanel';

interface LiveMapViewProps {
  feed: FeedResponse | null;
  loading: boolean;
  error: string | null;
  darkMode: boolean;
  autoRefresh: boolean;
  onToggleAutoRefresh: () => void;
  onRefreshNow: () => void;
  onViewportChange: (bbox: { lamin: number; lomin: number; lamax: number; lomax: number }) => void;
  selectedIcao24: string | null;
  selectedDetails: FlightDetailsResponse | null;
  detailsLoading: boolean;
  onSelectAircraft: (icao24: string) => void;
  onCloseDetails: () => void;
  savedIcaoSet: Set<string>;
  onToggleSaveFlight: (ac: AircraftState, details: FlightDetailsResponse | null) => void;
  onSelectAirport: (code: string) => void;
  focusCoords?: { lat: number; lon: number; zoom?: number } | null;
}

function createAircraftIconImageData(fillColor: string, strokeColor: string): HTMLCanvasElement {
  const size = 48;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(size / 2, size / 2);

  // Classic crisp aviation silhouette pointing North (0 deg)
  ctx.beginPath();
  ctx.moveTo(0, -19); // nose
  ctx.lineTo(3, -12);
  ctx.lineTo(3, -5);
  ctx.lineTo(18, 4); // right wing tip
  ctx.lineTo(18, 7.5);
  ctx.lineTo(3, 3.5);
  ctx.lineTo(2.5, 12);
  ctx.lineTo(8, 16.5); // right tailplane
  ctx.lineTo(8, 19);
  ctx.lineTo(0, 16.5);
  ctx.lineTo(-8, 19); // left tailplane
  ctx.lineTo(-8, 16.5);
  ctx.lineTo(-2.5, 12);
  ctx.lineTo(-3, 3.5);
  ctx.lineTo(-18, 7.5); // left wing tip
  ctx.lineTo(-18, 4);
  ctx.lineTo(-3, -5);
  ctx.lineTo(-3, -12);
  ctx.closePath();

  ctx.fillStyle = fillColor;
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = strokeColor;
  ctx.stroke();

  return canvas;
}

const DEFAULT_FILTERS: AircraftFilterState = {
  airline: '',
  aircraftType: '',
  minAltFt: '',
  maxAltFt: '',
  minSpeedKts: '',
  maxSpeedKts: '',
  status: 'all',
};

export function LiveMapView({
  feed,
  loading,
  error,
  darkMode,
  autoRefresh,
  onToggleAutoRefresh,
  onRefreshNow,
  onViewportChange,
  selectedIcao24,
  selectedDetails,
  detailsLoading,
  onSelectAircraft,
  onCloseDetails,
  savedIcaoSet,
  onToggleSaveFlight,
  onSelectAirport,
  focusCoords,
}: LiveMapViewProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const mapLoadedRef = useRef(false);

  const [filters, setFilters] = useState<AircraftFilterState>(DEFAULT_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [showAirports, setShowAirports] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [visibleAirports, setVisibleAirports] = useState<AirportInfo[]>([]);

  const onSelectAircraftRef = useRef(onSelectAircraft);
  onSelectAircraftRef.current = onSelectAircraft;
  const onSelectAirportRef = useRef(onSelectAirport);
  onSelectAirportRef.current = onSelectAirport;
  const onViewportChangeRef = useRef(onViewportChange);
  onViewportChangeRef.current = onViewportChange;

  const filteredAircraft = useMemo(() => {
    const list = feed?.aircraft ?? [];
    const airlineQ = filters.airline.trim().toLowerCase();
    const typeQ = filters.aircraftType.trim().toLowerCase();
    const minAlt = filters.minAltFt ? Number(filters.minAltFt) : null;
    const maxAlt = filters.maxAltFt ? Number(filters.maxAltFt) : null;
    const minSpd = filters.minSpeedKts ? Number(filters.minSpeedKts) : null;
    const maxSpd = filters.maxSpeedKts ? Number(filters.maxSpeedKts) : null;

    return list.filter((ac) => {
      if (filters.status !== 'all' && ac.flightStatus !== filters.status) return false;
      if (airlineQ) {
        const hay = `${ac.airline?.name ?? ''} ${ac.airline?.iata ?? ''} ${ac.airline?.icao ?? ''} ${ac.callsign ?? ''}`.toLowerCase();
        if (!hay.includes(airlineQ)) return false;
      }
      if (typeQ) {
        const hay = `${ac.aircraftTypecode ?? ''} ${ac.aircraftModel ?? ''} ${ac.categoryLabel ?? ''}`.toLowerCase();
        if (!hay.includes(typeQ)) return false;
      }
      if (minAlt !== null || maxAlt !== null) {
        const altFt = metersToFeet(ac.altitudeM);
        if (altFt === null) return false;
        if (minAlt !== null && altFt < minAlt) return false;
        if (maxAlt !== null && altFt > maxAlt) return false;
      }
      if (minSpd !== null || maxSpd !== null) {
        const spdKts = msToKnots(ac.velocityMs);
        if (spdKts === null) return false;
        if (minSpd !== null && spdKts < minSpd) return false;
        if (maxSpd !== null && spdKts > maxSpd) return false;
      }
      return true;
    });
  }, [feed?.aircraft, filters]);

  const activeFilterCount = useMemo(() => {
    let n = 0;
    if (filters.airline) n++;
    if (filters.aircraftType) n++;
    if (filters.minAltFt || filters.maxAltFt) n++;
    if (filters.minSpeedKts || filters.maxSpeedKts) n++;
    if (filters.status !== 'all') n++;
    return n;
  }, [filters]);

  // Initialize MapLibre GL JS once
  useEffect(() => {
    if (!mapContainerRef.current) return;

    const tileUrl = darkMode
      ? 'https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png'
      : 'https://a.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png';

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: {
        version: 8,
        sources: {
          basemap: {
            type: 'raster',
            tiles: [tileUrl],
            tileSize: 256,
            attribution: '&copy; OpenStreetMap contributors &copy; CARTO | Telemetry: OpenSky Network',
          },
        },
        layers: [{ id: 'basemap-layer', type: 'raster', source: 'basemap' }],
      },
      center: [25, 24],
      zoom: 2.3,
      minZoom: 1.5,
      maxZoom: 16,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'bottom-right');
    mapRef.current = map;

    map.on('load', () => {
      mapLoadedRef.current = true;

      // Register crisp custom aircraft icons
      const amberCanvas = createAircraftIconImageData('#f5b700', '#040914');
      const cyanCanvas = createAircraftIconImageData('#22d3ee', '#040914');
      const selectedCanvas = createAircraftIconImageData('#ffffff', '#f5b700');

      const toImageData = (c: HTMLCanvasElement) =>
        c.getContext('2d')!.getImageData(0, 0, c.width, c.height);

      map.addImage('plane-amber', toImageData(amberCanvas));
      map.addImage('plane-cyan', toImageData(cyanCanvas));
      map.addImage('plane-selected', toImageData(selectedCanvas));

      // 1. Airports source & layer
      map.addSource('airports', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });

      map.addLayer({
        id: 'airports-circle',
        type: 'circle',
        source: 'airports',
        paint: {
          'circle-radius': ['case', ['==', ['get', 'type'], 'large_airport'], 5, 3.5],
          'circle-color': '#38bdf8',
          'circle-stroke-color': '#040914',
          'circle-stroke-width': 1.5,
          'circle-opacity': 0.85,
        },
      });

      map.addLayer({
        id: 'airports-label',
        type: 'symbol',
        source: 'airports',
        minzoom: 5.5,
        layout: {
          'text-field': ['coalesce', ['get', 'iata'], ['get', 'icao']],
          'text-size': 10,
          'text-offset': [0, 1.1],
          'text-anchor': 'top',
          'text-font': ['Open Sans Regular', 'Arial Unicode MS Regular'],
        },
        paint: {
          'text-color': '#7dd3fc',
          'text-halo-color': '#040914',
          'text-halo-width': 1.2,
        },
      });

      // 2. Selected Route Great-Circle Arc + Trail
      map.addSource('flight-route', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      map.addLayer({
        id: 'flight-route-line',
        type: 'line',
        source: 'flight-route',
        paint: {
          'line-color': '#f5b700',
          'line-width': 2.2,
          'line-dasharray': [3, 2],
          'line-opacity': 0.9,
        },
      });

      map.addSource('flight-trail', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      map.addLayer({
        id: 'flight-trail-line',
        type: 'line',
        source: 'flight-trail',
        paint: {
          'line-color': '#22d3ee',
          'line-width': 3,
          'line-opacity': 0.95,
        },
      });

      // 3. Aircraft GeoJSON Source with Clustering when zoomed out
      map.addSource('aircraft', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
        cluster: true,
        clusterMaxZoom: 5,
        clusterRadius: 46,
      });

      map.addLayer({
        id: 'aircraft-clusters',
        type: 'circle',
        source: 'aircraft',
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': [
            'step',
            ['get', 'point_count'],
            '#0ea5e9',
            30,
            '#22d3ee',
            150,
            '#f5b700',
          ],
          'circle-radius': ['step', ['get', 'point_count'], 15, 30, 20, 150, 26],
          'circle-opacity': 0.85,
          'circle-stroke-width': 2,
          'circle-stroke-color': '#040914',
        },
      });

      map.addLayer({
        id: 'aircraft-cluster-count',
        type: 'symbol',
        source: 'aircraft',
        filter: ['has', 'point_count'],
        layout: {
          'text-field': '{point_count_abbreviated}',
          'text-size': 11,
          'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
        },
        paint: {
          'text-color': '#040914',
        },
      });

      map.addLayer({
        id: 'aircraft-unclustered',
        type: 'symbol',
        source: 'aircraft',
        filter: ['!', ['has', 'point_count']],
        layout: {
          'icon-image': [
            'case',
            ['==', ['get', 'selected'], true],
            'plane-selected',
            ['==', ['get', 'onGround'], true],
            'plane-cyan',
            'plane-amber',
          ],
          'icon-size': ['interpolate', ['linear'], ['zoom'], 2, 0.48, 6, 0.65, 10, 0.85],
          'icon-rotate': ['coalesce', ['get', 'heading'], 0],
          'icon-rotation-alignment': 'map',
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
      });

      // Click cluster to zoom in
      map.on('click', 'aircraft-clusters', async (e) => {
        const features = map.queryRenderedFeatures(e.point, { layers: ['aircraft-clusters'] });
        const clusterId = features[0]?.properties?.cluster_id;
        const source = map.getSource('aircraft') as maplibregl.GeoJSONSource | undefined;
        if (!source || clusterId === undefined) return;
        const zoom = await source.getClusterExpansionZoom(clusterId);
        const coords = (features[0].geometry as GeoJSON.Point).coordinates as [number, number];
        map.easeTo({ center: coords, zoom: Math.min(zoom + 0.5, 10) });
      });

      // Click aircraft to inspect
      map.on('click', 'aircraft-unclustered', (e) => {
        const feat = e.features?.[0];
        const icao24 = feat?.properties?.icao24 as string | undefined;
        if (icao24) {
          onSelectAircraftRef.current(icao24);
        }
      });

      // Click airport pin
      map.on('click', 'airports-circle', (e) => {
        const feat = e.features?.[0];
        const code = (feat?.properties?.icao || feat?.properties?.iata) as string | undefined;
        if (code) {
          onSelectAirportRef.current(code);
        }
      });

      const pointerLayers = ['aircraft-clusters', 'aircraft-unclustered', 'airports-circle'];
      for (const layer of pointerLayers) {
        map.on('mouseenter', layer, () => {
          map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', layer, () => {
          map.getCanvas().style.cursor = '';
        });
      }

      // Sync airports & bbox on moveend
      const syncViewport = async () => {
        const b = map.getBounds();
        const bbox = {
          lamin: Math.max(-90, b.getSouth()),
          lomin: Math.max(-180, b.getWest()),
          lamax: Math.min(90, b.getNorth()),
          lomax: Math.min(180, b.getEast()),
        };
        if (map.getZoom() >= 4.2) {
          onViewportChangeRef.current(bbox);
        }
        if (map.getZoom() >= 4.0) {
          try {
            const res = await fetchAirportsInBbox(bbox);
            setVisibleAirports(res.airports);
          } catch {
            // Ignore airport bbox errors
          }
        } else {
          setVisibleAirports([]);
        }
      };

      map.on('moveend', () => {
        void syncViewport();
      });
      void syncViewport();
    });

    return () => {
      mapLoadedRef.current = false;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update basemap tile URL on theme toggle without losing layers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current) return;
    const src = map.getSource('basemap') as maplibregl.RasterTileSource | undefined;
    if (src && typeof src.setTiles === 'function') {
      const url = darkMode
        ? 'https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png'
        : 'https://a.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png';
      src.setTiles([url]);
    }
  }, [darkMode]);

  // Update aircraft GeoJSON source whenever filtered list or selected flight changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current) return;
    const src = map.getSource('aircraft') as maplibregl.GeoJSONSource | undefined;
    if (!src) return;

    const features: GeoJSON.Feature<GeoJSON.Point>[] = filteredAircraft.map((ac) => ({
      type: 'Feature',
      properties: {
        icao24: ac.icao24,
        callsign: ac.callsign || ac.icao24,
        heading: ac.headingDeg ?? 0,
        onGround: ac.onGround === true,
        selected: ac.icao24 === selectedIcao24,
      },
      geometry: {
        type: 'Point',
        coordinates: [ac.longitude, ac.latitude],
      },
    }));

    src.setData({ type: 'FeatureCollection', features });
  }, [filteredAircraft, selectedIcao24]);

  // Update airports GeoJSON source
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current) return;
    const src = map.getSource('airports') as maplibregl.GeoJSONSource | undefined;
    if (!src) return;
    if (!showAirports) {
      src.setData({ type: 'FeatureCollection', features: [] });
      return;
    }

    const features: GeoJSON.Feature<GeoJSON.Point>[] = visibleAirports.map((ap) => ({
      type: 'Feature',
      properties: {
        icao: ap.icao,
        iata: ap.iata,
        name: ap.name,
        type: ap.type,
      },
      geometry: {
        type: 'Point',
        coordinates: [ap.longitude, ap.latitude],
      },
    }));
    src.setData({ type: 'FeatureCollection', features });
  }, [visibleAirports, showAirports]);

  // Update selected aircraft trail & great-circle route
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current) return;

    const trailSrc = map.getSource('flight-trail') as maplibregl.GeoJSONSource | undefined;
    const routeSrc = map.getSource('flight-route') as maplibregl.GeoJSONSource | undefined;

    if (!selectedDetails || !selectedIcao24) {
      trailSrc?.setData({ type: 'FeatureCollection', features: [] });
      routeSrc?.setData({ type: 'FeatureCollection', features: [] });
      return;
    }

    if (trailSrc) {
      if (selectedDetails.trail.length > 1) {
        trailSrc.setData({
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              properties: {},
              geometry: {
                type: 'LineString',
                coordinates: selectedDetails.trail.map((t) => [t.longitude, t.latitude]),
              },
            },
          ],
        });
      } else {
        trailSrc.setData({ type: 'FeatureCollection', features: [] });
      }
    }

    if (routeSrc) {
      const dep = selectedDetails.route?.departure;
      const arr = selectedDetails.route?.arrival;
      if (
        dep &&
        arr &&
        typeof dep.longitude === 'number' &&
        typeof dep.latitude === 'number' &&
        typeof arr.longitude === 'number' &&
        typeof arr.latitude === 'number'
      ) {
        const arc = buildGreatCircleArc([dep.longitude, dep.latitude], [arr.longitude, arr.latitude], 56);
        routeSrc.setData({
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              properties: {},
              geometry: { type: 'LineString', coordinates: arc },
            },
          ],
        });
      } else {
        routeSrc.setData({ type: 'FeatureCollection', features: [] });
      }
    }
  }, [selectedDetails, selectedIcao24]);

  // Center map if external focusCoords requested (e.g. clicking View on Map from Search/Airport)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusCoords) return;
    map.flyTo({
      center: [focusCoords.lon, focusCoords.lat],
      zoom: focusCoords.zoom ?? 7,
      duration: 900,
    });
  }, [focusCoords]);

  const toggleFullscreen = async () => {
    if (!wrapperRef.current) return;
    if (!document.fullscreenElement) {
      await wrapperRef.current.requestFullscreen().catch(() => undefined);
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen().catch(() => undefined);
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    const handler = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  const selectedAircraft =
    selectedDetails?.aircraft ??
    filteredAircraft.find((a) => a.icao24 === selectedIcao24) ??
    null;

  return (
    <div
      ref={wrapperRef}
      className="relative flex h-[calc(100vh-3.5rem)] w-full overflow-hidden bg-navy-950"
    >
      {/* Map Area */}
      <div className="relative flex-1 h-full">
        <div ref={mapContainerRef} className="h-full w-full" />

        {/* Top-Left Controls & Filter Bar */}
        <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-2 max-w-[calc(100%-1.5rem)]">
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium shadow-lg backdrop-blur-md transition-colors ${
              showFilters || activeFilterCount > 0
                ? 'border-radar-amber bg-navy-900/95 text-radar-amber'
                : 'border-sky-900/60 bg-navy-900/90 text-slate-200 hover:bg-navy-800'
            }`}
          >
            <Filter className="h-3.5 w-3.5" />
            Filters
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-radar-amber px-1.5 py-0.2 text-[10px] font-bold text-navy-950">
                {activeFilterCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowAirports((v) => !v)}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium shadow-lg backdrop-blur-md transition-colors ${
              showAirports
                ? 'border-sky-500/60 bg-navy-900/90 text-radar-cyan'
                : 'border-sky-900/60 bg-navy-900/90 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Building2 className="h-3.5 w-3.5" />
            Airports {showAirports ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={onToggleAutoRefresh}
            className="flex items-center gap-1.5 rounded-lg border border-sky-900/60 bg-navy-900/90 px-3 py-1.5 text-xs font-medium text-slate-200 shadow-lg backdrop-blur-md hover:bg-navy-800"
          >
            {autoRefresh ? (
              <>
                <Pause className="h-3.5 w-3.5 text-emerald-400" /> Auto Live
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 text-amber-400" /> Paused
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onRefreshNow}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-lg border border-sky-900/60 bg-navy-900/90 px-2.5 py-1.5 text-xs font-medium text-slate-200 shadow-lg backdrop-blur-md hover:bg-navy-800 disabled:opacity-60"
            title="Refresh feed now"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-radar-cyan' : ''}`} />
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="flex items-center gap-1.5 rounded-lg border border-sky-900/60 bg-navy-900/90 px-2.5 py-1.5 text-xs font-medium text-slate-200 shadow-lg backdrop-blur-md hover:bg-navy-800"
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen map'}
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>

        {/* Filter Panel Popover */}
        {showFilters && (
          <div className="absolute top-14 left-3 z-30 w-80 max-w-[calc(100vw-1.5rem)] rounded-xl border border-sky-900/60 bg-navy-900/95 p-4 text-xs text-slate-200 shadow-2xl backdrop-blur-md space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-white">Filter Live Aircraft</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFilters(DEFAULT_FILTERS)}
                  className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-radar-cyan"
                >
                  <RotateCcw className="h-3 w-3" /> Reset
                </button>
                <button
                  type="button"
                  onClick={() => setShowFilters(false)}
                  className="text-slate-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Airline / Callsign</label>
                <input
                  type="text"
                  value={filters.airline}
                  onChange={(e) => setFilters((f) => ({ ...f, airline: e.target.value }))}
                  placeholder="e.g. Air India, EK, IGO"
                  className="w-full rounded-lg border border-navy-600 bg-navy-950 px-2.5 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Aircraft Type</label>
                <input
                  type="text"
                  value={filters.aircraftType}
                  onChange={(e) => setFilters((f) => ({ ...f, aircraftType: e.target.value }))}
                  placeholder="e.g. B788, Heavy, Rotor"
                  className="w-full rounded-lg border border-navy-600 bg-navy-950 px-2.5 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Flight Status</label>
              <div className="grid grid-cols-3 gap-1">
                {(['all', 'airborne', 'on_ground'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setFilters((f) => ({ ...f, status: s }))}
                    className={`rounded-lg py-1.5 text-[11px] font-medium border ${
                      filters.status === s
                        ? 'border-radar-cyan bg-sky-500/20 text-radar-cyan'
                        : 'border-navy-700 bg-navy-950 text-slate-400'
                    }`}
                  >
                    {s === 'all' ? 'All' : s === 'airborne' ? 'Airborne' : 'On Ground'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Min Alt (ft)</label>
                <input
                  type="number"
                  value={filters.minAltFt}
                  onChange={(e) => setFilters((f) => ({ ...f, minAltFt: e.target.value }))}
                  placeholder="0"
                  className="w-full rounded-lg border border-navy-600 bg-navy-950 px-2.5 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Max Alt (ft)</label>
                <input
                  type="number"
                  value={filters.maxAltFt}
                  onChange={(e) => setFilters((f) => ({ ...f, maxAltFt: e.target.value }))}
                  placeholder="45000"
                  className="w-full rounded-lg border border-navy-600 bg-navy-950 px-2.5 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Min Speed (kts)</label>
                <input
                  type="number"
                  value={filters.minSpeedKts}
                  onChange={(e) => setFilters((f) => ({ ...f, minSpeedKts: e.target.value }))}
                  placeholder="0"
                  className="w-full rounded-lg border border-navy-600 bg-navy-950 px-2.5 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Max Speed (kts)</label>
                <input
                  type="number"
                  value={filters.maxSpeedKts}
                  onChange={(e) => setFilters((f) => ({ ...f, maxSpeedKts: e.target.value }))}
                  placeholder="650"
                  className="w-full rounded-lg border border-navy-600 bg-navy-950 px-2.5 py-1.5 text-xs text-white"
                />
              </div>
            </div>
          </div>
        )}

        {/* Unavailable / Stale Warning Banner */}
        {(error || feed?.status === 'unavailable' || feed?.stale) && (
          <div className="absolute top-14 right-3 z-20 max-w-md rounded-xl border border-amber-500/40 bg-navy-900/95 px-3.5 py-2.5 text-xs text-amber-300 shadow-xl backdrop-blur-md flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
            <div>
              <div className="font-semibold">
                {feed?.status === 'unavailable' ? 'Live Data Unavailable' : 'Cached Feed Notice'}
              </div>
              <p className="text-[11px] text-amber-200/80 mt-0.5">{feed?.message || error}</p>
            </div>
          </div>
        )}

        {/* Bottom-Left Telemetry Source Attribution */}
        <div className="absolute bottom-3 left-3 z-20 rounded-xl border border-sky-900/60 bg-navy-900/90 px-3 py-2 text-[11px] text-slate-300 shadow-lg backdrop-blur-md space-y-0.5">
          <div className="flex items-center gap-2 font-medium text-white">
            <span
              className={`h-2 w-2 rounded-full ${
                feed?.status === 'live'
                  ? 'bg-emerald-400'
                  : feed?.status === 'cached'
                  ? 'bg-amber-400'
                  : 'bg-rose-400'
              }`}
            />
            <span>
              Showing {filteredAircraft.length.toLocaleString()}
              {feed && filteredAircraft.length !== feed.totalInFeed
                ? ` of ${feed.totalInFeed.toLocaleString()}`
                : ''}{' '}
              aircraft in feed
            </span>
          </div>
          <div className="text-[10px] text-slate-400">
            Source: <span className="text-radar-cyan">{feed?.provider ?? 'Connecting...'}</span> •
            Updated: <span className="font-mono">{formatTimestamp(feed?.fetchedAtIso)}</span>
          </div>
        </div>
      </div>

      {/* Right Flight Information Drawer */}
      {selectedIcao24 && (
        <div className="fixed inset-y-14 right-0 z-30 w-full sm:static sm:inset-auto sm:w-96 sm:shrink-0 h-[calc(100vh-3.5rem)]">
          <FlightPanel
            details={selectedDetails}
            loading={detailsLoading}
            isSaved={savedIcaoSet.has(selectedIcao24)}
            onToggleSave={() => {
              if (selectedAircraft) {
                onToggleSaveFlight(selectedAircraft, selectedDetails);
              }
            }}
            onSelectAirport={onSelectAirport}
            onClose={onCloseDetails}
          />
        </div>
      )}
    </div>
  );
}
