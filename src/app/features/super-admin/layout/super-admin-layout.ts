// features/super-admin/layout/super-admin-layout.ts  →  route: /super-admin (parent of all panel pages)
// Left menu for the super admin panel.
//   Desktop (> 960px): fixed sidebar, grouped links with icons.
//   Tablet / phone:    a bar under the site header with a menu button;
//                      the same sidebar slides in from the left.
// Routes, links and logout work exactly as before.
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Component, HostListener, OnDestroy, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { SUPER_ADMIN_LOGIN_ROUTE, SuperAdminService } from '../../../core/services/super-admin.service';

interface NavItem { path: string; label: string; icon: string; }
interface NavGroup { title: string | null; items: NavItem[]; }

// 24×24 stroke icons (one path string each)
const I = {
  overview: 'M3 13h8V3H3zM13 21h8v-8h-8zM3 21h8v-6H3zM13 11h8V3h-8z',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  listings: 'M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z',
  owners: 'M4 4h16v12H5.2L4 17.2zM8 9h8M8 12h5',
  rooms: 'M3 18v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6M3 18h18M3 21v-3M21 21v-3M7 10V7a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v3',
  cities: 'M3 21h18M5 21V8l6-4v17M19 21V11l-8-4M9 9h.01M9 13h.01M9 17h.01M15 13h.01M15 17h.01',
  areas: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  plans: 'M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
  payments: 'M2 6h20v12H2zM2 10h20M6 15h4',
};

