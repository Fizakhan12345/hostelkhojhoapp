// properties.ts  →  route: /properties   (also opened by the home page search: /properties?q=Belapur)
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Subscription } from 'rxjs';
import { environment } from '../../../environment';
import { AuthService } from '../../core/services/auth.service';
import { UserListsService } from '../../core/services/user-lists.service';

interface Property {
  id: number;
  name: string;
  type: string;
  category: string;          // worked out from the rent
  location: string;
  city: string;
  address: string | null;
  distance: string | null;
  price: number;
  deposit: number;
  verified: boolean;
  featured: boolean;
  rating: number;
  reviews: number;
  image: string | null;
  gallery: string[];
  amenities: string[];
  description: string;
  created_at: string | null;
  gender: string;
  room_count: number;
  room_types: string[];
  beds_available: number;
  has_ac: boolean;
  food: { available: boolean; type: string | null; included: boolean } | null;
  owner_name: string | null;
  owner_image: string | null;
}

interface PagedResponse {
  properties: (Omit<Property, 'category'> & { category?: string })[];
  pagination?: { page: number; limit: number; total: number; totalPages: number };
  counts?: Record<string, number>;
  stats?: { total: number; verified: number; beds_free: number };
}

type SortOption = 'featured' | 'price-low' | 'price-high' | 'rating' | 'newest';

interface Toast {
  id: number;
  message: string;
}

