// features/super-admin/shared/data-table.ts
// Generic table: works with whatever columns your DB rows have.
import { CommonModule } from '@angular/common';
import { Component, Input, computed, signal } from '@angular/core';

type ColType = 'text' | 'money' | 'date' | 'bool' | 'status' | 'json' | 'image' | 'link';

interface Col {
  key: string;
  label: string;
  type: ColType;
}

@Component({
  selector: 'sa-data-table',
  standalone: true,
  imports: [CommonModule],
  template: `
    <p class="empty" *ngIf="!rowsSig().length">{{ emptyText }}</p>

    <ng-container *ngIf="rowsSig().length">
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th *ngFor="let c of cols()" [class.num]="c.type === 'money'">{{ c.label }}</th></tr>
          </thead>
          <tbody>
            <tr *ngFor="let r of paged()">
              <td *ngFor="let c of cols()" [class.num]="c.type === 'money'" [class.id]="c.key === 'id'">
                <ng-container *ngTemplateOutlet="cell; context: { r: r, c: c }"></ng-container>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- phones: one card per row -->
      <div class="cards">
        <article class="row-card" *ngFor="let r of paged()">
          <div class="rc-head">
            <span class="thumb lg" *ngIf="firstImage(r) as img"><img [src]="img" alt="" loading="lazy" (error)="hideImg($event)" /></span>
            <div class="rc-title">
              <strong>{{ titleOf(r) }}</strong>
              <span *ngIf="r.id !== undefined && r.id !== null">#{{ r.id }}</span>
            </div>
          </div>
          <dl>
            <ng-container *ngFor="let c of cardCols()">
              <dt>{{ c.label }}</dt>
              <dd><ng-container *ngTemplateOutlet="cell; context: { r: r, c: c }"></ng-container></dd>
            </ng-container>
          </dl>
        </article>
      </div>

      <ng-template #cell let-r="r" let-c="c">
        <ng-container *ngIf="r[c.key] === null || r[c.key] === undefined || r[c.key] === ''; else val">
          <span class="dim">—</span>
        </ng-container>
        <ng-template #val>
          <ng-container [ngSwitch]="c.type">
            <span *ngSwitchCase="'money'" class="money">₹{{ +r[c.key] | number:'1.0-2' }}</span>
            <span *ngSwitchCase="'date'">{{ r[c.key] | date:'d MMM y, h:mm a' }}</span>
            <span *ngSwitchCase="'bool'" class="pill" [class.ok]="truthy(r[c.key])">{{ truthy(r[c.key]) ? 'Yes' : 'No' }}</span>
            <span *ngSwitchCase="'status'" class="pill" [ngClass]="statusClass(r[c.key])">{{ pretty(r[c.key]) }}</span>
            <span *ngSwitchCase="'json'" class="mono" [title]="json(r[c.key])">{{ json(r[c.key]) | slice:0:60 }}</span>
            <a *ngSwitchCase="'image'" class="img-cell" [href]="'' + r[c.key]" target="_blank" rel="noopener" [title]="'' + r[c.key]">
              <span class="thumb"><img [src]="'' + r[c.key]" alt="" loading="lazy" (error)="hideImg($event)" /></span>
              <span>Open</span>
            </a>
            <a *ngSwitchCase="'link'" class="link-cell" [href]="'' + r[c.key]" target="_blank" rel="noopener" [title]="'' + r[c.key]">{{ host(r[c.key]) }}</a>
            <span *ngSwitchDefault [title]="'' + r[c.key]">{{ ('' + r[c.key]) | slice:0:70 }}{{ ('' + r[c.key]).length > 70 ? '…' : '' }}</span>
          </ng-container>
        </ng-template>
      </ng-template>

      <div class="pager" *ngIf="totalPages() > 1">
        <button type="button" (click)="go(page() - 1)" [disabled]="page() === 1">‹ Prev</button>
        <span>Page {{ page() }} of {{ totalPages() }} ({{ rowsSig().length }} rows)</span>
        <button type="button" (click)="go(page() + 1)" [disabled]="page() === totalPages()">Next ›</button>
      </div>
    </ng-container>
  `,
  styles: [`
    :host { display: block; font-family: 'DM Sans', sans-serif; --line: #E6E8F0; --ink: #1F2340; --muted: #6B7090; --navy: #12163A; }
    .table-wrap { overflow-x: auto; border: 1px solid var(--line); border-radius: 14px; background: #fff; }
    table { width: 100%; border-collapse: collapse; }
    th {
      position: sticky; top: 0; text-align: left; padding: .8rem 1rem; background: #F6F7FB; white-space: nowrap;
      font-size: .78rem; font-weight: 700; color: var(--muted); border-bottom: 1px solid var(--line);
    }
    td { padding: .75rem 1rem; font-size: .88rem; color: var(--ink); border-bottom: 1px solid #F0F1F6; white-space: nowrap; vertical-align: middle; }
    td.id { color: var(--muted); font-variant-numeric: tabular-nums; }
    td > span[title] { display: inline-block; max-width: 280px; overflow: hidden; text-overflow: ellipsis; vertical-align: bottom; }
    tr:last-child td { border-bottom: none; }
    tbody tr:hover { background: #FAFBFE; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .money { font-weight: 700; color: var(--navy); }
    .dim { color: #C2C5D3; }
    .mono { font-family: ui-monospace, Menlo, monospace; font-size: .78rem; }
    .pill { display: inline-block; padding: .22rem .65rem; border-radius: 999px; font-size: .76rem; font-weight: 700; background: #F1F2F6; color: #565B78; }
    .pill.ok { background: #E8F7EF; color: #067647; }
    .pill.bad { background: #FEF3F2; color: #B42318; }
    .pill.wait { background: #FFF6E0; color: #9A5B00; }

    .img-cell { display: inline-flex; align-items: center; gap: .55rem; color: #2D3494; font-weight: 600; font-size: .82rem; text-decoration: none; }
    .thumb { display: block; flex: 0 0 auto; width: 56px; height: 38px; border-radius: 8px; overflow: hidden; border: 1px solid var(--line);
      background: #EEF0F6 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23A3A7BF' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='3' y='5' width='18' height='14' rx='2'/%3E%3Cpath d='m3 16 5-5 4 4 3-3 6 6'/%3E%3C/svg%3E") center / 18px no-repeat; }
    .thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .thumb.lg { width: 64px; height: 46px; border-radius: 9px; }
    .img-cell:hover span { text-decoration: underline; }
    .link-cell { color: #2D3494; font-weight: 600; text-decoration: none; }
    .link-cell:hover { text-decoration: underline; }

    .empty { text-align: center; color: var(--muted); padding: 2.5rem 0; margin: 0; }
    .pager { display: flex; justify-content: space-between; align-items: center; margin-top: 1rem; font-size: .84rem; color: var(--muted); gap: 1rem; }
    .pager button { padding: .5rem 1rem; border-radius: 10px; border: 1px solid var(--line); background: #fff; cursor: pointer; font: inherit; font-weight: 600; color: var(--navy); }
    .pager button:hover:not(:disabled) { border-color: var(--navy); }
    .pager button:disabled { opacity: .45; cursor: not-allowed; }
    a:focus-visible, button:focus-visible { outline: 2px solid #2D3494; outline-offset: 2px; }

    /* cards (phones) */
    .cards { display: none; }
    @media (max-width: 700px) {
      .table-wrap { display: none; }
      .cards { display: grid; gap: .75rem; }
      .row-card { border: 1px solid var(--line); border-radius: 14px; background: #fff; padding: .9rem 1rem; }
      .rc-head { display: flex; align-items: center; gap: .75rem; padding-bottom: .7rem; margin-bottom: .6rem; border-bottom: 1px solid #F0F1F6; }
      .rc-title { min-width: 0; display: flex; flex-direction: column; }
      .rc-title strong { font-size: .98rem; color: var(--ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .rc-title span { font-size: .78rem; color: var(--muted); }
      dl { margin: 0; display: grid; grid-template-columns: minmax(90px, 38%) 1fr; gap: .45rem .75rem; font-size: .86rem; }
      dt { color: var(--muted); font-weight: 600; }
      dd { margin: 0; min-width: 0; overflow-wrap: anywhere; color: var(--ink); }
      .pager { flex-wrap: wrap; justify-content: center; }
      .pager span { order: -1; width: 100%; text-align: center; }
    }
  `],
})
export class DataTable {
  rowsSig = signal<any[]>([]);
  page = signal(1);
  private preferred = signal<string[]>([]);
  private hiddenKeys = signal<string[]>([]);

