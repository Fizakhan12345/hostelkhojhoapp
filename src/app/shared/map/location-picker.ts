// shared/map/location-picker.ts
// Map where the owner drops a pin on their property.
//   <app-location-picker [lat]="..." [lng]="..." [hint]="'Kharghar, Navi Mumbai'" [citySlug]="'navi-mumbai'"
//                        (pointChange)="onPin($event)"></app-location-picker>
// Click the map or drag the pin · "Use my location" · search an address · paste a Google Maps link.
import { CommonModule, isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  PLATFORM_ID,
  SimpleChanges,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  CITY_CENTRES,
  INDIA_CENTRE,
  geocode,
  googleMapsLink,
  loadLeaflet,
  pinIcon,
  pointFromText,
  validPoint,
} from '../../core/utils/geo';

export interface MapPoint {
  lat: number;
  lng: number;
}

@Component({
  selector: 'app-location-picker',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="lp">
      <div class="lp-bar">
        <form class="lp-search" (ngSubmit)="search()">
          <input type="text" name="q" [(ngModel)]="query"
                 placeholder="Search an address, or paste a Google Maps link"
                 aria-label="Search an address or paste a Google Maps link" />
          <button type="submit" [disabled]="busy()">{{ busy() ? 'Finding…' : 'Find' }}</button>
        </form>
        <button type="button" class="lp-me" (click)="useMyLocation()" [disabled]="busy()">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="7.5"/></svg>
          Use my location
        </button>
      </div>

      <div class="lp-map-wrap">
        <div #mapEl class="lp-map" role="application" aria-label="Map: click to place the property pin"></div>
        <div class="lp-overlay" *ngIf="loadError()">
          The map couldn’t load. Paste the location as “latitude, longitude” in the search box instead.
        </div>
      </div>

      <div class="lp-foot">
        <span class="lp-status" [class.set]="hasPoint()" aria-live="polite">
          <ng-container *ngIf="hasPoint(); else noPin">
            📍 Pinned at {{ lat | number: '1.5-5' }}, {{ lng | number: '1.5-5' }}
          </ng-container>
          <ng-template #noPin>No pin yet: click the map where the building is.</ng-template>
        </span>
        <span class="lp-actions" *ngIf="hasPoint()">
          <a [href]="mapsLink()" target="_blank" rel="noopener">Check on Google Maps</a>
          <button type="button" (click)="clear()">Remove pin</button>
        </span>
      </div>
      <p class="lp-msg" *ngIf="message()">{{ message() }}</p>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .lp { border: 1px solid rgba(18,20,43,.12); border-radius: 18px; overflow: hidden; background: #fff; }
    .lp-bar { display: flex; gap: .5rem; padding: .6rem; flex-wrap: wrap; background: #F7F6FB; }
    .lp-search { flex: 1 1 280px; display: flex; gap: .4rem; }
    .lp-search input { flex: 1; min-width: 0; padding: .6rem .8rem; border: 1px solid rgba(18,20,43,.15); border-radius: 12px; font: inherit; font-size: .9rem; }
    .lp-search input:focus { outline: none; border-color: #FF7A00; box-shadow: 0 0 0 3px rgba(255,122,0,.15); }
    .lp-search button, .lp-me {
      border: none; border-radius: 12px; padding: .6rem .95rem; font: inherit; font-weight: 700; font-size: .85rem; cursor: pointer;
    }
    .lp-search button { background: #12142B; color: #fff; }
    .lp-me { display: inline-flex; align-items: center; gap: .4rem; background: #FFF1E2; color: #B85700; }
    .lp-me svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2; }
    button:disabled { opacity: .6; cursor: default; }
    .lp-map-wrap { position: relative; }
    .lp-map { height: 320px; background: #E8ECF2; cursor: crosshair; }
    .lp-overlay { position: absolute; inset: 0; display: grid; place-items: center; padding: 1.5rem; text-align: center; background: rgba(247,246,251,.94); color: #5A5E78; font-size: .9rem; }
    .lp-foot { display: flex; justify-content: space-between; gap: .75rem; flex-wrap: wrap; padding: .65rem .8rem; font-size: .85rem; }
    .lp-status { color: #8A8DA3; }
    .lp-status.set { color: #157A4F; font-weight: 700; }
    .lp-actions { display: inline-flex; gap: .9rem; }
    .lp-actions a, .lp-actions button { background: none; border: none; padding: 0; font: inherit; font-weight: 700; color: #B85700; cursor: pointer; text-decoration: none; }
    .lp-actions a:hover, .lp-actions button:hover { text-decoration: underline; }
    .lp-msg { margin: 0; padding: 0 .8rem .7rem; font-size: .82rem; color: #B42318; }
    :host ::ng-deep .hk-pin { background: none; border: none; }
    @media (max-width: 600px) { .lp-map { height: 260px; } }
  `],
})
export class LocationPicker implements AfterViewInit, OnChanges, OnDestroy {
  @Input() lat: number | null = null;
  @Input() lng: number | null = null;
  /** e.g. "Kharghar, Navi Mumbai" — where to look when there's no pin yet */
  @Input() hint = '';
  @Input() citySlug = '';
  @Output() pointChange = new EventEmitter<MapPoint | null>();

  @ViewChild('mapEl') mapEl?: ElementRef<HTMLElement>;

  query = '';
  busy = signal(false);
  message = signal<string | null>(null);
  loadError = signal(false);

  private isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private cdr = inject(ChangeDetectorRef);
  private L: any = null;
  private map: any = null;
  private marker: any = null;
  private lastHint = '';

  hasPoint(): boolean {
    return validPoint(this.lat, this.lng);
  }

  mapsLink(): string {
    return this.hasPoint() ? googleMapsLink(Number(this.lat), Number(this.lng)) : '#';
  }

  async ngAfterViewInit(): Promise<void> {
    if (!this.isBrowser || !this.mapEl) return;
    try {
      this.L = await loadLeaflet();
    } catch {
      this.loadError.set(true);
      return;
    }
    const L = this.L;
    const start: [number, number] = this.hasPoint()
      ? [Number(this.lat), Number(this.lng)]
      : CITY_CENTRES[this.citySlug] || INDIA_CENTRE;
    this.map = L.map(this.mapEl.nativeElement, { scrollWheelZoom: false }).setView(start, this.hasPoint() ? 16 : this.citySlug ? 12 : 5);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(this.map);
    this.map.on('click', (e: any) => this.setPoint(e.latlng.lat, e.latlng.lng, false));
    if (this.hasPoint()) this.placeMarker(Number(this.lat), Number(this.lng));
    else this.flyToHint();
    setTimeout(() => this.map?.invalidateSize(), 150); // the step was hidden while the map was made
  }

  ngOnChanges(ch: SimpleChanges): void {
    if (!this.map) return;
    if ((ch['hint'] || ch['citySlug']) && !this.hasPoint()) this.flyToHint();
  }

  ngOnDestroy(): void {
    this.map?.remove();
  }

  async search(): Promise<void> {
    this.message.set(null);
    const text = this.query.trim();
    if (!text) return;
    const fromLink = pointFromText(text);
    if (fromLink) {
      this.setPoint(fromLink[0], fromLink[1], true);
      return;
    }
    if (/goo\.gl|maps\.app/i.test(text)) {
      this.message.set('Short Google Maps links can’t be read. Open the link, then copy the long address from the browser bar, or press and hold on the place in Google Maps and copy its numbers.');
      return;
    }
    this.busy.set(true);
    const found = await geocode(text);
    this.busy.set(false);
    if (found) this.setPoint(found[0], found[1], true);
    else this.message.set('Couldn’t find that address. Try a landmark or area name, or click the map.');
  }

  useMyLocation(): void {
    this.message.set(null);
    if (!this.isBrowser || !navigator.geolocation) {
      this.message.set('Your browser can’t share its location.');
      return;
    }
    this.busy.set(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.busy.set(false);
        this.setPoint(pos.coords.latitude, pos.coords.longitude, true);
      },
      () => {
        this.busy.set(false);
        this.message.set('Location permission was refused. Click the map instead.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  clear(): void {
    this.marker?.remove();
    this.marker = null;
    this.lat = null;
    this.lng = null;
    this.pointChange.emit(null);
    this.cdr.markForCheck();
  }

  private setPoint(lat: number, lng: number, zoom: boolean): void {
    this.lat = Number(lat.toFixed(7));
    this.lng = Number(lng.toFixed(7));
    this.placeMarker(this.lat, this.lng);
    if (zoom) this.map?.setView([this.lat, this.lng], 17);
    this.pointChange.emit({ lat: this.lat, lng: this.lng });
    this.cdr.markForCheck(); // Leaflet events run outside Angular's template events
  }

  private placeMarker(lat: number, lng: number): void {
    if (!this.L || !this.map) return;
    if (this.marker) {
      this.marker.setLatLng([lat, lng]);
      return;
    }
    this.marker = this.L.marker([lat, lng], { draggable: true, icon: pinIcon(this.L) }).addTo(this.map);
    this.marker.on('dragend', () => {
      const p = this.marker.getLatLng();
      this.setPoint(p.lat, p.lng, false);
    });
  }

  private async flyToHint(): Promise<void> {
    const hint = this.hint.trim();
    if (hint && hint !== this.lastHint) {
      this.lastHint = hint;
      const found = await geocode(hint);
      if (found && !this.hasPoint()) {
        this.map?.setView(found, 15);
        return;
      }
    }
    const c = CITY_CENTRES[this.citySlug];
    if (c && !this.hasPoint()) this.map?.setView(c, 12);
  }
}
