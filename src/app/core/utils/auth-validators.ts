// core/utils/auth-validators.ts
// The same rules the server uses (routes/auth.user.js), so people see the
// problem before they press the button.

export const NAME_RE = /^[A-Za-zऀ-ॿ][A-Za-zऀ-ॿ .'-]{1,79}$/;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function cleanPhone(v: string): string {
  let d = String(v || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return d;
}

export function nameError(v: string): string {
  const s = String(v || '').replace(/\s+/g, ' ').trim();
  if (!s) return 'Enter your full name.';
  if (s.length < 2) return 'Name is too short.';
  if (!NAME_RE.test(s)) return 'Use letters and spaces only.';
  return '';
}

export function emailError(v: string): string {
  const s = String(v || '').trim();
  if (!s) return 'Enter your email address.';
  if (!EMAIL_RE.test(s)) return 'This email address looks incomplete.';
  return '';
}

export function phoneError(v: string): string {
  if (!String(v || '').trim()) return 'Enter your mobile number.';
  const d = cleanPhone(v);
  if (d.length !== 10) return 'Mobile number must be 10 digits.';
  if (!/^[6-9]/.test(d)) return 'Indian mobile numbers start with 6, 7, 8 or 9.';
  return '';
}

export function passwordError(v: string): string {
  const s = String(v || '');
  if (!s) return 'Enter a password.';
  if (s.length < 8) return 'Use at least 8 characters.';
  if (s.length > 72) return 'Use 72 characters or fewer.';
  if (!/[A-Za-z]/.test(s) || !/\d/.test(s)) return 'Include at least one letter and one number.';
  return '';
}

/** Email or 10-digit mobile, for the login box. */
export function identifierError(v: string): string {
  const s = String(v || '').trim();
  if (!s) return 'Enter your email or mobile number.';
  if (s.includes('@')) return emailError(s);
  const d = cleanPhone(s);
  if (/^\+?[\d\s-]+$/.test(s) && d.length === 10) return '';
  return 'Enter a valid email or 10-digit mobile number.';
}

/** 0–4, for the strength bar under the password. */
export function passwordScore(v: string): number {
  const s = String(v || '');
  if (!s) return 0;
  let n = 0;
  if (s.length >= 8) n++;
  if (/[A-Za-z]/.test(s) && /\d/.test(s)) n++;
  if (/[A-Z]/.test(s) && /[a-z]/.test(s)) n++;
  if (/[^A-Za-z0-9]/.test(s) || s.length >= 12) n++;
  return n;
}

/** Turns an HttpErrorResponse into a sentence for the person. */
export function apiMessage(err: any, fallback = 'Something went wrong. Please try again.'): string {
  if (!err) return fallback;
  if (err.status === 0) return "Can't reach the server. Check your internet connection and try again.";
  return err.error?.message || fallback;
}
