// shared/property-extras/property-extras.ts
// Shows food, facilities and house rules that the owner entered.
// Use on the property detail page:  <app-property-extras [propertyId]="p.id"></app-property-extras>
import { CommonModule } from '@angular/common';
import { Component, Input, OnChanges, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { OwnerService } from '../../core/services/owner.service';

const FACILITY_LABELS: Record<string, string> = {
  wifi: 'WiFi', ac: 'Air conditioning', power_backup: 'Power backup', hot_water: 'Hot water',
  ro_water: 'RO drinking water', laundry: 'Laundry', housekeeping: 'Daily housekeeping',
  attached_bathroom: 'Attached bathroom', study_table: 'Study table', wardrobe: 'Wardrobe',
  fridge: 'Refrigerator', tv: 'TV', cctv: 'CCTV', security_guard: 'Security guard',
  biometric: 'Biometric entry', lift: 'Lift', parking: 'Parking', gym: 'Gym',
};

@Component({
  selector: 'app-property-extras',
  standalone: true,
  imports: [CommonModule],
  template: `
    <ng-container *ngIf="extras() as x">
      <!-- Food -->
      <section class="block" *ngIf="x.food">
        <h2>Food</h2>
        <div class="food-none" *ngIf="!x.food.available">
          <span class="ic">🍳</span>
          <div>
            <strong>Meals are not provided</strong>
            <p *ngIf="x.food.self_cooking">Tenants can cook in the shared kitchen.</p>
          </div>
        </div>
        <ng-container *ngIf="x.food.available">
          <div class="meals">
            <span class="meal" *ngFor="let m of mealList(x.food.meals)">
              <span class="ic" aria-hidden="true">{{ mealIcon(m) }}</span>{{ mealName(m) }}
            </span>
          </div>
          <div class="food-facts">
            <span class="fact" [class.veg]="x.food.type !== 'non-veg'">{{ foodType(x.food.type) }}</span>
            <span class="fact">{{ x.food.included ? 'Included in rent' : ('₹' + (x.food.charge | number) + '/month extra') }}</span>
            <span class="fact" *ngIf="x.food.self_cooking">Kitchen access</span>
          </div>
          <p class="note" *ngIf="x.food.notes">{{ x.food.notes }}</p>
        </ng-container>
      </section>

      <!-- Facilities -->
      <section class="block" *ngIf="facilityList(x.facilities).length">
        <h2>Facilities</h2>
        <ul class="pills">
          <li *ngFor="let f of facilityList(x.facilities)">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>{{ f }}
          </li>
        </ul>
      </section>

      <!-- House rules -->
      <section class="block" *ngIf="x.rules">
        <h2>House rules</h2>

        <div class="rule-tiles" *ngIf="x.rules.gate_closing_time || x.rules.visitors || x.rules.notice_period_days || x.rules.min_stay_months">
          <div class="tile" *ngIf="x.rules.gate_closing_time">
            <span class="tile-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span>
            <span class="tile-k">Gate closes</span>
            <span class="tile-v">{{ time(x.rules.gate_closing_time) }}</span>
          </div>
          <div class="tile" *ngIf="x.rules.visitors">
            <span class="tile-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/></svg></span>
            <span class="tile-k">Visitors</span>
            <span class="tile-v">{{ visitors(x.rules.visitors) }}</span>
          </div>
          <div class="tile" *ngIf="x.rules.notice_period_days">
            <span class="tile-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg></span>
            <span class="tile-k">Notice period</span>
            <span class="tile-v">{{ x.rules.notice_period_days }} days</span>
          </div>
          <div class="tile" *ngIf="x.rules.min_stay_months">
            <span class="tile-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"/></svg></span>
            <span class="tile-k">Minimum stay</span>
            <span class="tile-v">{{ x.rules.min_stay_months }} month{{ x.rules.min_stay_months == 1 ? '' : 's' }}</span>
          </div>
        </div>

        <div class="allow-row">
          <span class="allow" *ngFor="let r of allowList(x.rules)" [class.yes]="r.allowed" [class.no]="!r.allowed">
            <span class="mark" aria-hidden="true">{{ r.allowed ? '✓' : '✕' }}</span>
            {{ r.label }} <em>{{ r.allowed ? 'allowed' : 'not allowed' }}</em>
          </span>
        </div>

        <div class="owner-rules" *ngIf="ruleLines(x.rules.house_rules).length">
          <h3>From the owner</h3>
          <ul>
            <li *ngFor="let line of ruleLines(x.rules.house_rules)">{{ line }}</li>
          </ul>
        </div>
      </section>

      <!-- Nearby -->
      <section class="block" *ngIf="x.nearby">
        <h2>What’s nearby</h2>
        <ul class="nearby">
          <li *ngFor="let n of nearbyList(x.nearby)">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>
            {{ n }}
          </li>
        </ul>
      </section>
    </ng-container>
  `,
  styles: [`
    :host { display: block; --ink: #14152C; --muted: #666A82; --line: #E8E1D0; --cream: #FBF7EF; --amber: #F2891C; --green: #1E8F5D; --red: #C0392B; }
    .block { background: #fff; border: 1px solid var(--line); border-radius: 20px; padding: 1.6rem 1.75rem; margin-bottom: 1.5rem; }
    .block h2 { margin: 0 0 1rem; font-family: 'Fraunces', Georgia, serif; font-size: 1.35rem; font-weight: 700; color: var(--ink); letter-spacing: -0.015em; }
    .block h3 { margin: 0 0 .5rem; font-size: .9rem; font-weight: 800; color: var(--ink); }
    .ic { font-size: 1.1rem; }

    /* food */
    .meals { display: flex; flex-wrap: wrap; gap: .5rem; margin-bottom: .85rem; }
    .meal { display: inline-flex; align-items: center; gap: .45rem; padding: .55rem .95rem; border-radius: 14px; background: var(--cream); border: 1px solid var(--line); font-weight: 700; color: var(--ink); font-size: .9rem; }
    .food-facts { display: flex; flex-wrap: wrap; gap: .45rem; }
    .fact { padding: .3rem .75rem; border-radius: 999px; background: #EEF0FF; color: #1B1F5E; font-weight: 700; font-size: .8rem; }
    .fact.veg { background: #E7F6EC; color: var(--green); }
    .food-none { display: flex; gap: .75rem; align-items: flex-start; }
    .food-none strong { color: var(--ink); }
    .food-none p { margin: .2rem 0 0; color: var(--muted); }
    .note { margin: .85rem 0 0; color: var(--muted); line-height: 1.6; font-size: .92rem; }

    /* facilities */
    .pills { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: .5rem; }
    .pills li { display: inline-flex; align-items: center; gap: .35rem; padding: .5rem .9rem .5rem .7rem; border-radius: 999px; background: var(--cream); border: 1px solid var(--line); color: var(--ink); font-weight: 700; font-size: .86rem; }
    .pills svg { width: 16px; height: 16px; fill: none; stroke: var(--green); stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; }

    /* house rules */
    .rule-tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: .75rem; margin-bottom: 1rem; }
    .tile { display: grid; grid-template-columns: auto 1fr; grid-template-rows: auto auto; column-gap: .7rem; align-items: center; padding: .85rem .95rem; border-radius: 16px; background: var(--cream); border: 1px solid var(--line); }
    .tile-ic { grid-row: 1 / 3; width: 38px; height: 38px; border-radius: 12px; background: var(--ink); display: grid; place-items: center; }
    .tile-ic svg { width: 19px; height: 19px; fill: none; stroke: #FFB547; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    .tile-k { font-size: .75rem; color: var(--muted); font-weight: 600; }
    .tile-v { font-weight: 800; color: var(--ink); font-size: .95rem; line-height: 1.25; }

    .allow-row { display: flex; flex-wrap: wrap; gap: .5rem; }
    .allow { display: inline-flex; align-items: center; gap: .45rem; padding: .45rem .85rem .45rem .45rem; border-radius: 999px; font-weight: 800; font-size: .86rem; }
    .allow em { font-style: normal; font-weight: 600; opacity: .8; }
    .allow .mark { width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; font-size: .75rem; color: #fff; }
    .allow.yes { background: #E7F6EC; color: var(--green); }
    .allow.yes .mark { background: var(--green); }
    .allow.no { background: #FCEBE9; color: var(--red); }
    .allow.no .mark { background: var(--red); }

    .owner-rules { margin-top: 1.1rem; padding: 1rem 1.1rem; border-radius: 16px; background: #FFF8EE; border: 1px dashed #F2C28B; }
    .owner-rules ul { margin: 0; padding: 0; list-style: none; display: grid; gap: .45rem; }
    .owner-rules li { position: relative; padding-left: 1.2rem; color: #3D3F55; line-height: 1.55; font-size: .92rem; }
    .owner-rules li::before { content: ''; position: absolute; left: 0; top: .55em; width: 7px; height: 7px; border-radius: 50%; background: var(--amber); }

    /* nearby */
    .nearby { list-style: none; margin: 0; padding: 0; display: grid; gap: .5rem; }
    .nearby li { display: flex; align-items: flex-start; gap: .55rem; color: #3D3F55; line-height: 1.5; }
    .nearby svg { flex: 0 0 auto; width: 18px; height: 18px; margin-top: .1rem; fill: none; stroke: #DA7409; stroke-width: 2; }

    @media (max-width: 640px) { .block { padding: 1.3rem 1.2rem; } .rule-tiles { grid-template-columns: 1fr 1fr; } }
  `],
})
export class PropertyExtras implements OnChanges {
  @Input({ required: true }) propertyId!: number | string;

  private owner = inject(OwnerService);
  private isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  extras = signal<any | null>(null);

  ngOnChanges(): void {
    if (!this.isBrowser || !this.propertyId) return;
    this.owner.extras(this.propertyId).subscribe({
      next: (x) => this.extras.set(x),
      error: () => this.extras.set(null),
    });
  }

  mealList(m: string[] | Record<string, boolean> | null): string[] {
    if (!m) return [];
    return Array.isArray(m) ? m : Object.keys(m).filter((k) => (m as any)[k]);
  }

  mealName(m: string): string {
    const names: Record<string, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snacks: 'Evening snacks' };
    return names[m] || m.charAt(0).toUpperCase() + m.slice(1);
  }

  mealIcon(m: string): string {
    return ({ breakfast: '☕', lunch: '🍛', dinner: '🍲', snacks: '🍪' } as Record<string, string>)[m] || '🍽️';
  }

  allowList(r: any): { label: string; allowed: boolean }[] {
    return [
      { label: 'Smoking', allowed: !!r?.smoking },
      { label: 'Alcohol', allowed: !!r?.alcohol },
      { label: 'Pets', allowed: !!r?.pets },
    ];
  }

  /** The owner's free-text rules, one per line or sentence. */
  ruleLines(text: string | null | undefined): string[] {
    return String(text || '')
      .split(/\n|(?<=[.!?])\s+(?=[A-Z0-9])/)
      .map((l) => l.replace(/^[-•*\d.)\s]+/, '').trim())
      .filter((l) => l.length > 1);
  }

  nearbyList(text: string): string[] {
    return String(text || '').split(/\s*[·•|\n]\s*/).map((t) => t.trim()).filter(Boolean);
  }

  meals(m: string[] | Record<string, boolean>): string {
    const list = Array.isArray(m) ? m : Object.keys(m || {}).filter((k) => (m as any)[k]);
    const nice = list.map((x) => (x === 'snacks' ? 'evening snacks' : x));
    const s = nice.join(', ');
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : 'Meals';
  }

  foodType(t: string): string {
    return t === 'non-veg' ? 'Non-veg' : t === 'both' ? 'Veg & non-veg' : 'Veg only';
  }

  facilityList(f: Record<string, any> | null): string[] {
    if (!f) return [];
    return Object.keys(FACILITY_LABELS)
      .filter((k) => f[k] === true)
      .map((k) => (k === 'wifi' && f['wifi_speed'] ? `WiFi (${f['wifi_speed']})` : FACILITY_LABELS[k]));
  }

  visitors(v: string): string {
    return v === 'allowed' ? 'Allowed' : v === 'day-only' ? 'Daytime, common area only' : 'Not allowed';
  }

  time(t: string): string {
    const [h, m] = String(t).split(':').map(Number);
    if (isNaN(h)) return t;
    const suffix = h >= 12 ? 'pm' : 'am';
    return `${((h + 11) % 12) + 1}:${String(m || 0).padStart(2, '0')} ${suffix}`;
  }
}
