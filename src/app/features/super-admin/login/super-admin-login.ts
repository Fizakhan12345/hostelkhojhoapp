// features/super-admin/login/super-admin-login.ts  →  route: /super-admin/login
// Sign-in for the HostelKhojo control panel. Same logic as before
// (SuperAdminService.login → SUPER_ADMIN_HOME_ROUTE), new layout:
// dark panel on the left, form on the right; on phones the form only.
import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { SUPER_ADMIN_HOME_ROUTE, SuperAdminService } from '../../../core/services/super-admin.service';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

@Component({
  selector: 'app-super-admin-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="sa-login">
      <!-- left: what this panel is for -->
      <aside class="panel" aria-hidden="true">
        <div class="panel-body">
          <h2>Control panel</h2>
          <p>Everything tenants see on HostelKhojo passes through here first.</p>

          <ul class="duties">
            <li>
              <svg viewBox="0 0 24 24"><path d="M9 12l2 2 4-4M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z" /></svg>
              <div><strong>Approve listings</strong><span>Check photos and details before the Verified badge.</span></div>
            </li>
            <li>
              <svg viewBox="0 0 24 24"><path d="M3 7h18v10H3zM3 10h18M7 15h3" /></svg>
              <div><strong>Confirm owner payments</strong><span>Match UPI references and switch plans on.</span></div>
            </li>
            <li>
              <svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" /></svg>
              <div><strong>Manage cities and areas</strong><span>Keep area pages and footer links accurate.</span></div>
            </li>
          </ul>
        </div>

        <p class="panel-foot">Signed-in sessions end after 12 hours.</p>
      </aside>

      <!-- right: the form -->
      <main class="form-side">
        <div class="form-wrap">
          <span class="badge">
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
            Super admins only
          </span>
          <h1>Sign in to the control panel</h1>
          <p class="sub">Use the super admin email and password set on the server.</p>

          <form (ngSubmit)="login()" novalidate>
            <div class="field">
              <label for="sa-email">Email</label>
              <input id="sa-email" type="email" [(ngModel)]="email" name="email" autocomplete="username"
                     inputmode="email" spellcheck="false" placeholder="admin@hostelkhojo.com"
                     (blur)="touchedEmail.set(true)" [class.invalid]="touchedEmail() && !!emailErr()"
                     [attr.aria-invalid]="touchedEmail() && !!emailErr()" aria-describedby="sa-email-err" />
              <small id="sa-email-err" class="err" *ngIf="touchedEmail() && emailErr()">{{ emailErr() }}</small>
            </div>

            <div class="field">
              <label for="sa-pass">Password</label>
              <div class="pw" [class.invalid]="touchedPass() && !!passErr()">
                <input id="sa-pass" [type]="show() ? 'text' : 'password'" [(ngModel)]="password" name="password"
                       autocomplete="current-password" placeholder="Your password"
                       (blur)="touchedPass.set(true)" (keyup)="checkCaps($event)" (keydown)="checkCaps($event)"
                       [attr.aria-invalid]="touchedPass() && !!passErr()" aria-describedby="sa-pass-err sa-caps" />
                <button type="button" class="eye" (click)="show.set(!show())"
                        [attr.aria-label]="show() ? 'Hide password' : 'Show password'" [attr.aria-pressed]="show()">
                  <svg *ngIf="!show()" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
                  <svg *ngIf="show()" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 5.1A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.9 8.4 2 12 2 12s3.5 7 10 7c1.8 0 3.4-.5 4.8-1.3M9.9 9.9a3 3 0 0 0 4.2 4.2" /></svg>
                </button>
              </div>
              <small id="sa-pass-err" class="err" *ngIf="touchedPass() && passErr()">{{ passErr() }}</small>
              <small id="sa-caps" class="caps" *ngIf="capsOn()">Caps Lock is on.</small>
            </div>

            <div class="alert" *ngIf="error()" role="alert">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" /></svg>
              <span>{{ error() }}</span>
            </div>

            <button class="submit" type="submit" [disabled]="loading()">
              <span class="spin" *ngIf="loading()" aria-hidden="true"></span>
              {{ loading() ? 'Signing in…' : 'Sign in' }}
            </button>
          </form>

          <p class="other">
            <span>Own a hostel or PG? <a routerLink="/register-your-hostel">Owner login</a></span>
            <span class="sep">|</span>
            <a routerLink="/home">Back to site</a>
          </p>
        </div>
      </main>
    </div>
  `,
  styles: [`
    @import url('https://fonts.googleapis.com/css2?family=Sora:wght@600;700;800&family=DM+Sans:wght@400;500;600;700&display=swap');
    :host {
      --navy: #12163A; --navy-2: #1B2155; --ink: #161A3A; --muted: #5E6384; --line: #DCDFEC;
      --gold: #F6C90E; --gold-dk: #D9AE00; --red: #B42318;
      display: block; font-family: 'DM Sans', system-ui, sans-serif; color: var(--ink);
    }
    * { box-sizing: border-box; }

    .sa-login { min-height: 100vh; display: grid; grid-template-columns: minmax(340px, 44%) 1fr; background: #F4F5FA; }

    /* ── left panel ── */
    .panel {
      position: relative; overflow: hidden; display: flex; flex-direction: column;
      padding: 96px clamp(2rem, 4vw, 3.5rem) 2.5rem; color: #fff;
      background:
        radial-gradient(circle at 85% 10%, rgba(246,201,14,.16), transparent 40%),
        linear-gradient(165deg, var(--navy-2) 0%, var(--navy) 70%);
    }
    /* faint floor-plan grid: rooms of a hostel seen from above */
    .panel::before {
      content: ''; position: absolute; inset: 0; pointer-events: none; opacity: .09;
      background-image:
        linear-gradient(#fff 1px, transparent 1px),
        linear-gradient(90deg, #fff 1px, transparent 1px);
      background-size: 72px 72px, 72px 72px;
      mask-image: linear-gradient(180deg, transparent 0%, #000 45%, #000 100%);
      -webkit-mask-image: linear-gradient(180deg, transparent 0%, #000 45%, #000 100%);
    }
    .panel > * { position: relative; }

    .panel-body { max-width: 420px; margin: auto 0; padding: 2rem 0; }
    .panel-body h2 { margin: 0 0 .6rem; font-family: 'Sora', sans-serif; font-size: clamp(1.9rem, 3vw, 2.5rem); line-height: 1.15; font-weight: 800; }
    .panel-body > p { margin: 0 0 2rem; color: rgba(255,255,255,.72); font-size: 1rem; line-height: 1.6; }
    .duties { list-style: none; margin: 0; padding: 0; display: grid; gap: 1.1rem; }
    .duties li { display: flex; gap: .9rem; align-items: flex-start; }
    .duties svg { flex: 0 0 auto; width: 40px; height: 40px; padding: 9px; border-radius: 11px;
      background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.12);
      fill: none; stroke: var(--gold); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
    .duties strong { display: block; font-size: .98rem; }
    .duties span { display: block; margin-top: .15rem; font-size: .87rem; color: rgba(255,255,255,.62); line-height: 1.5; }
    .panel-foot { margin: 0; font-size: .82rem; color: rgba(255,255,255,.5); }

    /* ── form side ── */
    .form-side { display: flex; align-items: center; justify-content: center; padding: 96px clamp(1rem, 4vw, 3rem) 3rem; }
    .form-wrap { width: 100%; max-width: 420px; }

    .badge { display: inline-flex; align-items: center; gap: .4rem; padding: .35rem .75rem; border-radius: 999px;
      background: #FFF7D6; color: #7A5B00; font-size: .8rem; font-weight: 700; border: 1px solid #F3DE85; }
    .badge svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; }
    h1 { margin: 1rem 0 .4rem; font-family: 'Sora', sans-serif; font-size: clamp(1.45rem, 2.4vw, 1.8rem); line-height: 1.25; font-weight: 800; color: var(--navy); }
    .sub { margin: 0 0 1.75rem; color: var(--muted); font-size: .94rem; line-height: 1.55; }

    form { display: flex; flex-direction: column; gap: 1.1rem; }
    .field { display: flex; flex-direction: column; gap: .45rem; }
    label { font-size: .88rem; font-weight: 700; color: var(--ink); }
    input, .pw { width: 100%; height: 50px; border: 1.5px solid var(--line); border-radius: 12px; background: #fff;
      font: inherit; font-size: .98rem; color: var(--ink); }
    input { padding: 0 1rem; outline: none; transition: border-color .15s, box-shadow .15s; }
    input::placeholder { color: #A3A7BF; }
    input:focus { border-color: var(--navy-2); box-shadow: 0 0 0 4px rgba(27,33,85,.1); }
    input.invalid, .pw.invalid { border-color: var(--red); }
    input:-webkit-autofill { -webkit-box-shadow: 0 0 0 40px #fff inset; -webkit-text-fill-color: var(--ink); }

    .pw { display: flex; align-items: center; padding-right: .35rem; transition: border-color .15s, box-shadow .15s; }
    .pw:focus-within { border-color: var(--navy-2); box-shadow: 0 0 0 4px rgba(27,33,85,.1); }
    .pw.invalid:focus-within { border-color: var(--red); }
    .pw input { flex: 1; min-width: 0; height: 100%; border: 0; background: transparent; box-shadow: none; }
    .eye { width: 40px; height: 40px; border: 0; border-radius: 9px; background: none; color: var(--muted); cursor: pointer;
      display: grid; place-items: center; }
    .eye:hover { background: #F1F2F8; color: var(--navy); }
    .eye svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }

    .err { color: var(--red); font-size: .82rem; }
    .caps { color: #8A6100; font-size: .82rem; font-weight: 600; }

    .alert { display: flex; gap: .6rem; align-items: flex-start; padding: .8rem .9rem; border-radius: 12px;
      background: #FEF3F2; border: 1px solid #FECDCA; color: var(--red); font-size: .9rem; line-height: 1.45; }
    .alert svg { flex: 0 0 auto; width: 19px; height: 19px; margin-top: 1px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }

    .submit { margin-top: .35rem; height: 52px; border: 0; border-radius: 12px; cursor: pointer;
      display: inline-flex; align-items: center; justify-content: center; gap: .6rem;
      background: var(--navy); color: #fff; font-family: 'Sora', sans-serif; font-weight: 700; font-size: 1rem;
      transition: background .15s, transform .05s; }
    .submit:hover:not(:disabled) { background: var(--navy-2); }
    .submit:active:not(:disabled) { transform: translateY(1px); }
    .submit:disabled { opacity: .7; cursor: progress; }
    .spin { width: 17px; height: 17px; border-radius: 50%; border: 2.5px solid rgba(255,255,255,.35); border-top-color: var(--gold);
      animation: spin .7s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }

    .other { margin: 1.75rem 0 0; font-size: .88rem; color: var(--muted); text-align: center;
      display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: .35rem .5rem; }
    .other a { color: var(--navy-2); font-weight: 700; text-decoration: none; }
    .other a:hover { text-decoration: underline; }
    .sep { color: var(--line); }

    a:focus-visible, button:focus-visible { outline: 2px solid var(--navy-2); outline-offset: 2px; }

    /* ── tablets and phones ── */
    @media (max-width: 900px) {
      .sa-login { grid-template-columns: 1fr; }
      .panel { display: none; }
      .form-side { align-items: flex-start; padding-top: 104px; background:
        linear-gradient(180deg, #E9EBF6 0, #F4F5FA 220px); }
      .form-wrap { background: #fff; border: 1px solid var(--line); border-radius: 20px; padding: 2rem 1.5rem;
        box-shadow: 0 10px 30px rgba(18,22,58,.07); }
    }
    @media (max-width: 380px) {
      .form-side { padding-left: .75rem; padding-right: .75rem; }
      .form-wrap { padding: 1.6rem 1.1rem; }
    }
    @media (prefers-reduced-motion: reduce) { .spin { animation-duration: 2s; } }
  `],
})
export class SuperAdminLogin implements OnInit {
  private sa = inject(SuperAdminService);
  private router = inject(Router);

  email = '';
  password = '';
  show = signal(false);
  capsOn = signal(false);
  touchedEmail = signal(false);
  touchedPass = signal(false);
  loading = signal(false);
  error = signal<string | null>(null);

  ngOnInit(): void {
    if (this.sa.isBrowser && this.sa.isLoggedIn()) this.router.navigate([SUPER_ADMIN_HOME_ROUTE]);
  }

  emailErr(): string {
    const v = this.email.trim();
    if (!v) return 'Enter your email.';
    return EMAIL_RE.test(v) ? '' : 'Enter a valid email address.';
  }

  passErr(): string {
    return this.password ? '' : 'Enter your password.';
  }

  checkCaps(e: KeyboardEvent): void {
    if (typeof e.getModifierState === 'function') this.capsOn.set(e.getModifierState('CapsLock'));
  }

  login(): void {
    this.touchedEmail.set(true);
    this.touchedPass.set(true);
    if (this.emailErr() || this.passErr()) {
      this.error.set(null);
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    this.sa.login(this.email.trim(), this.password).subscribe({
      next: () => {
        this.loading.set(false);
        this.router.navigate([SUPER_ADMIN_HOME_ROUTE]);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(
          err?.status === 0
            ? "Can't reach the server. Check your connection and try again."
            : err?.status === 429
              ? 'Too many attempts. Wait a few minutes and try again.'
              : err?.status === 401
                ? 'That email and password don’t match. Check both and try again.'
                : err?.error?.message || 'Could not sign in. Try again.'
        );
      },
    });
  }
}
