import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';

import { Startpage } from './startpage';
import { CurrentUserService } from '../../service/current-user-service';
import { UserSummaryDto } from '../../core/models/user-summary-dto';

describe('Startpage', () => {
  let component: Startpage;
  let fixture: ComponentFixture<Startpage>;
  let currentUserSignal: ReturnType<typeof signal<UserSummaryDto | null>>;

  function createComponent(): void {
    currentUserSignal = signal<UserSummaryDto | null>(null);

    TestBed.configureTestingModule({
      imports: [Startpage],
      providers: [
        provideRouter([]),
        { provide: CurrentUserService, useValue: { currentUser: currentUserSignal } },
      ],
    });

    fixture = TestBed.createComponent(Startpage);
    component = fixture.componentInstance;
  }

  beforeEach(() => {
    createComponent();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('renders its template', () => {
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('p')).toBeTruthy();
  });

  it('sends the CTAs to /login while signed out', () => {
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const links = Array.from(compiled.querySelectorAll('a')).map(a => a.getAttribute('href'));

    expect(links).toContain('/login');
    expect(links).not.toContain('/customize');
    expect(links).not.toContain('/invoice-overview');
  });

  it('sends the CTAs to the personalization and invoice-overview routes once signed in', () => {
    currentUserSignal.set({ id: 1, name: 'Max Mustermann', email: 'max@example.com' });
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const links = Array.from(compiled.querySelectorAll('a')).map(a => a.getAttribute('href'));

    expect(links).toContain('/customize');
    expect(links).toContain('/invoice-overview');
  });

  it('offers sign-in and sign-up buttons below "So funktioniert\'s"', () => {
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const links = Array.from(compiled.querySelectorAll('.steps-actions a')).map(a => a.getAttribute('href'));

    expect(links).toContain('/login');
    expect(links).toContain('/register');
  });

  it('hides the sign-in/sign-up buttons once signed in', () => {
    currentUserSignal.set({ id: 1, name: 'Max Mustermann', email: 'max@example.com' });
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('.steps-actions')).toBeFalsy();
  });
});
