// core/utils/place-url.ts
// One place that builds the readable, SEO-friendly URLs:
//
//   /pg-in-kurla-mumbai          area page        (pgdekho style)
//   /pg-in-mumbai                whole city
//   /girls-pg-in-mumbai          girls only
//   /boys-pg-in-mumbai           boys only
//   /coliving-in-mumbai          co-living only
//   /hostels-in-mumbai           hostels only
//   /properties/fiza-pg-in-kurla-mumbai   a listing (old /properties/12 links still work)
//
// /kurla/mumbai and /cities/mumbai?area=kurla redirect to /pg-in-kurla-mumbai.
import { Route, UrlMatchResult, UrlSegment } from '@angular/router';

export type PlaceKind = 'pg' | 'girls-pg' | 'boys-pg' | 'coliving' | 'hostels';

/** What each kind filters on (values as stored in the properties table). */
export const PLACE_KINDS: Record<PlaceKind, { gender?: string; type?: string; label: string }> = {
  'pg': { label: 'PG' },
  'girls-pg': { gender: 'female', label: 'Girls PG' },
  'boys-pg': { gender: 'male', label: 'Boys PG' },
  'coliving': { type: 'coliving', label: 'Co-living' },
  'hostels': { type: 'hostel', label: 'Hostels' },
};

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PLACE_RE = /^(girls-pg|boys-pg|pg|coliving|hostels)-in-([a-z0-9]+(?:-[a-z0-9]+)*)$/;

export function areaUrl(areaSlug: string, citySlug: string): string {
  return `/pg-in-${areaSlug}-${citySlug}`;
}
export function kindUrl(kind: PlaceKind, citySlug: string): string {
  return `/${kind}-in-${citySlug}`;
}
export function cityUrl(citySlug: string): string {
  return `/cities/${citySlug}`;
}
/** routerLink for a listing card: slug when we have it, else the id. */
export function propertyLink(p: { id: number | string; slug?: string | null }): (string | number)[] {
  return ['/properties', p.slug || p.id];
}
export function propertyPath(p: { id: number | string; slug?: string | null }): string {
  return `/properties/${p.slug || p.id}`;
}

/** Matches /pg-in-kurla-mumbai → { kind: 'pg', place: 'kurla-mumbai' } */
export function placeMatcher(segments: UrlSegment[]): UrlMatchResult | null {
  if (segments.length !== 1) return null;
  const m = PLACE_RE.exec(segments[0].path.toLowerCase());
  if (!m) return null;
  return {
    consumed: segments,
    posParams: {
      kind: new UrlSegment(m[1], {}),
      place: new UrlSegment(m[2], {}),
    },
  };
}

/** First words of URLs that already belong to other pages — never treated as an area. */
const RESERVED = new Set([
  'cities', 'city', 'properties', 'property', 'owner', 'super-admin', 'admin', 'find-hostel', 'services', 'contact',
  'login', 'register', 'forgot-password', 'reset-password', 'profile', 'bookings', 'favorites', 'settings',
  'register-your-hostel', 'home', 'about', 'help', 'faq', 'blog', 'api', 'assets', 'privacy', 'terms',
]);

/** Matches /kurla/mumbai (both lower-case slugs) → { area, city } */
export function areaCityMatcher(segments: UrlSegment[]): UrlMatchResult | null {
  if (segments.length !== 2) return null;
  const [a, c] = segments.map((s) => s.path.toLowerCase());
  if (!SLUG.test(a) || !SLUG.test(c) || RESERVED.has(a) || /^\d+$/.test(c)) return null;
  return { consumed: segments, posParams: { area: segments[0], city: segments[1] } };
}

/**
 * Add these to app.routes.ts just ABOVE the '**' route:
 *     ...PLACE_ROUTES,
 */
export const PLACE_ROUTES: Route[] = [
  {
    matcher: placeMatcher,
    data: { hkPlace: true }, // lets the footer / city page know these routes are registered
    loadComponent: () => import('../../features/cities-view/city-detail.component').then((m) => m.CityDetailComponent),
  },
  {
    // /kurla/mumbai → /pg-in-kurla-mumbai
    matcher: areaCityMatcher,
    data: { hkPlace: true },
    redirectTo: ({ params }) => areaUrl(String(params['area']).toLowerCase(), String(params['city']).toLowerCase()),
  },
];

/** True when ...PLACE_ROUTES has been added to app.routes.ts */
export function placeRoutesActive(config: Route[]): boolean {
  return config.some((r) => !!r.data?.['hkPlace']);
}
