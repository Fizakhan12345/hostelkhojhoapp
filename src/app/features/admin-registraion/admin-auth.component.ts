// admin-auth.component.ts  →  route: /register-your-hostel
// Property OWNER login + sign-up. (Class name kept so app.routes.ts doesn't change.)
//
// Same logic as before (AdminAuthService.login / register → owner dashboard), plus:
// • every field checked as you type (name, 10-digit mobile, email, password, confirm, terms)
// • server messages shown under the right field
// • signals for loading / error, so the zoneless app always updates the screen
import { Component, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ADMIN_DASHBOARD_ROUTE, AdminAuthService } from '../../core/services/admin-auth.service';

type Tab = 'login' | 'signup';
type SignupField = 'full_name' | 'phone' | 'email' | 'password' | 'confirmPassword' | 'agreed';
type LoginField = 'email' | 'password';

const NAME_RE = /^[A-Za-z\u0900-\u097F][A-Za-z\u0900-\u097F .'-]{1,79}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

@Component({
  selector: 'app-admin-auth',
  templateUrl: './admin-auth.component.html',
  standalone: true,
  imports: [FormsModule, CommonModule, RouterLink],
  styleUrls: ['./admin-auth.component.css'],
})
export class AdminAuthComponent implements OnInit {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private auth = inject(AdminAuthService);
  private isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  activeTab = signal<Tab>('signup');
  showPassword = signal(false);
  loading = signal(false);
  error = signal('');

  loginForm = { email: '', password: '', remember: true };
  signupForm = { full_name: '', phone: '', email: '', password: '', confirmPassword: '', agreed: false };

  touchedS: Partial<Record<SignupField, boolean>> = {};
  touchedL: Partial<Record<LoginField, boolean>> = {};

  readonly promises = [
    { title: '5 listings free', text: 'No card needed. Upgrade only when you grow.' },
    { title: 'Tenants contact you directly', text: 'Every enquiry lands in your dashboard and inbox.' },
    { title: 'Show what makes you different', text: 'Meals, WiFi, gate timings, house rules and photos.' },
  ];

  readonly steps = ['Create your account', 'Add your property', 'Get enquiries'];

  ngOnInit(): void {
    const tab = this.route.snapshot.queryParamMap.get('tab');
    if (tab === 'login' || tab === 'signup') this.activeTab.set(tab);

    // Already logged in as an owner → straight to the dashboard
    if (this.auth.isBrowser && this.auth.isLoggedIn()) {
      this.router.navigate([ADMIN_DASHBOARD_ROUTE]);
    }
  }

  switchTab(tab: Tab): void {
    this.activeTab.set(tab);
    this.error.set('');
    this.touchedS = {};
    this.touchedL = {};
  }

  // ── validation ──────────────────────────────────────────
  private digits(v: string): string {
    let d = String(v || '').replace(/\D/g, '');
    if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
    if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
    return d;
  }

  signupError(k: SignupField): string {
    const f = this.signupForm;
    switch (k) {
      case 'full_name': {
        const s = f.full_name.replace(/\s+/g, ' ').trim();
        if (!s) return 'Enter your full name.';
        return NAME_RE.test(s) ? '' : 'Use letters and spaces only.';
      }
      case 'phone': {
        if (!f.phone.trim()) return 'Enter your mobile number.';
        if (!/^[+\d\s-]+$/.test(f.phone.trim())) return 'Use digits only.';
        const d = this.digits(f.phone);
        if (d.length !== 10) return 'Mobile number must be 10 digits.';
        return /^[6-9]/.test(d) ? '' : 'Indian mobile numbers start with 6, 7, 8 or 9.';
      }
      case 'email':
        if (!f.email.trim()) return 'Enter your email address.';
        return EMAIL_RE.test(f.email.trim()) ? '' : 'This email address looks incomplete.';
      case 'password':
        if (!f.password) return 'Choose a password.';
        if (f.password.length < 8) return 'Use at least 8 characters.';
        return /[A-Za-z]/.test(f.password) && /\d/.test(f.password) ? '' : 'Include at least one letter and one number.';
      case 'confirmPassword':
        if (!f.confirmPassword) return 'Type your password again.';
        return f.confirmPassword === f.password ? '' : "Passwords don't match.";
      case 'agreed':
        return f.agreed ? '' : 'Please accept the terms to continue.';
    }
  }
  showS(k: SignupField): boolean {
    return !!this.touchedS[k] && !!this.signupError(k);
  }

  loginError(k: LoginField): string {
    if (k === 'email') {
      const v = this.loginForm.email.trim();
      if (!v) return 'Enter your email address.';
      return EMAIL_RE.test(v) ? '' : 'This email address looks incomplete.';
    }
    return this.loginForm.password ? '' : 'Enter your password.';
  }
  showL(k: LoginField): boolean {
    return !!this.touchedL[k] && !!this.loginError(k);
  }

  strength(): number {
    const s = this.signupForm.password;
    let n = 0;
    if (s.length >= 8) n++;
    if (/[A-Za-z]/.test(s) && /\d/.test(s)) n++;
    if (/[A-Z]/.test(s) && /[a-z]/.test(s)) n++;
    if (/[^A-Za-z0-9]/.test(s) || s.length >= 12) n++;
    return n;
  }

  private focus(id: string): void {
    if (this.isBrowser) document.getElementById(id)?.focus();
  }

  // ── submit ──────────────────────────────────────────────
  onLogin(): void {
    this.error.set('');
    this.touchedL = { email: true, password: true };
    if (this.loginError('email')) return this.focus('ow-li-email');
    if (this.loginError('password')) return this.focus('ow-li-pw');

    this.loading.set(true);
    this.auth.login(this.loginForm.email.trim().toLowerCase(), this.loginForm.password, this.loginForm.remember).subscribe({
      next: () => {
        this.loading.set(false);
        this.router.navigate([ADMIN_DASHBOARD_ROUTE]);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(
          err?.status === 0
            ? "Can't reach the server. Check your connection and try again."
            : err?.error?.message || 'Email or password is incorrect.'
        );
      },
    });
  }

  onSignup(): void {
    this.error.set('');
    const order: SignupField[] = ['full_name', 'phone', 'email', 'password', 'confirmPassword', 'agreed'];
    order.forEach((k) => (this.touchedS[k] = true));
    const first = order.find((k) => this.signupError(k));
    if (first) {
      const ids: Record<SignupField, string> = {
        full_name: 'ow-name', phone: 'ow-phone', email: 'ow-email',
        password: 'ow-pw', confirmPassword: 'ow-pw2', agreed: 'ow-terms',
      };
      return this.focus(ids[first]);
    }

    const f = this.signupForm;
    this.loading.set(true);
    this.auth
      .register({
        full_name: f.full_name.replace(/\s+/g, ' ').trim(),
        phone: this.digits(f.phone),
        email: f.email.trim().toLowerCase(),
        password: f.password,
      })
      .subscribe({
        next: () => {
          this.loading.set(false);
          this.router.navigate([ADMIN_DASHBOARD_ROUTE], { queryParams: { welcome: 1 } });
        },
        error: (err) => {
          this.loading.set(false);
          this.error.set(
            err?.status === 0
              ? "Can't reach the server. Check your connection and try again."
              : err?.error?.message || 'Could not create your account. Try again.'
          );
        },
      });
  }
}