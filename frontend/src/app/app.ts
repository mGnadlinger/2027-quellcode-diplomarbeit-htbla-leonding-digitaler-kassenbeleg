import {Component, ElementRef, HostListener, inject, OnInit, signal, ViewChild} from '@angular/core';
import {NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet} from '@angular/router';
import {filter} from 'rxjs';
import {CurrentUserService} from './service/current-user-service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit {
  private readonly router = inject(Router);
  private readonly currentUserService = inject(CurrentUserService);

  protected readonly title = signal('frontend');

  // Controls whether the top navigation bar is shown for the current route
  isNavVisible = true;

  // Whether the profile dropdown (opened via the profile icon in the navbar) is currently open
  profileMenuOpen = signal(false);

  // The signed-in user (name + email); null when nobody is signed in
  readonly currentUser = this.currentUserService.currentUser;

  @ViewChild('profileMenuWrapper') private profileMenuWrapperRef?: ElementRef<HTMLElement>;

  ngOnInit(): void {
    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => {
        // The invoice view is a standalone receipt page (e.g. opened via a shared link/QR code),
        // so the app navigation is hidden there and shown on every other route.
        this.isNavVisible = !event.url.startsWith('/invoice/');
      });
  }

  toggleProfileMenu(): void {
    this.profileMenuOpen.update(open => !open);
  }

  // Closes the dropdown on any click outside of the profile icon/popover
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.profileMenuOpen()) {
      return;
    }
    const wrapper = this.profileMenuWrapperRef?.nativeElement;
    if (wrapper && !wrapper.contains(event.target as Node)) {
      this.profileMenuOpen.set(false);
    }
  }

  logout(): void {
    this.currentUserService.logout();
    this.profileMenuOpen.set(false);
    this.router.navigateByUrl('/');
  }
}
