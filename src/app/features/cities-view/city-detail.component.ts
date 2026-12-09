// features/cities-view/city-detail.component.ts
// routes: /cities/:slug  and the readable ones from core/utils/place-url.ts
//   /pg-in-kurla-mumbai, /girls-pg-in-mumbai, /boys-pg-in-mumbai, /coliving-in-mumbai
import { Component, OnDestroy, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Subscription, combineLatest } from 'rxjs';
import { environment } from '../../../environment';
import { SeoService } from '../../core/services/seo.service';
import { PLACE_KINDS, PlaceKind, areaUrl, cityUrl, kindUrl, placeRoutesActive, propertyLink } from '../../core/utils/place-url';

interface CityInfo {
  id: number | null;
  name: string;
  slug: string;
  state: string | null;
  banner_image_url: string | null;
  short_description: string | null;
}

interface CityCard {
  id: number;
  slug?: string | null;
  name: string;
  location: string;
  city: string;
  price: number;
  image: string | null;
  gallery: string[];
  rating: number;
  reviews: number;
  type: string;
  gender: string;
  amenities: string[];
  distance: string | null;
  verified: boolean;
  room_count: number;
  beds_available: number;
  food: { available: boolean; type: string | null; included: boolean } | null;
}

interface CityResponse {
  city: CityInfo;
  properties: CityCard[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  facets: { types: string[]; genders: string[] };
  stats: { total: number; verified: number; from_price: number };
  areas?: CityArea[];
  area?: { id: number; name: string; slug: string } | null;
}

interface CityArea {
  id: number;
  name: string;
  slug: string;
  count: number;
}

type SortKey = 'newest' | 'rent_low' | 'rent_high' | 'rating';

@Component({
  selector: 'app-city-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './city-detail.component.html',
  styleUrls: ['./city-detail.component.scss'],
})
export class CityDetailComponent implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private seo = inject(SeoService);
  private sub?: Subscription;
  private reqSub?: Subscription;

  // ── State (signals: the zoneless app re-renders as soon as data arrives) ──
  /** city slug (in /pg-in-kurla-mumbai mode it is filled in from the first response) */
  slug = signal('');
  /** 'kurla-mumbai' part of /pg-in-kurla-mumbai ('' on /cities/:slug) */
  place = signal('');
  /** pg | girls-pg | boys-pg | coliving | hostels (null on /cities/:slug) */
  kind = signal<PlaceKind | null>(null);
  /** the line under the big heading, e.g. "Girls PG in Mumbai" */
  heading = signal('');
  private routeKey = '';
  readonly propertyLink = propertyLink;
  city = signal<CityInfo | null>(null);
  properties = signal<CityCard[]>([]);
  pagination = signal<CityResponse['pagination'] | null>(null);
  facets = signal<CityResponse['facets']>({ types: [], genders: [] });
  stats = signal<CityResponse['stats'] | null>(null);

  loading = signal(true);     // first load (hero + grid)
  refreshing = signal(false); // filter / page change (grid only)
  notFound = signal(false);
  loadError = signal(false);

  /** areas of this city that have stays */
  areas = signal<CityArea[]>([]);
  /** chosen area's slug ('' = whole city) */
  area = signal<string>('');
  areaName = computed(() => this.areas().find((a) => a.slug === this.area())?.name || '');

  type = signal<string>('');
  gender = signal<string>('');
  sort = signal<SortKey>('newest');
  page = signal(1);

  readonly sortOptions: { value: SortKey; label: string }[] = [
    { value: 'newest', label: 'Newest first' },
    { value: 'rent_low', label: 'Rent: low to high' },
    { value: 'rent_high', label: 'Rent: high to low' },
    { value: 'rating', label: 'Top rated' },
  ];

  hasFilters = computed(() => !!this.type() || !!this.gender() || !!this.area());

  pages = computed(() => {
    const p = this.pagination();
    if (!p || p.totalPages <= 1) return [];
    const out: number[] = [];
    const from = Math.max(1, p.page - 2);
    const to = Math.min(p.totalPages, from + 4);
    for (let i = Math.max(1, to - 4); i <= to; i++) out.push(i);
    return out;
  });

  /** /pg-in-… addresses available? (…PLACE_ROUTES added to app.routes.ts) */
  private get placeOn(): boolean {
    return placeRoutesActive(this.router.config);
  }

