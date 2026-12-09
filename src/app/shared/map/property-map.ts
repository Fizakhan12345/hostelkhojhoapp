// shared/map/property-map.ts
// Location section for the property page: a Google map (free embed, no API key)
// plus "Get directions" and "Open in Google Maps" buttons.
//   <app-property-map [lat]="p.latitude" [lng]="p.longitude" [name]="p.name"
//                     [address]="p.address + ', ' + p.city"></app-property-map>
import { CommonModule } from '@angular/common';
import { Component, Input, OnChanges, inject } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { googleDirectionsLink, validPoint } from '../../core/utils/geo';

@Component({
  selector: 'app-property-map',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="pm" *ngIf="embedUrl">
      <div class="pm-frame">
        <iframe [src]="embedUrl" [title]="'Map showing ' + name" loading="lazy"
                referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>
      </div>
      <div class="pm-bar">
        <div class="pm-where">
          <strong>{{ name }}</strong>
          <span>{{ address }}</span>
          <em *ngIf="!exact">Approximate location (by address)</em>
        </div>
        <div class="pm-btns">
          <a class="pm-btn primary" [href]="directions" target="_blank" rel="noopener">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 2 12l10 10 10-10L12 2zm1 13v-3H9v3H7v-4a1 1 0 0 1 1-1h5V7l4 4-4 4z"/></svg>
            Get directions
          </a>
          <a class="pm-btn" [href]="openLink" target="_blank" rel="noopener">Open in Google Maps</a>
        </div>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .pm { border-radius: 20px; overflow: hidden; border: 1px solid #E8E1D0; background: #fff; }
    .pm-frame { position: relative; aspect-ratio: 16 / 8; min-height: 240px; background: #E8ECF2; }
    .pm-frame iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
    .pm-bar { display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; padding: .9rem 1.1rem; }
    .pm-where { display: flex; flex-direction: column; gap: .1rem; min-width: 0; }
    .pm-where strong { color: #14152C; font-size: .95rem; }
    .pm-where span { color: #666A82; font-size: .85rem; }
    .pm-where em { color: #DA7409; font-size: .75rem; font-style: normal; font-weight: 700; }
    .pm-btns { display: flex; gap: .5rem; flex-wrap: wrap; }
    .pm-btn {
      display: inline-flex; align-items: center; gap: .4rem;
      padding: .6rem 1rem; border-radius: 999px; font-weight: 800; font-size: .85rem; text-decoration: none;
      border: 1.5px solid #14152C; color: #14152C; transition: background .2s, color .2s;
    }
    .pm-btn:hover { background: #14152C; color: #fff; }
    .pm-btn.primary { background: #F2891C; border-color: #F2891C; color: #fff; }
    .pm-btn.primary:hover { background: #DA7409; border-color: #DA7409; }
    .pm-btn svg { width: 16px; height: 16px; fill: currentColor; }
    @media (max-width: 600px) { .pm-frame { aspect-ratio: 4 / 3; } }
  `],
})
export class PropertyMap implements OnChanges {
  @Input() lat: number | string | null = null;
  @Input() lng: number | string | null = null;
  @Input() name = '';
  @Input() address = '';

  embedUrl: SafeResourceUrl | null = null;
  directions = '#';
  openLink = '#';
  exact = false;

  private sanitizer = inject(DomSanitizer);

  ngOnChanges(): void {
    this.exact = validPoint(this.lat, this.lng);
    const addr = [this.name, this.address].filter(Boolean).join(', ');
    if (!this.exact && addr.trim().length < 4) {
      this.embedUrl = null;
      return;
    }
    // only numbers or URL-encoded text go into the address, so it is safe to trust
    const q = this.exact ? `${Number(this.lat)},${Number(this.lng)}` : encodeURIComponent(addr);
    this.embedUrl = this.sanitizer.bypassSecurityTrustResourceUrl(
      `https://maps.google.com/maps?q=${q}&z=${this.exact ? 16 : 14}&output=embed`
    );
    this.directions = googleDirectionsLink(this.exact ? Number(this.lat) : null, this.exact ? Number(this.lng) : null, addr);
    this.openLink = `https://www.google.com/maps/search/?api=1&query=${q}`;
  }
}
