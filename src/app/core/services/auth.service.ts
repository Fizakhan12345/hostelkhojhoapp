import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Observable, of, tap, map, catchError, shareReplay } from 'rxjs';
import { environment } from '../../../environment';

const TOKEN_KEY = 'hk_token';
const USER_KEY = 'hk_user';

export interface HkUser {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  gender?: string | null;
  profile_pic?: string | null;
  is_verified: number;
  auth_provider?: string;
  created_at?: string;
}

export interface AuthResponse {
  success: boolean;
  message?: string;
  token?: string;
  user?: HkUser;
  /** Which form field the message is about (from the server). */
  field?: string;
  /** Google sign-in: the person is new and must add a mobile number. */
  needs_phone?: boolean;
  profile?: { full_name: string; email: string; picture?: string | null };
  /** Forgot password on your laptop when email isn't set up. */
  dev_reset_url?: string;
}

export interface AuthConfig {
  google_client_id: string | null;
  email_reset: boolean;
}

interface ProfilePictureResponse {
  success: boolean;
  message?: string;
  profile_pic?: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  /** true in the browser, false while the server renders the page */
  readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private base = environment.apiUrl;

  currentUser = signal<HkUser | null>(this.loadStoredUser());

  // ── Storage (safe during server rendering, where localStorage doesn't exist) ──
  private read(key: string): string | null {
    if (!this.isBrowser) return null;
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  private write(key: string, value: string | null): void {
    if (!this.isBrowser) return;
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      /* storage blocked (private mode) – keep going */
    }
  }

  private loadStoredUser(): HkUser | null {
    const raw = this.read(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as HkUser;
    } catch {
      return null;
    }
  }

  isLoggedIn(): boolean {
    return !!this.getToken();
  }

  getToken(): string | null {
    return this.read(TOKEN_KEY);
  }

  private persistSession(token: string, user: HkUser): void {
    this.write(TOKEN_KEY, token);
    this.write(USER_KEY, JSON.stringify(user));
    this.currentUser.set(user);
  }

  private saveUser(user: HkUser): void {
    this.write(USER_KEY, JSON.stringify(user));
    this.currentUser.set(user);
  }

  private keepSession = tap((res: AuthResponse) => {
    if (res?.token && res?.user) this.persistSession(res.token, res.user);
  });

  logout(): void {
    this.write(TOKEN_KEY, null);
    this.write(USER_KEY, null);
    this.currentUser.set(null);
  }

  // ── Sign up / log in ──────────────────────────────────────
  register(payload: { full_name: string; email: string; phone: string; password: string; gender?: string }): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.base}/auth/register`, payload).pipe(this.keepSession);
  }

  /**
   * `email` can be an email address or a 10-digit mobile number.
   * Works both ways: login({ email, password }) or login(email, password).
   */
  login(payload: { email: string; password: string } | string, password?: string): Observable<AuthResponse> {
    const body = typeof payload === 'string' ? { email: payload, password: password || '' } : payload;
    return this.http.post<AuthResponse>(`${this.base}/auth/login`, body).pipe(this.keepSession);
  }

  // ── Google ────────────────────────────────────────────────
  private config$?: Observable<AuthConfig>;
  /** Asks the server whether Google sign-in is switched on (cached). */
  config(): Observable<AuthConfig> {
    if (!this.config$) {
      this.config$ = this.http.get<AuthConfig & { success: boolean }>(`${this.base}/auth/config`).pipe(
        map((r) => ({ google_client_id: r.google_client_id || null, email_reset: !!r.email_reset })),
        catchError(() => of({ google_client_id: null, email_reset: false })),
        shareReplay(1)
      );
    }
    return this.config$;
  }

  googleLogin(payload: { credential: string; phone?: string; full_name?: string }): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.base}/auth/google`, payload).pipe(this.keepSession);
  }

  // ── Forgot password ───────────────────────────────────────
  forgotPassword(email: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.base}/auth/forgot-password`, { email });
  }

  checkResetToken(token: string): Observable<{ success: boolean; valid: boolean; email?: string | null }> {
    return this.http.get<{ success: boolean; valid: boolean; email?: string | null }>(
      `${this.base}/auth/reset-password/check`,
      { params: { token } }
    );
  }

  resetPassword(token: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.base}/auth/reset-password`, { token, password }).pipe(this.keepSession);
  }

  // ── Profile (unchanged) ───────────────────────────────────
  fetchMe(): Observable<AuthResponse> {
    return this.http.get<AuthResponse>(`${this.base}/auth/me`, { headers: this.authHeader() }).pipe(
      tap((res) => {
        if (res?.user) this.saveUser(res.user);
      })
    );
  }

  updateProfile(payload: { full_name?: string; phone?: string; gender?: string }): Observable<AuthResponse> {
    return this.http.put<AuthResponse>(`${this.base}/auth/profile`, payload, { headers: this.authHeader() }).pipe(
      tap((res) => {
        if (res?.user) this.saveUser(res.user);
      })
    );
  }

  uploadProfilePicture(file: File): Observable<ProfilePictureResponse> {
    const formData = new FormData();
    formData.append('profile_pic', file);
    return this.http
      .post<ProfilePictureResponse>(`${this.base}/auth/profile/picture`, formData, { headers: this.authHeader() })
      .pipe(
        tap((res) => {
          const u = this.currentUser();
          if (res?.profile_pic && u) this.saveUser({ ...u, profile_pic: res.profile_pic });
        })
      );
  }

  changePassword(payload: { current_password: string; new_password: string }): Observable<AuthResponse> {
    return this.http.put<AuthResponse>(`${this.base}/auth/password`, payload, { headers: this.authHeader() });
  }

  deactivateAccount(password: string): Observable<AuthResponse> {
    return this.http
      .delete<AuthResponse>(`${this.base}/auth/account`, { headers: this.authHeader(), body: { password } })
      .pipe(tap(() => this.logout()));
  }

  authHeader(): HttpHeaders {
    const token = this.getToken();
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }
}
