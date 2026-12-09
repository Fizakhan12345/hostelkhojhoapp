// features/auth/reset-password/reset-password.ts
// Route: /reset-password?token=...   (the link from the email)
// Checks the link (GET /api/auth/reset-password/check), then saves the new
// password (POST /api/auth/reset-password) and sends the person to log in.
import { Component, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environment';

type State = 'checking' | 'ready' | 'invalid' | 'done';

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <section class="page">
      <div class="card">
        <div class="icon" aria-hidden="true">
          <svg viewBox="0 0 24 24"><circle cx="8" cy="15" r="4"/><path d="m10.8 12.2 9.2-9.2M17 6l3 3M14 9l2 2"/></svg>
        </div>

        <ng-container [ngSwitch]="state()">
          <ng-container *ngSwitchCase="'checking'">
            <h1>Checking your link…</h1>
          </ng-container>

          <ng-container *ngSwitchCase="'invalid'">
            <h1>This link has expired</h1>
            <div class="alert bad" role="alert">Reset links work for 30 minutes and only once. Ask for a new one.</div>
            <a routerLink="/forgot-password" class="primary as-link">Send a new link</a>
          </ng-container>

          <ng-container *ngSwitchCase="'done'">
            <h1>Password updated</h1>
            <div class="alert good" role="status">Your new password is saved. Taking you to log in…</div>
            <a routerLink="/login" [queryParams]="email() ? { email: email() } : {}" class="primary as-link">Log in now</a>
          </ng-container>

          <ng-container *ngSwitchDefault>
            <h1>Choose a new password</h1>
            <p class="sub" *ngIf="email()">For {{ email() }}</p>

            <form (ngSubmit)="submit()" novalidate>
              <div class="alert bad" *ngIf="error()" role="alert">{{ error() }}</div>

              <label for="rp-pw">New password</label>
              <div class="pw" [class.invalid]="touched && pwError()">
                <input id="rp-pw" name="password" [type]="show() ? 'text' : 'password'" [(ngModel)]="password"
                       (blur)="touched = true" autocomplete="new-password" placeholder="At least 8 characters" />
                <button type="button" class="eye" (click)="show.set(!show())" [attr.aria-label]="show() ? 'Hide password' : 'Show password'">
                  {{ show() ? 'Hide' : 'Show' }}
                </button>
              </div>
              <div class="strength" *ngIf="password" [attr.data-s]="score()" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
              <span class="err" *ngIf="touched && pwError(); else pwHint">{{ pwError() }}</span>
              <ng-template #pwHint><span class="hint">Use letters and numbers. Longer is stronger.</span></ng-template>

              <label for="rp-pw2">Confirm new password</label>
              <input id="rp-pw2" name="confirm" [type]="show() ? 'text' : 'password'" [(ngModel)]="confirm"
                     (blur)="touched2 = true" [class.invalid]="touched2 && confirmError()" autocomplete="new-password" />
              <span class="err" *ngIf="touched2 && confirmError()">{{ confirmError() }}</span>

              <button type="submit" class="primary" [disabled]="busy()">{{ busy() ? 'Saving…' : 'Save new password' }}</button>
            </form>
          </ng-container>
        </ng-container>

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
    .sub { margin: 0 0 18px; color: #5B6080; font-size: .95rem; }
    form { display: flex; flex-direction: column; gap: 8px; margin-top: 14px; }
    label { font-size: .86rem; font-weight: 600; color: #1F2340; margin-top: 6px; }
    input { height: 48px; border: 1.5px solid #D9DCEB; border-radius: 10px; padding: 0 14px; font: inherit;
      font-size: .97rem; color: #1F2340; width: 100%; box-sizing: border-box; }
    input:focus { outline: none; border-color: #1B1F5E; box-shadow: 0 0 0 3px rgba(27, 31, 94, .12); }
    input.invalid, .pw.invalid { border-color: #D92D20; }
    .pw { display: flex; align-items: center; height: 48px; border: 1.5px solid #D9DCEB; border-radius: 10px; padding: 0 6px 0 14px; }
    .pw:focus-within { border-color: #1B1F5E; box-shadow: 0 0 0 3px rgba(27, 31, 94, .12); }
    .pw input { border: 0; height: 100%; padding: 0; box-shadow: none; flex: 1; min-width: 0; }
    .eye { border: 0; background: #F1F2F9; color: #1B1F5E; font: inherit; font-size: .8rem; font-weight: 700;
      padding: 6px 10px; border-radius: 8px; cursor: pointer; }
    .strength { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; }
    .strength i { height: 4px; border-radius: 2px; background: #E4E6F2; }
    .strength[data-s="1"] i:nth-child(-n+1) { background: #D92D20; }
    .strength[data-s="2"] i:nth-child(-n+2) { background: #F79009; }
    .strength[data-s="3"] i:nth-child(-n+3) { background: #2E90FA; }
    .strength[data-s="4"] i:nth-child(-n+4) { background: #12B76A; }
    .err { color: #B42318; font-size: .8rem; }
    .hint { color: #7A7F99; font-size: .8rem; }
    .primary { margin-top: 14px; height: 50px; border: 0; border-radius: 10px; background: #1B1F5E; color: #fff;
      font: inherit; font-size: 1rem; font-weight: 700; cursor: pointer; width: 100%; }
    .primary.as-link { display: grid; place-items: center; text-decoration: none; box-sizing: border-box; }
    .primary:hover:not(:disabled) { background: #12154A; }
    .primary:disabled { opacity: .6; cursor: default; }
    .primary:focus-visible { outline: 3px solid #FF7A00; outline-offset: 2px; }
    .alert { padding: 12px 14px; border-radius: 10px; font-size: .9rem; line-height: 1.45; margin: 10px 0 0; }
    .alert.bad { background: #FEF3F2; color: #912018; border: 1px solid #FECDCA; }
    .alert.good { background: #ECFDF3; color: #05603A; border: 1px solid #ABEFC6; }
    .foot { margin: 22px 0 0; text-align: center; font-size: .9rem; }
    .foot a { color: #1B1F5E; font-weight: 700; text-decoration: none; }
    .foot a:hover { text-decoration: underline; }
  `],
})
export class ResetPassword implements OnInit {
  private http = inject(HttpClient);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private token = '';
  password = '';
  confirm = '';
  touched = false;
  touched2 = false;

  state = signal<State>('checking');
  email = signal('');
  busy = signal(false);
  error = signal('');
  show = signal(false);

  ngOnInit(): void {
    this.token = this.route.snapshot.queryParamMap.get('token') || '';
    if (!this.isBrowser) return; // the link is checked in the browser
    if (!/^[a-f0-9]{64}$/.test(this.token)) {
      this.state.set('invalid');
      return;
    }
    this.http
      .get<{ valid: boolean; email?: string | null }>(`${environment.apiUrl}/auth/reset-password/check`, {
        params: { token: this.token },
      })
      .subscribe({
        next: (r) => {
          this.email.set(r.email || '');
          this.state.set(r.valid ? 'ready' : 'invalid');
        },
        error: () => this.state.set('ready'), // let them try; saving will say if the link is bad
      });
  }

  pwError(): string {
    const s = this.password;
    if (!s) return 'Enter a new password.';
    if (s.length < 8) return 'Use at least 8 characters.';
    if (s.length > 72) return 'Use 72 characters or fewer.';
    if (!/[A-Za-z]/.test(s) || !/\d/.test(s)) return 'Include at least one letter and one number.';
    return '';
  }
  confirmError(): string {
    if (!this.confirm) return 'Type the new password again.';
    return this.confirm !== this.password ? "Passwords don't match." : '';
  }
  score(): number {
    const s = this.password;
    let n = 0;
    if (s.length >= 8) n++;
    if (/[A-Za-z]/.test(s) && /\d/.test(s)) n++;
    if (/[A-Z]/.test(s) && /[a-z]/.test(s)) n++;
    if (/[^A-Za-z0-9]/.test(s) || s.length >= 12) n++;
    return n;
  }

  submit(): void {
    this.touched = this.touched2 = true;
    this.error.set('');
    if (this.pwError() || this.confirmError()) return;
    this.busy.set(true);
    this.http
      .post<{ success: boolean; message?: string }>(`${environment.apiUrl}/auth/reset-password`, {
        token: this.token,
        password: this.password,
      })
      .subscribe({
        next: (res) => {
          this.busy.set(false);
          if (!res.success) {
            this.error.set(res.message || 'Could not update your password.');
            return;
          }
          this.state.set('done');
          setTimeout(
            () => this.router.navigate(['/login'], { queryParams: this.email() ? { email: this.email() } : {} }),
            1800
          );
        },
        error: (err) => {
          this.busy.set(false);
          if (err?.error?.field === 'token') this.state.set('invalid');
          else
            this.error.set(
              err?.status === 0
                ? "Can't reach the server. Check your connection and try again."
                : err?.error?.message || 'Could not update your password. Please try again.'
            );
        },
      });
  }
}
