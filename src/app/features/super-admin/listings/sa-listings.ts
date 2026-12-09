// features/super-admin/listings/sa-listings.ts  →  /super-admin/listings
// Review properties added by owners and approve them.
import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { SUPER_ADMIN_LOGIN_ROUTE, SaListing, SuperAdminService } from '../../../core/services/super-admin.service';

type Filter = 'pending' | 'verified' | 'hidden' | 'all';

@Component({
  selector: 'app-sa-listings',
  standalone: true,
  imports: [CommonModule, FormsModule],
  styleUrls: ['../shared/sa-common.css'],
  template: `
    <div class="page-head">
      <div>
        <h1>Listings</h1>
        <p>Check each property before it gets the Verified badge. {{ counts().pending }} waiting for approval.</p>
      </div>
      <button class="btn btn-outline" (click)="load()" [disabled]="loading()"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.6-6.4M21 4v5h-5" /></svg> Refresh</button>
    </div>

    <p class="alert error" *ngIf="!canVerify() && !loading()">
      Your properties table has no is_verified column, so listings can’t be approved yet.
    </p>

    <div class="card">
      <div class="toolbar">
        <div class="search">
          <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input type="text" placeholder="Search name, city, owner, phone" [ngModel]="search()" (ngModelChange)="onSearch($event)" />
        </div>
        <div class="chips">
          <button class="chip" [class.active]="filter() === 'pending'" (click)="setFilter('pending')">Awaiting approval ({{ counts().pending }})</button>
          <button class="chip" [class.active]="filter() === 'verified'" (click)="setFilter('verified')">Verified ({{ counts().verified }})</button>
          <button class="chip" *ngIf="canHide()" [class.active]="filter() === 'hidden'" (click)="setFilter('hidden')">Hidden ({{ counts().hidden }})</button>
          <button class="chip" [class.active]="filter() === 'all'" (click)="setFilter('all')">All ({{ counts().all }})</button>
        </div>
      </div>

      <p class="alert error" *ngIf="error()">⚠️ {{ error() }} <button class="link-btn" (click)="load()">Try again</button></p>
      <ng-container *ngIf="loading()"><div class="skeleton" style="height: 110px" *ngFor="let s of [1,2,3]"></div></ng-container>

      <p class="showing" *ngIf="!loading() && pagination() as pg">
        <ng-container *ngIf="pg.total; else none">Showing {{ (pg.page - 1) * pg.limit + 1 }}–{{ min(pg.page * pg.limit, pg.total) }} of {{ pg.total }} listings</ng-container>
        <ng-template #none>0 listings</ng-template>
      </p>

      <p class="empty" *ngIf="!loading() && !error() && !items().length">
        {{ filter() === 'pending' ? 'Nothing waiting — every listing has been reviewed.' : 'No listings here.' }}
      </p>

      <div class="rows" *ngIf="!loading() && items().length">
        <article class="row" *ngFor="let p of items(); trackBy: trackId" [class.hidden-row]="!p.is_active">
          <div class="thumb">
            <img *ngIf="p.cover_image; else noPic" [src]="p.cover_image" [alt]="p.name" loading="lazy" />
            <ng-template #noPic><span>No photo</span></ng-template>
          </div>

          <div class="main">
            <div class="title">
              <h3>{{ p.name }}</h3>
              <span class="pill ok" *ngIf="p.is_verified">Verified</span>
              <span class="pill wait" *ngIf="!p.is_verified">Awaiting approval</span>
              <span class="pill off" *ngIf="!p.is_active">Hidden</span>
            </div>
            <p class="where">
              {{ place(p) }}
              <ng-container *ngIf="p.property_type"> · {{ pretty(p.property_type) }}</ng-container>
              <ng-container *ngIf="p.gender_allowed"> for {{ pretty(p.gender_allowed) }}</ng-container>
            </p>
            <p class="facts">
              <span>{{ p.room_count }} room types</span>
              <span [class.warn]="p.photo_count === 0">{{ p.photo_count }} photos</span>
              <span *ngIf="p.monthly_rent">from ₹{{ +p.monthly_rent | number:'1.0-0' }}/month</span>
              <span *ngIf="p.created_at">added {{ p.created_at | date:'d MMM y' }}</span>
            </p>
            <p class="owner" *ngIf="p.owner_name">
              Owner: <strong>{{ p.owner_name }}</strong>
              <a *ngIf="p.owner_phone" [href]="'tel:' + p.owner_phone">{{ p.owner_phone }}</a>
              <a *ngIf="p.owner_email" [href]="'mailto:' + p.owner_email">{{ p.owner_email }}</a>
            </p>
          </div>

          <div class="actions">
            <a class="btn btn-outline" [href]="'/properties/' + ($any(p).slug || p.id)" target="_blank" rel="noopener">View listing</a>
            <button class="btn btn-approve" *ngIf="!p.is_verified && canVerify()" [disabled]="busy().has(p.id)" (click)="verify(p, true)">
              {{ busy().has(p.id) ? 'Saving…' : 'Approve' }}
            </button>
            <button class="btn btn-outline danger" *ngIf="p.is_verified && canVerify()" [disabled]="busy().has(p.id)" (click)="verify(p, false)">
              Remove approval
            </button>
            <button class="btn btn-outline" *ngIf="canHide()" [disabled]="busy().has(p.id)" (click)="visible(p, !p.is_active)">
              {{ p.is_active ? 'Hide from tenants' : 'Show again' }}
            </button>
          </div>
        </article>
      </div>

      <!-- pages: 6 listings per page, loaded from the API -->
      <nav class="pager" *ngIf="!loading() && pagination() as pg" [hidden]="pg.totalPages < 2" aria-label="Listing pages">
        <button type="button" class="pg-btn" [disabled]="pg.page <= 1" (click)="goTo(pg.page - 1)" aria-label="Previous page">‹ Prev</button>
        <ng-container *ngFor="let n of pageButtons()">
          <span class="pg-gap" *ngIf="n === 0">…</span>
          <button type="button" class="pg-btn num" *ngIf="n !== 0" [class.on]="n === pg.page"
                  [attr.aria-current]="n === pg.page ? 'page' : null" (click)="goTo(n)">{{ n }}</button>
        </ng-container>
        <button type="button" class="pg-btn" [disabled]="pg.page >= pg.totalPages" (click)="goTo(pg.page + 1)" aria-label="Next page">Next ›</button>
      </nav>
    </div>

    <div class="toast" *ngIf="toast()">{{ toast() }}</div>
  `,
  styles: [`
    .rows { display: grid; gap: .75rem; }
    .row {
      display: grid; grid-template-columns: 140px 1fr auto; gap: 1.1rem; align-items: center;
      padding: .9rem; border: 1px solid var(--border); border-radius: 12px; background: #fff;
    }
    .row.hidden-row { opacity: .6; }
    .thumb { width: 140px; aspect-ratio: 4 / 3; border-radius: 10px; overflow: hidden; background: #f1f2f6;
             display: grid; place-items: center; color: var(--muted); font-size: .8rem; }
    .thumb img { width: 100%; height: 100%; object-fit: cover; }
    .title { display: flex; align-items: center; gap: .5rem; flex-wrap: wrap; }
    .title h3 { margin: 0; font-family: 'Sora', sans-serif; font-size: 1.02rem; color: var(--navy-1); }
    .pill { display: inline-block; padding: .18rem .55rem; border-radius: 999px; font-size: .72rem; font-weight: 700; }
    .pill.ok { background: var(--green-lt); color: var(--green); }
    .pill.wait { background: var(--amber-lt); color: var(--amber); }
    .pill.off { background: #eef0f4; color: var(--muted); }
    .where { margin: .3rem 0 .35rem; color: var(--muted); font-size: .88rem; }
    .facts { margin: 0; display: flex; flex-wrap: wrap; gap: .25rem 1rem; font-size: .84rem; color: var(--ink); }
    .facts .warn { color: var(--red); font-weight: 600; }
    .owner { margin: .4rem 0 0; font-size: .84rem; color: var(--muted); display: flex; gap: .3rem .8rem; flex-wrap: wrap; }
    .owner a { color: var(--navy-3); font-weight: 600; }
    .actions { display: grid; gap: .45rem; justify-items: stretch; min-width: 170px; }
    .btn-approve { background: var(--green); color: #fff; }
    .btn-approve:hover:not(:disabled) { background: #065f46; }
    .danger { color: var(--red); }
    .empty { text-align: center; color: var(--muted); padding: 2rem 0; margin: 0; }
    .showing { margin: 0 0 .75rem; font-size: .84rem; color: var(--muted); }
    .pager { display: flex; justify-content: center; align-items: center; flex-wrap: wrap; gap: .35rem; margin-top: 1.25rem; }
    .pg-btn { min-width: 38px; height: 38px; padding: 0 .8rem; border-radius: 10px; border: 1px solid var(--border);
              background: #fff; color: var(--navy-1); font: inherit; font-size: .88rem; font-weight: 600; cursor: pointer; }
    .pg-btn:hover:not(:disabled) { border-color: var(--navy-3); }
    .pg-btn.num { padding: 0; }
    .pg-btn.on { background: var(--navy-1); border-color: var(--navy-1); color: #fff; }
    .pg-btn:disabled { opacity: .45; cursor: default; }
    .pg-btn:focus-visible { outline: 2px solid var(--navy-3); outline-offset: 2px; }
    .pg-gap { padding: 0 .2rem; color: var(--muted); }
    @media (max-width: 820px) {
      .row { grid-template-columns: 96px 1fr; }
      .thumb { width: 96px; }
      .actions { grid-column: 1 / -1; grid-auto-flow: column; min-width: 0; }
    }
  `],
})
export class SaListings implements OnInit, OnDestroy {
  private sa = inject(SuperAdminService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  readonly pageSize = 6;

  loading = signal(true);
  error = signal<string | null>(null);
  toast = signal<string | null>(null);
  items = signal<SaListing[]>([]);
  canVerify = signal(true);
  canHide = signal(false);
  busy = signal<Set<number>>(new Set());
  search = signal('');
  filter = signal<Filter>((this.route.snapshot.queryParamMap.get('filter') as Filter) || 'pending');
  page = signal(Math.max(1, Number(this.route.snapshot.queryParamMap.get('page')) || 1));
  pagination = signal<{ page: number; limit: number; total: number; totalPages: number } | null>(null);
  counts = signal({ all: 0, pending: 0, verified: 0, hidden: 0 });

  /** e.g. [1, 0, 4, 5, 6, 0, 12] — 0 means "…" */
  pageButtons = computed<number[]>(() => {
    const pg = this.pagination();
    if (!pg) return [];
    const total = pg.totalPages;
    const cur = pg.page;
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    const out = [1];
    const from = Math.max(2, cur - 1);
    const to = Math.min(total - 1, cur + 1);
    if (from > 2) out.push(0);
    for (let i = from; i <= to; i++) out.push(i);
    if (to < total - 1) out.push(0);
    out.push(total);
    return out;
  });

  private searchTimer?: ReturnType<typeof setTimeout>;
  private reqId = 0;

  ngOnInit(): void {
    if (this.sa.isBrowser) this.load();
  }

  ngOnDestroy(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    if (this.t) clearTimeout(this.t);
  }

  min(a: number, b: number): number {
    return Math.min(a, b);
  }

  trackId(_: number, p: SaListing): number {
    return p.id;
  }

  setFilter(f: Filter): void {
    if (f === this.filter()) return;
    this.filter.set(f);
    this.page.set(1);
    this.load();
  }

  onSearch(v: string): void {
    this.search.set(v);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      this.page.set(1);
      this.load();
    }, 350);
  }

  goTo(n: number): void {
    const pg = this.pagination();
    if (!pg || n < 1 || n > pg.totalPages || n === pg.page) return;
    this.page.set(n);
    this.load();
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /** keeps ?filter=&page= in the address bar so refresh / back stays on the same page */
  private syncUrl(): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { filter: this.filter(), page: this.page() > 1 ? this.page() : null },
      replaceUrl: true,
    });
  }

  load(quiet = false): void {
    const id = ++this.reqId;
    if (!quiet) this.loading.set(true);
    this.error.set(null);
    this.sa.listings({ page: this.page(), limit: this.pageSize, filter: this.filter(), q: this.search() }).subscribe({
      next: (r) => {
        if (id !== this.reqId) return; // an older request finished late
        this.items.set(r.properties || []);
        this.canVerify.set(r.canVerify);
        this.canHide.set(r.canHide);
        if (r.counts) this.counts.set(r.counts);
        else {
          const all = r.properties || [];
          this.counts.set({
            all: all.length,
            pending: all.filter((x) => !x.is_verified).length,
            verified: all.filter((x) => x.is_verified).length,
            hidden: all.filter((x) => !x.is_active).length,
          });
        }
        if (r.pagination) {
          this.pagination.set(r.pagination);
          this.page.set(r.pagination.page);
        } else {
          this.pagination.set(null); // backend not updated yet: everything comes on one page
        }
        this.loading.set(false);
        this.syncUrl();
      },
      error: (err) => {
        if (id !== this.reqId) return;
        this.loading.set(false);
        if (err?.status === 401 || err?.status === 403) {
          this.sa.logout();
          this.router.navigate([SUPER_ADMIN_LOGIN_ROUTE]);
          return;
        }
        this.error.set(err?.error?.message || 'Could not load listings.');
      },
    });
  }

  verify(p: SaListing, value: boolean): void {
    if (!value && !confirm(`Remove approval from ${p.name}? It will show as awaiting verification again.`)) return;
    this.run(p, this.sa.setVerified(p.id, value), { is_verified: value }, value ? `${p.name} approved.` : `Approval removed from ${p.name}.`);
  }

  visible(p: SaListing, value: boolean): void {
    if (!value && !confirm(`Hide ${p.name} from tenants? The owner will still see it in their dashboard.`)) return;
    this.run(p, this.sa.setVisible(p.id, value), { is_active: value }, value ? `${p.name} is visible again.` : `${p.name} is hidden.`);
  }

  private run(p: SaListing, call: ReturnType<SuperAdminService['setVerified']>, patch: Partial<SaListing>, msg: string): void {
    this.setBusy(p.id, true);
    call.subscribe({
      next: () => {
        this.items.set(this.items().map((x) => (x.id === p.id ? { ...x, ...patch } : x)));
        this.setBusy(p.id, false);
        this.flash(msg);
        this.load(true); // refresh counts; the listing may move to another tab
      },
      error: (err) => {
        this.setBusy(p.id, false);
        this.flash(err?.error?.message || 'Could not save. Try again.');
      },
    });
  }

  place(p: SaListing): string {
    return [p.area, p.city].filter(Boolean).join(', ') || 'Location not set';
  }

  pretty(s: string): string {
    return s.replace(/[_-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  }

  private setBusy(id: number, on: boolean): void {
    const s = new Set(this.busy());
    on ? s.add(id) : s.delete(id);
    this.busy.set(s);
  }

  private t?: ReturnType<typeof setTimeout>;
  private flash(m: string): void {
    this.toast.set(m);
    if (this.t) clearTimeout(this.t);
    this.t = setTimeout(() => this.toast.set(null), 3000);
  }
}
