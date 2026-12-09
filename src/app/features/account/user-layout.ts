// features/account/user-layout.ts
// Left sidebar for a logged-in tenant, wrapping My profile, My bookings,
// Saved hostels and Settings. On phones it becomes a top bar with a
// hamburger that slides the same menu in (like the owner portal).
//
// The URLs stay the same (/profile, /bookings, /favorites, /settings):
// in app.routes.ts the four routes become children of this layout.
import { isPlatformBrowser } from '@angular/common';
import { Component, HostListener, OnDestroy, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';

interface NavItem { path: string; label: string; icon: string; }

@Component({
  selector: 'app-user-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="shell" [class.menu-open]="menuOpen()">
      <div class="topbar">
        <button type="button" class="ham" (click)="toggleMenu()" [attr.aria-expanded]="menuOpen()"
                aria-controls="user-sidebar" aria-label="Open account menu">
          <span></span><span></span><span></span>
        </button>
        <span class="topbar-title">{{ currentLabel() }}</span>
      </div>

      <div class="scrim" (click)="closeMenu()" aria-hidden="true"></div>

      <aside class="side" id="user-sidebar" aria-label="Account menu">
        <div class="side-head">
          @if (user()?.profile_pic) {
            <img class="avatar" [src]="user()!.profile_pic" alt="" referrerpolicy="no-referrer" />
          } @else {
            <span class="avatar">{{ initial() }}</span>
          }
          <div class="who">
            <p class="name">{{ user()?.full_name || 'My account' }}</p>
            <p class="role">Tenant</p>
          </div>
          <button type="button" class="side-close" (click)="closeMenu()" aria-label="Close menu">×</button>
        </div>

        <nav aria-label="Account sections">
          @for (item of nav; track item.path) {
            <a [routerLink]="item.path" routerLinkActive="active" (click)="closeMenu()">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="item.icon" /></svg>
              <span>{{ item.label }}</span>
            </a>
          }
        </nav>

        <a class="side-cta" routerLink="/find-hostel" (click)="closeMenu()">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          Find a hostel
        </a>

        <div class="side-foot">
          <a routerLink="/home" class="side-link" (click)="closeMenu()">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z" /></svg>
            Home
          </a>
          <button type="button" class="side-link logout" (click)="logout()">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>
            Log out
          </button>
        </div>
      </aside>

      <main class="content">
        <router-outlet />
      </main>
    </div>
  `,
  styles: [`
    :host { --side-w: 260px; --top: 68px; --ink: #1F2340; --indigo: #2D3494; --indigo-lt: #ECEEFB; --line: #E4E6F2; }
    .shell { min-height: 100vh; padding-top: var(--top); background: #F5F6FB; }

    .side {
      position: fixed; z-index: 40; top: var(--top); bottom: 0; left: 0; width: var(--side-w);
      display: flex; flex-direction: column; gap: 1rem; padding: 1.25rem 1rem;
      background: #fff; border-right: 1px solid var(--line); overflow-y: auto;
    }
    .side-head { display: flex; align-items: center; gap: .75rem; padding: .25rem .4rem 1rem; border-bottom: 1px solid var(--line); }
    .avatar { flex: 0 0 auto; width: 42px; height: 42px; border-radius: 50%; object-fit: cover;
      background: var(--indigo); color: #fff; display: grid; place-items: center; font-weight: 800; font-size: 1.1rem; }
    .who { min-width: 0; flex: 1; }
    .name { margin: 0; color: var(--ink); font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .role { margin: .1rem 0 0; font-size: .78rem; color: var(--indigo); font-weight: 700; }
    .side-close { display: none; margin-left: auto; width: 34px; height: 34px; border-radius: 10px; border: none;
      background: #F1F2F9; color: var(--ink); font-size: 1.4rem; line-height: 1; cursor: pointer; }

    nav { display: flex; flex-direction: column; gap: .2rem; }
    nav a, .side-link {
      display: flex; align-items: center; gap: .75rem; padding: .7rem .8rem; border-radius: 12px;
      color: #4A4F6A; text-decoration: none; font-weight: 600; font-size: .93rem;
      background: none; border: none; font-family: inherit; cursor: pointer; width: 100%; box-sizing: border-box; text-align: left;
      transition: background .15s, color .15s;
    }
    nav a svg, .side-link svg, .side-cta svg { width: 19px; height: 19px; flex: 0 0 auto; fill: none; stroke: currentColor;
      stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    nav a:hover, .side-link:hover { color: var(--ink); background: #F5F6FB; }
    nav a.active { color: var(--indigo); background: var(--indigo-lt); font-weight: 700; box-shadow: inset 3px 0 0 var(--indigo); }
    nav a:focus-visible, .side-link:focus-visible, .side-cta:focus-visible, .ham:focus-visible { outline: 2px solid var(--indigo); outline-offset: 2px; }

    .side-cta { display: flex; align-items: center; justify-content: center; gap: .5rem; padding: .75rem; border-radius: 12px;
      background: #FF7A00; color: #fff; text-decoration: none; font-weight: 700; font-size: .9rem; }
    .side-cta:hover { background: #E86E00; }

    .side-foot { margin-top: auto; padding-top: .75rem; border-top: 1px solid var(--line); display: flex; flex-direction: column; gap: .2rem; }
    .logout:hover { color: #B42318; background: #FEF3F2; }

    .content { margin-left: var(--side-w); padding: 2rem clamp(1rem, 3vw, 2.5rem) 3rem; max-width: calc(1180px + var(--side-w)); box-sizing: border-box; }

    .topbar, .scrim { display: none; }
    @media (max-width: 900px) {
      .topbar { position: sticky; top: var(--top); z-index: 30; display: flex; align-items: center; gap: .75rem;
        padding: .6rem 1rem; background: #fff; border-bottom: 1px solid var(--line); }
      .topbar-title { flex: 1; font-weight: 700; color: var(--ink); }
      .ham { width: 40px; height: 40px; border-radius: 10px; border: none; background: var(--indigo-lt);
        display: grid; place-content: center; gap: 4px; cursor: pointer; }
      .ham span { display: block; width: 18px; height: 2px; border-radius: 2px; background: var(--indigo); }
      .side { top: 0; z-index: 1001; width: min(84vw, 300px); transform: translateX(-100%);
        transition: transform .28s cubic-bezier(.2,.8,.2,1); box-shadow: 0 0 40px rgba(0,0,0,.25); }
      .side-close { display: grid; place-items: center; }
      .menu-open .side { transform: none; }
      .scrim { display: block; position: fixed; inset: 0; z-index: 1000; background: rgba(10,11,30,.5); opacity: 0;
        pointer-events: none; transition: opacity .25s; }
      .menu-open .scrim { opacity: 1; pointer-events: auto; }
      .content { margin-left: 0; padding-top: 1.25rem; }
    }
    @media (prefers-reduced-motion: reduce) { .side, .scrim { transition: none; } }
  `],
})
export class UserLayout implements OnDestroy {
  private auth = inject(AuthService);
  private router = inject(Router);
  private isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  user = this.auth.currentUser;
  initial = computed(() => (this.user()?.full_name || 'U').trim().charAt(0).toUpperCase());
  menuOpen = signal(false);
  currentLabel = signal('My account');

  readonly nav: NavItem[] = [
    { path: '/profile', label: 'My profile', icon: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z' },
    { path: '/bookings', label: 'My bookings', icon: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z' },
    { path: '/favorites', label: 'Saved hostels', icon: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z' },
    { path: '/settings', label: 'Settings', icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z' },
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
    this.router.navigateByUrl('/login');
  }

  private setLabel(url: string): void {
    const path = '/' + (url.split(/[?#]/)[0].split('/').filter(Boolean)[0] || '');
    this.currentLabel.set(this.nav.find((n) => n.path === path)?.label || 'My account');
  }

  private lockScroll(on: boolean): void {
    if (this.isBrowser) document.body.style.overflow = on ? 'hidden' : '';
  }
}
