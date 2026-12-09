// features/auth/login/login.ts — tenant login with validation
// Route: /login  (class name Login is unchanged, so app.routes.ts stays the same)
//
// • Email OR 10-digit mobile number + password
// • Errors show under each field (after leaving the field or pressing Log in)
// • Server errors ("Incorrect password", "No account found…") show under the right field
// • Saves the login the same way AuthService does (hk_token / hk_user), so the
//   header and the rest of the site see you as logged in
import { Component, PLATFORM_ID, inject, signal } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environment';
import { AuthService } from '../../../core/services/auth.service';

type Field = 'identifier' | 'password';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <section class="page">
    <div class="shell">
      <aside class="brand" aria-hidden="true">
        <div class="brand-top">
          <span class="logo"><svg viewBox="0 0 32 32"><path d="M16 3 3 13.5V29h9.5v-8h7v8H29V13.5z" fill="#FF7A00"/><path d="M12.5 29v-8h7v8" fill="#fff" opacity=".9"/></svg><span>Hostel<b>Khojo</b></span></span>
        </div>
        <div class="brand-body">
          <p class="brand-line">Find a room you'd actually want to come home to.</p>
          <ul class="facts">
            <li><b>Verified listings</b><span>Real photos, checked by our team</span></li>
            <li><b>Talk to owners directly</b><span>Your enquiry goes straight to them</span></li>
            <li><b>Zero brokerage</b><span>You pay the rent, nothing extra</span></li>
          </ul>
        </div>
      </aside>
      <div class="card">
        <h1>Welcome back</h1>
        <p class="sub">Log in to see your bookings, saved hostels and enquiries.</p>

        <form (ngSubmit)="submit()" novalidate>
          <div class="alert bad" *ngIf="error()" role="alert">{{ error() }}</div>

          <!-- Email or mobile -->
          <div class="field">
            <label for="li-id">Email or mobile number</label>
            <input id="li-id" name="identifier" [(ngModel)]="identifier" (ngModelChange)="server.identifier = ''"
                   (blur)="touched.identifier = true" [class.invalid]="show('identifier')"
                   autocomplete="username" placeholder="you@email.com or 98765 43210"
                   [attr.aria-invalid]="show('identifier')" aria-describedby="li-id-err" />
            <span class="err" id="li-id-err" *ngIf="show('identifier')">{{ msg('identifier') }}</span>
          </div>

          <!-- Password -->
          <div class="field">
            <div class="label-row">
              <label for="li-pw">Password</label>
              <a routerLink="/forgot-password" [queryParams]="identifier.includes('@') ? { email: identifier.trim() } : {}">Forgot password?</a>
            </div>
            <div class="pw" [class.invalid]="show('password')">
              <input id="li-pw" name="password" [type]="showPw() ? 'text' : 'password'" [(ngModel)]="password"
                     (ngModelChange)="server.password = ''" (blur)="touched.password = true"
                     autocomplete="current-password" placeholder="Your password"
                     [attr.aria-invalid]="show('password')" aria-describedby="li-pw-err" />
              <button type="button" class="eye" (click)="showPw.set(!showPw())" [attr.aria-label]="showPw() ? 'Hide password' : 'Show password'">
                {{ showPw() ? 'Hide' : 'Show' }}
              </button>
            </div>
            <span class="err" id="li-pw-err" *ngIf="show('password')">{{ msg('password') }}</span>
          </div>

          <button type="submit" class="primary" [disabled]="busy()">{{ busy() ? 'Logging in…' : 'Log in' }}</button>
        </form>

        <p class="foot">New to HostelKhojo? <a routerLink="/register" [queryParams]="returnParams()">Create an account</a></p>
        <p class="owner">Own a hostel or PG? <a routerLink="/register-your-hostel">Owner login</a></p>
      </div>
    </div>
    </section>
  `,
  styles: [`
    :host { display: block; }
    .card { width: 100%; max-width: 440px; background: #fff; border: 1px solid #E4E6F2; border-radius: 18px;
      padding: 32px 28px; box-shadow: 0 14px 34px -20px rgba(27, 31, 94, .3); box-sizing: border-box; }
    h1 { margin: 0 0 6px; font-size: 1.6rem; color: #1B1F5E; letter-spacing: -.01em; }
    .sub { margin: 0 0 24px; color: #5B6080; font-size: .95rem; line-height: 1.5; }
    form { display: flex; flex-direction: column; gap: 16px; }
    .field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
    label { font-size: .86rem; font-weight: 600; color: #1F2340; }
    .label-row { display: flex; justify-content: space-between; align-items: baseline; }
    .label-row a { font-size: .82rem; font-weight: 600; color: #1B1F5E; text-decoration: none; }
    .label-row a:hover { text-decoration: underline; }
    input { height: 48px; border: 1.5px solid #D9DCEB; border-radius: 10px; padding: 0 14px; font: inherit;
      font-size: .97rem; color: #1F2340; width: 100%; box-sizing: border-box; background: #fff; }
    input::placeholder { color: #A3A7BD; }
    input:focus { outline: none; border-color: #1B1F5E; box-shadow: 0 0 0 3px rgba(27, 31, 94, .12); }
    .pw { display: flex; align-items: center; height: 48px; border: 1.5px solid #D9DCEB; border-radius: 10px;
      padding: 0 6px 0 14px; box-sizing: border-box; }
    .pw:focus-within { border-color: #1B1F5E; box-shadow: 0 0 0 3px rgba(27, 31, 94, .12); }
    .pw input { border: 0; height: 100%; padding: 0; box-shadow: none !important; flex: 1; min-width: 0; }
    .eye { border: 0; background: #F1F2F9; color: #1B1F5E; font: inherit; font-size: .8rem; font-weight: 700;
      padding: 6px 10px; border-radius: 8px; cursor: pointer; }
    .invalid, input.invalid { border-color: #D92D20 !important; }
    .err { color: #B42318; font-size: .8rem; line-height: 1.35; }
    .primary { margin-top: 4px; height: 50px; border: 0; border-radius: 10px; background: #1B1F5E; color: #fff;
      font: inherit; font-size: 1rem; font-weight: 700; cursor: pointer; width: 100%; }
    .primary:hover:not(:disabled) { background: #12154A; }
    .primary:disabled { opacity: .6; cursor: default; }
    .primary:focus-visible, .eye:focus-visible { outline: 3px solid #FF7A00; outline-offset: 2px; }
    .alert { padding: 12px 14px; border-radius: 10px; font-size: .9rem; line-height: 1.45; }
    .alert.bad { background: #FEF3F2; color: #912018; border: 1px solid #FECDCA; }
    .foot { margin: 22px 0 0; text-align: center; font-size: .92rem; color: #5B6080; }
    .foot a { color: #1B1F5E; font-weight: 700; text-decoration: none; }
    .foot a:hover { text-decoration: underline; }
    .owner { margin: 10px 0 0; text-align: center; font-size: .84rem; color: #7A7F99; }
    .owner a { color: #5B6080; font-weight: 600; }

    /* ── two-panel layout with photos ── */
    /* Photos: Unsplash (free licence). If they don't load, the indigo colour still shows. */
    .page { min-height: 100vh; padding: 100px 20px 56px; box-sizing: border-box; display: block;
      background-color: #14174A;
      background-image: linear-gradient(180deg, rgba(14, 16, 52, .86), rgba(14, 16, 52, .94)),
        url('https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1800&q=60');
      background-size: cover; background-position: center; background-attachment: fixed; }
    .shell { max-width: 980px; margin: 0 auto; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr);
      background: #fff; border-radius: 24px; overflow: hidden;
      box-shadow: 0 40px 80px -30px rgba(0, 0, 0, .6), 0 0 0 1px rgba(255, 255, 255, .06); }
    .brand { position: relative; color: #fff; padding: 34px 36px 36px; display: flex; flex-direction: column; min-height: 560px;
      background-color: #1B1F5E;
      background-image: linear-gradient(180deg, rgba(27, 31, 94, .25) 0%, rgba(20, 23, 74, .55) 40%, rgba(14, 16, 52, .95) 78%),
        url('https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1000&q=70');
      background-size: cover; background-position: center; }
    .logo { display: inline-flex; align-items: center; gap: 8px; font-size: 1.25rem; font-weight: 600; letter-spacing: -.01em;
      background: rgba(14, 16, 52, .45); backdrop-filter: blur(6px); padding: 8px 14px 8px 10px; border-radius: 999px; }
    .logo svg { width: 26px; height: 26px; }
    .logo b { color: #FF7A00; font-weight: 800; }
    .brand-body { margin-top: auto; }
    .brand-line { font-size: 1.8rem; line-height: 1.2; font-weight: 800; margin: 0 0 24px; letter-spacing: -.02em; max-width: 16ch;
      text-shadow: 0 2px 18px rgba(0, 0, 0, .35); }
    .facts { list-style: none; margin: 0; padding: 0; display: grid; gap: 14px; }
    .facts li { padding-left: 14px; border-left: 3px solid #FF7A00; }
    .facts b { display: block; font-size: .95rem; }
    .facts span { display: block; font-size: .84rem; color: rgba(255, 255, 255, .78); margin-top: 2px; }
    .card { border: 0 !important; border-radius: 0 !important; box-shadow: none !important; max-width: none !important;
      padding: 46px 46px 40px !important; align-self: center; }
    h1 { font-size: 1.75rem !important; }
    /* browser autofill: keep the field white instead of a blue box */
    input:-webkit-autofill, input:-webkit-autofill:hover, input:-webkit-autofill:focus {
      -webkit-box-shadow: 0 0 0 40px #fff inset !important; -webkit-text-fill-color: #1F2340; caret-color: #1F2340;
      transition: background-color 9999s ease-out 0s; }
    input { font-family: inherit; }
    @media (max-width: 860px) {
      .shell { grid-template-columns: 1fr; max-width: 480px; }
      .brand { min-height: 0; padding: 22px 22px 20px; }
      .brand-body, .facts { display: none; }
      .page { background-attachment: scroll; }
      .card { padding: 30px 22px 28px !important; }
      .page { padding-top: 88px; }
    }
  `],
})
export class Login {
  private http = inject(HttpClient);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private auth = inject(AuthService);
  private isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  identifier = this.route.snapshot.queryParamMap.get('email') || '';
  password = '';
  touched: Partial<Record<Field, boolean>> = {};
  server: Partial<Record<Field, string>> = {};

  busy = signal(false);
  error = signal('');
  showPw = signal(false);

  // ── validation ──────────────────────────────────────────
  private localError(k: Field): string {
    if (k === 'identifier') {
      const v = this.identifier.trim();
      if (!v) return 'Enter your email or mobile number.';
      if (v.includes('@')) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : 'This email address looks incomplete.';
      }
      const digits = this.mobileDigits(v);
      if (!/^[+\d\s-]+$/.test(v) || digits.length !== 10) return 'Enter a valid email or 10-digit mobile number.';
      if (!/^[6-9]/.test(digits)) return 'Indian mobile numbers start with 6, 7, 8 or 9.';
      return '';
    }
    return this.password ? '' : 'Enter your password.';
  }
  msg(k: Field): string {
    return this.localError(k) || this.server[k] || '';
  }
  show(k: Field): boolean {
    return (!!this.touched[k] && !!this.localError(k)) || !!this.server[k];
  }
  private mobileDigits(v: string): string {
    let d = v.replace(/\D/g, '');
    if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
    if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
    return d;
  }

  returnParams() {
    const r = this.route.snapshot.queryParamMap.get('returnUrl');
    return r ? { returnUrl: r } : {};
  }

  // ── submit ──────────────────────────────────────────────
  submit(): void {
    this.touched = { identifier: true, password: true };
    this.server = {};
    this.error.set('');
    if (this.localError('identifier')) { this.focus('li-id'); return; }
    if (this.localError('password')) { this.focus('li-pw'); return; }

    const v = this.identifier.trim();
    const email = v.includes('@') ? v.toLowerCase() : this.mobileDigits(v); // backend accepts either

    this.busy.set(true);
    this.http.post<any>(`${environment.apiUrl}/auth/login`, { email, password: this.password }).subscribe({
      next: (res) => {
        this.busy.set(false);
        if (res?.success && res.token && res.user) {
          this.saveSession(res.token, res.user);
          this.goNext();
        } else {
          this.error.set(res?.message || 'Login failed. Please try again.');
        }
      },
      error: (err) => {
        this.busy.set(false);
        const message =
          err?.status === 0
            ? "Can't reach the server. Check your internet connection and try again."
            : err?.status === 429
              ? 'Too many attempts. Please wait a few minutes and try again.'
              : err?.error?.message || 'Login failed. Please try again.';
        const field = err?.error?.field;
        if (field === 'email') this.server.identifier = message;
        else if (field === 'password') this.server.password = message;
        else this.error.set(message);
      },
    });
  }

  /** Same storage keys as AuthService, so the whole site sees the login. */
  private saveSession(token: string, user: any): void {
    if (this.isBrowser) {
      try {
        localStorage.setItem('hk_token', token);
        localStorage.setItem('hk_user', JSON.stringify(user));
      } catch { /* storage blocked */ }
    }
    (this.auth as any)?.currentUser?.set?.(user);
  }

  private goNext(): void {
    const r = this.route.snapshot.queryParamMap.get('returnUrl');
    this.router.navigateByUrl(r && r.startsWith('/') && !r.startsWith('//') ? r : '/home');
  }

  private focus(id: string): void {
    if (this.isBrowser) document.getElementById(id)?.focus();
  }
}
