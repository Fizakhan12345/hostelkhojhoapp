// features/auth/reset/reset-password.ts — opened from the email link (?token=...)
import { Component, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { apiMessage, passwordError, passwordScore } from '../../../core/utils/auth-validators';
import { AuthShell } from '../auth-shell';

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [FormsModule, RouterLink, AuthShell],
  styleUrl: '../auth-form.css',
  template: `
    <app-auth-shell heading="Choose a new password" [sub]="email() ? 'For ' + email() : ''">
      @switch (state()) {
        @case ('checking') { <p class="hint">Checking your link…</p> }
        @case ('invalid') {
          <div class="form">
            <div class="alert bad" role="alert">This link has expired or was already used. Reset links work for 30 minutes.</div>
            <a routerLink="/forgot-password" class="primary" style="display:grid;place-items:center;text-decoration:none">Send a new link</a>
          </div>
        }
        @case ('done') {
          <div class="form">
            <div class="alert good" role="status">Password updated. Taking you to your account…</div>
          </div>
        }
        @default {
          <form class="form" (ngSubmit)="submit()" novalidate>
            @if (error()) { <div class="alert bad" role="alert">{{ error() }}</div> }
            <div class="field">
              <label for="rp-pw">New password</label>
              <div class="affix" [class.invalid]="touched && !!pwErr()">
                <input id="rp-pw" name="password" [type]="showPw() ? 'text' : 'password'" [(ngModel)]="password"
                       (blur)="touched = true" autocomplete="new-password" placeholder="At least 8 characters" />
                <button type="button" class="eye" (click)="showPw.set(!showPw())" [attr.aria-label]="showPw() ? 'Hide password' : 'Show password'">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>
                </button>
              </div>
              @if (password) { <div class="strength" [attr.data-s]="score()" aria-hidden="true"><i></i><i></i><i></i><i></i></div> }
              @if (touched && pwErr()) { <span class="err">{{ pwErr() }}</span> }
              @else { <span class="hint">Use letters and numbers. Longer is stronger.</span> }
            </div>
            <div class="field">
              <label for="rp-pw2">Confirm new password</label>
              <input id="rp-pw2" name="confirm" [type]="showPw() ? 'text' : 'password'" class="input" [(ngModel)]="confirm"
                     (blur)="touched2 = true" [class.invalid]="touched2 && !!confirmErr()" autocomplete="new-password" />
              @if (touched2 && confirmErr()) { <span class="err">{{ confirmErr() }}</span> }
            </div>
            <button type="submit" class="primary" [disabled]="busy()">{{ busy() ? 'Saving…' : 'Save new password' }}</button>
          </form>
        }
      }
      <p class="foot"><a routerLink="/login">Back to log in</a></p>
    </app-auth-shell>
  `,
})
export class ResetPassword implements OnInit {
  private auth = inject(AuthService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  token = '';
  password = '';
  confirm = '';
  touched = false;
  touched2 = false;

  state = signal<'checking' | 'ready' | 'invalid' | 'done'>('checking');
  email = signal('');
  busy = signal(false);
  error = signal('');
  showPw = signal(false);

  pwErr = () => passwordError(this.password);
  confirmErr = () => (!this.confirm ? 'Type the new password again.' : this.confirm !== this.password ? "Passwords don't match." : '');
  score = () => passwordScore(this.password);

  ngOnInit(): void {
    this.token = this.route.snapshot.queryParamMap.get('token') || '';
    if (!this.isBrowser) return;
    if (!/^[a-f0-9]{64}$/.test(this.token)) {
      this.state.set('invalid');
      return;
    }
    this.auth.checkResetToken(this.token).subscribe({
      next: (r) => {
        this.state.set(r.valid ? 'ready' : 'invalid');
        this.email.set(r.email || '');
      },
      error: () => this.state.set('ready'), // let them try; the save will say if it's bad
    });
  }

  submit(): void {
    this.touched = this.touched2 = true;
    this.error.set('');
    if (this.pwErr() || this.confirmErr()) return;
    this.busy.set(true);
    this.auth.resetPassword(this.token, this.password).subscribe({
      next: (res) => {
        this.busy.set(false);
        if (!res.success) return this.error.set(res.message || 'Could not update your password.');
        this.state.set('done');
        setTimeout(() => this.router.navigateByUrl(res.token ? '/home' : '/login'), 1200);
      },
      error: (e) => {
        this.busy.set(false);
        if (e?.error?.field === 'token') this.state.set('invalid');
        else this.error.set(apiMessage(e));
      },
    });
  }
}
