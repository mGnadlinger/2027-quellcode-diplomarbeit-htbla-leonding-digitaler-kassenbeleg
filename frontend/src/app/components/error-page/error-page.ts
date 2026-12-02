import {Component, inject} from '@angular/core';
import {Router} from '@angular/router';

@Component({
  selector: 'app-error-page',
  imports: [],
  templateUrl: './error-page.html',
  styleUrl: './error-page.css',
})
/** Generic 404 / fallback page shown for unknown or invalid routes. */
export class ErrorPage {
  private router = inject(Router);

  /** Navigates back to the start page. */
  goHome(): void {
    this.router.navigate(['/']);
  }
}
