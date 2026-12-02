import {
  AircraftState,
  AirportBoardsResponse,
  AirportInfo,
  DashboardSummary,
  FavouriteAirportItem,
  FeedResponse,
  FlightDetailsResponse,
  SavedFlightItem,
} from '../types/aviation';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '';

function getClientId(): string {
  const key = 'skytrack_client_id';
  let id = localStorage.getItem(key);
  if (!id) {
    id = `st_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    localStorage.setItem(key, id);
  }
  return id;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'x-client-id': getClientId(),
      ...(init?.headers ?? {}),
    },
  });
  if (!resp.ok) {
    const body = await resp.json().catch(() => ({}));
    throw new Error(body.message || body.error || `HTTP ${resp.status}`);
  }
  return resp.json() as Promise<T>;
}

export function getWsUrl(): string {
  const configured = import.meta.env.VITE_WS_URL as string | undefined;
  if (configured) return configured;
  if (API_BASE) {
    return API_BASE.replace(/^http/, 'ws') + '/ws';
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}

export async function fetchLiveFlights(bbox?: {
  lamin: number;
  lomin: number;
  lamax: number;
  lomax: number;
}): Promise<FeedResponse> {
  const params = new URLSearchParams();
  if (bbox) {
    params.set('lamin', bbox.lamin.toFixed(4));
    params.set('lomin', bbox.lomin.toFixed(4));
    params.set('lamax', bbox.lamax.toFixed(4));
    params.set('lomax', bbox.lomax.toFixed(4));
  }
  const qs = params.toString();
  return requestJson<FeedResponse>(`/api/flights${qs ? `?${qs}` : ''}`);
}

export async function searchFlightsApi(params: Record<string, string | undefined>): Promise<{
  status: FeedResponse['status'];
  stale: boolean;
  ageSeconds: number;
  provider: string;
  fetchedAtIso: string;
  totalInFeed: number;
  matchCount: number;
  results: AircraftState[];
  message?: string;
}> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v && v.trim()) qs.set(k, v.trim());
  }
  return requestJson(`/api/flights/search?${qs.toString()}`);
}

export async function fetchFlightDetails(id: string): Promise<FlightDetailsResponse> {
  return requestJson<FlightDetailsResponse>(`/api/flights/${encodeURIComponent(id)}`);
}

export async function searchAirportsApi(q: string, limit = 30): Promise<{ count: number; airports: AirportInfo[] }> {
  return requestJson(`/api/airports?q=${encodeURIComponent(q)}&limit=${limit}`);
}

export async function fetchAirportsInBbox(bbox: {
  lamin: number;
  lomin: number;
  lamax: number;
  lomax: number;
}): Promise<{ count: number; airports: AirportInfo[] }> {
  const qs = new URLSearchParams({
    lamin: bbox.lamin.toFixed(4),
    lomin: bbox.lomin.toFixed(4),
    lamax: bbox.lamax.toFixed(4),
    lomax: bbox.lomax.toFixed(4),
    limit: '100',
  });
  return requestJson(`/api/airports?${qs.toString()}`);
}

export async function fetchAirportBoards(code: string): Promise<AirportBoardsResponse> {
  return requestJson(`/api/airports/${encodeURIComponent(code)}/boards`);
}

export async function fetchDashboardSummary(): Promise<DashboardSummary> {
  return requestJson('/api/dashboard/summary');
}

export async function fetchSavedFlights(): Promise<{ flights: SavedFlightItem[] }> {
  return requestJson('/api/user/saved-flights');
}

export async function saveFlightApi(payload: {
  icao24: string;
  callsign?: string | null;
  flightIata?: string | null;
  airlineName?: string | null;
  depAirport?: string | null;
  arrAirport?: string | null;
}): Promise<{ flight: SavedFlightItem }> {
  return requestJson('/api/user/saved-flights', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function removeSavedFlightApi(icao24: string): Promise<void> {
  await requestJson(`/api/user/saved-flights/${encodeURIComponent(icao24)}`, {
    method: 'DELETE',
  });
}

export async function fetchFavouriteAirports(): Promise<{ airports: FavouriteAirportItem[] }> {
  return requestJson('/api/user/favourite-airports');
}

export async function addFavouriteAirportApi(code: string): Promise<void> {
  await requestJson('/api/user/favourite-airports', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

export async function removeFavouriteAirportApi(icao: string): Promise<void> {
  await requestJson(`/api/user/favourite-airports/${encodeURIComponent(icao)}`, {
    method: 'DELETE',
  });
}

export async function fetchApiStatus(): Promise<Record<string, unknown>> {
  return requestJson('/api/status');
}
