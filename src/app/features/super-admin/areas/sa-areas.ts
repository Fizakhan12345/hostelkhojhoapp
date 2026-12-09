// features/super-admin/areas/sa-areas.ts  →  /super-admin/areas
// Areas (localities) inside each city: add, rename, hide, delete.
// Owners pick these when they list a property; tenants filter city pages by them.
import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { SUPER_ADMIN_LOGIN_ROUTE, SaArea, SuperAdminService } from '../../../core/services/super-admin.service';

interface CityOpt {
  id: number;
  name: string;
}

@Component({
  selector: 'app-sa-areas',
  standalone: true,
  imports: [CommonModule, FormsModule],
  styleUrls: ['../shared/sa-common.css'],
  template: `
    <div class="page-head">
      <div>
        <h1>Areas</h1>
        <p>Localities inside each city. Owners choose them when listing, and tenants filter city pages by them.</p>
      </div>
      <button class="btn btn-outline" (click)="loadAreas()" [disabled]="loading()"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.6-6.4M21 4v5h-5" /></svg> Refresh</button>
    </div>

    <div class="card">
      <div class="toolbar">
        <label class="city-pick">
          <span>City</span>
          <select [ngModel]="cityId()" (ngModelChange)="pickCity($event)">
            <option *ngFor="let c of cities()" [ngValue]="c.id">{{ c.name }}</option>
          </select>
        </label>
        <div class="search">
          <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input type="text" placeholder="Search areas" [ngModel]="search()" (ngModelChange)="search.set($event)" />
        </div>
      </div>

      <!-- Add an area -->
      <form class="add-row" (ngSubmit)="add()" *ngIf="cityId()">
        <input type="text" name="name" [(ngModel)]="form.name" placeholder="New area name, e.g. Ulwe" maxlength="120" required />
        <input type="text" name="pincode" [(ngModel)]="form.pincode" placeholder="Pincode (optional)" maxlength="6" inputmode="numeric" />
        <button class="btn btn-primary" type="submit" [disabled]="saving() || form.name.trim().length < 2">
          {{ saving() ? 'Adding…' : '+ Add area' }}
        </button>
      </form>

      <p class="alert error" *ngIf="error()">⚠️ {{ error() }}</p>
      <p class="alert ok" *ngIf="notice()">✓ {{ notice() }}</p>
      <ng-container *ngIf="loading()"><div class="skeleton" style="height: 48px" *ngFor="let s of [1,2,3,4]"></div></ng-container>

      <p class="empty" *ngIf="!loading() && !error() && !filtered().length">No areas yet for this city. Add the first one above.</p>

      <table class="areas" *ngIf="!loading() && filtered().length">
        <thead>
          <tr><th>Area</th><th>Pincode</th><th>Listings</th><th>Shown</th><th></th></tr>
        </thead>
        <tbody>
          <tr *ngFor="let a of filtered()" [class.off]="!a.is_active">
            <td>
              <input *ngIf="editingId() === a.id; else nameText" class="inline" type="text" [(ngModel)]="editName"
                     (keyup.enter)="saveName(a)" (keyup.escape)="editingId.set(null)" aria-label="Area name" />
              <ng-template #nameText><strong>{{ a.name }}</strong></ng-template>
            </td>
            <td>{{ a.pincode || '—' }}</td>
            <td>{{ a.property_count }}</td>
            <td>
              <button type="button" class="toggle" [class.on]="a.is_active" (click)="toggle(a)"
                      [attr.aria-pressed]="a.is_active" [attr.aria-label]="(a.is_active ? 'Hide ' : 'Show ') + a.name">
                <span></span>
              </button>
            </td>
            <td class="acts">
              <ng-container *ngIf="editingId() === a.id; else rowActs">
                <button type="button" class="link-btn" (click)="saveName(a)">Save</button>
                <button type="button" class="link-btn" (click)="editingId.set(null)">Cancel</button>
              </ng-container>
              <ng-template #rowActs>
                <button type="button" class="link-btn" (click)="startEdit(a)">Rename</button>
                <button type="button" class="link-btn danger" (click)="remove(a)" [disabled]="a.property_count > 0"
                        [title]="a.property_count > 0 ? 'Listings use this area. Hide it instead.' : 'Delete'">Delete</button>
              </ng-template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  `,
  styles: [`
    .toolbar { display: flex; gap: .75rem; flex-wrap: wrap; align-items: center; }
    .city-pick { display: flex; align-items: center; gap: .5rem; font-weight: 700; font-size: .9rem; }
    .city-pick select { padding: .5rem .75rem; border-radius: 10px; border: 1px solid rgba(0,0,0,.15); font: inherit; min-width: 180px; }
    .add-row { display: flex; gap: .5rem; flex-wrap: wrap; margin: 1rem 0; }
    .add-row input { flex: 1 1 200px; padding: .6rem .8rem; border-radius: 10px; border: 1px solid rgba(0,0,0,.15); font: inherit; }
    .add-row input[name=pincode] { flex: 0 1 160px; }
    .areas { width: 100%; border-collapse: collapse; font-size: .92rem; }
    .areas th { text-align: left; font-size: .75rem; text-transform: none; color: #6b6f87; font-weight: 700; padding: .5rem .6rem; border-bottom: 1px solid rgba(0,0,0,.08); }
    .areas td { padding: .55rem .6rem; border-bottom: 1px solid rgba(0,0,0,.06); }
    .areas tr.off td { opacity: .55; }
    .inline { padding: .35rem .5rem; border-radius: 8px; border: 1px solid #f6c90e; font: inherit; width: 100%; }
    .acts { white-space: nowrap; text-align: right; }
    .acts .link-btn + .link-btn { margin-left: .75rem; }
    .link-btn.danger { color: #c0392b; }
    .link-btn:disabled { opacity: .35; cursor: not-allowed; }
    .toggle { width: 40px; height: 22px; border-radius: 999px; border: none; background: #d6d6e0; position: relative; cursor: pointer; transition: background .2s; }
    .toggle span { position: absolute; top: 3px; left: 3px; width: 16px; height: 16px; border-radius: 50%; background: #fff; transition: transform .2s; }
    .toggle.on { background: #1E8F5D; }
    .toggle.on span { transform: translateX(18px); }
    .alert.ok { background: #e8f7ef; color: #157a4f; }
    .empty { color: #6b6f87; padding: 1rem 0; }
    @media (max-width: 640px) { .areas th:nth-child(2), .areas td:nth-child(2) { display: none; } }
  `],
})
export class SaAreas implements OnInit {
  private sa = inject(SuperAdminService);
  private router = inject(Router);