@Component({
  selector: 'app-super-admin-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="sa-shell" [class.menu-open]="menuOpen()">
      <!-- phone / tablet bar -->
      <div class="topbar">
        <button type="button" class="menu-btn" (click)="toggleMenu()" [attr.aria-expanded]="menuOpen()"
                aria-controls="sa-sidebar" aria-label="Open admin menu">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>
        <div class="topbar-text">
          <span class="topbar-kicker">Admin panel</span>
          <span class="topbar-title">{{ currentLabel() }}</span>
        </div>
      </div>

      <div class="scrim" (click)="closeMenu()" aria-hidden="true"></div>

      <aside class="sidebar" id="sa-sidebar" aria-label="Admin menu">
        <div class="brand">
          <span class="brand-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z" /><path d="M9 12l2 2 4-4" /></svg>
          </span>
          <div class="brand-text">
            <p class="brand-name">Super Admin</p>
            <p class="brand-sub">HostelKhojo control panel</p>
          </div>
          <button type="button" class="close-btn" (click)="closeMenu()" aria-label="Close menu">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>

        <nav aria-label="Admin sections">
          <div class="group" *ngFor="let g of groups">
            <p class="group-title" *ngIf="g.title">{{ g.title }}</p>
            <a *ngFor="let item of g.items" [routerLink]="item.path" routerLinkActive="active"
               #rla="routerLinkActive" [attr.aria-current]="rla.isActive ? 'page' : null"
               class="nav-link" (click)="closeMenu()">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="item.icon" /></svg>
              <span>{{ item.label }}</span>
            </a>
          </div>
        </nav>

        <div class="me">
          <div class="me-avatar" aria-hidden="true">{{ initial() }}</div>
          <div class="me-info">
            <p class="me-name">{{ sa.currentAdmin()?.name || 'Super Admin' }}</p>
            <p class="me-email">{{ sa.currentAdmin()?.email || 'Signed in' }}</p>
          </div>
        </div>
        <button type="button" class="logout" (click)="logout()">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>
          Log out
        </button>
      </aside>

      <main class="content">
        <router-outlet></router-outlet>
      </main>
    </div>
  `,
  styles: [`
    @import url('https://fonts.googleapis.com/css2?family=Sora:wght@600;700;800&family=DM+Sans:wght@400;500;600;700&display=swap');
    :host {
      --top: 68px; --side-w: 264px;
      --navy: #12163A; --navy-2: #1B2155; --gold: #F6C90E;
      --text-dim: rgba(255,255,255,.62); --line-dk: rgba(255,255,255,.09);
      display: block; font-family: 'DM Sans', system-ui, sans-serif;
    }
    .sa-shell { min-height: 100vh; padding-top: var(--top); background: #F4F5FA; }

    /* ── sidebar ── */
    .sidebar {
      position: fixed; z-index: 40; top: var(--top); bottom: 0; left: 0; width: var(--side-w);
      display: flex; flex-direction: column; padding: 1.1rem .85rem 1rem; color: #fff;
      background: linear-gradient(180deg, var(--navy-2) 0%, var(--navy) 100%);
      overflow-y: auto; overscroll-behavior: contain;
      scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.18) transparent;
    }
    .brand { display: flex; align-items: center; gap: .7rem; padding: .15rem .45rem 1.05rem; border-bottom: 1px solid var(--line-dk); }
    .brand-icon { flex: 0 0 auto; width: 40px; height: 40px; border-radius: 11px; display: grid; place-items: center;
      background: rgba(246,201,14,.13); border: 1px solid rgba(246,201,14,.25); }
    .brand-icon svg { width: 21px; height: 21px; fill: none; stroke: var(--gold); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    .brand-text { min-width: 0; flex: 1; }
    .brand-name { margin: 0; font-family: 'Sora', sans-serif; font-weight: 800; font-size: 1rem; }
    .brand-sub { margin: .1rem 0 0; font-size: .76rem; color: var(--text-dim); }
    .close-btn { display: none; }

    nav { flex: 1; padding-top: .4rem; }
    .group { padding-top: .85rem; }
    .group-title { margin: 0 0 .35rem; padding: 0 .75rem; font-size: .74rem; font-weight: 700; color: rgba(255,255,255,.42); }
    .nav-link {
      position: relative; display: flex; align-items: center; gap: .75rem; padding: .62rem .75rem; margin-bottom: 2px;
      border-radius: 10px; color: rgba(255,255,255,.78); text-decoration: none; font-weight: 600; font-size: .92rem;
      transition: background .15s, color .15s;
    }
    .nav-link svg { width: 19px; height: 19px; flex: 0 0 auto; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; opacity: .85; }
    .nav-link:hover { background: rgba(255,255,255,.06); color: #fff; }
    .nav-link.active { background: rgba(246,201,14,.12); color: var(--gold); }
    .nav-link.active svg { opacity: 1; }
    .nav-link.active::before { content: ''; position: absolute; left: -.85rem; top: 8px; bottom: 8px; width: 3px; border-radius: 0 3px 3px 0; background: var(--gold); }
    .nav-link:focus-visible, .logout:focus-visible, .menu-btn:focus-visible, .close-btn:focus-visible { outline: 2px solid var(--gold); outline-offset: 2px; }

    .me { display: flex; align-items: center; gap: .65rem; margin-top: 1rem; padding: .9rem .45rem .6rem; border-top: 1px solid var(--line-dk); }
    .me-avatar { width: 36px; height: 36px; flex: 0 0 auto; border-radius: 50%; display: grid; place-items: center;
      background: var(--gold); color: var(--navy); font-weight: 800; }
    .me-info { min-width: 0; flex: 1; }
    .me-name { margin: 0; font-weight: 700; font-size: .88rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .me-email { margin: .05rem 0 0; font-size: .75rem; color: var(--text-dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .logout {
      display: flex; align-items: center; justify-content: center; gap: .5rem; width: 100%; height: 40px; margin-top: .25rem;
      border-radius: 10px; border: 1px solid rgba(255,255,255,.14); background: transparent; color: rgba(255,255,255,.85);
      font: inherit; font-size: .86rem; font-weight: 600; cursor: pointer; transition: background .15s, border-color .15s, color .15s;
    }
    .logout svg { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    .logout:hover { background: rgba(239,68,68,.16); border-color: rgba(239,68,68,.6); color: #fff; }

    .content { margin-left: var(--side-w); min-width: 0; padding: 1.75rem clamp(1rem, 2.5vw, 2rem) 3rem; }

    /* ── phone / tablet ── */
    .topbar, .scrim { display: none; }
    @media (max-width: 960px) {
      .topbar {
        position: sticky; top: var(--top); z-index: 30; display: flex; align-items: center; gap: .8rem;
        padding: .55rem 1rem; background: #fff; border-bottom: 1px solid #E4E6F0; box-shadow: 0 2px 10px rgba(18,22,58,.04);
      }
      .menu-btn { width: 42px; height: 42px; flex: 0 0 auto; border-radius: 11px; border: 0; cursor: pointer;
        display: grid; place-items: center; background: var(--navy); color: #fff; }
      .menu-btn svg { width: 21px; height: 21px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; }
      .topbar-text { display: flex; flex-direction: column; min-width: 0; line-height: 1.2; }
      .topbar-kicker { font-size: .74rem; color: #6B7090; font-weight: 600; }
      .topbar-title { font-family: 'Sora', sans-serif; font-weight: 700; font-size: 1rem; color: var(--navy);
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

      .sidebar { top: 0; z-index: 1101; width: min(86vw, 300px); padding-top: 1rem;
        transform: translateX(-102%); transition: transform .28s cubic-bezier(.2,.8,.2,1); box-shadow: 0 0 44px rgba(0,0,0,.3); }
      .menu-open .sidebar { transform: none; }
      .close-btn { display: grid; place-items: center; width: 36px; height: 36px; flex: 0 0 auto; border-radius: 10px;
        border: 1px solid var(--line-dk); background: rgba(255,255,255,.06); color: #fff; cursor: pointer; }
      .close-btn svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; }
      .nav-link { padding: .72rem .75rem; }
      .scrim { display: block; position: fixed; inset: 0; z-index: 1100; background: rgba(10,12,32,.5);
        opacity: 0; pointer-events: none; transition: opacity .25s; }
      .menu-open .scrim { opacity: 1; pointer-events: auto; }
      .content { margin-left: 0; padding: 1.1rem 1rem 2.5rem; }
    }
    @media (prefers-reduced-motion: reduce) { .sidebar, .scrim { transition: none; } }
  `],
})
export class SuperAdminLayout implements OnDestroy {
  sa = inject(SuperAdminService);
  private router = inject(Router);
  private isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly groups: NavGroup[] = [
    { title: null, items: [{ path: 'overview', label: 'Overview', icon: I.overview }] },
    {
      title: 'People and listings',
      items: [
        { path: 'users', label: 'Users', icon: I.users },
        { path: 'listings', label: 'Listings', icon: I.listings },
        { path: 'owners', label: 'Owners & enquiries', icon: I.owners },
        { path: 'rooms', label: 'Rooms', icon: I.rooms },
      ],
    },
    {
      title: 'Locations',
      items: [
        { path: 'cities', label: 'Cities', icon: I.cities },
        { path: 'areas', label: 'Areas', icon: I.areas },
      ],
    },
    {
      title: 'Money',
      items: [
        { path: 'plan-payments', label: 'Plan payments', icon: I.plans },
        { path: 'payments', label: 'Payments', icon: I.payments },
      ],
    },
  ];
  /** kept for anything that used the old flat list */
  readonly nav: NavItem[] = this.groups.flatMap((g) => g.items);

  menuOpen = signal(false);
  currentLabel = signal('Overview');
  initial = computed(() => (this.sa.currentAdmin()?.name || 'S').trim().charAt(0).toUpperCase());

  private sub: Subscription;

  constructor() {
    this.setLabel(this.router.url);
    this.sub = this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => {
        this.setLabel(e.urlAfterRedirects);
        this.closeMenu();
      });
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
    this.lockScroll(false);
  }

  toggleMenu(): void {
    this.menuOpen() ? this.closeMenu() : this.openMenu();
  }
  openMenu(): void {
    this.menuOpen.set(true);
    this.lockScroll(true);
  }
  closeMenu(): void {
    if (!this.menuOpen()) return;
    this.menuOpen.set(false);
    this.lockScroll(false);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closeMenu();
  }

  @HostListener('window:resize')
  onResize(): void {
    if (this.isBrowser && window.innerWidth > 960) this.closeMenu();
  }

  logout(): void {
    this.closeMenu();
    this.sa.logout();
    this.router.navigate([SUPER_ADMIN_LOGIN_ROUTE]);
  }

  private setLabel(url: string): void {
    const seg = url.split(/[?#]/)[0].split('/').filter(Boolean)[1] || 'overview';
    this.currentLabel.set(this.nav.find((n) => n.path === seg)?.label || 'Admin panel');
  }

  private lockScroll(on: boolean): void {
    if (this.isBrowser) document.body.style.overflow = on ? 'hidden' : '';
  }
}
