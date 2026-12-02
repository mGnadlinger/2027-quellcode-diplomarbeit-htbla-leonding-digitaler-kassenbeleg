import {Component, computed, inject, signal} from '@angular/core';
import {ActivatedRoute, Router} from '@angular/router';
import {FormsModule} from '@angular/forms';
import {CurrentUserService} from '../../service/current-user-service';
import {CompanyInfo} from '../../core/temps/company-info-temp';
import {COUNTRIES, Country} from '../../core/temps/country-temp';
import {FileUpload} from '../../core/temps/file-upload';
import {UserCreatePayload} from '../../core/models/user-create-payload';

type Mode = 'signin' | 'signup';
type SignupStep = 'account' | 'company';

function createInitialCompany(): CompanyInfo {
  return {
    name: '',
    street: '',
    houseNumber: '',
    city: '',
    postalCode: '',
    country: '',
    website: '',
    email: '',
    phone: '',
    additionalInfo: ''
  };
}

// There's no password: signing in just means "an account with this name+email already exists" -
// see UserAPI.login on the backend. Signing up creates that account (plus the company info/logo
// required to render a receipt) in one step.
@Component({
  selector: 'app-login',
  imports: [FormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly currentUserService = inject(CurrentUserService);

  readonly countries: Country[] = COUNTRIES;

  // Defaults to sign-in; landing on /register (route data) starts in sign-up mode instead.
  mode = signal<Mode>(this.route.snapshot.data['mode'] === 'signup' ? 'signup' : 'signin');

  switchMode(mode: Mode): void {
    this.mode.set(mode);
    this.signupStep.set('account');
    this.submitted.set(false);
    this.error.set(null);
  }

  // ----- shared between sign-in and sign-up -----
  name = signal('');
  email = signal('');
  isSubmitting = signal(false);
  error = signal<string | null>(null);

  // Becomes true once a submit has been attempted — controls whether required-field errors are shown
  submitted = signal(false);

  readonly isSigninFormValid = computed(() => this.name().trim() !== '' && this.email().trim() !== '');

  // ----- sign-up is a two-step form: name+email first, then logo+company info -----
  signupStep = signal<SignupStep>('account');

  /** Validates name+email and, if they're filled in, advances to the company-info step. */
  goToCompanyStep(): void {
    this.submitted.set(true);

    if (!this.isSigninFormValid()) {
      return;
    }

    this.submitted.set(false);
    this.error.set(null);
    this.signupStep.set('company');
  }

  goBackToAccountStep(): void {
    this.signupStep.set('account');
    this.submitted.set(false);
    this.error.set(null);
  }

  // ----- sign-up only: company info + logo, matching the required (starred) fields on the
  // Personalisieren page, since a starter personalization is created together with the account -----
  company = signal<CompanyInfo>(createInitialCompany());
  fileUpload = signal<FileUpload | null>(null);
  fileError = signal<string | null>(null);
  isDragOver = signal(false);

  private readonly allowedImageTypes = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/svg+xml'];

  updateCompanyField<K extends keyof CompanyInfo>(field: K, value: CompanyInfo[K]): void {
    this.company.update(current => ({ ...current, [field]: value }));
  }

  readonly companyRequiredFieldsValid = computed(() => {
    const c = this.company();
    return (
      c.name.trim() !== '' &&
      c.street.trim() !== '' &&
      c.houseNumber.trim() !== '' &&
      c.city.trim() !== '' &&
      c.postalCode.trim() !== '' &&
      c.country.trim() !== ''
    );
  });

  readonly hasLogo = computed(() => !!this.fileUpload());

  // Only once name, email, logo and every required company field are filled in can the account be created
  readonly isSignupFormValid = computed(() =>
    this.isSigninFormValid() && this.companyRequiredFieldsValid() && this.hasLogo()
  );

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      this.setFile(file);
    }
    // Allows re-selecting the same file (e.g. after removing it)
    input.value = '';
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      this.setFile(file);
    }
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver.set(true);
  }

  onDragLeave(): void {
    this.isDragOver.set(false);
  }

  private setFile(file: File): void {
    if (!this.allowedImageTypes.includes(file.type)) {
      this.fileError.set('Nur Bilddateien sind erlaubt (PNG, JPG, GIF, WEBP, SVG).');
      return;
    }

    this.fileError.set(null);
    const previewUrl = URL.createObjectURL(file);
    const existing = this.fileUpload();
    if (existing) {
      URL.revokeObjectURL(existing.previewUrl);
    }
    this.fileUpload.set({ file, previewUrl });
  }

  removeFile(): void {
    const existing = this.fileUpload();
    if (existing) {
      URL.revokeObjectURL(existing.previewUrl);
    }
    this.fileUpload.set(null);
    this.fileError.set(null);
  }

  /** Reads a file as a plain base64 string (without the "data:image/...;base64," prefix). */
  private fileToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        resolve(result.split(',')[1] ?? '');
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }

  submitSignin(): void {
    this.submitted.set(true);

    if (!this.isSigninFormValid()) {
      this.error.set('Bitte Namen und E-Mail angeben.');
      return;
    }

    this.isSubmitting.set(true);
    this.error.set(null);

    this.currentUserService.login(this.name().trim(), this.email().trim()).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.router.navigateByUrl('/');
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.error.set(
          err.status === 404
            ? 'Kein Konto mit diesem Namen und dieser E-Mail gefunden.'
            : 'Anmeldung fehlgeschlagen. Bitte versuche es erneut.'
        );
      }
    });
  }

  async submitSignup(): Promise<void> {
    this.submitted.set(true);

    if (!this.isSignupFormValid()) {
      this.error.set(
        'Bitte fülle alle Pflichtfelder aus (Name, E-Mail, Logo, Name der Firma, Straße, Hausnummer, Stadt, Postleitzahl und Land).'
      );
      return;
    }

    this.isSubmitting.set(true);
    this.error.set(null);

    try {
      const logoBase64 = await this.fileToBase64(this.fileUpload()!.file!);
      const c = this.company();

      const payload: UserCreatePayload = {
        name: this.name().trim(),
        email: this.email().trim(),
        accentColor: '#ff701a',
        company: {
          logo: logoBase64,
          name: c.name,
          street: c.street,
          houseNumber: c.houseNumber,
          city: c.city,
          postalCode: c.postalCode,
          country: c.country,
          website: c.website,
          email: c.email,
          phone: c.phone,
          additionalText: c.additionalInfo,
          taxNumber: '',
          vatId: ''
        }
      };

      this.currentUserService.register(payload).subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.router.navigateByUrl('/');
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.error.set(
            err.status === 409
              ? 'Für diese E-Mail-Adresse existiert bereits ein Konto.'
              : 'Registrierung fehlgeschlagen. Bitte versuche es erneut.'
          );
        }
      });
    } catch (err) {
      console.error('Fehler beim Verarbeiten des Logos:', err);
      this.error.set('Das Logo konnte nicht verarbeitet werden.');
      this.isSubmitting.set(false);
    }
  }
}
