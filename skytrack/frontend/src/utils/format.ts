export function metersToFeet(meters: number | null | undefined): number | null {
  if (typeof meters !== 'number' || !Number.isFinite(meters)) return null;
  return Math.round(meters * 3.28084);
}

export function msToKnots(ms: number | null | undefined): number | null {
  if (typeof ms !== 'number' || !Number.isFinite(ms)) return null;
  return Math.round(ms * 1.94384);
}

export function msToKmh(ms: number | null | undefined): number | null {
  if (typeof ms !== 'number' || !Number.isFinite(ms)) return null;
  return Math.round(ms * 3.6);
}

export function msToFpm(ms: number | null | undefined): number | null {
  if (typeof ms !== 'number' || !Number.isFinite(ms)) return null;
  return Math.round(ms * 196.8504);
}

export function formatAltitude(meters: number | null | undefined): string {
  const ft = metersToFeet(meters);
  if (ft === null) return 'Unavailable';
  return `${ft.toLocaleString()} ft (${Math.round(meters!).toLocaleString()} m)`;
}

export function formatSpeed(ms: number | null | undefined): string {
  const kts = msToKnots(ms);
  const kmh = msToKmh(ms);
  if (kts === null || kmh === null) return 'Unavailable';
  return `${kts} kts (${kmh} km/h)`;
}

export function formatVerticalSpeed(ms: number | null | undefined): string {
  const fpm = msToFpm(ms);
  if (fpm === null) return 'Unavailable';
  const sign = fpm > 0 ? '+' : '';
  return `${sign}${fpm.toLocaleString()} ft/min`;
}

export function formatHeading(deg: number | null | undefined): string {
  if (typeof deg !== 'number' || !Number.isFinite(deg)) return 'Unavailable';
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return `${Math.round(deg)}° ${dirs[idx]}`;
}

export function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return 'Unavailable';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return 'Unavailable';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Generates curved great-circle GeoJSON coordinates between two points.
 */
export function buildGreatCircleArc(
  start: [number, number],
  end: [number, number],
  steps = 48
): Array<[number, number]> {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;

  const lat1 = toRad(start[1]);
  const lon1 = toRad(start[0]);
  const lat2 = toRad(end[1]);
  const lon2 = toRad(end[0]);

  const d =
    2 *
    Math.asin(
      Math.sqrt(
        Math.sin((lat2 - lat1) / 2) ** 2 +
          Math.cos(lat1) * Math.cos(lat2) * Math.sin((lon2 - lon1) / 2) ** 2
      )
    );

  if (d < 1e-6) return [start, end];

  const coords: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const A = Math.sin((1 - f) * d) / Math.sin(d);
    const B = Math.sin(f * d) / Math.sin(d);
    const x = A * Math.cos(lat1) * Math.cos(lon1) + B * Math.cos(lat2) * Math.cos(lon2);
    const y = A * Math.cos(lat1) * Math.sin(lon1) + B * Math.cos(lat2) * Math.sin(lon2);
    const z = A * Math.sin(lat1) + B * Math.sin(lat2);
    const lat = Math.atan2(z, Math.sqrt(x * x + y * y));
    const lon = Math.atan2(y, x);
    coords.push([toDeg(lon), toDeg(lat)]);
  }
  return coords;
}
