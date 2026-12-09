// features/auth/forgot/forgot-password.ts — ask for a reset link by email
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { apiMessage, emailError } from '../../../core/utils/auth-validators';
import { AuthShell } from '../auth-shell';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [FormsModule, RouterLink, AuthShell],
  styleUrl: '../auth-form.css',
  template: `
    <app-auth-shell heading="Reset your password"
      [sub]="sent() ? '' : 'Enter the email you signed up with. We\\'ll send you a link to choose a new password.'">
      @if (sent()) {
        <div class="form">
          <div class="alert good" role="status">{{ sent() }}</div>
          <p class="hint">Can't find it? Check your spam folder, or wait a minute and send it again.</p>
          @if (devLink()) {
            <div class="alert bad">
              Email isn't set up on this server yet, so here's the link for testing:<br />
              <a [href]="devLink()">{{ devLink() }}</a>
            </div>
          }
          <button type="button" class="primary" [disabled]="busy()" (click)="submit()">{{ busy() ? 'Sending…' : 'Send the link again' }}</button>
        </div>
      } @else {
        <form class="form" (ngSubmit)="submit()" novalidate>
          @if (error()) { <div class="alert bad" role="alert">{{ error() }}</div> }
          <div class="field">
            <label for="fp-email">Email</label>
            <input id="fp-email" name="email" type="email" class="input" [(ngModel)]="email" (blur)="touched = true"
                   [class.invalid]="touched && !!err()" autocomplete="email" placeholder="you@email.com" />
            @if (touched && err()) { <span class="err">{{ err() }}</span> }
          </div>
          <button type="submit" class="primary" [disabled]="busy()">{{ busy() ? 'Sending…' : 'Send reset link' }}</button>
        </form>
      }
      <p class="foot">Remembered it? <a routerLink="/login">Back to log in</a></p>
    </app-auth-shell>
  `,
})
export class ForgotPassword {
  private auth = inject(AuthService);
  private route = inject(ActivatedRoute);

  email = this.route.snapshot.queryParamMap.get('email') || '';
  touched = false;
  busy = signal(false);
  error = signal('');
  sent = signal('');
  devLink = signal('');

  err = () => emailError(this.email);

  submit(): void {
    this.touched = true;
    this.error.set('');
    if (this.err()) return;
    this.busy.set(true);
    this.auth.forgotPassword(this.email.trim().toLowerCase()).subscribe({
      next: (res) => {
        this.busy.set(false);
        this.sent.set(res.message || 'Check your email for the reset link.');
        this.devLink.set(res.dev_reset_url || '');
      },
      error: (e) => {
        this.busy.set(false);
        const msg = apiMessage(e, "We couldn't send the email. Please try again.");
        if (this.sent()) this.sent.set(msg);
        else this.error.set(msg);
      },
    });
  }
}
