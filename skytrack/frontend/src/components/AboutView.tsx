import { CheckCircle2, Database, Globe2, KeyRound, Radio, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { fetchApiStatus } from '../utils/api';

export function AboutView() {
  const [status, setStatus] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    void fetchApiStatus().then(setStatus).catch(() => undefined);
  }, []);

  const providers = (status?.providers ?? {}) as Record<string, Record<string, unknown>>;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 space-y-6">
      <div className="rounded-2xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-900 p-6 shadow-lg space-y-3">
        <div className="flex items-center gap-2 text-radar-cyan text-xs font-semibold uppercase tracking-wider">
          <Radio className="h-4 w-4" /> About SkyTrack
        </div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          SkyTrack – Live Flight Tracker
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          SkyTrack is a production-grade real-time aviation tracking platform built with React,
          TypeScript, Tailwind CSS, MapLibre GL JS, Node.js, Express, WebSockets, and PostgreSQL
          with PostGIS. Every aircraft marker, coordinate, altitude, speed, heading, and airport
          record comes directly from live aviation telemetry and public-domain aeronautical datasets.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-900 p-5 space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Globe2 className="h-4 w-4 text-radar-amber" /> Real Aviation Data Sources
          </h2>
          <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                <strong>OpenSky Network REST API:</strong> Primary real-time ADS-B state vectors,
                barometric/geometric altitude, velocity, heading, squawk, and flight tracks (
                {String(providers.opensky?.authMode ?? 'anonymous')} mode).
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                <strong>adsb.lol v2 API:</strong> Secondary real-time ADS-B fallback & individual hex/callsign telemetry.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                <strong>hexdb.io + OurAirports:</strong> Aircraft registration, manufacturer, ICAO
                type code, callsign routes, and 6,169 global Public Domain airports.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
              <span>
                <strong>Aviationstack & AirLabs (Optional Keys):</strong> Enriches scheduled/estimated
                departure & arrival timetables, terminals, gates, and live airport boards.
              </span>
            </li>
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-900 p-5 space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <ShieldCheck className="h-4 w-4 text-radar-cyan" /> Data Integrity & Security Guarantees
          </h2>
          <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
            <li className="flex items-start gap-2">
              <Database className="h-4 w-4 text-radar-amber shrink-0 mt-0.5" />
              <span>
                <strong>Zero Synthetic Positions:</strong> SkyTrack never invents aircraft positions,
                registrations, or schedules. Missing fields are explicitly marked unavailable.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <KeyRound className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                <strong>Backend-Only Secrets:</strong> All API credentials (`OPENSKY_CLIENT_ID`,
                `OPENSKY_CLIENT_SECRET`, `AVIATIONSTACK_API_KEY`, `AIRLABS_API_KEY`) stay exclusively in
                `backend/.env` and are never shipped to the browser.
              </span>
            </li>
          </ul>
          {status && (
            <pre className="mt-2 max-h-40 overflow-auto rounded-xl bg-slate-100 dark:bg-navy-950 p-3 text-[10px] font-mono text-slate-700 dark:text-slate-300">
              {JSON.stringify(providers, null, 2)}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