  @Input() set rows(v: any[] | null) {
    this.rowsSig.set(v || []);
    this.page.set(1);
  }
  /** Columns to show first, in this order */
  @Input() set columns(v: string[]) {
    this.preferred.set(v || []);
  }
  /** Columns never to show */
  @Input() set hidden(v: string[]) {
    this.hiddenKeys.set(v || []);
  }
  @Input() emptyText = 'Nothing here yet.';
  @Input() pageSize = 15;

  cols = computed<Col[]>(() => {
    const rows = this.rowsSig();
    const seen = new Set<string>();
    for (const r of rows.slice(0, 30)) Object.keys(r || {}).forEach((k) => seen.add(k));
    const hide = new Set(this.hiddenKeys());
    const pref = this.preferred().filter((k) => seen.has(k));
    const rest = [...seen].filter((k) => !pref.includes(k));
    return [...pref, ...rest]
      .filter((k) => !hide.has(k))
      .map((key) => ({ key, label: this.label(key), type: this.typeOf(key, rows) }));
  });

  totalPages = computed(() => Math.max(1, Math.ceil(this.rowsSig().length / this.pageSize)));
  paged = computed(() => {
    const start = (Math.min(this.page(), this.totalPages()) - 1) * this.pageSize;
    return this.rowsSig().slice(start, start + this.pageSize);
  });

