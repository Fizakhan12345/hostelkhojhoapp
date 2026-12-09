// footer.component.ts
import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environment.prod';


/** One area row from the database (areas table) */
interface FooterArea { id: number; name: string; slug: string; count: number; }
/** One city from the database (cities table) with its areas */
interface FooterCity { id: number; name: string; slug: string; count: number; areas: FooterArea[]; }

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
   * Cities and their areas, read from your database (cities + areas tables)
   * through GET /api/home/locations. Nothing is hard-coded: add, rename or hide
   * areas in Super admin > Areas and the footer follows.
   */
  cities = signal<FooterCity[]>([]);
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

  // These open the search page already filtered (the old /properties/boys-hostel
  // style links opened an empty listing page).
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
    // Runs during server rendering too, so the area links are in the HTML Google reads.
    this.http.get<{ cities: FooterCity[] }>(`${environment.apiUrl}/home/locations`).subscribe({
      next: (res) => {
        const list = (res?.cities || [])
          .filter((c) => !!c.slug)
          .map((c) => ({ ...c, areas: c.areas || [] }))
          .sort((a, b) => (b.count || 0) - (a.count || 0) || a.name.localeCompare(b.name));
        this.cities.set(list);
      },
      error: (err) => {
        // the section stays hidden; this tells you why in the browser console
        console.warn('Footer: could not load cities/areas from /api/home/locations', err?.status || err);
        this.cities.set([]);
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