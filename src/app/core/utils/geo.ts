// core/utils/geo.ts — small map helpers shared by the owner form and the property page.
// Maps use Leaflet + OpenStreetMap: free, no API key, no billing account.

/** Rough centre of each city, so the map opens in the right place. */
export const CITY_CENTRES: Record<string, [number, number]> = {
  'mumbai': [19.076, 72.8777],
  'navi-mumbai': [19.033, 73.0297],
  'thane': [19.2183, 72.9781],
  'pune': [18.5204, 73.8567],
  'bengaluru': [12.9716, 77.5946],
  'bangalore': [12.9716, 77.5946],
  'delhi-ncr': [28.6139, 77.209],
  'delhi': [28.6139, 77.209],
  'hyderabad': [17.385, 78.4867],
  'chennai': [13.0827, 80.2707],
  'kolkata': [22.5726, 88.3639],
};
export const INDIA_CENTRE: [number, number] = [20.5937, 78.9629];

export function slugify(v: string | null | undefined): string {
  return String(v || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export function validPoint(lat: unknown, lng: unknown): boolean {
  const a = Number(lat);
  const b = Number(lng);
  return lat !== null && lng !== null && lat !== '' && lng !== '' &&
    Number.isFinite(a) && Number.isFinite(b) && Math.abs(a) <= 90 && Math.abs(b) <= 180 && !(a === 0 && b === 0);
}

/**
 * Reads coordinates out of a Google Maps link or plain "lat, lng" text.
 * Works with: "19.03, 73.02", ".../@19.03,73.02,17z", "...?q=19.03,73.02", "...!3d19.03!4d73.02".
 * Short links (maps.app.goo.gl) can't be read without opening them.
 */
export function pointFromText(text: string): [number, number] | null {
  const t = String(text || '').trim();
  const patterns = [
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|query|ll|destination)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /^(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/,
  ];
  for (const re of patterns) {
    const m = t.match(re);
    if (m && validPoint(m[1], m[2])) return [Number(m[1]), Number(m[2])];
  }
  return null;
}

/** Address → coordinates with OpenStreetMap's free search (India only). */
export async function geocode(query: string): Promise<[number, number] | null> {
  const q = String(query || '').trim();
  if (q.length < 3) return null;
  try {
    const r = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(q)}`,
      { headers: { Accept: 'application/json' } }
    );
    const rows = await r.json();
    if (Array.isArray(rows) && rows[0] && validPoint(rows[0].lat, rows[0].lon)) return [Number(rows[0].lat), Number(rows[0].lon)];
  } catch (_) {
    /* offline or rate-limited */
  }
  return null;
}

export function googleMapsLink(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

export function googleDirectionsLink(lat: number | null, lng: number | null, address?: string): string {
  const dest = lat != null && lng != null ? `${lat},${lng}` : encodeURIComponent(address || '');
  return `https://www.google.com/maps/dir/?api=1&destination=${dest}`;
}

// ── Leaflet, loaded only in the browser and only when a map is shown ──
const LEAFLET_VERSION = '1.9.4';
let leafletPromise: Promise<any> | null = null;

export function loadLeaflet(): Promise<any> {
  if (typeof window === 'undefined') return Promise.reject(new Error('No browser'));
  const w = window as any;
  if (w.L) return Promise.resolve(w.L);
  if (!leafletPromise) {
    leafletPromise = new Promise((resolve, reject) => {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = `https://unpkg.com/leaflet@${LEAFLET_VERSION}/dist/leaflet.css`;
      document.head.appendChild(css);
      const js = document.createElement('script');
      js.src = `https://unpkg.com/leaflet@${LEAFLET_VERSION}/dist/leaflet.js`;
      js.async = true;
      js.onload = () => resolve(w.L);
      js.onerror = () => {
        leafletPromise = null;
        reject(new Error('Map could not load'));
      };
      document.head.appendChild(js);
    });
  }
  return leafletPromise;
}

/** Orange map pin in the site's colours (no image files needed). */
export function pinIcon(L: any): any {
  return L.divIcon({
    className: 'hk-pin',
    html:
      '<svg width="34" height="44" viewBox="0 0 34 44" xmlns="http://www.w3.org/2000/svg">' +
      '<path d="M17 43s15-14.2 15-26A15 15 0 0 0 2 17c0 11.8 15 26 15 26z" fill="#FF7A00" stroke="#fff" stroke-width="2.5"/>' +
      '<circle cx="17" cy="17" r="5.5" fill="#fff"/></svg>',
    iconSize: [34, 44],
    iconAnchor: [17, 43],
  });
}
