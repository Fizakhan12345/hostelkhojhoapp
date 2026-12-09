// features/auth/forgot-password/forgot-password.ts
// Route: /forgot-password
// The person types their email; the backend (POST /api/auth/forgot-password)
// emails a reset link that works for 30 minutes.
import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environment';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <section class="page">
      <div class="card">
        <div class="icon" aria-hidden="true">
          <svg viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r="1.4"/></svg>
        </div>

        <ng-container *ngIf="!sent(); else sentTpl">
          <h1>Forgot your password?</h1>
          <p class="sub">Enter the email you signed up with. We'll send you a link to choose a new password.</p>

          <form (ngSubmit)="submit()" novalidate>
            <div class="alert bad" *ngIf="error()" role="alert">{{ error() }}</div>

            <label for="fp-email">Email</label>
            <input id="fp-email" name="email" type="email" [(ngModel)]="email" (blur)="touched = true"
                   [class.invalid]="touched && emailError()" autocomplete="email" placeholder="you@email.com"
                   [attr.aria-invalid]="touched && !!emailError()" />
            <span class="err" *ngIf="touched && emailError()">{{ emailError() }}</span>

            <button type="submit" class="primary" [disabled]="busy()">
              {{ busy() ? 'Sending…' : 'Send reset link' }}
            </button>
          </form>
        </ng-container>

        <ng-template #sentTpl>
          <h1>Check your email</h1>
          <div class="alert good" role="status">{{ sent() }}</div>
          <p class="hint">Didn't get it? Check your spam folder, or wait a minute and send it again.</p>

          <div class="alert dev" *ngIf="devLink()">
            Email isn't set up on this server yet, so here is the link for testing:<br />
            <a [href]="devLink()">{{ devLink() }}</a>
          </div>

          <button type="button" class="primary" [disabled]="busy()" (click)="submit()">
            {{ busy() ? 'Sending…' : 'Send the link again' }}
          </button>
        </ng-template>

        <p class="foot"><a routerLink="/login">Back to log in</a></p>
      </div>
    </section>
  `,
  styles: [`
    :host { display: block; }
    .page { min-height: 100vh; padding: 110px 16px 60px; box-sizing: border-box; background: #F5F6FB;
      display: flex; justify-content: center; align-items: flex-start; }
    .card { width: 100%; max-width: 430px; background: #fff; border: 1px solid #E4E6F2; border-radius: 18px;
      padding: 32px 28px; box-shadow: 0 14px 34px -20px rgba(27, 31, 94, .3); box-sizing: border-box; }
    .icon { width: 52px; height: 52px; border-radius: 14px; background: #EEF0FF; display: grid; place-items: center; margin-bottom: 18px; }
    .icon svg { width: 26px; height: 26px; fill: none; stroke: #1B1F5E; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    h1 { margin: 0 0 8px; font-size: 1.5rem; color: #1B1F5E; letter-spacing: -.01em; }
    .sub { margin: 0 0 22px; color: #5B6080; font-size: .95rem; line-height: 1.5; }
    form { display: flex; flex-direction: column; gap: 8px; }
    label { font-size: .86rem; font-weight: 600; color: #1F2340; }
    input { height: 48px; border: 1.5px solid #D9DCEB; border-radius: 10px; padding: 0 14px; font: inherit;
      font-size: .97rem; color: #1F2340; width: 100%; box-sizing: border-box; }
    input:focus { outline: none; border-color: #1B1F5E; box-shadow: 0 0 0 3px rgba(27, 31, 94, .12); }
    input.invalid { border-color: #D92D20; }
    .err { color: #B42318; font-size: .8rem; }
    .primary { margin-top: 12px; height: 50px; border: 0; border-radius: 10px; background: #1B1F5E; color: #fff;
      font: inherit; font-size: 1rem; font-weight: 700; cursor: pointer; width: 100%; }
    .primary:hover:not(:disabled) { background: #12154A; }
    .primary:disabled { opacity: .6; cursor: default; }
    .primary:focus-visible { outline: 3px solid #FF7A00; outline-offset: 2px; }
    .alert { padding: 12px 14px; border-radius: 10px; font-size: .9rem; line-height: 1.45; margin-bottom: 6px; }
    .alert.bad { background: #FEF3F2; color: #912018; border: 1px solid #FECDCA; }
    .alert.good { background: #ECFDF3; color: #05603A; border: 1px solid #ABEFC6; }
    .alert.dev { background: #FFF8EB; color: #7A4B00; border: 1px solid #FCD9A6; margin-top: 12px; }
    .alert a { color: inherit; font-weight: 700; word-break: break-all; }
    .hint { color: #7A7F99; font-size: .85rem; margin: 10px 0 0; }
    .foot { margin: 22px 0 0; text-align: center; font-size: .9rem; }
    .foot a { color: #1B1F5E; font-weight: 700; text-decoration: none; }
    .foot a:hover { text-decoration: underline; }
  `],
})
export class ForgotPassword {
  private http = inject(HttpClient);
  private route = inject(ActivatedRoute);

  email = this.route.snapshot.queryParamMap.get('email') || '';
  touched = false;
  busy = signal(false);
  error = signal('');
  sent = signal('');
  devLink = signal('');

  emailError(): string {
    const v = this.email.trim();
    if (!v) return 'Enter your email address.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'This email address looks incomplete.';
    return '';
  }

  submit(): void {
    this.touched = true;
    this.error.set('');
    if (this.emailError()) return;
    this.busy.set(true);
    this.http
      .post<{ success: boolean; message?: string; dev_reset_url?: string }>(
        `${environment.apiUrl}/auth/forgot-password`,
        { email: this.email.trim().toLowerCase() }
      )
      .subscribe({
        next: (res) => {
          this.busy.set(false);
          this.sent.set(res.message || 'If an account exists for this email, we have sent a reset link.');
          this.devLink.set(res.dev_reset_url || '');
        },
        error: (err) => {
          this.busy.set(false);
          const msg =
            err?.status === 0
              ? "Can't reach the server. Check your connection and try again."
              : err?.status === 404
                ? 'Password reset is not set up on the server yet (update routes/auth.user.js).'
                : err?.error?.message || "We couldn't send the email. Please try again.";
          if (this.sent()) this.sent.set(msg);
          else this.error.set(msg);
        },
      });
  }
}
