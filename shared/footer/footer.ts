// footer.component.ts
import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../BelapurHostel/src/environment.prod';

/** An area that has at least one live listing */
interface FooterArea { id: number; name: string; slug: string; count: number; }
/** A city that has at least one live listing, with its areas and gender counts */
interface FooterCity {
  id: number; name: string; slug: string; count: number;
  areas: FooterArea[];
  girls: number; boys: number; coliving: number;
}
/** A property type that has at least one live listing */
interface FooterType { value: string; label: string; count: number; }

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './footer.html',
  styleUrls: ['./footer.css']
})
export class Footer implements OnInit {
  private http = inject(HttpClient);

  newsletterEmail = '';
  // signals, so the zoneless app updates the button after the timer
  subscribed = signal(false);
  currentYear = new Date().getFullYear();

  /**
   * "Explore PGs across India" — read from the database through
   * GET /api/home/footer-links. Only cities, areas, types and genders that have
   * live listings are returned, so every link opens a page with results.
   */
  cities = signal<FooterCity[]>([]);
  types = signal<FooterType[]>([]);
  /** how many cities are open; "Load More Cities" opens 3 more */
  visibleCities = signal(4);

  quickLinks = [
    { name: 'Home',          route: '/' },
    { name: 'Our Services',  route: '/services' },
    { name: 'Properties',    route: '/properties' },
    { name: 'About Us',      route: '/about' },
    { name: 'Contact Us',    route: '/contact' },
    { name: 'Register',      route: '/register' },
  ];

  // (Not shown any more — the "PG by Type" row now comes from the database.)
  propertyTypes = [
    { name: 'Boys Hostel',       route: '/find-hostel', qp: { type: 'hostel', gender: 'male' } },
    { name: 'Girls Hostel',      route: '/find-hostel', qp: { type: 'hostel', gender: 'female' } },
    { name: 'Co-ed Hostel',      route: '/find-hostel', qp: { gender: 'both' } },
    { name: 'PG Accommodation',  route: '/find-hostel', qp: { type: 'pg' } },
    { name: 'Co-living Spaces',  route: '/find-hostel', qp: { type: 'coliving' } },
    { name: 'Studio Apartments', route: '/find-hostel', qp: { type: 'apartment' } },
  ];

  policies = [
    { name: 'Privacy Policy',    route: '/privacy' },
    { name: 'Terms of Service',  route: '/terms' },
    { name: 'Refund Policy',     route: '/refund' },
    { name: 'Cookie Policy',     route: '/cookies' },
    { name: 'Safety Guidelines', route: '/safety' },
  ];

  support = [
    { name: 'Help Centre',       route: '/help' },
    { name: 'FAQs',              route: '/faq' },
    { name: 'Report an Issue',   route: '/report' },
    { name: 'Careers',           route: '/careers' },
    { name: 'Blog',              route: '/blog' },
  ];

  trustBadges = [
    { icon: '✓',  strong: '100% Verified',  label: 'Properties' },
    { icon: '🔒', strong: 'Secure',          label: 'Payments' },
    { icon: '💰', strong: 'Zero',            label: 'Brokerage' },
    { icon: '⭐', strong: '10,000+',         label: 'Happy Tenants' },
    { icon: '🏅', strong: 'ISO Certified',   label: 'Platform' },
    { icon: '📞', strong: '24×7',            label: 'Support' },
  ];

  ngOnInit(): void {
    // Runs during server rendering too, so the links are in the HTML Google reads.
    this.http
      .get<{ types: FooterType[]; cities: FooterCity[] }>(`${environment.apiUrl}/home/footer-links`)
      .subscribe({
        next: (res) => {
          this.types.set((res?.types || []).filter((t) => t.value && t.count > 0));
          this.cities.set(
            (res?.cities || [])
              .filter((c) => c.slug && c.count > 0)
              .map((c) => ({ ...c, areas: (c.areas || []).filter((a) => a.slug && a.count > 0) }))
          );
        },
        error: (err) => {
          // section stays hidden; this tells you why in the browser console
          console.warn('Footer: could not load /api/home/footer-links', err?.status || err);
          this.cities.set([]);
          this.types.set([]);
        },
      });
  }

  loadMoreCities(): void {
    this.visibleCities.update((n) => n + 3);
  }

  areaLink(a: FooterArea, c: FooterCity): string {
    return `/pg-in-${a.slug}-${c.slug}`;
  }

  subscribeNewsletter(): void {
    if (this.newsletterEmail && !this.subscribed()) {
      console.log('Newsletter subscription:', this.newsletterEmail);
      this.subscribed.set(true);
      // Reset after 5 seconds for demo
      setTimeout(() => {
        this.subscribed.set(false);
        this.newsletterEmail = '';
      }, 5000);
    }
  }

  scrollToTop(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}