// features/auth/register/user-register.ts — tenant sign up
// Full name and mobile number are required (as are email and password).
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthResponse, AuthService } from '../../../core/services/auth.service';
import {
  apiMessage, cleanPhone, emailError, nameError, passwordError, passwordScore, phoneError,
} from '../../../core/utils/auth-validators';
import { AuthShell } from '../auth-shell';
import { GoogleSignin } from '../../../shared/google-signin/google-signin';

type Field = 'full_name' | 'phone' | 'email' | 'password' | 'confirm';

@Component({
  selector: 'app-user-register',
  standalone: true,
  imports: [FormsModule, RouterLink, AuthShell, GoogleSignin],
  styleUrl: '../auth-form.css',
  template: `
    <app-auth-shell heading="Create your account" sub="Save hostels, send enquiries and keep track of your bookings.">
      <app-google-signin mode="signup" (done)="onSuccess($event)" />

      <form class="form" (ngSubmit)="submit()" novalidate>
        @if (error()) { <div class="alert bad" role="alert">{{ error() }}</div> }

        <div class="field">
          <label for="rg-name">Full name</label>
          <input id="rg-name" name="full_name" class="input" [(ngModel)]="f.full_name" (ngModelChange)="server.full_name = ''"
                 (blur)="touch('full_name')" [class.invalid]="show('full_name')" autocomplete="name" placeholder="As on your ID"
                 maxlength="80" [attr.aria-invalid]="show('full_name')" />
          @if (show('full_name')) { <span class="err">{{ msg('full_name') }}</span> }
        </div>

        <div class="field">
          <label for="rg-phone">Mobile number</label>
          <div class="affix" [class.invalid]="show('phone')">
            <span class="pre">+91</span>
            <input id="rg-phone" name="phone" [(ngModel)]="f.phone" (ngModelChange)="server.phone = ''" (blur)="touch('phone')"
                   inputmode="numeric" maxlength="14" autocomplete="tel-national" placeholder="10-digit mobile number"
                   [attr.aria-invalid]="show('phone')" />
          </div>
          @if (show('phone')) { <span class="err">{{ msg('phone') }}</span> }
          @else { <span class="hint">Owners use this to reply to your enquiries.</span> }
        </div>

        <div class="field">
          <label for="rg-email">Email</label>
          <input id="rg-email" name="email" type="email" class="input" [(ngModel)]="f.email" (ngModelChange)="server.email = ''"
                 (blur)="touch('email')" [class.invalid]="show('email')" autocomplete="email" placeholder="you@email.com"
                 [attr.aria-invalid]="show('email')" />
          @if (show('email')) { <span class="err">{{ msg('email') }}</span> }
        </div>

        <div class="field">
          <span class="label">Gender <span class="hint">optional, helps show girls/boys PGs</span></span>
          <div class="genders" role="radiogroup" aria-label="Gender">
            @for (g of genders; track g.v) {
              <label><input type="radio" name="gender" [value]="g.v" [(ngModel)]="f.gender" /><span>{{ g.t }}</span></label>
            }
          </div>
        </div>

        <div class="field">
          <label for="rg-pw">Password</label>
          <div class="affix" [class.invalid]="show('password')">
            <input id="rg-pw" name="password" [type]="showPw() ? 'text' : 'password'" [(ngModel)]="f.password"
                   (ngModelChange)="server.password = ''" (blur)="touch('password')" autocomplete="new-password"
                   placeholder="At least 8 characters" [attr.aria-invalid]="show('password')" />
            <button type="button" class="eye" (click)="showPw.set(!showPw())" [attr.aria-label]="showPw() ? 'Hide password' : 'Show password'">
              @if (showPw()) {
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 3.9M6.6 6.6A17 17 0 0 0 2 12s4 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/></svg>
              } @else {
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>
              }
            </button>
          </div>
          @if (f.password) {
            <div class="strength" [attr.data-s]="score()" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
          }
          @if (show('password')) { <span class="err">{{ msg('password') }}</span> }
          @else { <span class="hint">Use letters and numbers. Longer is stronger.</span> }
        </div>

        <div class="field">
          <label for="rg-pw2">Confirm password</label>
          <input id="rg-pw2" name="confirm" [type]="showPw() ? 'text' : 'password'" class="input" [(ngModel)]="f.confirm"
                 (blur)="touch('confirm')" [class.invalid]="show('confirm')" autocomplete="new-password"
                 placeholder="Type it again" [attr.aria-invalid]="show('confirm')" />
          @if (show('confirm')) { <span class="err">{{ msg('confirm') }}</span> }
        </div>


        <button type="submit" class="primary" [disabled]="busy()">{{ busy() ? 'Creating account…' : 'Create account' }}</button>
      </form>

      <p class="foot">Already have an account? <a routerLink="/login" [queryParams]="returnParams()">Log in</a></p>
      <p class="owner-link">Listing a hostel or PG? <a routerLink="/register-your-hostel">Register as an owner</a></p>
    </app-auth-shell>
  `,
})
export class UserRegister {
  private auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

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

  constructor() {
    if (this.auth.isLoggedIn()) this.go();
  }

  score = () => passwordScore(this.f.password);

  private localError(k: Field): string {
    switch (k) {
      case 'full_name': return nameError(this.f.full_name);
      case 'phone': return phoneError(this.f.phone);
      case 'email': return emailError(this.f.email);
      case 'password': return passwordError(this.f.password);
      case 'confirm': return !this.f.confirm ? 'Type your password again.' : this.f.confirm !== this.f.password ? "Passwords don't match." : '';
    }
  }
  msg(k: Field): string {
    return this.localError(k) || this.server[k] || '';
  }
  show(k: Field): boolean {
    return (!!this.touched[k] && !!this.localError(k)) || !!this.server[k];
  }
  touch(k: Field): void {
    this.touched[k] = true;
  }

  returnParams() {
    const r = this.route.snapshot.queryParamMap.get('returnUrl');
    return r ? { returnUrl: r } : {};
  }

  submit(): void {
    const all: Field[] = ['full_name', 'phone', 'email', 'password', 'confirm'];
    all.forEach((k) => (this.touched[k] = true));
    this.server = {};
    this.error.set('');
    const first = all.find((k) => this.localError(k));
    if (first) {
      document.getElementById({ full_name: 'rg-name', phone: 'rg-phone', email: 'rg-email', password: 'rg-pw', confirm: 'rg-pw2' }[first])?.focus();
      return;
    }

    this.busy.set(true);
    this.auth
      .register({
        full_name: this.f.full_name.replace(/\s+/g, ' ').trim(),
        email: this.f.email.trim().toLowerCase(),
        phone: cleanPhone(this.f.phone),
        password: this.f.password,
        gender: this.f.gender || undefined,
      })
      .subscribe({
        next: (res) => {
          this.busy.set(false);
          if (res.success && res.token) this.onSuccess(res);
          else this.error.set(res.message || 'Sign up failed. Please try again.');
        },
        error: (err) => {
          this.busy.set(false);
          const field = err?.error?.field as Field | undefined;
          const message = apiMessage(err, 'Sign up failed. Please try again.');
          if (field && ['full_name', 'phone', 'email', 'password'].includes(field)) this.server[field] = message;
          else this.error.set(message);
        },
      });
  }

  onSuccess(_res: AuthResponse): void {
    this.go();
  }

  private go(): void {
    const r = this.route.snapshot.queryParamMap.get('returnUrl');
    const target = r && r.startsWith('/') && !r.startsWith('//') ? r : '/home';
    this.router.navigateByUrl(target);
  }
}
