import { useCallback, useEffect, useMemo, useState } from 'react';
import { AboutView } from './components/AboutView';
import { AirportsView } from './components/AirportsView';
import { DashboardView } from './components/DashboardView';
import { LiveMapView } from './components/LiveMapView';
import { Navbar, NavTab } from './components/Navbar';
import { SearchView } from './components/SearchView';
import { useFlightsFeed } from './hooks/useFlightsFeed';
import {
  AircraftState,
  AirportInfo,
  FlightDetailsResponse,
} from './types/aviation';
import {
  addFavouriteAirportApi,
  fetchFavouriteAirports,
  fetchFlightDetails,
  fetchSavedFlights,
  removeFavouriteAirportApi,
  removeSavedFlightApi,
  saveFlightApi,
} from './utils/api';

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('map');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('skytrack_theme');
    return saved ? saved === 'dark' : true;
  });
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [quickSearch, setQuickSearch] = useState('');
  const [searchSeedQuery, setSearchSeedQuery] = useState('');

  const [selectedIcao24, setSelectedIcao24] = useState<string | null>(null);
  const [selectedDetails, setSelectedDetails] = useState<FlightDetailsResponse | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const [selectedAirportCode, setSelectedAirportCode] = useState<string | null>(null);
  const [focusCoords, setFocusCoords] = useState<{ lat: number; lon: number; zoom?: number } | null>(
    null
  );

  const [savedIcaos, setSavedIcaos] = useState<string[]>([]);
  const [favAirportIcaos, setFavAirportIcaos] = useState<string[]>([]);

  const { feed, loading, error, wsConnected, setViewportBbox, refreshNow } =
    useFlightsFeed(autoRefresh);

  // Sync dark class
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem('skytrack_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  // Load saved flights & favourite airports
  useEffect(() => {
    void fetchSavedFlights()
      .then((res) => setSavedIcaos(res.flights.map((f) => f.icao24)))
      .catch(() => undefined);
    void fetchFavouriteAirports()
      .then((res) => setFavAirportIcaos(res.airports.map((a) => a.airportIcao)))
      .catch(() => undefined);
  }, []);

  const selectFlight = useCallback(async (identifier: string, flyTo?: { lat: number; lon: number }) => {
    const clean = identifier.trim().toLowerCase();
    setSelectedIcao24(clean);
    setActiveTab('map');
    if (flyTo) {
      setFocusCoords({ lat: flyTo.lat, lon: flyTo.lon, zoom: 6.5 });
    }
    window.history.replaceState(null, '', `?flight=${encodeURIComponent(clean)}`);

    setDetailsLoading(true);
    try {
      const details = await fetchFlightDetails(clean);
      setSelectedDetails(details);
      if (details.aircraft && !flyTo) {
        setFocusCoords({
          lat: details.aircraft.latitude,
          lon: details.aircraft.longitude,
          zoom: 6.5,
        });
      }
    } catch {
      setSelectedDetails(null);
    } finally {
      setDetailsLoading(false);
    }
  }, []);

  // Support shareable URL ?flight=800739 or ?airport=VIDP on load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const flight = params.get('flight');
    const airport = params.get('airport');
    if (flight) {
      void selectFlight(flight);
    } else if (airport) {
      setSelectedAirportCode(airport);
      setActiveTab('airports');
    }
  }, [selectFlight]);

  const savedIcaoSet = useMemo(() => new Set(savedIcaos), [savedIcaos]);
  const favAirportSet = useMemo(() => new Set(favAirportIcaos), [favAirportIcaos]);

  const handleToggleSaveFlight = async (
    ac: AircraftState,
    details: FlightDetailsResponse | null
  ) => {
    if (savedIcaoSet.has(ac.icao24)) {
      await removeSavedFlightApi(ac.icao24);
      setSavedIcaos((prev) => prev.filter((id) => id !== ac.icao24));
    } else {
      await saveFlightApi({
        icao24: ac.icao24,
        callsign: ac.callsign,
        flightIata: ac.flightNumber,
        airlineName: ac.airline?.name ?? details?.metadata?.operator ?? null,
        depAirport: details?.route?.departure?.iata ?? details?.route?.departure?.icao ?? null,
        arrAirport: details?.route?.arrival?.iata ?? details?.route?.arrival?.icao ?? null,
      });
      setSavedIcaos((prev) => [ac.icao24, ...prev]);
    }
  };

  const handleToggleFavouriteAirport = async (ap: AirportInfo) => {
    if (favAirportSet.has(ap.icao)) {
      await removeFavouriteAirportApi(ap.icao);
      setFavAirportIcaos((prev) => prev.filter((c) => c !== ap.icao));
    } else {
      await addFavouriteAirportApi(ap.icao);
      setFavAirportIcaos((prev) => [ap.icao, ...prev]);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-navy-950 text-slate-900 dark:text-slate-100">
      <Navbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        feed={feed}
        wsConnected={wsConnected}
        quickSearch={quickSearch}
        onQuickSearchChange={setQuickSearch}
        onQuickSearchSubmit={() => {
          setSearchSeedQuery(quickSearch);
          setActiveTab('search');
        }}
      />

      <main className="flex-1">
        {activeTab === 'map' && (
          <LiveMapView
            feed={feed}
            loading={loading}
            error={error}
            darkMode={darkMode}
            autoRefresh={autoRefresh}
            onToggleAutoRefresh={() => setAutoRefresh((v) => !v)}
            onRefreshNow={() => void refreshNow()}
            onViewportChange={setViewportBbox}
            selectedIcao24={selectedIcao24}
            selectedDetails={selectedDetails}
            detailsLoading={detailsLoading}
            onSelectAircraft={(icao24) => void selectFlight(icao24)}
            onCloseDetails={() => {
              setSelectedIcao24(null);
              setSelectedDetails(null);
              window.history.replaceState(null, '', window.location.pathname);
            }}
            savedIcaoSet={savedIcaoSet}
            onToggleSaveFlight={(ac, det) => void handleToggleSaveFlight(ac, det)}
            onSelectAirport={(code) => {
              setSelectedAirportCode(code);
              setActiveTab('airports');
            }}
            focusCoords={focusCoords}
          />
        )}

        {activeTab === 'search' && (
          <SearchView
            initialQuery={searchSeedQuery}
            onInspectFlight={(ac) =>
              void selectFlight(ac.icao24, { lat: ac.latitude, lon: ac.longitude })
            }
          />
        )}

        {activeTab === 'airports' && (
          <AirportsView
            initialAirportCode={selectedAirportCode}
            favouriteIcaoSet={favAirportSet}
            onToggleFavouriteAirport={(ap) => void handleToggleFavouriteAirport(ap)}
            onFocusAirportOnMap={(ap) => {
              setFocusCoords({ lat: ap.latitude, lon: ap.longitude, zoom: 9 });
              setActiveTab('map');
            }}
            onInspectFlight={(ac) =>
              void selectFlight(ac.icao24, { lat: ac.latitude, lon: ac.longitude })
            }
          />
        )}

        {activeTab === 'dashboard' && (
          <DashboardView
            onOpenFlightByHex={(hex) => void selectFlight(hex)}
            onOpenAirport={(code) => {
              setSelectedAirportCode(code);
              setActiveTab('airports');
            }}
            onRunSearch={(q) => {
              setSearchSeedQuery(q);
              setActiveTab('search');
            }}
          />
        )}

        {activeTab === 'about' && <AboutView />}
      </main>
    </div>
  );
}

export default App;
