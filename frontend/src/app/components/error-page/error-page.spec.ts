import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { ErrorPage } from './error-page';

describe('ErrorPage', () => {
  let component: ErrorPage;
  let fixture: ComponentFixture<ErrorPage>;
  let router: { navigate: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    router = { navigate: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [ErrorPage],
      providers: [{ provide: Router, useValue: router }],
    }).compileComponents();

    fixture = TestBed.createComponent(ErrorPage);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('renders the "back to start page" call to action', () => {
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector('button.not-found__cta') as HTMLButtonElement;
    expect(button).toBeTruthy();
  });

  it('navigates to the start page when goHome() is called', () => {
    component.goHome();
    expect(router.navigate).toHaveBeenCalledWith(['/']);
  });

  it('navigates to the start page when the CTA button is clicked', () => {
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector('button.not-found__cta') as HTMLButtonElement;
    button.click();
    expect(router.navigate).toHaveBeenCalledWith(['/']);
  });
});