  ngOnInit(): void {
    // path AND query (?area=) so moving between cities / areas always re-loads
    this.sub = combineLatest([this.route.paramMap, this.route.queryParamMap]).subscribe(([params, qp]) => {
      const place = (params.get('place') || '').toLowerCase();
      const kind = (params.get('kind') || '') as PlaceKind | '';
      const citySlug = params.get('slug') ?? '';
      const clean = (v: string | null) =>
        String(v || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      const qArea = clean(qp.get('area'));
      const qGender = clean(qp.get('gender'));
      const qType = clean(qp.get('type'));

      // /cities/mumbai?area=kurla → /pg-in-kurla-mumbai (only when those routes exist)
      if (!place && qArea && citySlug && this.placeOn) {
        this.router.navigateByUrl(areaUrl(qArea, citySlug.toLowerCase()), { replaceUrl: true });
        return;
      }

      const key = place ? `${kind}|${place}` : `${citySlug}|${qArea}|${qGender}|${qType}`;
      if (key !== this.routeKey) {
        this.routeKey = key;
        const preset = place && kind ? PLACE_KINDS[kind] : undefined;
        this.place.set(place);
        this.kind.set(place && kind ? kind : null);
        this.slug.set(place ? '' : citySlug);
        this.area.set(place ? '' : qArea);
        this.areas.set([]);
        this.type.set(preset?.type || (place ? '' : qType));
        this.gender.set(preset?.gender || (place ? '' : qGender));
        this.sort.set('newest');
        this.page.set(1);
        this.city.set(null);
        this.heading.set('');
        this.loading.set(true);
      }
      this.fetch();
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
    this.reqSub?.unsubscribe();
  }

  private fetch(): void {
    this.reqSub?.unsubscribe();
    this.notFound.set(false);
    this.loadError.set(false);
    if (this.city()) this.refreshing.set(true);

    let params = new HttpParams().set('sort', this.sort()).set('page', this.page()).set('limit', 12);
    if (this.type()) params = params.set('type', this.type());
    if (this.gender()) params = params.set('gender', this.gender());
    if (this.area()) params = params.set('area', this.area());

    this.reqSub = this.http
      .get<CityResponse>(`${environment.apiUrl}/home/city/${encodeURIComponent(this.slug() || this.place())}`, { params })
      .subscribe({
        next: (res) => {
          this.city.set(res.city);
          if (!this.slug() && res.city?.slug) this.slug.set(res.city.slug);
          if (res.area && !this.area()) this.area.set(res.area.slug);
          this.properties.set(res.properties || []);
          this.pagination.set(res.pagination);
          this.facets.set(res.facets || { types: [], genders: [] });
          this.stats.set(res.stats);
          this.areas.set((res.areas || []).filter((a) => a.count > 0 || a.slug === this.area()));
          if (this.area() && !res.area) this.area.set(''); // unknown area in the link
          this.applySeo(res);
          this.loading.set(false);
          this.refreshing.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.refreshing.set(false);
          if (err?.status === 404) {
            this.notFound.set(true);
            this.seo.update({ title: 'City not found | HostelKhojo', description: 'We don’t have stays in this city yet.', index: false });
          }
          else this.loadError.set(true);
        },
      });
  }

  retry(): void {
    this.fetch();
  }

  // ── Filters ─────────────────────────────────────────────
  setArea(slug: string): void {
    const city = this.slug();
    if (!city) return;
    const off = this.area() === slug;
    if (this.placeOn) {
      // each area has its own page: /pg-in-kurla-mumbai
      this.router.navigateByUrl(off ? cityUrl(city) : areaUrl(slug, city));
    } else {
      // without PLACE_ROUTES: /cities/mumbai?area=kurla
      this.router.navigate(['/cities', city], { queryParams: off ? {} : { area: slug } });
    }
  }

  setType(v: string): void {
    this.type.set(this.type() === v ? '' : v);
    this.page.set(1);
    this.fetch();
  }

  setGender(v: string): void {
    this.gender.set(this.gender() === v ? '' : v);
    this.page.set(1);
    this.fetch();
  }

  setSort(v: SortKey): void {
    this.sort.set(v);
    this.page.set(1);
    this.fetch();
  }

  clearFilters(): void {
    // on an area or "girls PG" page, clearing goes back to the whole city
    if ((this.area() || this.kind()) && this.slug()) {
      this.router.navigateByUrl(cityUrl(this.slug()));
      return;
    }
    this.type.set('');
    this.gender.set('');
    this.page.set(1);
    this.fetch();
  }

  goToPage(n: number): void {
    const p = this.pagination();
    if (!p || n < 1 || n > p.totalPages || n === p.page) return;
    this.page.set(n);
    this.fetch();
    if (this.isBrowser) {
      document.getElementById('city-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  // ── Display helpers ─────────────────────────────────────
  pretty(v: string): string {
    const s = String(v || '').replace(/[_-]/g, ' ');
    if (s.toLowerCase() === 'pg') return 'PG';
    return s.replace(/\b\w/g, (c) => c.toUpperCase());
  }

  genderLabel(v: string): string {
    const g = String(v || '').toLowerCase();
    if (/female|girl|women/.test(g)) return 'Girls';
    if (/male|boy|men/.test(g)) return 'Boys';
    if (/unisex|co.?ed|both|any|all/.test(g)) return 'Anyone';
    return this.pretty(v);
  }

  foodLabel(c: CityCard): string | null {
    if (!c.food) return null;
    if (!c.food.available) return 'No meals';
    return c.food.included ? 'Meals included' : 'Meals extra';
  }

  viewProperty(p: { id: number; slug?: string | null }): void {
    this.router.navigate(propertyLink(p));
  }

  // ── SEO: "Hostels & PGs in Pune" title, description and structured data ──
  private applySeo(res: CityResponse): void {
    const c = res.city;
    if (!c) return;
    const total = res.stats?.total ?? res.pagination?.total ?? 0;
    const from = res.stats?.from_price || 0;
    const area = res.area || null;
    const k = this.kind();
    const preset = k ? PLACE_KINDS[k] : null;
    const placeName = area ? `${area.name}, ${c.name}` : c.name;
    const citySlug = c.slug || this.slug();

    // the address Google should index for this page
    let path: string;
    let heading: string;
    if (area) {
      path = `/${k || 'pg'}-in-${area.slug}-${citySlug}`;
      heading = k && k !== 'pg' ? `${preset!.label} in ${placeName}` : `PG & Hostels in ${placeName}`;
    } else if (k && k !== 'pg') {
      path = kindUrl(k, citySlug);
      heading = `${preset!.label} in ${c.name}`;
    } else {
      path = cityUrl(citySlug);
      heading = `Hostels & PGs in ${c.name}`;
    }
    this.heading.set(heading);

    const filtered =
      this.type() !== (preset?.type || '') ||
      this.gender() !== (preset?.gender || '') ||
      this.page() > 1 ||
      this.sort() !== 'newest';

    this.seo.update({
      title: `${heading}${total ? ` — ${total} verified ${total === 1 ? 'stay' : 'stays'}` : ''}${from ? ` from ₹${from.toLocaleString('en-IN')}` : ''} | HostelKhojo`,
      description:
        (area || k ? '' : c.short_description) ||
        `Find ${total || 'verified'} ${preset && k !== 'pg' ? preset.label.toLowerCase() + ' stays' : 'hostels and PG rooms'} in ${placeName}${c.state ? `, ${c.state}` : ''}` +
          `${from ? ` from ₹${from.toLocaleString('en-IN')}/month` : ''}. Real photos, food, WiFi and direct owner contact. Zero brokerage.`,
      path, // filters and page numbers all point Google at this page
      image: c.banner_image_url || res.properties?.[0]?.image || null,
    });
    if (filtered) return;

    this.seo.setJsonLd('city-list', {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: heading,
      numberOfItems: total,
      itemListElement: (res.properties || []).map((p, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        url: this.seo.absolute(`/properties/${p.slug || p.id}`),
        name: p.name,
      })),
    });
    const crumbs: [string, string][] = [
      ['Home', '/'],
      ['Cities', '/cities'],
      [c.name, cityUrl(citySlug)],
    ];
    if (area || (k && k !== 'pg')) crumbs.push([area ? area.name : preset!.label, path]);
    this.seo.breadcrumbs(crumbs);
  }

}