  /** columns shown inside a phone card (title, id and images are in the card head) */
  cardCols = computed<Col[]>(() => {
    const t = this.titleKey();
    return this.cols().filter((c) => c.key !== 'id' && c.key !== t && c.type !== 'image');
  });
  private titleKey = computed(() => {
    const keys = this.cols().map((c) => c.key);
    return ['name', 'full_name', 'title', 'city_name', 'room_type', 'email'].find((k) => keys.includes(k)) || null;
  });

  titleOf(r: any): string {
    const k = this.titleKey();
    return (k && r?.[k]) ? String(r[k]) : 'Row';
  }

  firstImage(r: any): string | null {
    const c = this.cols().find((x) => x.type === 'image' && r?.[x.key]);
    return c ? String(r[c.key]) : null;
  }

  hideImg(e: Event): void {
    const img = e.target as HTMLImageElement | null;
    if (img) img.style.opacity = '0'; // the grey placeholder behind it shows instead
  }

  host(v: any): string {
    try {
      const u = new URL(String(v));
      return u.hostname.replace(/^www\./, '') + (u.pathname.length > 1 ? '/…' : '');
    } catch {
      return String(v).slice(0, 40);
    }
  }

  go(p: number): void {
    this.page.set(Math.min(Math.max(1, p), this.totalPages()));
  }

  private label(key: string): string {
    const k = key.toLowerCase();
    if (k === 'id') return 'ID';
    const s = k.replace(/_(url|path)$/, '').replace(/^is_/, '').replace(/_/g, ' ');
    return s.charAt(0).toUpperCase() + s.slice(1); // "banner_image_url" → "Banner image", "is_active" → "Active"
  }

  private typeOf(key: string, rows: any[]): ColType {
    const k = key.toLowerCase();
    const sample = rows.find((r) => r?.[key] !== null && r?.[key] !== undefined && r?.[key] !== '')?.[key];
    if (sample !== undefined && typeof sample === 'object') return 'json';
    const isUrl = typeof sample === 'string' && /^(https?:)?\/\//i.test(sample);
    if (isUrl && /(image|photo|pic|thumb|banner|logo|avatar|cover)/.test(k)) return 'image';
    if (isUrl) return 'link';
    if (/status$/.test(k)) return 'status';
    if (/^(is|has)_/.test(k)) return 'bool';
    if (/(_at|_date|^date)$/.test(k) || /^(check_in|check_out)$/.test(k)) return 'date';
    if (/(amount|price|rent|fee|deposit|total|commission|paid|refund)/.test(k) && !/(_id|count|rooms|beds)$/.test(k)) {
      if (sample === undefined || !isNaN(Number(sample))) return 'money';
    }
    return 'text';
  }

  truthy(v: any): boolean {
    return v === true || v === 1 || v === '1' || v === 'true';
  }

  pretty(v: any): string {
    return String(v).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  }

  json(v: any): string {
    try {
      return typeof v === 'string' ? v : JSON.stringify(v);
    } catch {
      return String(v);
    }
  }

  statusClass(v: any): string {
    const s = String(v).toLowerCase();
    if (/(success|paid|captured|complete|confirm|active|approved|settled)/.test(s)) return 'ok';
    if (/(fail|cancel|reject|refund|inactive|declin|error)/.test(s)) return 'bad';
    if (/(pending|created|process|initiat|await|hold)/.test(s)) return 'wait';
    return '';
  }
}
