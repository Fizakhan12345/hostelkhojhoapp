// features/owner/layout/owner-layout.ts  →  /owner (parent of all owner pages)
// Left sidebar on desktop; on phones a top bar with a hamburger that slides the same menu in.
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Component, HostListener, OnDestroy, PLATFORM_ID, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { ADMIN_LOGIN_ROUTE, AdminAuthService } from '../../../core/services/admin-auth.service';

interface NavItem {
  path: string;
  label: string;
  icon: string; // SVG path data
}

@Component({
  selector: 'app-owner-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  styleUrls: ['../shared/owner-theme.css'],
  template: `
    <div class="owner-shell" [class.menu-open]="menuOpen()">

      <!-- Phone top bar -->
      <div class="topbar">
        <button type="button" class="ham" (click)="toggleMenu()" [attr.aria-expanded]="menuOpen()"
                aria-controls="owner-sidebar" aria-label="Open owner menu">
          <span></span><span></span><span></span>
        </button>
        <span class="topbar-title">{{ currentLabel() }}</span>
        <span class="badge small" aria-hidden="true">{{ initial }}</span>
      </div>

      <div class="scrim" (click)="closeMenu()" aria-hidden="true"></div>

      <!-- Sidebar -->
      <aside class="side" id="owner-sidebar" aria-label="Owner menu">
        <div class="side-head">
          <span class="badge">{{ initial }}</span>
          <div class="side-who">
            <p class="hello">{{ auth.currentAdmin()?.name || 'Owner' }}</p>
            <p class="role">Property owner</p>
          </div>
          <button type="button" class="side-close" (click)="closeMenu()" aria-label="Close menu">×</button>
        </div>

        <nav aria-label="Owner sections">
          <a *ngFor="let item of nav" [routerLink]="item.path" routerLinkActive="active" (click)="closeMenu()">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="item.icon" /></svg>
            <span>{{ item.label }}</span>
          </a>
        </nav>

        <a class="side-cta" routerLink="add-property" (click)="closeMenu()">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          List a new property
        </a>

        <div class="side-foot">
          <a routerLink="/home" class="side-link">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z" /></svg>
            View website
          </a>
          <button type="button" class="side-link logout" (click)="logout()">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>
            Log out
          </button>
        </div>
      </aside>

      <main class="content">
        <router-outlet></router-outlet>
      </main>
    </div>
  `,
  styles: [`
    :host { --side-w: 260px; --top: 68px; }
    .owner-shell { min-height: 100vh; padding-top: var(--top); background: var(--paper); }

    /* ── Sidebar ── */
    .side {
      position: fixed; z-index: 40; top: var(--top); bottom: 0; left: 0; width: var(--side-w);
      display: flex; flex-direction: column; gap: 1rem;
      padding: 1.25rem 1rem;
      background: linear-gradient(180deg, var(--night) 0%, var(--dusk) 100%);
      color: var(--mist);
      overflow-y: auto;
    }
    .side-head { display: flex; align-items: center; gap: .75rem; padding: .25rem .4rem .9rem; border-bottom: 1px solid rgba(255,255,255,.1); }
    .badge {
      flex: 0 0 auto; width: 42px; height: 42px; border-radius: 12px;
      background: var(--amber); color: var(--night);
      display: grid; place-items: center;
      font-family: 'Bricolage Grotesque', sans-serif; font-weight: 800; font-size: 1.2rem;
      box-shadow: 0 0 18px rgba(255, 181, 71, .4);
    }
    .badge.small { width: 34px; height: 34px; font-size: 1rem; border-radius: 10px; box-shadow: none; }
    .side-who { min-width: 0; flex: 1; }
    .hello { margin: 0; color: #fff; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .role { margin: 0; font-size: .78rem; color: var(--amber); font-weight: 700; }
    .side-close { display: none; margin-left: auto; width: 34px; height: 34px; border-radius: 10px; border: none; background: rgba(255,255,255,.08); color: #fff; font-size: 1.4rem; line-height: 1; cursor: pointer; }

    nav { display: flex; flex-direction: column; gap: .2rem; }
    nav a, .side-link {
      display: flex; align-items: center; gap: .75rem;
      padding: .7rem .8rem; border-radius: 12px;
      color: var(--mist); text-decoration: none; font-weight: 600; font-size: .93rem;
      background: none; border: none; font-family: inherit; cursor: pointer; width: 100%; box-sizing: border-box; text-align: left;
      transition: background .15s, color .15s;
    }
    nav a svg, .side-link svg, .side-cta svg { width: 19px; height: 19px; flex: 0 0 auto; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    nav a:hover, .side-link:hover { color: #fff; background: rgba(255,255,255,.07); }
    nav a.active { color: var(--night); background: var(--amber); font-weight: 700; }
    nav a:focus-visible, .side-link:focus-visible, .side-cta:focus-visible, .ham:focus-visible { outline: 2px solid var(--amber); outline-offset: 2px; }

    .side-cta {
      display: flex; align-items: center; justify-content: center; gap: .5rem;
      padding: .75rem; border-radius: 12px; border: 1.5px dashed rgba(255,181,71,.55);
      color: var(--amber); text-decoration: none; font-weight: 700; font-size: .9rem;
    }
    .side-cta:hover { background: rgba(255,181,71,.1); }

    .side-foot { margin-top: auto; padding-top: .75rem; border-top: 1px solid rgba(255,255,255,.1); display: flex; flex-direction: column; gap: .2rem; }
    .logout:hover { color: #FFB4AB; }

    /* ── Content ── */
    .content { margin-left: var(--side-w); padding: 2rem clamp(1rem, 3vw, 2.5rem) 3rem; max-width: calc(1180px + var(--side-w)); }

    /* ── Phone: top bar + slide-in menu ── */
    .topbar, .scrim { display: none; }
    @media (max-width: 900px) {
      .topbar {
        position: sticky; top: var(--top); z-index: 30;
        display: flex; align-items: center; gap: .75rem;
        padding: .6rem 1rem; background: var(--night); color: #fff;
      }
      .topbar-title { flex: 1; font-weight: 700; }
      .ham { width: 40px; height: 40px; border-radius: 10px; border: none; background: rgba(255,255,255,.08); display: grid; place-content: center; gap: 4px; cursor: pointer; }
      .ham span { display: block; width: 18px; height: 2px; border-radius: 2px; background: #fff; }
      .side { top: 0; z-index: 1001; width: min(84vw, 300px); transform: translateX(-100%); transition: transform .28s cubic-bezier(.2,.8,.2,1); box-shadow: 0 0 40px rgba(0,0,0,.4); }
      .side-close { display: grid; place-items: center; }
      .menu-open .side { transform: none; }
      .scrim { display: block; position: fixed; inset: 0; z-index: 1000; background: rgba(10,11,30,.55); opacity: 0; pointer-events: none; transition: opacity .25s; }
      .menu-open .scrim { opacity: 1; pointer-events: auto; }
      .content { margin-left: 0; padding-top: 1.25rem; }
    }
    @media (prefers-reduced-motion: reduce) { .side, .scrim { transition: none; } }
  `],
})
export class OwnerLayout implements OnDestroy {
  auth = inject(AdminAuthService);
  private router = inject(Router);
  private isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  menuOpen = signal(false);
  currentLabel = signal('Dashboard');

  readonly nav: NavItem[] = [
    { path: 'dashboard', label: 'My properties', icon: 'M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z' },
    { path: 'add-property', label: 'Add property', icon: 'M12 5v14M5 12h14' },
    { path: 'enquiries', label: 'Enquiries', icon: 'M22 12h-6l-2 3h-4l-2-3H2M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z' },
    { path: 'plans', label: 'Plan & billing', icon: 'M2 6h20v12H2zM2 10h20M6 15h4' },
  ];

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

  get initial(): string {
    return (this.auth.currentAdmin()?.name || 'O').charAt(0).toUpperCase();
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

  logout(): void {
    this.closeMenu();
    this.auth.logout();
    this.router.navigate([ADMIN_LOGIN_ROUTE], { queryParams: { tab: 'login' } });
  }

  private setLabel(url: string): void {
    const seg = url.split(/[?#]/)[0].split('/').pop() || 'dashboard';
    this.currentLabel.set(this.nav.find((n) => n.path === seg)?.label || 'Owner portal');
  }

  private lockScroll(on: boolean): void {
    if (this.isBrowser) document.body.style.overflow = on ? 'hidden' : '';
  }
}
