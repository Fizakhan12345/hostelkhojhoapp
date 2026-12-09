// features/auth/auth-shell.ts
// The frame shared by Login, Sign up, Forgot password and Reset password:
// a brand panel on the left (desktop) and the form on the right.
import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-auth-shell',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="shell">
      <aside class="brand" aria-hidden="true">
        <a routerLink="/home" class="brand-logo">Hostel<span>Khojo</span></a>
        <div class="brand-body">
          <p class="brand-line">Find a room you'd actually want to come home to.</p>
          <ul class="brand-facts">
            <li><b>Verified listings</b><span>Real photos, checked by our team</span></li>
            <li><b>Talk to owners directly</b><span>No middlemen on your enquiry</span></li>
            <li><b>Zero brokerage</b><span>You pay rent, nothing extra</span></li>
          </ul>
        </div>
        <svg class="brand-art" viewBox="0 0 400 220" fill="none">
          <path d="M0 220V140l40-30 40 30v80M80 220V90l60-45 60 45v130M200 220V120l50-38 50 38v100M300 220V150l50-35 50 35v70"
                stroke="rgba(255,255,255,.18)" stroke-width="2"/>
          <rect x="125" y="110" width="14" height="18" rx="2" fill="#FF7A00"/>
          <rect x="155" y="110" width="14" height="18" rx="2" fill="rgba(255,255,255,.25)"/>
          <rect x="125" y="145" width="14" height="18" rx="2" fill="rgba(255,255,255,.25)"/>
          <rect x="155" y="145" width="14" height="18" rx="2" fill="#FF7A00" fill-opacity=".7"/>
          <rect x="235" y="140" width="12" height="16" rx="2" fill="rgba(255,255,255,.25)"/>
          <rect x="258" y="140" width="12" height="16" rx="2" fill="#FF7A00" fill-opacity=".85"/>
        </svg>
      </aside>

      <div class="panel">
        <div class="card">
          <h1>{{ heading }}</h1>
          @if (sub) { <p class="sub">{{ sub }}</p> }
          <ng-content />
        </div>
      </div>
    </section>
  `,
  styles: [`
    :host { display: block; }
    .shell { min-height: 100vh; padding-top: 68px; box-sizing: border-box; display: grid; grid-template-columns: minmax(320px, 440px) 1fr; background: #F5F6FB; }
    .brand { position: relative; overflow: hidden; background: #1B1F5E; color: #fff; padding: 2.5rem 2.5rem 0;
      display: flex; flex-direction: column; }
    .brand-logo { font-weight: 800; font-size: 1.35rem; color: inherit; text-decoration: none; letter-spacing: -.01em; }
    .brand-logo span { color: #FF7A00; }
    .brand-body { margin-top: auto; margin-bottom: 2rem; }
    .brand-line { font-size: 1.7rem; line-height: 1.25; font-weight: 700; margin: 0 0 1.75rem; letter-spacing: -.015em; max-width: 18ch; }
    .brand-facts { list-style: none; margin: 0; padding: 0; display: grid; gap: 1rem; }
    .brand-facts li { padding-left: 1rem; border-left: 3px solid #FF7A00; }
    .brand-facts b { display: block; font-size: .98rem; }
    .brand-facts span { display: block; font-size: .85rem; color: rgba(255,255,255,.7); margin-top: .15rem; }
    .brand-art { width: 100%; height: auto; display: block; margin-top: auto; }

    .panel { display: flex; align-items: flex-start; justify-content: center; padding: 3rem 1.25rem 4rem; }
    .card { width: 100%; max-width: 440px; background: #fff; border: 1px solid #E4E6F2; border-radius: 20px;
      padding: 2.25rem 2rem; box-shadow: 0 12px 32px -18px rgba(27,31,94,.25); }
    h1 { margin: 0 0 1.5rem; font-size: 1.6rem; color: #1B1F5E; letter-spacing: -.015em; }
    .sub { margin: -1.1rem 0 1.75rem; color: #5B6080; font-size: .95rem; line-height: 1.5; }

    @media (max-width: 860px) {
      .shell { grid-template-columns: 1fr; }
      .brand { display: none; }
      .panel { padding: 1.5rem 1rem 3rem; }
      .card { padding: 1.75rem 1.25rem; border-radius: 16px; }
    }
  `],
})
export class AuthShell {
  @Input() heading = '';
  @Input() sub = '';
}
