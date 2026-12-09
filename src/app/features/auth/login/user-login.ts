// features/auth/login/user-login.ts — tenant login (email or mobile + password, or Google)
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthResponse, AuthService } from '../../../core/services/auth.service';
import { apiMessage, identifierError } from '../../../core/utils/auth-validators';
import { AuthShell } from '../auth-shell';
import { GoogleSignin } from '../../../shared/google-signin/google-signin';

@Component({
  selector: 'app-user-login',
  standalone: true,
  imports: [FormsModule, RouterLink, AuthShell, GoogleSignin],
  styleUrl: '../auth-form.css',
  template: `
    <app-auth-shell heading="Welcome back" sub="Log in to see your bookings, saved hostels and enquiries.">
      <app-google-signin mode="login" (done)="onSuccess($event)" />

      <form class="form" (ngSubmit)="submit()" novalidate>
        @if (error()) { <div class="alert bad" role="alert">{{ error() }}</div> }

        <div class="field">
          <label for="li-id">Email or mobile number</label>
          <input id="li-id" name="identifier" class="input" [(ngModel)]="identifier" (ngModelChange)="serverField.email = undefined" (blur)="touched.id = true"
                 [class.invalid]="showIdErr()" autocomplete="username" placeholder="you@email.com or 98765 43210"
                 [attr.aria-invalid]="showIdErr()" aria-describedby="li-id-err" />
          @if (showIdErr()) { <span class="err" id="li-id-err">{{ idErr() || serverField.email }}</span> }
        </div>

        <div class="field">
          <label for="li-pw">Password <a routerLink="/forgot-password" [queryParams]="forgotParams()">Forgot password?</a></label>
          <div class="affix" [class.invalid]="showPwErr()">
            <input id="li-pw" name="password" [type]="showPw() ? 'text' : 'password'" [(ngModel)]="password" (ngModelChange)="serverField.password = undefined"
                   (blur)="touched.pw = true" autocomplete="current-password" placeholder="Your password"
                   [attr.aria-invalid]="showPwErr()" aria-describedby="li-pw-err" />
            <button type="button" class="eye" (click)="showPw.set(!showPw())" [attr.aria-label]="showPw() ? 'Hide password' : 'Show password'">
              @if (showPw()) {
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 3.9M6.6 6.6A17 17 0 0 0 2 12s4 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/></svg>
              } @else {
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>
              }
            </button>
          </div>
          @if (showPwErr()) { <span class="err" id="li-pw-err">{{ password ? serverField.password : 'Enter your password.' }}</span> }
        </div>

        <button type="submit" class="primary" [disabled]="busy()">{{ busy() ? 'Logging in…' : 'Log in' }}</button>
      </form>

      <p class="foot">New to HostelKhojo? <a routerLink="/register" [queryParams]="returnParams()">Create an account</a></p>
      <p class="owner-link">Own a hostel or PG? <a routerLink="/register-your-hostel">Owner login</a></p>
    </app-auth-shell>
  `,
})
export class UserLogin {
  private auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  identifier = '';
  password = '';
  touched = { id: false, pw: false };
  serverField: { email?: string; password?: string } = {};

  busy = signal(false);
  error = signal('');
  showPw = signal(false);

  constructor() {
    const prefill = this.route.snapshot.queryParamMap.get('email');
    if (prefill) this.identifier = prefill;
    if (this.auth.isLoggedIn()) this.go();
  }

  idErr = () => identifierError(this.identifier);
  showIdErr = () => (this.touched.id && !!this.idErr()) || !!this.serverField.email;
  showPwErr = () => (this.touched.pw && !this.password) || !!this.serverField.password;

  returnParams() {
    const r = this.route.snapshot.queryParamMap.get('returnUrl');
    return r ? { returnUrl: r } : {};
  }
  forgotParams() {
    return this.identifier.includes('@') ? { email: this.identifier.trim() } : {};
  }

  submit(): void {
    this.touched = { id: true, pw: true };
    this.serverField = {};
    this.error.set('');
    if (this.idErr() || !this.password) return;

    this.busy.set(true);
    this.auth.login({ email: this.identifier.trim(), password: this.password }).subscribe({
      next: (res) => {
        this.busy.set(false);
        if (res.success && res.token) this.onSuccess(res);
        else this.error.set(res.message || 'Login failed. Please try again.');
      },
      error: (err) => {
        this.busy.set(false);
        const field = err?.error?.field;
        const msg = apiMessage(err, 'Login failed. Please try again.');
        if (field === 'email' || field === 'password') this.serverField = { [field]: msg };
        else this.error.set(msg);
      },
    });
  }

  onSuccess(_res: AuthResponse): void {
    this.go();
  }

  private go(): void {
    const r = this.route.snapshot.queryParamMap.get('returnUrl');
    // only allow paths on this site
    const target = r && r.startsWith('/') && !r.startsWith('//') ? r : '/home';
    this.router.navigateByUrl(target);
  }
}