  cities = signal<CityOpt[]>([]);
  cityId = signal<number | null>(null);
  areas = signal<SaArea[]>([]);
  search = signal('');
  loading = signal(true);
  saving = signal(false);
  error = signal<string | null>(null);
  notice = signal<string | null>(null);
  editingId = signal<number | null>(null);
  editName = '';

  form = { name: '', pincode: '' };

  filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.areas().filter((a) => !q || a.name.toLowerCase().includes(q) || String(a.pincode || '').includes(q));
  });

  ngOnInit(): void {
    this.sa.list('cities').subscribe({
      next: (rows) => {
        const list = rows
          .map((r: any) => ({ id: Number(r.id), name: String(r.name || r.city_name || `City ${r.id}`) }))
          .sort((a, b) => a.name.localeCompare(b.name));
        this.cities.set(list);
        if (list.length) this.pickCity(list[0].id);
        else this.loading.set(false);
      },
      error: (err) => this.fail(err),
    });
  }

  pickCity(id: number): void {
    this.cityId.set(id);
    this.editingId.set(null);
    this.loadAreas();
  }

  loadAreas(): void {
    const id = this.cityId();
    if (!id) return;
    this.loading.set(true);
    this.error.set(null);
    this.sa.areas(id).subscribe({
      next: (rows) => {
        this.areas.set(rows);
        this.loading.set(false);
      },
      error: (err) => this.fail(err),
    });
  }

  add(): void {
    const id = this.cityId();
    const name = this.form.name.trim();
    if (!id || name.length < 2) return;
    const pincode = this.form.pincode.trim();
    if (pincode && !/^\d{6}$/.test(pincode)) {
      this.error.set('Pincode should be 6 digits.');
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    this.sa.addArea({ city_id: id, name, pincode: pincode || null }).subscribe({
      next: () => {
        this.saving.set(false);
        this.flash(`${name} added.`);
        this.form = { name: '', pincode: '' };
        this.loadAreas();
      },
      error: (err) => {
        this.saving.set(false);
        this.fail(err);
      },
    });
  }

  startEdit(a: SaArea): void {
    this.editingId.set(a.id);
    this.editName = a.name;
  }

  saveName(a: SaArea): void {
    const name = this.editName.trim();
    if (name.length < 2 || name === a.name) {
      this.editingId.set(null);
      return;
    }
    this.sa.updateArea(a.id, { name }).subscribe({
      next: () => {
        this.editingId.set(null);
        this.flash(`Renamed to ${name}. Listings in this area now show the new name.`);
        this.loadAreas();
      },
      error: (err) => this.fail(err),
    });
  }

  toggle(a: SaArea): void {
    const next = !a.is_active;
    this.areas.update((list) => list.map((x) => (x.id === a.id ? { ...x, is_active: next } : x)));
    this.sa.updateArea(a.id, { is_active: next }).subscribe({
      error: (err) => {
        this.areas.update((list) => list.map((x) => (x.id === a.id ? { ...x, is_active: !next } : x)));
        this.fail(err);
      },
    });
  }

  remove(a: SaArea): void {
    if (a.property_count > 0) return;
    if (typeof window !== 'undefined' && !window.confirm(`Delete the area “${a.name}”?`)) return;
    this.sa.deleteArea(a.id).subscribe({
      next: () => {
        this.areas.update((list) => list.filter((x) => x.id !== a.id));
        this.flash(`${a.name} deleted.`);
      },
      error: (err) => this.fail(err),
    });
  }

  private flash(msg: string): void {
    this.notice.set(msg);
    setTimeout(() => this.notice() === msg && this.notice.set(null), 3500);
  }

  private fail(err: any): void {
    this.loading.set(false);
    if (err?.status === 401 || err?.status === 403) {
      this.sa.logout();
      this.router.navigate([SUPER_ADMIN_LOGIN_ROUTE]);
      return;
    }
    this.error.set(err?.error?.message || 'Something went wrong. Try again.');
  }
}
