import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { of, throwError } from 'rxjs';

import { Login } from './login';
import { CurrentUserService } from '../../service/current-user-service';

function makeFile(name = 'logo.png', type = 'image/png'): File {
  return new File(['file-content'], name, { type });
}

function fileSelectedEvent(file: File): Event {
  return { target: { files: [file], value: '' } } as unknown as Event;
}

function dropEvent(file: File): DragEvent {
  return {
    preventDefault: vi.fn(),
    dataTransfer: { files: [file] },
  } as unknown as DragEvent;
}

function dragEvent(): DragEvent {
  return { preventDefault: vi.fn() } as unknown as DragEvent;
}

describe('Login', () => {
  let component: Login;
  let fixture: ComponentFixture<Login>;
  let currentUserService: { login: ReturnType<typeof vi.fn>; register: ReturnType<typeof vi.fn> };
  let router: { navigateByUrl: ReturnType<typeof vi.fn> };

  function createComponent(routeData: Record<string, unknown> = {}): void {
    currentUserService = { login: vi.fn(), register: vi.fn() };
    router = { navigateByUrl: vi.fn() };

    TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        { provide: CurrentUserService, useValue: currentUserService },
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: { snapshot: { data: routeData } } },
      ],
    });

    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;
  }

  beforeEach(() => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-url');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('defaults to sign-in mode', () => {
    createComponent();
    expect(component.mode()).toBe('signin');
  });

  it('starts in sign-up mode when the route data requests it (the /register path)', () => {
    createComponent({ mode: 'signup' });
    expect(component.mode()).toBe('signup');
  });

  it('switchMode() toggles the mode, resets the sign-up step and clears any previous error/submitted state', () => {
    createComponent();
    component.error.set('some error');
    component.submitted.set(true);
    component.signupStep.set('company');

    component.switchMode('signup');

    expect(component.mode()).toBe('signup');
    expect(component.signupStep()).toBe('account');
    expect(component.error()).toBeNull();
    expect(component.submitted()).toBe(false);
  });

  describe('sign-up step navigation', () => {
    it('starts on the account step', () => {
      createComponent({ mode: 'signup' });
      expect(component.signupStep()).toBe('account');
    });

    it('goToCompanyStep() does not advance and flags the form as submitted when name/email are missing', () => {
      createComponent({ mode: 'signup' });

      component.goToCompanyStep();

      expect(component.signupStep()).toBe('account');
      expect(component.submitted()).toBe(true);
    });

    it('goToCompanyStep() advances to the company step once name and email are filled in', () => {
      createComponent({ mode: 'signup' });
      component.name.set('Max Mustermann');
      component.email.set('max@example.com');
      component.error.set('stale error');

      component.goToCompanyStep();

      expect(component.signupStep()).toBe('company');
      expect(component.submitted()).toBe(false);
      expect(component.error()).toBeNull();
    });

    it('goBackToAccountStep() returns to the account step and clears error/submitted state', () => {
      createComponent({ mode: 'signup' });
      component.signupStep.set('company');
      component.submitted.set(true);
      component.error.set('some error');

      component.goBackToAccountStep();

      expect(component.signupStep()).toBe('account');
      expect(component.submitted()).toBe(false);
      expect(component.error()).toBeNull();
    });
  });

  describe('file uploads', () => {
    it('accepts an allowed image type via the file input', () => {
      createComponent({ mode: 'signup' });
      const file = makeFile('logo.png', 'image/png');

      component.onFileSelected(fileSelectedEvent(file));

      expect(component.fileError()).toBeNull();
      expect(component.fileUpload()).toEqual({ file, previewUrl: 'blob:mock-url' });
      expect(component.hasLogo()).toBe(true);
    });

    it('rejects a disallowed file type and does not store it', () => {
      createComponent({ mode: 'signup' });
      const file = makeFile('document.pdf', 'application/pdf');

      component.onFileSelected(fileSelectedEvent(file));

      expect(component.fileError()).toContain('Nur Bilddateien sind erlaubt');
      expect(component.fileUpload()).toBeNull();
      expect(component.hasLogo()).toBe(false);
    });

    it('accepts a dropped file and resets the drag-over state', () => {
      createComponent({ mode: 'signup' });
      const file = makeFile();
      component.onDragOver(dragEvent());
      expect(component.isDragOver()).toBe(true);

      component.onDrop(dropEvent(file));

      expect(component.isDragOver()).toBe(false);
      expect(component.fileUpload()).toBeTruthy();
      expect(component.hasLogo()).toBe(true);
    });

    it('onDragOver() sets the drag-over state', () => {
      createComponent({ mode: 'signup' });
      component.onDragOver(dragEvent());
      expect(component.isDragOver()).toBe(true);
    });

    it('onDragLeave() clears the drag-over state', () => {
      createComponent({ mode: 'signup' });
      component.onDragOver(dragEvent());
      component.onDragLeave();
      expect(component.isDragOver()).toBe(false);
    });

    it('removeFile() clears both the upload and any previous error', () => {
      createComponent({ mode: 'signup' });
      component.onFileSelected(fileSelectedEvent(makeFile()));
      expect(component.hasLogo()).toBe(true);

      component.removeFile();

      expect(component.fileUpload()).toBeNull();
      expect(component.fileError()).toBeNull();
      expect(component.hasLogo()).toBe(false);
    });

    it('replacing a file revokes the previous preview URL', () => {
      createComponent({ mode: 'signup' });
      const revokeSpy = vi.spyOn(URL, 'revokeObjectURL');
      component.onFileSelected(fileSelectedEvent(makeFile('first.png')));
      component.onFileSelected(fileSelectedEvent(makeFile('second.png')));

      expect(revokeSpy).toHaveBeenCalledWith('blob:mock-url');
    });
  });

  describe('submitSignin()', () => {
    it('shows an error and does not call the API when name or email is missing', () => {
      createComponent();
      component.email.set('max@example.com');

      component.submitSignin();

      expect(component.submitted()).toBe(true);
      expect(component.error()).toBe('Bitte Namen und E-Mail angeben.');
      expect(currentUserService.login).not.toHaveBeenCalled();
    });

    it('signs in and navigates home when the account is found', () => {
      createComponent();
      component.name.set('Max Mustermann');
      component.email.set('max@example.com');
      currentUserService.login.mockReturnValue(of({ id: 1, name: 'Max Mustermann', email: 'max@example.com' }));

      component.submitSignin();

      expect(currentUserService.login).toHaveBeenCalledWith('Max Mustermann', 'max@example.com');
      expect(router.navigateByUrl).toHaveBeenCalledWith('/');
      expect(component.isSubmitting()).toBe(false);
    });

    it('shows a not-found error when no account matches', () => {
      createComponent();
      component.name.set('Max Mustermann');
      component.email.set('max@example.com');
      currentUserService.login.mockReturnValue(throwError(() => ({ status: 404 })));

      component.submitSignin();

      expect(component.error()).toBe('Kein Konto mit diesem Namen und dieser E-Mail gefunden.');
      expect(router.navigateByUrl).not.toHaveBeenCalled();
    });
  });

  describe('submitSignup()', () => {
    function fillValidForm(): void {
      component.name.set('Max Mustermann');
      component.email.set('max@example.com');
      component.updateCompanyField('name', 'Muster GmbH');
      component.updateCompanyField('street', 'Musterstraße');
      component.updateCompanyField('houseNumber', '12A');
      component.updateCompanyField('city', 'Steyr');
      component.updateCompanyField('postalCode', '4400');
      component.updateCompanyField('country', 'AUT');
      component.onFileSelected(fileSelectedEvent(makeFile()));
      // fileToBase64() is private and relies on FileReader, which isn't reliable in jsdom —
      // stub it so submitSignup() tests can focus on the payload shape instead.
      vi.spyOn(component as any, 'fileToBase64').mockResolvedValue('base64-data');
    }

    it('shows an error and does not call the API when required fields are missing', async () => {
      createComponent();

      await component.submitSignup();

      expect(component.submitted()).toBe(true);
      expect(component.error()).toContain('Pflichtfelder');
      expect(currentUserService.register).not.toHaveBeenCalled();
    });

    it('builds the payload and calls the API when the form is valid', async () => {
      createComponent();
      fillValidForm();
      currentUserService.register.mockReturnValue(of({ id: 2, name: 'Max Mustermann', email: 'max@example.com' }));

      await component.submitSignup();

      expect(currentUserService.register).toHaveBeenCalledWith({
        name: 'Max Mustermann',
        email: 'max@example.com',
        accentColor: '#ff701a',
        company: {
          logo: 'base64-data',
          name: 'Muster GmbH',
          street: 'Musterstraße',
          houseNumber: '12A',
          city: 'Steyr',
          postalCode: '4400',
          country: 'AUT',
          website: '',
          email: '',
          phone: '',
          additionalText: '',
          taxNumber: '',
          vatId: '',
        },
      });
      expect(router.navigateByUrl).toHaveBeenCalledWith('/');
    });

    it('shows a duplicate-email error when the backend rejects it', async () => {
      createComponent();
      fillValidForm();
      currentUserService.register.mockReturnValue(throwError(() => ({ status: 409 })));

      await component.submitSignup();

      expect(component.error()).toBe('Für diese E-Mail-Adresse existiert bereits ein Konto.');
      expect(router.navigateByUrl).not.toHaveBeenCalled();
    });
  });
});