@Component({
  selector: 'app-properties',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './properties.html',
  styleUrl: './properties.css',
})
export class Properties implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private auth = inject(AuthService);
  private lists = inject(UserListsService);
  private sub?: Subscription;

  // Signals so the zoneless app re-renders when data arrives
  /** listings on the current page (from the API) */
  items = signal<Property[]>([]);
  loading = signal(true);      // first load: skeleton cards
  refreshing = signal(false);  // page / filter change: list dims
  loadError = signal(false);
  toasts = signal<Toast[]>([]);
  private toastCounter = 0;

  whatsappNumber = '917021455426';

  get whatsappLink(): string {
    const message = 'Hi! I found your listings on HostelKhojo and would like to know more.';
    return `https://wa.me/${this.whatsappNumber}?text=${encodeURIComponent(message)}`;
  }

  // Toolbar state
  searchQuery = signal('');
  selectedCategory = signal('All');
  sortBy = signal<SortOption>('featured');

  categories: string[] = ['All', 'Budget', 'Standard', 'Premium', 'Luxury'];

  sortOptions: { value: SortOption; label: string }[] = [
    { value: 'featured', label: 'Verified First' },
    { value: 'price-low', label: 'Price: Low to High' },
    { value: 'price-high', label: 'Price: High to Low' },
    { value: 'rating', label: 'Highest Rated' },
    { value: 'newest', label: 'Newest Listed' },
  ];

  // ---- Pagination (6 per page, done by the API) ----
  readonly pageSize = 6;
  page = signal(1);
  /** results matching the search + category (all pages) */
  totalResults = signal(0);
  totalPages = signal(1);
  /** header numbers and chip counts for all live listings */
  stats = signal({ total: 0, verified: 0, beds_free: 0 });
  counts = signal<Record<string, number>>({});

  // If the backend is still the old one (no ?page support) we get every
  // listing back and page through it here instead.
  private fallbackAll = signal<Property[] | null>(null);

  private reqSub?: Subscription;
  private searchTimer?: ReturnType<typeof setTimeout>;
  private ready = false;

  ngOnInit(): void {
    // ?q= from the home page search, ?page= so refresh / back keeps the page
    this.sub = this.route.queryParamMap.subscribe((params) => {
      const q = params.get('q') || '';
      const pg = Math.max(1, Number(params.get('page')) || 1);
      const changed = q !== this.searchQuery() || pg !== this.page() || !this.ready;
      this.searchQuery.set(q);
      this.page.set(pg);
      this.ready = true;
      if (changed) this.loadProperties();
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
    this.reqSub?.unsubscribe();
    if (this.searchTimer) clearTimeout(this.searchTimer);
  }

  loadProperties(): void {
    const fb = this.fallbackAll();
    if (fb) {
      this.applyLocal(fb);
      return;
    }
    if (!this.items().length) this.loading.set(true);
    else this.refreshing.set(true);
    this.loadError.set(false);

    let params = new HttpParams()
      .set('page', this.page())
      .set('limit', this.pageSize)
      .set('sort', this.sortBy());
    if (this.searchQuery().trim()) params = params.set('q', this.searchQuery().trim());
    if (this.selectedCategory() !== 'All') params = params.set('category', this.selectedCategory());

    this.reqSub?.unsubscribe(); // drop an older request still on its way
    this.reqSub = this.http.get<PagedResponse>(`${environment.apiUrl}/home/properties`, { params }).subscribe({
      next: (res) => {
        const list = (res.properties || []).map((p) => ({ ...p, category: p.category || this.categoryFor(p.price) }));
        if (!res.pagination) {
          // old backend: everything came back at once
          this.fallbackAll.set(list);
          this.applyLocal(list);
          return;
        }
        this.items.set(list);
        this.totalResults.set(res.pagination.total);
        this.totalPages.set(Math.max(1, res.pagination.totalPages));
        if (res.pagination.page !== this.page()) this.page.set(res.pagination.page);
        if (res.stats) this.stats.set(res.stats);
        if (res.counts) this.counts.set(res.counts);
        this.loading.set(false);
        this.refreshing.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.refreshing.set(false);
        this.loadError.set(true);
      },
    });
  }

  /** same filtering / sorting / paging as the API, for an old backend */
  private applyLocal(all: Property[]): void {
    const words = this.searchQuery().trim().toLowerCase().split(/[\s,]+/).filter(Boolean);
    const cat = this.selectedCategory();
    let result = all.filter((p) => {
      if (cat !== 'All' && p.category !== cat) return false;
      if (!words.length) return true;
      const haystack = [p.name, p.location, p.city, p.address, p.type, p.gender, p.distance, ...p.amenities]
        .filter(Boolean).join(' ').toLowerCase();
      return words.every((w) => haystack.includes(w));
    });
    switch (this.sortBy()) {
      case 'price-low': result.sort((a, b) => (a.price || Infinity) - (b.price || Infinity)); break;
      case 'price-high': result.sort((a, b) => b.price - a.price); break;
      case 'rating': result.sort((a, b) => b.rating - a.rating || b.reviews - a.reviews); break;
      case 'newest':
        result.sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime() || b.id - a.id);
        break;
      default: result.sort((a, b) => Number(b.featured) - Number(a.featured) || Number(b.verified) - Number(a.verified));
    }
    const pages = Math.max(1, Math.ceil(result.length / this.pageSize));
    const page = Math.min(this.page(), pages);
    this.page.set(page);
    this.items.set(result.slice((page - 1) * this.pageSize, page * this.pageSize));
    this.totalResults.set(result.length);
    this.totalPages.set(pages);
    const counts: Record<string, number> = { All: all.length };
    for (const c of this.categories.slice(1)) counts[c] = all.filter((p) => p.category === c).length;
    this.counts.set(counts);
    this.stats.set({
      total: all.length,
      verified: all.filter((p) => p.verified).length,
      beds_free: all.reduce((n, p) => n + (p.beds_available || 0), 0),
    });
    this.loading.set(false);
    this.refreshing.set(false);
  }

  /** Budget / Standard / Premium / Luxury by monthly rent per bed */
  private categoryFor(price: number): string {
    if (!price) return 'Standard';
    if (price < 6000) return 'Budget';
    if (price < 10000) return 'Standard';
    if (price < 16000) return 'Premium';
    return 'Luxury';
  }

  // ---- Header stats ----
  verifiedCount = computed(() => this.stats().verified);
  bedsFree = computed(() => this.stats().beds_free);

  // ---- Paging helpers used by the template ----
  /** number of the first listing on this page (for the 01, 02… labels) */
  pageOffset = computed(() => (this.page() - 1) * this.pageSize);
  /** e.g. [1, 2, '…', 7, 8, 9] */
  pageButtons = computed<(number | '…')[]>(() => {
    const total = this.totalPages();
    const cur = Math.min(this.page(), total);
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    const out: (number | '…')[] = [1];
    const from = Math.max(2, cur - 1);
    const to = Math.min(total - 1, cur + 1);
    if (from > 2) out.push('…');
    for (let i = from; i <= to; i++) out.push(i);
    if (to < total - 1) out.push('…');
    out.push(total);
    return out;
  });

  /** puts ?q= and ?page= in the address bar; the queryParamMap subscription then loads */
  private pushUrl(): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { q: this.searchQuery().trim() || null, page: this.page() > 1 ? this.page() : null },
      queryParamsHandling: 'merge',
    });
  }

  goToPage(n: number | '…'): void {
    if (n === '…') return;
    const page = Math.min(Math.max(1, n), this.totalPages());
    if (page === this.page()) return;
    this.page.set(page);
    this.pushUrl();
    this.loadProperties();
    if (typeof document !== 'undefined') {
      document.querySelector('.properties-container')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  /** typing in the search box: wait until they pause, then ask the API */
  onSearch(value: string): void {
    this.searchQuery.set(value);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      this.page.set(1);
      this.pushUrl();
      this.loadProperties();
    }, 350);
  }

  onSort(value: SortOption): void {
    this.sortBy.set(value);
    this.page.set(1);
    this.pushUrl();
    this.loadProperties();
  }

  selectCategory(category: string): void {
    if (category === this.selectedCategory()) return;
    this.selectedCategory.set(category);
    this.page.set(1);
    this.pushUrl();
    this.loadProperties();
  }

  clearFilters(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchQuery.set('');
    this.selectedCategory.set('All');
    this.sortBy.set('featured');
    this.page.set(1);
    this.router.navigate([], { relativeTo: this.route, queryParams: {} });
    this.loadProperties();
  }

  countForCategory(category: string): number {
    return this.counts()[category] ?? 0;
  }

  // ---- Display helpers ----
  place(p: Property): string {
    return [p.location, p.city].filter(Boolean).join(', ') || p.address || 'Location on request';
  }

  postedAgo(p: Property): string {
    if (!p.created_at) return '';
    const days = Math.floor((Date.now() - new Date(p.created_at).getTime()) / 86400000);
    if (days <= 0) return 'Listed today';
    if (days === 1) return 'Listed yesterday';
    if (days < 7) return `Listed ${days} days ago`;
    if (days < 30) return `Listed ${Math.floor(days / 7)} week${days < 14 ? '' : 's'} ago`;
    return `Listed ${Math.floor(days / 30)} month${days < 60 ? '' : 's'} ago`;
  }

  foodLabel(p: Property): string {
    if (!p.food) return 'Ask about food';
    if (!p.food.available) return 'No meals';
    const t = p.food.type === 'veg' ? 'Veg meals' : p.food.type === 'both' ? 'Veg & non-veg' : p.food.type === 'non-veg' ? 'Non-veg meals' : 'Meals';
    return p.food.included ? `${t} included` : `${t} (extra)`;
  }

  ownerInitial(p: Property): string {
    return (p.owner_name || 'O').charAt(0).toUpperCase();
  }

  // ---- Actions ----
  /** opens /properties/<slug> (or the id for listings without one) */
  viewPropertyDetails(propertyId: number | string): void {
    this.router.navigate(['/properties', propertyId]);
  }

  toggleWishlist(event: Event, property: Property): void {
    event.stopPropagation();
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
      return;
    }
    const wasSaved = this.lists.isFavorite(property.id);
    this.lists.toggleFavorite(property.id).subscribe({
      next: () => this.showToast(wasSaved ? `Removed "${property.name}" from saved hostels` : `Saved "${property.name}"`),
      error: () => this.showToast('Could not update saved hostels. Try again.'),
    });
  }

  isWishlisted(propertyId: number): boolean {
    return this.lists.isFavorite(propertyId);
  }

  /** Opens WhatsApp with the property name filled in */
  contactOwner(event: Event, property: Property): void {
    event.stopPropagation();
    const msg = `Hi! I'm interested in "${property.name}" (${this.place(property)}) on HostelKhojo. Is a bed available?`;
    window.open(`https://wa.me/${this.whatsappNumber}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
  }

  /** Booking / visit enquiry lives on the detail page */
  scheduleVisit(event: Event, property: Property): void {
    event.stopPropagation();
    this.router.navigate(['/properties', (property as any).slug || property.id]);
  }

  // ---- Toast helper ----
  showToast(message: string): void {
    const id = ++this.toastCounter;
    this.toasts.set([...this.toasts(), { id, message }]);
    setTimeout(() => this.dismissToast(id), 3200);
  }

  dismissToast(id: number): void {
    this.toasts.set(this.toasts().filter((t) => t.id !== id));
  }

  getStarArray(rating: number): number[] {
    return Array(Math.floor(rating)).fill(0);
  }

  hasHalfStar(rating: number): boolean {
    return rating % 1 >= 0.5;
  }

  trackByPropertyId(index: number, property: Property): number {
    return property.id;
  }
}
