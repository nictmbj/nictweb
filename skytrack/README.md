# SkyTrack – Live Flight Tracker

A production-ready, real-time global aviation tracking web application built with **React + Vite + TypeScript + Tailwind CSS + MapLibre GL JS**, backed by **Node.js + Express + WebSockets + Prisma ORM + PostgreSQL/PostGIS**.

SkyTrack ingests genuine live ADS-B aircraft positions, tracks, registrations, and airport movements from legitimate aviation APIs. **It never fabricates synthetic flight data.**

---

## Key Features

- **Interactive World Radar Map (MapLibre GL JS):**
  - Displays actual live aircraft positions with aircraft-shaped icons rotated dynamically by `true_track` heading.
  - Native WebGL GeoJSON clustering when zoomed out, transitioning smoothly to individual aircraft markers on zoom-in.
  - Real-time flight trails (`OpenSky /tracks/all` + backend observed position history) and great-circle route arcs.
  - Filter aircraft by airline, aircraft type/category, altitude (ft), ground speed (kts), and airborne/on-ground status.
  - Full-screen map mode, light & dark radar themes, and live airport markers.
- **Flight Search & Telemetry Panel:**
  - Search by flight number (e.g., `AI101` / `AIC101`), callsign, airline name, aircraft registration, ICAO24 hex address, or airport.
  - Detailed side panel with route mini-map, altitude, ground speed, heading, vertical speed, squawk, coordinates, registration, aircraft model, data source, and last-updated timestamp.
  - Save flights, copy shareable flight URLs (`/?flight=<icao24>`), and view recent search history.
- **Global Airports Module:**
  - 6,169 real Public Domain airports from OurAirports with IATA/ICAO codes, city, country, elevation, and coordinates.
  - Airport location map, Favourite Airports, Arrivals & Departures boards (via Aviationstack, AirLabs, or OpenSky OAuth2), and live nearby ADS-B terminal traffic.
- **Operations Dashboard:**
  - Shows active feed aircraft count (explicitly scoped to the connected feed, never misrepresented as a global total), airborne vs. on-ground counts, represented airlines, top active carriers, recent searches, database status, and last successful API update.

---

## Aviation Data Providers & Where to Enter Your API Keys

SkyTrack works **immediately out-of-the-box** using OpenSky Network's anonymous live state vector feed, `adsb.lol` secondary ADS-B lookups, `hexdb.io` aircraft/route metadata, and the bundled OurAirports directory.

To unlock higher rate limits, 1-hour flight tracks, and full commercial airline timetables/airport boards, add your credentials in **`skytrack/backend/.env`**:

1. **OpenSky Network OAuth2 (Recommended — Free 4,000+ credits/day):**
   - Create an account at [opensky-network.org](https://opensky-network.org/), go to **Account → API Client**, and create an OAuth2 client.
   - Enter `OPENSKY_CLIENT_ID` and `OPENSKY_CLIENT_SECRET` in `backend/.env`.
2. **Aviationstack (Schedules, Estimated Arrival/Departure Times, Airport Boards):**
   - Get a key at [aviationstack.com](https://aviationstack.com/).
   - Enter `AVIATIONSTACK_API_KEY` in `backend/.env`.
3. **AirLabs (Alternative Schedules & Airport Boards):**
   - Get a key at [airlabs.co](https://airlabs.co/).
   - Enter `AIRLABS_API_KEY` in `backend/.env`.
4. **Optional Backend Write Key:**
   - Set `SKYTRACK_API_KEY` in `backend/.env` to require `x-api-key` authentication on mutation routes (`/api/user/*`).

> **Security:** All API keys live strictly on the backend in `backend/.env` and are never exposed in frontend code.

---

## Local Installation & Setup

### Prerequisites
- **Node.js 20+ (v24 LTS recommended)** and `npm`
- **PostgreSQL 15+ with PostGIS** (via Docker, Supabase, Neon, or local PostgreSQL)

### 1. Start PostgreSQL + PostGIS (Optional Local Docker)
```bash
cd skytrack
docker compose up -d
```
*(Skip this if using Supabase or Neon PostgreSQL — paste your connection string into `backend/.env` as `DATABASE_URL`.)*

### 2. Configure Environment Variables
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```
Edit `backend/.env` with your `DATABASE_URL` and any optional aviation API keys.

### 3. Install Backend Dependencies, Migrate & Seed Database
```bash
cd skytrack/backend
npm install
npx prisma generate
npx prisma migrate deploy
npm run prisma:seed
```
> Note: If `DATABASE_URL` is not running yet during initial local preview, the backend still starts and operates using in-memory caching for saved flights, favourites, and search history while reporting `database.connected: false` in `/api/status`.

### 4. Start the Backend Server
```bash
cd skytrack/backend
npm run dev
```
Backend REST API runs at `http://localhost:4000` and WebSocket hub at `ws://localhost:4000/ws`.

### 5. Install & Start the Frontend
```bash
cd skytrack/frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

### 6. Run Backend Tests
```bash
cd skytrack/backend
npm test
```

---

## Cloud Deployment Guide (GitHub → Supabase/Neon → Render → Vercel)

### 1. Push to GitHub
```bash
cd skytrack
git init
git add .
git commit -m "Initial SkyTrack Live Flight Tracker release"
git branch -M main
git remote add origin https://github.com/<your-username>/skytrack.git
git push -u origin main
```

### 2. Database: Supabase or Neon PostgreSQL
1. Create a PostgreSQL database on **Supabase** or **Neon**.
2. Enable PostGIS in the SQL editor:
   ```sql
   CREATE EXTENSION IF NOT EXISTS postgis;
   ```
3. Copy the pooled connection string (`DATABASE_URL`).

### 3. Backend: Render
1. Create a new **Web Service** on [Render](https://render.com/) connected to your GitHub repo (or use `render.yaml` Blueprint).
2. Set **Root Directory** to `backend`.
3. **Build Command:** `npm ci && npx prisma generate && npm run build`
4. **Start Command:** `npx prisma migrate deploy && npm start`
5. Add Environment Variables: `DATABASE_URL`, `CORS_ORIGIN` (your Vercel URL), `OPENSKY_CLIENT_ID`, `OPENSKY_CLIENT_SECRET`, `AVIATIONSTACK_API_KEY`, `AIRLABS_API_KEY`.
6. Once deployed, run `npm run prisma:seed` in Render Shell to populate the 6,169 airports and airlines.

### 4. Frontend: Vercel
1. Import the GitHub repository in [Vercel](https://vercel.com/).
2. Set **Root Directory** to `frontend`.
3. Add Environment Variables:
   - `VITE_API_BASE_URL=https://<your-render-service>.onrender.com`
   - `VITE_WS_URL=wss://<your-render-service>.onrender.com/ws`
4. Deploy! `frontend/vercel.json` handles SPA client routing automatically.
