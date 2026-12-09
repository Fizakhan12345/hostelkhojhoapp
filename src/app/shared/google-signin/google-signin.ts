// shared/google-signin/google-signin.ts
// "Continue with Google" button + the one extra step for new people
// (mobile number is required for every HostelKhojo account).
//
// Shows nothing until GOOGLE_CLIENT_ID is set on the backend.
import {
  AfterViewInit, Component, ElementRef, EventEmitter, Input, NgZone, OnDestroy, Output,
  PLATFORM_ID, ViewChild, inject, signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthResponse, AuthService } from '../../core/services/auth.service';
import { apiMessage, nameError, phoneError } from '../../core/utils/auth-validators';

declare global {
  interface Window { google?: any; }
}

let gsiPromise: Promise<void> | null = null;
function loadGsi(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!gsiPromise) {
    gsiPromise = new Promise<void>((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.defer = true;
      s.onload = () => resolve();
      s.onerror = () => { gsiPromise = null; reject(new Error('Google script failed to load')); };
      document.head.appendChild(s);
    });
  }
  return gsiPromise;
}

@Component({
  selector: 'app-google-signin',
  standalone: true,
  imports: [FormsModule],
  template: `
    @if (enabled()) {
      @if (!pending()) {
        <div class="g-wrap">
          <div #btn class="g-btn" [class.busy]="busy()"></div>
          @if (busy()) { <p class="g-note">Signing you in…</p> }
          @if (error()) { <p class="g-err" role="alert">{{ error() }}</p> }
        </div>
        <div class="g-or"><span>or</span></div>
      } @else {
        <form class="g-step" (ngSubmit)="finish()" novalidate>
          <div class="g-step-head">
            @if (pending()!.picture) { <img [src]="pending()!.picture" alt="" referrerpolicy="no-referrer" /> }
            <div>
              <strong>One last step</strong>
              <span>Signed in with Google as {{ pending()!.email }}</span>
            </div>
          </div>

          <label class="g-field">
            <span>Full name</span>
            <input name="gname" [(ngModel)]="name" (blur)="touched.name = true" autocomplete="name"
                   [class.invalid]="touched.name && nameErr()" />
            @if (touched.name && nameErr()) { <small>{{ nameErr() }}</small> }
          </label>

          <label class="g-field">
            <span>Mobile number</span>
            <div class="g-phone" [class.invalid]="touched.phone && phoneErr()">
              <b>+91</b>
              <input name="gphone" [(ngModel)]="phone" (blur)="touched.phone = true" inputmode="numeric"
                     maxlength="14" autocomplete="tel-national" placeholder="10-digit mobile number" />
            </div>
            @if (touched.phone && phoneErr()) { <small>{{ phoneErr() }}</small> }
          </label>

          @if (error()) { <p class="g-err" role="alert">{{ error() }}</p> }

          <button type="submit" class="g-submit" [disabled]="busy()">
            {{ busy() ? 'Creating your account…' : 'Create account' }}
          </button>
          <button type="button" class="g-cancel" (click)="cancel()">Use a different method</button>
        </form>
      }
    }
  `,
  styles: [`
    :host { display: block; }
    .g-wrap { display: flex; flex-direction: column; align-items: center; gap: .5rem; min-height: 44px; }
    .g-btn { width: 100%; display: flex; justify-content: center; }
    .g-btn.busy { opacity: .5; pointer-events: none; }
    .g-note { margin: 0; font-size: .85rem; color: #5B6080; }
    .g-err { margin: .25rem 0 0; font-size: .85rem; color: #B42318; text-align: center; }
    .g-or { display: flex; align-items: center; gap: .75rem; margin: 1.25rem 0; color: #8A8FA8; font-size: .8rem; }
    .g-or::before, .g-or::after { content: ''; flex: 1; height: 1px; background: #E4E6F2; }

    .g-step { display: flex; flex-direction: column; gap: 1rem; margin-bottom: 1.5rem;
      padding: 1.25rem; border: 1px solid #E4E6F2; border-radius: 14px; background: #F8F9FD; }
    .g-step-head { display: flex; align-items: center; gap: .75rem; }
    .g-step-head img { width: 40px; height: 40px; border-radius: 50%; }
    .g-step-head strong { display: block; color: #1B1F5E; font-size: 1rem; }
    .g-step-head span { display: block; color: #5B6080; font-size: .82rem; word-break: break-all; }
    .g-field { display: flex; flex-direction: column; gap: .35rem; }
    .g-field > span { font-size: .85rem; font-weight: 600; color: #1F2340; }
    .g-field input, .g-phone { width: 100%; box-sizing: border-box; height: 46px; border: 1.5px solid #D9DCEB;
      border-radius: 10px; background: #fff; font: inherit; font-size: .95rem; color: #1F2340; padding: 0 .9rem; }
    .g-phone { display: flex; align-items: center; gap: .6rem; padding: 0 .9rem; }
    .g-phone b { color: #5B6080; font-weight: 600; font-size: .95rem; }
    .g-phone input { border: 0; padding: 0; height: 100%; outline: none; min-width: 0; }
    .g-field input:focus, .g-phone:focus-within { outline: none; border-color: #1B1F5E; box-shadow: 0 0 0 3px rgba(27,31,94,.12); }
    .g-field .invalid, .g-phone.invalid { border-color: #D92D20; }
    .g-field small { color: #B42318; font-size: .8rem; }
    .g-submit { height: 48px; border: 0; border-radius: 10px; background: #1B1F5E; color: #fff; font: inherit; font-weight: 700; cursor: pointer; }
    .g-submit:disabled { opacity: .6; cursor: default; }
    .g-cancel { background: none; border: 0; color: #5B6080; font: inherit; font-size: .85rem; cursor: pointer; text-decoration: underline; }
  `],
})
export class GoogleSignin implements AfterViewInit, OnDestroy {
  /** 'login' shows "Continue with Google", 'signup' shows "Sign up with Google". */
  @Input() mode: 'login' | 'signup' = 'login';
  @Output() done = new EventEmitter<AuthResponse>();
  @ViewChild('btn') btnRef?: ElementRef<HTMLDivElement>;

