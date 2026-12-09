// features/auth/register/register.ts — tenant sign up with validation
// Route: /register  (class name Register is unchanged, so app.routes.ts stays the same)
//
// Required: full name, mobile number, email, password (+ confirm). Gender is optional.
// • Errors show under each field (after leaving the field or pressing Create account)
// • Server errors ("This mobile number is already registered") show under the right field
// • On success you're logged in (hk_token / hk_user, like AuthService) and sent on
import { Component, PLATFORM_ID, inject, signal } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environment';
import { AuthService } from '../../../core/services/auth.service';

type Field = 'full_name' | 'phone' | 'email' | 'password' | 'confirm';

const NAME_RE = /^[A-Za-zऀ-ॿ][A-Za-zऀ-ॿ .'-]{1,79}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

@Component({
  selector: 'app-register',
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
          <p class="brand-line">Your next room is a few taps away.</p>
          <ul class="facts">
            <li><b>Verified listings</b><span>Real photos, checked by our team</span></li>
            <li><b>Talk to owners directly</b><span>Your enquiry goes straight to them</span></li>
            <li><b>Zero brokerage</b><span>You pay the rent, nothing extra</span></li>
          </ul>
        </div>
      </aside>
      <div class="card">
        <h1>Create your account</h1>
        <p class="sub">Save hostels, send enquiries and keep track of your bookings.</p>

        <form (ngSubmit)="submit()" novalidate>
          <div class="alert bad" *ngIf="error()" role="alert">{{ error() }}</div>

          <!-- Full name -->
          <div class="field">
            <label for="rg-name">Full name <b class="req" aria-hidden="true">*</b></label>
            <input id="rg-name" name="full_name" [(ngModel)]="f.full_name" (ngModelChange)="server.full_name = ''"
                   (blur)="touched.full_name = true" [class.invalid]="show('full_name')"
                   autocomplete="name" maxlength="80" placeholder="As on your ID" [attr.aria-invalid]="show('full_name')" />
            <span class="err" *ngIf="show('full_name')">{{ msg('full_name') }}</span>
          </div>

          <!-- Mobile -->
          <div class="field">
            <label for="rg-phone">Mobile number <b class="req" aria-hidden="true">*</b></label>
            <div class="affix" [class.invalid]="show('phone')">
              <span class="pre">+91</span>
              <input id="rg-phone" name="phone" [(ngModel)]="f.phone" (ngModelChange)="server.phone = ''"
                     (blur)="touched.phone = true" inputmode="tel" maxlength="17" autocomplete="tel-national"
                     placeholder="10-digit mobile number" [attr.aria-invalid]="show('phone')" />
            </div>
            <span class="err" *ngIf="show('phone'); else phoneHint">{{ msg('phone') }}</span>
            <ng-template #phoneHint><span class="hint">Owners use this to reply to your enquiries.</span></ng-template>
          </div>

          <!-- Email -->
          <div class="field">
            <label for="rg-email">Email <b class="req" aria-hidden="true">*</b></label>
            <input id="rg-email" name="email" type="email" [(ngModel)]="f.email" (ngModelChange)="server.email = ''"
                   (blur)="touched.email = true" [class.invalid]="show('email')"
                   autocomplete="email" placeholder="you@email.com" [attr.aria-invalid]="show('email')" />
            <span class="err" *ngIf="show('email')">{{ msg('email') }}</span>
          </div>

          <!-- Gender (optional) -->
          <div class="field">
            <span class="label">Gender <span class="hint">(optional, helps show girls / boys PGs)</span></span>
            <div class="genders" role="radiogroup" aria-label="Gender">
              <label *ngFor="let g of genders">
                <input type="radio" name="gender" [value]="g.v" [(ngModel)]="f.gender" /><span>{{ g.t }}</span>
              </label>
            </div>
          </div>

          <!-- Password -->
          <div class="field">
            <label for="rg-pw">Password <b class="req" aria-hidden="true">*</b></label>
            <div class="affix" [class.invalid]="show('password')">
              <input id="rg-pw" name="password" [type]="showPw() ? 'text' : 'password'" [(ngModel)]="f.password"
                     (ngModelChange)="server.password = ''" (blur)="touched.password = true"
                     autocomplete="new-password" placeholder="At least 8 characters" [attr.aria-invalid]="show('password')" />
              <button type="button" class="eye" (click)="showPw.set(!showPw())" [attr.aria-label]="showPw() ? 'Hide password' : 'Show password'">
                {{ showPw() ? 'Hide' : 'Show' }}
              </button>
            </div>
            <div class="strength" *ngIf="f.password" [attr.data-s]="score()" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
            <span class="err" *ngIf="show('password'); else pwHint">{{ msg('password') }}</span>
            <ng-template #pwHint><span class="hint">Use letters and numbers. Longer is stronger.</span></ng-template>
          </div>

          <!-- Confirm -->
          <div class="field">
            <label for="rg-pw2">Confirm password <b class="req" aria-hidden="true">*</b></label>
            <input id="rg-pw2" name="confirm" [type]="showPw() ? 'text' : 'password'" [(ngModel)]="f.confirm"
                   (blur)="touched.confirm = true" [class.invalid]="show('confirm')"
                   autocomplete="new-password" placeholder="Type it again" [attr.aria-invalid]="show('confirm')" />
            <span class="err" *ngIf="show('confirm')">{{ msg('confirm') }}</span>
          </div>

          <button type="submit" class="primary" [disabled]="busy()">{{ busy() ? 'Creating account…' : 'Create account' }}</button>
        </form>

        <p class="foot">Already have an account? <a routerLink="/login" [queryParams]="returnParams()">Log in</a></p>
        <p class="owner">Listing a hostel or PG? <a routerLink="/register-your-hostel">Register as an owner</a></p>
      </div>
    </div>
    </section>
  `,
  styles: [`
    :host { display: block; }
    .card { width: 100%; max-width: 460px; background: #fff; border: 1px solid #E4E6F2; border-radius: 18px;
      padding: 32px 28px; box-shadow: 0 14px 34px -20px rgba(27, 31, 94, .3); box-sizing: border-box; }
    h1 { margin: 0 0 6px; font-size: 1.6rem; color: #1B1F5E; letter-spacing: -.01em; }
    .sub { margin: 0 0 24px; color: #5B6080; font-size: .95rem; line-height: 1.5; }
    form { display: flex; flex-direction: column; gap: 16px; }
    .field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
    label, .label { font-size: .86rem; font-weight: 600; color: #1F2340; }
    .req { color: #D92D20; font-weight: 700; }
    input { height: 48px; border: 1.5px solid #D9DCEB; border-radius: 10px; padding: 0 14px; font: inherit;
      font-size: .97rem; color: #1F2340; width: 100%; box-sizing: border-box; background: #fff; }
    input::placeholder { color: #A3A7BD; }
    input:focus { outline: none; border-color: #1B1F5E; box-shadow: 0 0 0 3px rgba(27, 31, 94, .12); }
    .affix { display: flex; align-items: center; gap: 10px; height: 48px; border: 1.5px solid #D9DCEB; border-radius: 10px;
      padding: 0 6px 0 14px; box-sizing: border-box; }
    .affix:focus-within { border-color: #1B1F5E; box-shadow: 0 0 0 3px rgba(27, 31, 94, .12); }
    .affix input { border: 0; height: 100%; padding: 0; box-shadow: none !important; flex: 1; min-width: 0; }
    .pre { color: #5B6080; font-weight: 600; padding-right: 10px; border-right: 1px solid #E4E6F2; }
    .eye { border: 0; background: #F1F2F9; color: #1B1F5E; font: inherit; font-size: .8rem; font-weight: 700;
      padding: 6px 10px; border-radius: 8px; cursor: pointer; }
    .invalid, input.invalid { border-color: #D92D20 !important; }
    .err { color: #B42318; font-size: .8rem; line-height: 1.35; }
    .hint { color: #7A7F99; font-size: .8rem; font-weight: 400; }
    .strength { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; }
    .strength i { height: 4px; border-radius: 2px; background: #E4E6F2; }
    .strength[data-s="1"] i:nth-child(-n+1) { background: #D92D20; }
    .strength[data-s="2"] i:nth-child(-n+2) { background: #F79009; }
    .strength[data-s="3"] i:nth-child(-n+3) { background: #2E90FA; }
    .strength[data-s="4"] i:nth-child(-n+4) { background: #12B76A; }
    .genders { display: flex; gap: 8px; }
    .genders label { flex: 1; font-weight: 400; }
    .genders input { position: absolute; opacity: 0; pointer-events: none; width: auto; height: auto; }
    .genders span { display: block; text-align: center; padding: 10px 6px; border: 1.5px solid #D9DCEB; border-radius: 10px;
      font-size: .9rem; color: #3A3F5C; cursor: pointer; }
    .genders input:checked + span { border-color: #1B1F5E; background: #EEF0FF; color: #1B1F5E; font-weight: 700; }
    .genders input:focus-visible + span { outline: 2px solid #1B1F5E; outline-offset: 2px; }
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
        url('https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1800&q=60');
      background-size: cover; background-position: center; background-attachment: fixed; }
    .shell { max-width: 980px; margin: 0 auto; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr);
      background: #fff; border-radius: 24px; overflow: hidden;
      box-shadow: 0 40px 80px -30px rgba(0, 0, 0, .6), 0 0 0 1px rgba(255, 255, 255, .06); }
    .brand { position: relative; color: #fff; padding: 34px 36px 36px; display: flex; flex-direction: column; min-height: 560px;
      background-color: #1B1F5E;
      background-image: linear-gradient(180deg, rgba(27, 31, 94, .25) 0%, rgba(20, 23, 74, .55) 40%, rgba(14, 16, 52, .95) 78%),
        url('https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=1000&q=70');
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
export class Register {
  private http = inject(HttpClient);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private auth = inject(AuthService);
  private isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  genders = [
    { v: 'female', t: 'Female' },
    { v: 'male', t: 'Male' },
    { v: 'other', t: 'Other' },
  ];
  f = { full_name: '', phone: '', email: '', gender: '', password: '', confirm: '' };
  touched: Partial<Record<Field, boolean>> = {};
  server: Partial<Record<Field, string>> = {};

  busy = signal(false);
  error = signal('');
  showPw = signal(false);

  // ── validation ──────────────────────────────────────────
  private mobileDigits(v: string): string {
    let d = String(v || '').replace(/\D/g, '');
    if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
    if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
    return d;
  }

  private localError(k: Field): string {
    switch (k) {
      case 'full_name': {
        const s = this.f.full_name.replace(/\s+/g, ' ').trim();
        if (!s) return 'Enter your full name.';
        if (s.length < 2) return 'Name is too short.';
        if (!NAME_RE.test(s)) return 'Use letters and spaces only.';
        return '';
      }
      case 'phone': {
        if (!this.f.phone.trim()) return 'Enter your mobile number.';
        if (!/^[+\d\s-]+$/.test(this.f.phone.trim())) return 'Use digits only.';
        const d = this.mobileDigits(this.f.phone);
        if (d.length !== 10) return 'Mobile number must be 10 digits.';
        if (!/^[6-9]/.test(d)) return 'Indian mobile numbers start with 6, 7, 8 or 9.';
        return '';
      }
      case 'email': {
        const s = this.f.email.trim();
        if (!s) return 'Enter your email address.';
        return EMAIL_RE.test(s) ? '' : 'This email address looks incomplete.';
      }
      case 'password': {
        const s = this.f.password;
        if (!s) return 'Enter a password.';
        if (s.length < 8) return 'Use at least 8 characters.';
        if (s.length > 72) return 'Use 72 characters or fewer.';
        if (!/[A-Za-z]/.test(s) || !/\d/.test(s)) return 'Include at least one letter and one number.';
        return '';
      }
      case 'confirm':
        if (!this.f.confirm) return 'Type your password again.';
        return this.f.confirm !== this.f.password ? "Passwords don't match." : '';
    }
  }
  msg(k: Field): string {
    return this.localError(k) || this.server[k] || '';
  }
  show(k: Field): boolean {
    return (!!this.touched[k] && !!this.localError(k)) || !!this.server[k];
  }
  score(): number {
    const s = this.f.password;
    let n = 0;
    if (s.length >= 8) n++;
    if (/[A-Za-z]/.test(s) && /\d/.test(s)) n++;
    if (/[A-Z]/.test(s) && /[a-z]/.test(s)) n++;
    if (/[^A-Za-z0-9]/.test(s) || s.length >= 12) n++;
    return n;
  }

  returnParams() {
    const r = this.route.snapshot.queryParamMap.get('returnUrl');
    return r ? { returnUrl: r } : {};
  }

  // ── submit ──────────────────────────────────────────────
  submit(): void {
    const order: Field[] = ['full_name', 'phone', 'email', 'password', 'confirm'];
    order.forEach((k) => (this.touched[k] = true));
    this.server = {};
    this.error.set('');
    const first = order.find((k) => this.localError(k));
    if (first) {
      const ids: Record<Field, string> = { full_name: 'rg-name', phone: 'rg-phone', email: 'rg-email', password: 'rg-pw', confirm: 'rg-pw2' };
      if (this.isBrowser) document.getElementById(ids[first])?.focus();
      return;
    }

    this.busy.set(true);
    this.http
      .post<any>(`${environment.apiUrl}/auth/register`, {
        full_name: this.f.full_name.replace(/\s+/g, ' ').trim(),
        phone: this.mobileDigits(this.f.phone),
        email: this.f.email.trim().toLowerCase(),
        password: this.f.password,
        gender: this.f.gender || undefined,
      })
      .subscribe({
        next: (res) => {
          this.busy.set(false);
          if (res?.success && res.token && res.user) {
            this.saveSession(res.token, res.user);
            this.goNext();
          } else {
            this.error.set(res?.message || 'Sign up failed. Please try again.');
          }
        },
        error: (err) => {
          this.busy.set(false);
          const message =
            err?.status === 0
              ? "Can't reach the server. Check your internet connection and try again."
              : err?.status === 429
                ? 'Too many attempts. Please wait a few minutes and try again.'
                : err?.error?.message || 'Sign up failed. Please try again.';
          const field = err?.error?.field as Field | undefined;
          if (field && ['full_name', 'phone', 'email', 'password'].includes(field)) this.server[field] = message;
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
}
