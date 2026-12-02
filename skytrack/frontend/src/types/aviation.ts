export interface AirlineInfo {
  icao: string;
  iata: string | null;
  name: string;
  callsign: string | null;
  country: string | null;
  logoUrl: string | null;
}

export interface AirportInfo {
  icao: string;
  iata: string | null;
  name: string;
  city: string | null;
  country: string;
  region?: string | null;
  latitude: number;
  longitude: number;
  elevationFt: number | null;
  type: string;
  scheduled?: boolean;
}

export interface AircraftMetadataInfo {
  icao24: string;
  registration: string | null;
  manufacturer: string | null;
  model: string | null;
  typecode: string | null;
  operator: string | null;
  operatorIcao: string | null;
  source: string;
}

export interface RouteAirportNode {
  icao: string | null;
  iata: string | null;
  name: string | null;
  city: string | null;
  country: string | null;
  latitude: number | null;
  longitude: number | null;
  scheduledTime: string | null;
  estimatedTime: string | null;
  actualTime: string | null;
  terminal: string | null;
  gate: string | null;
}

export interface RouteSummary {
  flightCode: string | null;
  departure: RouteAirportNode | null;
  arrival: RouteAirportNode | null;
  status: string | null;
  source: string;
}

export interface AircraftState {
  icao24: string;
  callsign: string | null;
  flightNumber: string | null;
  originCountry: string | null;
  latitude: number;
  longitude: number;
  baroAltitudeM: number | null;
  geoAltitudeM: number | null;
  altitudeM: number | null;
  velocityMs: number | null;
  headingDeg: number | null;
  verticalRateMs: number | null;
  onGround: boolean | null;
  squawk: string | null;
  categoryCode: number | null;
  categoryLabel: string | null;
  timePosition: number | null;
  lastContact: number;
  lastUpdatedIso: string;
  dataSource: string;
  airline: AirlineInfo | null;
  registration: string | null;
  aircraftModel: string | null;
  aircraftTypecode: string | null;
  manufacturer: string | null;
  departureIcao: string | null;
  departureIata: string | null;
  arrivalIcao: string | null;
  arrivalIata: string | null;
  flightStatus: 'airborne' | 'on_ground' | 'unknown';
}

export interface TrailPoint {
  latitude: number;
  longitude: number;
  altitudeM: number | null;
  headingDeg: number | null;
  timestamp: number;
  onGround?: boolean | null;
  source: string;
}

export interface FlightDetailsResponse {
  aircraft: AircraftState | null;
  metadata: AircraftMetadataInfo | null;
  route: RouteSummary | null;
  trail: TrailPoint[];
  trailSource: string | null;
  lastUpdatedIso: string;
  unavailableReason?: string;
}

export interface FeedResponse {
  status: 'live' | 'cached' | 'unavailable';
  stale: boolean;
  ageSeconds: number;
  provider: string;
  authMode: 'oauth2' | 'anonymous' | 'secondary' | 'none';
  upstreamTimestamp: number | null;
  fetchedAtIso: string;
  totalInFeed: number;
  airborneCount: number | null;
  onGroundCount: number | null;
  airlinesRepresented: number;
  aircraft: AircraftState[];
  message?: string;
}

export interface AirportMovement {
  direction: 'arrival' | 'departure';
  flightIata: string | null;
  flightIcao: string | null;
  callsign: string | null;
  airlineName: string | null;
  airlineIata: string | null;
  airlineIcao: string | null;
  aircraftIcao24: string | null;
  aircraftRegistration: string | null;
  aircraftType: string | null;
  counterpartIata: string | null;
  counterpartIcao: string | null;
  counterpartName: string | null;
  scheduledTime: string | null;
  estimatedTime: string | null;
  actualTime: string | null;
  terminal: string | null;
  gate: string | null;
  status: string;
  source: string;
}

export interface AirportBoardsResponse {
  airport: AirportInfo;
  status: 'live' | 'partial' | 'unavailable';
  source: string;
  fetchedAtIso: string;
  arrivals: AirportMovement[];
  departures: AirportMovement[];
  message?: string;
  nearbyTraffic?: {
    status: FeedResponse['status'];
    provider: string;
    count: number;
    aircraft: AircraftState[];
  };
}

export interface SavedFlightItem {
  icao24: string;
  callsign: string | null;
  flightIata: string | null;
  airlineName: string | null;
  depAirport: string | null;
  arrAirport: string | null;
  notes: string | null;
  createdAt: string;
}

export interface FavouriteAirportItem {
  airportIcao: string;
  createdAt: string;
  airport: AirportInfo | null;
}

export interface SearchHistoryItem {
  id: number;
  query: string;
  searchType: string;
  matchedIcao: string | null;
  callsign: string | null;
  airlineName: string | null;
  routeLabel: string | null;
  searchedAt: string;
}

export interface DashboardSummary {
  feedStatus: FeedResponse['status'];
  stale: boolean;
  ageSeconds: number;
  provider: string;
  authMode: FeedResponse['authMode'];
  lastSuccessfulUpdateIso: string | null;
  lastAttemptIso: string | null;
  lastError: string | null;
  visibleAircraftInFeed: number;
  airborneCount: number | null;
  onGroundCount: number | null;
  airlinesRepresented: number;
  topAirlinesInFeed: Array<{ name: string; icao: string; iata: string | null; count: number }>;
  airportsDirectoryCount: number;
  featuredAirports: AirportInfo[];
  recentSearches: SearchHistoryItem[];
  savedFlights: SavedFlightItem[];
  favouriteAirports: FavouriteAirportItem[];
  websocketClients: number;
  database: { configured: boolean; connected: boolean; error: string | null };
  message?: string;
}

export interface AircraftFilterState {
  airline: string;
  aircraftType: string;
  minAltFt: string;
  maxAltFt: string;
  minSpeedKts: string;
  maxSpeedKts: string;
  status: 'all' | 'airborne' | 'on_ground';
}