  private auth = inject(AuthService);
  private zone = inject(NgZone);
  private isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  enabled = signal(false);
  busy = signal(false);
  error = signal('');
  pending = signal<{ credential: string; email: string; picture?: string | null } | null>(null);

  name = '';
  phone = '';
  touched = { name: false, phone: false };
  private clientId = '';
  private alive = true;

  nameErr = () => nameError(this.name);
  phoneErr = () => phoneError(this.phone);

  ngAfterViewInit(): void {
    if (!this.isBrowser) return;
    this.auth.config().subscribe((cfg) => {
      if (!cfg.google_client_id || !this.alive) return;
      this.clientId = cfg.google_client_id;
      this.enabled.set(true);
      // wait one tick so the #btn element exists
      setTimeout(() => this.render(), 0);
    });
  }

  ngOnDestroy(): void {
    this.alive = false;
  }

  private render(): void {
    loadGsi()
      .then(() => {
        const el = this.btnRef?.nativeElement;
        if (!el || !this.alive) return;
        const g = window.google.accounts.id;
        g.initialize({
          client_id: this.clientId,
          callback: (r: { credential: string }) => this.zone.run(() => this.onCredential(r.credential)),
          ux_mode: 'popup',
          context: this.mode === 'signup' ? 'signup' : 'signin',
        });
        el.innerHTML = '';
        g.renderButton(el, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          text: this.mode === 'signup' ? 'signup_with' : 'continue_with',
          logo_alignment: 'center',
          width: Math.min(400, Math.max(240, el.clientWidth || 360)),
        });
      })
      .catch(() => this.error.set("Google sign-in couldn't load. Check your connection or use email instead."));
  }

  private onCredential(credential: string): void {
    this.error.set('');
    this.busy.set(true);
    this.auth.googleLogin({ credential }).subscribe({
      next: (res) => {
        this.busy.set(false);
        if (res.needs_phone && res.profile) {
          this.name = res.profile.full_name || '';
          this.pending.set({ credential, email: res.profile.email, picture: res.profile.picture });
          return;
        }
        if (res.success) this.done.emit(res);
        else this.error.set(res.message || 'Google sign-in failed.');
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(apiMessage(err, 'Google sign-in failed. Please try again.'));
      },
    });
  }

  finish(): void {
    this.touched = { name: true, phone: true };
    const p = this.pending();
    if (!p || this.nameErr() || this.phoneErr()) return;
    this.error.set('');
    this.busy.set(true);
    this.auth.googleLogin({ credential: p.credential, phone: this.phone, full_name: this.name }).subscribe({
      next: (res) => {
        this.busy.set(false);
        if (res.success) this.done.emit(res);
        else this.error.set(res.message || 'Could not create your account.');
      },
      error: (err) => {
        this.busy.set(false);
        const msg = apiMessage(err);
        // Google tokens expire after a while; ask them to tap the button again.
        if (err?.status === 401) {
          this.cancel();
          this.error.set('Your Google sign-in timed out. Tap the Google button again.');
        } else this.error.set(msg);
      },
    });
  }

  cancel(): void {
    this.pending.set(null);
    this.phone = '';
    this.touched = { name: false, phone: false };
    setTimeout(() => this.render(), 0);
  }
}
