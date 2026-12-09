// shared/site-footer/site-footer.ts
// Site footer with links to every city and its areas (loaded live from /api/home/locations).
// Use it in app.html in place of your old footer:   <app-site-footer></app-site-footer>
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environment';

interface FooterArea {
  id: number;
  name: string;
  slug: string;
  count: number;
}
interface FooterCity {
  id: number;
  name: string;
  slug: string;
  count: number;
  areas: FooterArea[];
}

const FALLBACK: FooterCity[] = ['Mumbai', 'Navi Mumbai', 'Pune', 'Bengaluru', 'Delhi NCR', 'Hyderabad', 'Chennai'].map((name, i) => ({
  id: i + 1,
  name,
  slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
  count: 0,
  areas: [],
}));

@Component({
  selector: 'app-site-footer',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <footer class="ft">
      <div class="ft-wrap">
        <div class="ft-top">
          <div class="ft-brand">
            <a routerLink="/" class="ft-logo" aria-label="HostelKhojo home">Hostel<b>Khojo</b><span>●</span></a>
            <p>Verified hostels, PGs and co-living spaces across India. Real photos, direct owners, zero brokerage.</p>
            <a class="ft-wa" href="https://wa.me/917021455426" target="_blank" rel="noopener">Chat on WhatsApp</a>
          </div>
          <nav class="ft-col" aria-label="Explore">
            <h3>Explore</h3>
            <a routerLink="/find-hostel">Find a hostel</a>
            <a routerLink="/properties">All properties</a>
            <a routerLink="/cities">All cities</a>
            <a routerLink="/services">Services</a>
            <a routerLink="/contact">Contact</a>
          </nav>
          <nav class="ft-col" aria-label="For owners">
            <h3>For property owners</h3>
            <a routerLink="/register-your-hostel">List your hostel free</a>
            <a routerLink="/owner/dashboard">Owner dashboard</a>
            <a routerLink="/owner/plans">Plans &amp; pricing</a>
          </nav>
          <nav class="ft-col" aria-label="Stays by type">
            <h3>Stays by type</h3>
            <a [routerLink]="['/find-hostel']" [queryParams]="{ type: 'pg' }">PG accommodation</a>
            <a [routerLink]="['/find-hostel']" [queryParams]="{ type: 'hostel' }">Hostels</a>
            <a [routerLink]="['/find-hostel']" [queryParams]="{ type: 'coliving' }">Co-living spaces</a>
            <a [routerLink]="['/find-hostel']" [queryParams]="{ gender: 'female' }">PGs for girls</a>
            <a [routerLink]="['/find-hostel']" [queryParams]="{ gender: 'male' }">PGs for boys</a>
          </nav>
        </div>

        <!-- Every city and its areas -->
        <section class="ft-places" aria-labelledby="ft-places-h">
          <h3 id="ft-places-h">Hostels &amp; PGs by city and area</h3>
          <div class="ft-cities">
            <div class="ft-city" *ngFor="let c of cities()">
              <a class="ft-city-name" [routerLink]="['/cities', c.slug]">Hostels in {{ c.name }}</a>
              <div class="ft-areas" *ngIf="c.areas.length">
                <a *ngFor="let a of visibleAreas(c)" [routerLink]="['/cities', c.slug]" [queryParams]="{ area: a.slug }">
                  PG in {{ a.name }}
                </a>
                <button type="button" class="ft-more" *ngIf="c.areas.length > limit && !open().has(c.id)"
                        (click)="toggle(c.id)">+{{ c.areas.length - limit }} more</button>
                <button type="button" class="ft-more" *ngIf="c.areas.length > limit && open().has(c.id)"
                        (click)="toggle(c.id)">Show less</button>
              </div>
            </div>
          </div>
        </section>

        <div class="ft-bottom">
          <span>© {{ year }} HostelKhojo · Made in India</span>
          <span class="ft-legal">
            <a routerLink="/contact">Help</a>
            <a href="/sitemap.xml">Sitemap</a>
          </span>
        </div>
      </div>
    </footer>
  `,
  styles: [`
    :host { display: block; }
    .ft { background: #0E0F22; color: #B9BBD3; font-family: 'Manrope', system-ui, sans-serif; }
    .ft-wrap { max-width: 1200px; margin: 0 auto; padding: 3.5rem 1.5rem 1.5rem; }
    .ft-top { display: grid; grid-template-columns: 1.4fr repeat(3, 1fr); gap: 2rem; padding-bottom: 2.25rem; border-bottom: 1px solid rgba(255,255,255,.08); }
    .ft-logo { font-family: 'Fraunces', Georgia, serif; font-size: 1.6rem; color: #fff; text-decoration: none; }
    .ft-logo b { font-weight: 800; }
    .ft-logo span { color: #FF7A00; font-size: .8rem; margin-left: .15rem; }
    .ft-brand p { margin: .75rem 0 1.1rem; line-height: 1.6; font-size: .92rem; max-width: 34ch; }
    .ft a.ft-wa, .ft a.ft-wa:visited { display: inline-block; padding: .55rem 1rem; border-radius: 999px; background: #25D366; color: #06281A; font-weight: 800; font-size: .85rem; text-decoration: none; }
    .ft a.ft-wa:hover { background: #1FBE5A; color: #06281A; }
    .ft-col { display: flex; flex-direction: column; gap: .55rem; }
    h3 { margin: 0 0 .4rem; color: #fff; font-size: .95rem; font-weight: 800; }
    .ft a { color: #B9BBD3; text-decoration: none; font-size: .9rem; transition: color .15s; }
    .ft a:hover { color: #FF9A3D; }
    .ft-places { padding: 2rem 0; border-bottom: 1px solid rgba(255,255,255,.08); }
    .ft-cities { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 1.5rem 2rem; margin-top: 1rem; }
    .ft-city-name { display: block; color: #fff !important; font-weight: 800; margin-bottom: .45rem; }
    .ft-areas { display: flex; flex-direction: column; gap: .35rem; }
    .ft-areas a { font-size: .84rem; }
    .ft-more { align-self: flex-start; background: none; border: none; padding: 0; margin-top: .15rem; font: inherit; font-size: .82rem; font-weight: 700; color: #FF9A3D; cursor: pointer; }
    .ft-more:hover { text-decoration: underline; }
    .ft-bottom { display: flex; justify-content: space-between; gap: 1rem; flex-wrap: wrap; padding-top: 1.25rem; font-size: .82rem; }
    .ft-legal { display: inline-flex; gap: 1.25rem; }
    .ft a:focus-visible, .ft-more:focus-visible { outline: 2px solid #FF7A00; outline-offset: 3px; border-radius: 4px; }
    @media (max-width: 900px) { .ft-top { grid-template-columns: 1fr 1fr; } .ft-brand { grid-column: 1 / -1; } }
    @media (max-width: 520px) { .ft-top { grid-template-columns: 1fr; } .ft-wrap { padding-bottom: 6rem; } }
  `],
})
export class SiteFooter implements OnInit {
  private http = inject(HttpClient);

  readonly year = new Date().getFullYear();
  /** areas shown per city before "+N more" */
  readonly limit = 8;
  cities = signal<FooterCity[]>(FALLBACK);
  open = signal<Set<number>>(new Set());

  ngOnInit(): void {
    this.http.get<{ cities: FooterCity[] }>(`${environment.apiUrl}/home/locations`).subscribe({
      next: (r) => {
        const list = (r.cities || [])
          .map((c) => ({
            ...c,
            // areas with stays first, then A→Z
            areas: [...(c.areas || [])].sort((a, b) => Number(b.count > 0) - Number(a.count > 0) || a.name.localeCompare(b.name)),
          }))
          .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
        if (list.length) this.cities.set(list);
      },
      error: () => {}, // keep the fallback city links
    });
  }

  visibleAreas(c: FooterCity): FooterArea[] {
    return this.open().has(c.id) ? c.areas : c.areas.slice(0, this.limit);
  }

  toggle(id: number): void {
    const next = new Set(this.open());
    next.has(id) ? next.delete(id) : next.add(id);
    this.open.set(next);
  }
}
