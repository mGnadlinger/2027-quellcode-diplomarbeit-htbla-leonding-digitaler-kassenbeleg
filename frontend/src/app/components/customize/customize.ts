import { Component, inject, signal, computed, ViewChild, ElementRef, effect, afterNextRender, Injector, HostListener } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {firstValueFrom} from 'rxjs';
import {ApiService} from '../../service/api-service';
import {CurrentUserService} from '../../service/current-user-service';
import {NgClass, NgTemplateOutlet} from '@angular/common';
import {PersonalizationCreatePayload, CustomElementCreatePayload, CompanyCreatePayload} from '../../core/models/personalization-create-payload';
import {PersonalizationOverviewDto} from '../../core/models/personalization-overview-dto';
import {PersonalizationDto} from '../../core/models/personalization-dto';
import {CompanyAddressDto} from '../../core/models/company-address-dto';
import {COUNTRIES, Country} from '../../core/temps/country-temp';
import {CompanyInfo} from '../../core/temps/company-info-temp';
import {Alignment, CustomElement, ElementSize} from '../../core/temps/custom-element-temp';
import {ElementType} from '../../core/models/custom-element-dto';
import {FileUpload} from '../../core/temps/file-upload';

type CardKey = 'logo' | 'companyInfo' | 'accentColor';

// key under which the in-progress form (everything except file uploads, which can't survive a
// reload) is cached in sessionStorage, so a page reload doesn't lose what was typed so far
const DRAFT_STORAGE_KEY = 'personalizationDraft';

interface PersonalizationDraft {
  company: CompanyInfo;
  accentColor: string;
  customFields: CustomElement[];
  taxRateAsWords: boolean;
  unitPrice: boolean;
}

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

function createInitialCustomFields(): CustomElement[] {
  return [
    { key: 'top', title: 'Custom Element TOP', expanded: false, type: 'text', alignment: 'center', size: 'medium', content: '' },
    { key: 'bottom-left', title: 'Custom Element BOTTOM-LEFT', expanded: false, type: 'image', alignment: 'center', size: 'medium', content: '' },
    { key: 'bottom-center', title: 'Custom Element BOTTOM-CENTER', expanded: false, type: 'text', alignment: 'center', size: 'medium', content: '' },
    { key: 'bottom-right', title: 'Custom Element BOTTOM-RIGHT', expanded: false, type: 'text', alignment: 'center', size: 'medium', content: '' }
  ];
}

@Component({
  selector: 'app-customize',
  imports: [FormsModule, NgClass, NgTemplateOutlet],
  templateUrl: './customize.html',
  styleUrl: './customize.css',
})
export class Customize {
  private readonly apiService = inject(ApiService);
  private readonly currentUserService = inject(CurrentUserService);
  private readonly injector = inject(Injector);
  private readonly elementRef = inject(ElementRef);

  // Reference to the scrollable preview container (see #previewContainer in the template)
  @ViewChild('previewContainer') previewContainerRef?: ElementRef<HTMLElement>;

  constructor() {
    // Baseline for the unsaved-changes check below - captured before any personalization is
    // loaded, so it reflects the form's true empty starting state.
    this.formBaselineSnapshot.set(this.captureFormSnapshot());
    this.initPersonalizations();

    // Automatically scrolls the preview to the matching custom element as soon as it becomes active (hover/focus)
    effect(() => {
      const key = this.activeField();
      if (key) {
        afterNextRender(() => this.scrollPreviewToActive(key), { injector: this.injector });
      }
    });

    // Persists the form on every change, so a page reload doesn't lose what was typed so far.
    // File uploads (logo/image custom elements) can't be included - Files aren't serializable and
    // object URLs don't survive a reload anyway, so those have to be re-selected after a reload.
    effect(() => {
      const draft: PersonalizationDraft = {
        company: this.company(),
        accentColor: this.accentColor(),
        customFields: this.customFields(),
        taxRateAsWords: this.taxRateAsWords(),
        unitPrice: this.unitPrice(),
      };
      sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    });
  }

  // All of the current user's saved personalizations, shown as selectable boxes next to the form
  personalizations = signal<PersonalizationOverviewDto[]>([]);

  // User-selectable display order for the box list - there's no createdAt field, so the
  // auto-incrementing id (lower id = created earlier) is used as a stand-in for creation order.
  sortOrder = signal<'oldest' | 'newest'>('oldest');

  // Whether the sort-order dropdown menu is currently open - the toggle button itself always
  // just reads "Sortieren", the current selection is only shown inside the open menu.
  sortMenuOpen = signal(false);

  readonly sortedPersonalizations = computed(() => {
    const direction = this.sortOrder() === 'oldest' ? 1 : -1;
    return [...this.personalizations()].sort((a, b) => (a.id - b.id) * direction);
  });

  toggleSortMenu(): void {
    this.sortMenuOpen.update(open => !open);
  }

  selectSortOrder(order: 'oldest' | 'newest'): void {
    this.sortOrder.set(order);
    this.sortMenuOpen.set(false);
  }

  /** Closes the sort-order menu when clicking anywhere outside of it. */
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.sortMenuOpen() && !this.elementRef.nativeElement.contains(event.target)) {
      this.sortMenuOpen.set(false);
    }
  }

  // Snapshot (JSON) of the form's state right after it was last loaded/saved - compared against
  // the live form state to detect unsaved changes (see hasUnsavedChanges below).
  private formBaselineSnapshot = signal('');

  // Action to run once the user has resolved the unsaved-changes dialog (by saving or discarding) -
  // used when staying on this page (switching/creating a personalization).
  private pendingNavigationAction: (() => void | Promise<void>) | null = null;

  // Resolver for the router's canDeactivate() check - used when navigating away to another page.
  // Only one of this and pendingNavigationAction is ever set at a time.
  private pendingDeactivateResolve: ((canLeave: boolean) => void) | null = null;

  // Whether the "you have unsaved changes" dialog is currently shown
  unsavedChangesDialogOpen = signal(false);

  // True as soon as anything in the form differs from the last loaded/saved state. There's no
  // real dirty-tracking on the form controls, so this just re-serializes the relevant signals
  // (including which files are attached, but not their raw bytes) and compares against the baseline.
  readonly hasUnsavedChanges = computed(() => this.captureFormSnapshot() !== this.formBaselineSnapshot());

  private captureFormSnapshot(): string {
    const files = Object.fromEntries(
      Object.entries(this.fileUploads()).map(([key, upload]) => [
        key,
        upload
          ? { fileName: upload.file?.name ?? null, fileSize: upload.file?.size ?? null, existingBase64: upload.existingBase64 ?? null }
          : null
      ])
    );
    return JSON.stringify({
      company: this.company(),
      accentColor: this.accentColor(),
      customFields: this.customFields(),
      taxRateAsWords: this.taxRateAsWords(),
      unitPrice: this.unitPrice(),
      files
    });
  }

  /**
   * If there are unsaved changes, defers the given action until the dialog is resolved and
   * returns true (the caller should stop / not run the action itself). Otherwise returns false so
   * the caller runs (and can await) the action immediately.
   */
  private deferIfUnsavedChanges(action: () => void | Promise<void>): boolean {
    if (this.hasUnsavedChanges()) {
      this.pendingNavigationAction = action;
      this.unsavedChangesDialogOpen.set(true);
      return true;
    }
    return false;
  }

  /** Discards the current changes and continues with whatever navigation triggered the dialog. */
  discardUnsavedChanges(): void {
    this.unsavedChangesDialogOpen.set(false);
    const action = this.pendingNavigationAction;
    this.pendingNavigationAction = null;
    action?.();
    this.resolvePendingDeactivate(true);
  }

  /** Closes the dialog without discarding or navigating anywhere. */
  cancelUnsavedChangesDialog(): void {
    this.unsavedChangesDialogOpen.set(false);
    this.pendingNavigationAction = null;
    this.resolvePendingDeactivate(false);
  }

  /** Saves the current changes and, only if that succeeds, continues with the deferred navigation. */
  async saveUnsavedChangesAndContinue(): Promise<void> {
    const saved = await this.submit();
    this.unsavedChangesDialogOpen.set(false);
    const action = this.pendingNavigationAction;
    this.pendingNavigationAction = null;
    // On failure, submitError is now visible on the (still open) form instead of navigating away -
    // the pending navigation is dropped rather than silently retried.
    if (saved) {
      action?.();
    }
    this.resolvePendingDeactivate(saved);
  }

  private resolvePendingDeactivate(canLeave: boolean): void {
    const resolve = this.pendingDeactivateResolve;
    this.pendingDeactivateResolve = null;
    resolve?.(canLeave);
  }

  /**
   * Router hook (see canDeactivateCustomize in customize.guard.ts): asks the same unsaved-changes
   * dialog before leaving this page entirely, not just when switching between personalizations.
   */
  canDeactivate(): boolean | Promise<boolean> {
    if (!this.hasUnsavedChanges()) {
      return true;
    }
    this.unsavedChangesDialogOpen.set(true);
    return new Promise<boolean>(resolve => {
      this.pendingDeactivateResolve = resolve;
    });
  }

  // id of the personalization currently loaded into the form (null while creating a new one)
  selectedPersonalizationId = signal<number | null>(null);

  // Starts true so the skeleton is shown from the very first render, instead of briefly flashing
  // the empty/default form before initPersonalizations() has had a chance to kick off the fetch.
  isLoadingPersonalization = signal(true);

  // id of the box whose name label is currently being edited inline (double-click to enter), and
  // the text being typed for it - null/'' when no box is being renamed
  renamingId = signal<number | null>(null);
  renameDraft = signal('');

  // Error message shown next to the personalization list when a rename or list refresh fails
  renameError = signal<string | null>(null);
  personalizationListError = signal<string | null>(null);

  // Cash-register code of the personalization currently loaded into the form - null while creating
  // a new one, since it doesn't exist yet
  readonly selectedPersonalizationCashRegisterId = computed(() => {
    const id = this.selectedPersonalizationId();
    if (id === null) {
      return null;
    }
    return this.personalizations().find(p => p.id === id)?.personalizationCashRegisterId ?? null;
  });

  // Heading shown above the cash-register code, e.g. "Acme Inc – Main St 1, 1010 Vienna" - same
  // format as the personalization headings on the Übersicht page
  readonly selectedPersonalizationHeading = computed(() => {
    const id = this.selectedPersonalizationId();
    if (id === null) {
      return null;
    }
    const company = this.personalizations().find(p => p.id === id)?.company;
    if (!company) {
      return null;
    }
    const streetLine = [company.street, company.houseNumber].filter(Boolean).join(' ');
    const cityLine = [company.postalCode, company.city].filter(Boolean).join(' ');
    return [company.name, [streetLine, cityLine].filter(Boolean).join(', ')].filter(Boolean).join(' – ');
  });

  // Whether the cash-register code is currently shown in plaintext (hidden behind dots otherwise)
  revealedCashRegisterId = signal(false);

  // Briefly true right after the code was copied, to show a "kopiert" confirmation
  copiedCashRegisterCode = signal(false);

  /** Toggles the cash-register code between dots and plaintext. */
  toggleCashRegisterVisibility(): void {
    this.revealedCashRegisterId.update(revealed => !revealed);
  }

  /** Copies the cash-register code to the clipboard and briefly shows a "kopiert" confirmation. */
  copyCashRegisterCode(): void {
    const code = this.selectedPersonalizationCashRegisterId();
    if (!code) {
      return;
    }
    navigator.clipboard?.writeText(code).then(() => {
      this.copiedCashRegisterCode.set(true);
      setTimeout(() => this.copiedCashRegisterCode.set(false), 1500);
    });
  }

  /** Enters inline rename mode for a box's name label. */
  startRenaming(p: PersonalizationOverviewDto, event: Event): void {
    event.stopPropagation();
    this.renamingId.set(p.id);
    this.renameDraft.set(p.name || p.company.name);
    this.renameError.set(null);
  }

  /** Saves the currently edited name label, if it actually changed, and leaves rename mode. */
  async commitRename(id: number): Promise<void> {
    const newName = this.renameDraft().trim();
    this.renamingId.set(null);

    const current = this.personalizations().find(p => p.id === id);
    if (!newName || !current || (current.name ?? current.company.name) === newName) {
      return;
    }

    try {
      await firstValueFrom(this.apiService.renamePersonalization(id, newName));
      this.personalizations.update(list => list.map(p => p.id === id ? { ...p, name: newName } : p));
      this.renameError.set(null);
    } catch (err) {
      console.error('Failed to rename personalization:', err);
      this.renameError.set('Umbenennen fehlgeschlagen. Bitte versuche es erneut.');
    }
  }

  /** Leaves rename mode without saving - reverts the draft so a trailing blur doesn't commit it. */
  cancelRenaming(): void {
    const id = this.renamingId();
    if (id === null) {
      return;
    }
    const current = this.personalizations().find(p => p.id === id);
    this.renameDraft.set(current ? (current.name || current.company.name) : '');
    this.renamingId.set(null);
  }

  /**
   * Loads the current user's personalizations and, if any exist, selects and loads the first one
   * (the one they created first) into the form - editing an existing personalization is the
   * default landing state. Only falls back to restoring an in-progress "new personalization" draft
   * when the user has none saved yet.
   */
  private async initPersonalizations(): Promise<void> {
    try {
      const userId = await firstValueFrom(this.currentUserService.resolveCurrentUserId());
      const list = await firstValueFrom(this.apiService.getPersonalizationsForUser(userId));
      this.personalizations.set(list);
      if (list.length > 0) {
        // Never guarded here - the form still matches the empty baseline set in the constructor,
        // so there's nothing to warn about on this very first load.
        await this.selectPersonalization(list[0].id);
        return;
      }
    } catch (err) {
      console.error('Failed to load personalizations for user:', err);
    }
    this.restoreDraft();
    // selectPersonalization() (which handles this itself) was never reached on this path - either
    // there's nothing to load (new user) or the fetch failed, so stop showing the skeleton now.
    this.isLoadingPersonalization.set(false);
  }

  /** Selects the given personalization, prompting to save/discard first if the form has unsaved changes. */
  async selectPersonalization(id: number): Promise<void> {
    if (id === this.selectedPersonalizationId()) {
      return;
    }
    if (this.deferIfUnsavedChanges(() => this.loadPersonalization(id))) {
      return;
    }
    await this.loadPersonalization(id);
  }

  /** Loads the given personalization's saved data into the form and preview. */
  private async loadPersonalization(id: number): Promise<void> {
    this.selectedPersonalizationId.set(id);
    this.revealedCashRegisterId.set(false);
    this.copiedCashRegisterCode.set(false);
    this.isLoadingPersonalization.set(true);
    try {
      const dto = await firstValueFrom(this.apiService.getPersonalizationDetail(id));
      this.loadPersonalizationIntoForm(dto);
    } catch (err) {
      console.error('Failed to load personalization details:', err);
    } finally {
      this.isLoadingPersonalization.set(false);
    }
  }

  /** Populates the form signals (and file previews) from a personalization fetched from the backend. */
  private loadPersonalizationIntoForm(dto: PersonalizationDto): void {
    const c = dto.companyDto;

    this.company.set({
      name: c.name ?? '',
      street: c.street ?? '',
      houseNumber: c.houseNumber ?? '',
      city: c.city ?? '',
      postalCode: c.postalCode ?? '',
      country: c.country ?? '',
      website: c.website ?? '',
      email: c.email ?? '',
      phone: c.phone ?? '',
      additionalInfo: c.additionalText ?? ''
    });
    this.accentColor.set(dto.accentColor || '#ff701a');
    this.taxRateAsWords.set(dto.show_taxLetter);
    this.unitPrice.set(dto.show_unitPrice);

    // Drop any in-progress uploads (revoking their object URLs) before loading the saved state
    Object.values(this.fileUploads()).forEach(upload => {
      if (upload?.file) {
        URL.revokeObjectURL(upload.previewUrl);
      }
    });

    const newFileUploads: Record<string, FileUpload | null> = {};
    if (c.logo) {
      newFileUploads['logo'] = {
        file: null,
        previewUrl: `data:image/svg+xml;utf8,${encodeURIComponent(c.logo)}`,
        existingBase64: c.logoBase64
      };
    }

    const fieldsByKey = new Map(createInitialCustomFields().map((f): [string, CustomElement] => [f.key, f]));
    for (const elDto of dto.customElementsListDto) {
      const key = this.reverseElementPositionMap[elDto.elementPosition];
      const base = key ? fieldsByKey.get(key) : undefined;
      if (!base || elDto.isEmpty) {
        continue;
      }

      const type = this.reverseElementTypeMap[elDto.elementType] ?? base.type;
      const alignment = this.reverseElementAlignmentMap[elDto.elementAlignment] ?? base.alignment;
      const size = this.reverseElementSizeMap[elDto.elementSize] ?? base.size;
      fieldsByKey.set(key, {
        ...base,
        type,
        alignment,
        size,
        content: type === 'text' ? (elDto.textValue ?? '') : ''
      });

      if (type === 'image' && elDto.imageValue) {
        newFileUploads[key] = {
          file: null,
          previewUrl: `data:image/svg+xml;utf8,${encodeURIComponent(elDto.imageValue)}`,
          existingBase64: elDto.imageValueBase64
        };
      }
    }

    this.customFields.set(Array.from(fieldsByKey.values()));
    this.fileUploads.set(newFileUploads);
    this.fileErrors.set({});
    this.submitted.set(false);
    this.submitError.set(null);
    this.formBaselineSnapshot.set(this.captureFormSnapshot());
  }

  /** Refetches the personalization box list, e.g. after a save changed a company name. */
  private refreshPersonalizationList(userId: number): void {
    this.apiService.getPersonalizationsForUser(userId).subscribe({
      next: list => {
        this.personalizations.set(list);
        this.personalizationListError.set(null);
      },
      error: err => {
        console.error('Failed to refresh the personalization list:', err);
        this.personalizationListError.set('Die Personalisierungsliste konnte nicht aktualisiert werden.');
      }
    });
  }

  /** Restores a previously in-progress form from sessionStorage, if one was saved. */
  private restoreDraft(): void {
    const raw = sessionStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) {
      return;
    }

    try {
      const draft = JSON.parse(raw) as PersonalizationDraft;
      this.company.set(draft.company);
      this.accentColor.set(draft.accentColor);
      this.customFields.set(draft.customFields);
      this.taxRateAsWords.set(draft.taxRateAsWords);
      this.unitPrice.set(draft.unitPrice);
    } catch (err) {
      console.error('Failed to restore the saved personalization draft:', err);
    }
  }

  /** Resets the form back to its empty state and discards the saved draft - called after a successful save. */
  private resetForm(): void {
    this.selectedPersonalizationId.set(null);
    this.company.set(createInitialCompany());
    this.accentColor.set('#ff701a');
    this.customFields.set(createInitialCustomFields());
    this.taxRateAsWords.set(false);
    this.unitPrice.set(false);
    Object.keys(this.fileUploads()).forEach(key => this.removeFile(key));
    this.submitted.set(false);
    this.submitError.set(null);
    sessionStorage.removeItem(DRAFT_STORAGE_KEY);
    this.formBaselineSnapshot.set(this.captureFormSnapshot());
  }

  /** Clears the whole form - for manually starting over. */
  clearForm(): void {
    this.resetForm();
  }

  /** Starts a new personalization draft, prompting to save/discard first if the form has unsaved changes. */
  async startNewPersonalization(): Promise<void> {
    if (this.deferIfUnsavedChanges(() => this.createNewPersonalizationDraft())) {
      return;
    }
    await this.createNewPersonalizationDraft();
  }

  /**
   * Starts a new personalization draft, prefilled with the logo, company name and accent color
   * from the user's base personalization (the first one they ever created) since new ones are
   * usually variations of it. All three stay fully editable/replaceable - only used as a starting
   * point.
   */
  private async createNewPersonalizationDraft(): Promise<void> {
    this.resetForm();

    const base = this.personalizations()[0];
    if (!base) {
      return;
    }

    try {
      const dto = await firstValueFrom(this.apiService.getPersonalizationDetail(base.id));
      const c = dto.companyDto;
      this.company.update(company => ({ ...company, name: c.name ?? '' }));
      this.accentColor.set(dto.accentColor || '#ff701a');
      if (c.logo) {
        this.fileUploads.update(uploads => ({
          ...uploads,
          logo: {
            file: null,
            previewUrl: `data:image/svg+xml;utf8,${encodeURIComponent(c.logo)}`,
            existingBase64: c.logoBase64
          }
        }));
      }
      // The prefilled starting point (name/color/logo) shouldn't itself count as an unsaved change.
      this.formBaselineSnapshot.set(this.captureFormSnapshot());
    } catch (err) {
      console.error('Failed to prefill the new personalization from the base personalization:', err);
    }
  }

  /** Scrolls ONLY the preview container to the element with id 'preview-<key>', without moving the rest of the page. */
  private scrollPreviewToActive(key: string): void {
    const container = this.previewContainerRef?.nativeElement;
    const target = container?.querySelector<HTMLElement>(`#preview-${key}`);
    if (!container || !target) {
      return;
    }

    const containerRect = container.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();

    const offset =
      targetRect.top - containerRect.top + container.scrollTop
      - container.clientHeight / 2 + target.clientHeight / 2;

    container.scrollTo({ top: offset, behavior: 'smooth' });
  }

  // Expand/collapse state of the fixed cards
  cards = signal<Record<CardKey, boolean>>({
    logo: true,
    companyInfo: true,
    accentColor: true
  });

  readonly countries: Country[] = COUNTRIES;

  // Company information form data
  company = signal<CompanyInfo>(createInitialCompany());

  activeField = signal<string | null>(null);

  setActiveField(key: string | null): void {
    this.activeField.set(key);
  }

  // Accent color as a hex value (e.g. for branding/theming)
  accentColor = signal('#ff701a');

  // Determines, based on the perceived brightness of the accent color, whether the text/border
  // on the action buttons should be black (light color) or white (dark color).
  readonly accentContrastColor = computed(() => (this.isColorDark(this.accentColor()) ? '#ffffff' : '#000000'));

  private isColorDark(hex: string): boolean {
    const normalized = hex.replace('#', '');
    if (normalized.length !== 6) {
      return false;
    }
    const r = parseInt(normalized.substring(0, 2), 16);
    const g = parseInt(normalized.substring(2, 4), 16);
    const b = parseInt(normalized.substring(4, 6), 16);
    // Perceived brightness (YIQ formula); values below 128 count as "dark"
    const brightness = (r * 299 + g * 587 + b * 114) / 1000;
    return brightness < 128;
  }

  /**
   * Handles typing/pasting into the accent-color hex text field: as soon as the value is exactly
   * 6 hex digits (with or without a leading "#" - e.g. a pasted "F5821F" or the "#" having been
   * deleted), it's normalized back into a proper "#RRGGBB" so the color still applies. Anything
   * else (still mid-edit, or not a valid hex value at all) is kept as typed.
   */
  onAccentColorHexInput(value: string): void {
    const withoutHash = value.trim().replace(/^#/, '');
    this.accentColor.set(/^[0-9a-fA-F]{6}$/.test(withoutHash) ? `#${withoutHash}` : value);
  }

  // Dynamic "custom element" cards
  customFields = signal<CustomElement[]>(createInitialCustomFields());

  // Maps the frontend-internal custom element keys to the backend enum values (ElementPosition).
  // TODO: adjust to match the actual enum constants from at.bmd.models.enums.ElementPosition.
  private readonly elementPositionMap: Record<string, string> = {
    'top': 'TOP',
    'bottom-left': 'BOTTOM_LEFT',
    'bottom-center': 'BOTTOM_CENTER',
    'bottom-right': 'BOTTOM_RIGHT'
  };

  // TODO: adjust to match the actual enum constants from at.bmd.models.enums.ElementType.
  private readonly elementTypeMap: Record<ElementType, string> = {
    text: 'TEXT',
    image: 'IMAGE'
  };

  // TODO: adjust to match the actual enum constants from at.bmd.models.enums.ElementAlignment.
  private readonly elementAlignmentMap: Record<Alignment, string> = {
    left: 'LEFT',
    center: 'CENTER',
    right: 'RIGHT'
  };

  // only relevant for image elements - matches at.bmd.models.enums.ElementSize
  private readonly elementSizeMap: Record<ElementSize, string> = {
    small: 'SMALL',
    medium: 'MEDIUM',
    large: 'LARGE'
  };

  // Reverse of the maps above - used to translate a loaded personalization's backend enum values
  // back into the frontend-internal keys/types/alignments when populating the form.
  private readonly reverseElementPositionMap: Record<string, string> = {
    'TOP': 'top',
    'BOTTOM_LEFT': 'bottom-left',
    'BOTTOM_CENTER': 'bottom-center',
    'BOTTOM_RIGHT': 'bottom-right'
  };

  private readonly reverseElementTypeMap: Record<string, 'text' | 'image'> = {
    'TEXT': 'text',
    'IMAGE': 'image'
  };

  private readonly reverseElementAlignmentMap: Record<string, Alignment> = {
    'LEFT': 'left',
    'CENTER': 'center',
    'RIGHT': 'right'
  };

  private readonly reverseElementSizeMap: Record<string, ElementSize> = {
    'SMALL': 'small',
    'MEDIUM': 'medium',
    'LARGE': 'large'
  };

  isDragOver = signal<Record<string, boolean>>({});

  // Only these image formats are allowed for the logo & image elements (e.g. no Word, PDF, etc.)
  private readonly allowedImageTypes = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/svg+xml'];

  // Error message per element key, set when an invalid file format was selected
  fileErrors = signal<Record<string, string | null>>({});

  // Selected files per element key, including the object URL used for the preview in the template.
  // Note: the company logo upload uses the key 'logo'.
  fileUploads = signal<Record<string, FileUpload | null>>({});

  // Simple on/off toggle for the non-collapsible card
  taxRateAsWords = signal(false);

  // Simple on/off toggle for the non-collapsible card
  unitPrice = signal(false);

  // Maps Austrian VAT rates to their letter code (used on receipts instead of the numeric percentage)
  private readonly taxLetterMap: Record<number, string> = {
    0: 'Null',
    10: 'B',
    13: 'C',
    19: 'D',
    20: 'A'
  };

  /** Returns the VAT rate either as "20%" or, if the toggle is active, as its letter code (e.g. "A"). */
  getTaxLabel(ratePercent: number): string {
    if (!this.taxRateAsWords()) {
      return `${ratePercent}%`;
    }
    return this.taxLetterMap[ratePercent] ?? `${ratePercent}%`;
  }

  /**
   * Label for the VAT summary/breakdown: unlike getTaxLabel() (used in the invoice table), this
   * keeps the percentage alongside the letter (e.g. "A (20%)") so it's still clear which rate the
   * letter stands for, instead of just "20%" or just "A".
   */
  getTaxSummaryLabel(ratePercent: number): string {
    if (!this.taxRateAsWords()) {
      return `${ratePercent}%`;
    }
    const letter = this.taxLetterMap[ratePercent];
    return letter ? `${letter} (${ratePercent}%)` : `${ratePercent}%`;
  }

  // Which invoice-table column should currently be outlined (set briefly after a toggle change)
  highlightedColumn = signal<'price' | 'tax' | null>(null);

  private tableJumpTimeout?: ReturnType<typeof setTimeout>;

  /** Jumps the preview to the invoice table (reusing the same scroll mechanism as the hover/focus highlighting) and briefly outlines the affected column. */
  private jumpToTable(column: 'price' | 'tax'): void {
    this.activeField.set('table');
    this.highlightedColumn.set(column);
    afterNextRender(() => this.scrollPreviewToActive('table'), { injector: this.injector });
    clearTimeout(this.tableJumpTimeout);
    this.tableJumpTimeout = setTimeout(() => {
      if (this.activeField() === 'table') {
        this.activeField.set(null);
      }
      this.highlightedColumn.set(null);
    }, 1500);
  }

  onTaxRateAsWordsChange(value: boolean): void {
    this.taxRateAsWords.set(value);
    this.jumpToTable('tax');
  }

  onUnitPriceChange(value: boolean): void {
    this.unitPrice.set(value);
    this.jumpToTable('price');
  }

  // Indicates whether a submit is currently in progress (e.g. to disable the button)
  isSubmitting = signal(false);

  // Error message shown when saving the personalization fails
  submitError = signal<string | null>(null);

  // Success message shown after the personalization has been saved successfully
  submitSuccess = signal(false);

  // Becomes true once a submit has been attempted — controls whether required-field errors are shown
  submitted = signal(false);

  // Required company info fields (excluding the logo): name, street, house number, city, postal code, country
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

  // A company logo must have been uploaded
  readonly hasLogo = computed(() => !!this.fileUploads()['logo']);

  // Overall form validity: required fields filled in + logo present
  readonly isFormValid = computed(() => this.companyRequiredFieldsValid() && this.hasLogo());

  // Once any address field has a value, placeholders should no longer be shown in the preview
  readonly hasAddressInfo = computed(() => {
    const c = this.company();
    return (
      c.city.trim() !== '' ||
      c.country.trim() !== '' ||
      c.postalCode.trim() !== '' ||
      c.street.trim() !== '' ||
      c.houseNumber.trim() !== ''
    );
  });

  // Builds the "Straße Hausnummer, PLZ Ort Land" line for the preview - commas only appear between
  // parts that are actually present
  readonly addressPreviewLine = computed(() => {
    if (!this.hasAddressInfo()) {
      return 'Müllerstraße 12A, 1234 Musterstadt AUT';
    }
    const c = this.company();
    const streetLine = [c.street.trim(), c.houseNumber.trim()].filter(Boolean).join(' ');
    const cityLine = [c.postalCode.trim(), c.city.trim(), c.country.trim()].filter(Boolean).join(' ');
    return [streetLine, cityLine].filter(Boolean).join(', ');
  });

  toggleCard(key: CardKey): void {
    this.cards.update(current => ({ ...current, [key]: !current[key] }));
  }

  updateCompanyField<K extends keyof CompanyInfo>(field: K, value: CompanyInfo[K]): void {
    this.company.update(current => ({ ...current, [field]: value }));
  }

  /** Clears the content of a custom element (text or image) and collapses its card. */
  clearCustomField(index: number, el: CustomElement): void {
    this.customFields.update(list =>
      list.map((item, i) => (i === index ? { ...item, content: '', expanded: false } : item))
    );
    if (el.type === 'image') {
      this.removeFile(el.key);
    }
  }

  toggleCustomField(index: number): void {
    this.customFields.update(list =>
      list.map((item, i) => (i === index ? { ...item, expanded: !item.expanded } : item))
    );
  }

  updateCustomField<K extends keyof CustomElement>(index: number, field: K, value: CustomElement[K]): void {
    this.customFields.update(list =>
      list.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  }

  onFileSelected(event: Event, target: string): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      this.setFile(file, target);
    }
    // Allows re-selecting the same file (e.g. after removing it)
    input.value = '';
  }

  onDrop(event: DragEvent, target: string): void {
    event.preventDefault();
    this.isDragOver.update(current => ({ ...current, [target]: false }));
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      this.setFile(file, target);
    }
  }

  onDragOver(event: DragEvent, target: string): void {
    event.preventDefault();
    this.isDragOver.update(current => ({ ...current, [target]: true }));
  }

  onDragLeave(target: string): void {
    this.isDragOver.update(current => ({ ...current, [target]: false }));
  }

  /** Stores the file locally and creates a preview URL for display in the template. */
  private setFile(file: File, target: string): void {
    if (!this.allowedImageTypes.includes(file.type)) {
      this.fileErrors.update(current => ({
        ...current,
        [target]: 'Nur Bilddateien sind erlaubt (PNG, JPG, GIF, WEBP, SVG).'
      }));
      return;
    }

    this.fileErrors.update(current => ({ ...current, [target]: null }));

    const previewUrl = URL.createObjectURL(file);
    this.fileUploads.update(current => {
      const existing = current[target];
      if (existing) {
        URL.revokeObjectURL(existing.previewUrl);
      }
      return { ...current, [target]: { file, previewUrl } };
    });
  }

  /** Removes an already selected file (and cleans up its object URL). */
  removeFile(target: string): void {
    this.fileUploads.update(current => {
      const existing = current[target];
      if (existing) {
        URL.revokeObjectURL(existing.previewUrl);
      }
      const updated = { ...current };
      delete updated[target];
      return updated;
    });
    this.fileErrors.update(current => ({ ...current, [target]: null }));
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

  /**
   * Builds the PersonalizationDto payload sent to the backend.
   * The logo and custom element images are converted to base64 strings
   * (logoBase64 / imageValueBase64) since the backend expects plain JSON here.
   */
  private async buildPersonalizationPayload(userId: number): Promise<PersonalizationCreatePayload> {
    const companyInfo = this.company();
    const logoUpload = this.fileUploads()['logo'];
    const logoBase64 = logoUpload
      ? logoUpload.existingBase64 ?? (logoUpload.file ? await this.fileToBase64(logoUpload.file) : '')
      : '';

    const companyDto: CompanyCreatePayload = {
      logo: logoBase64,
      name: companyInfo.name,
      street: companyInfo.street,
      houseNumber: companyInfo.houseNumber,
      city: companyInfo.city,
      postalCode: companyInfo.postalCode,
      country: companyInfo.country,
      website: companyInfo.website,
      email: companyInfo.email,
      phone: companyInfo.phone,
      additionalText: companyInfo.additionalInfo,
      // TODO: taxNumber/vatId don't have form fields yet — fill them in here once they exist
      taxNumber: '',
      vatId: ''
    };

    const customElementsListDto: CustomElementCreatePayload[] = await Promise.all(
      this.customFields().map(async (field): Promise<CustomElementCreatePayload> => {
        const upload = this.fileUploads()[field.key];
        const imageValueBase64 = field.type === 'image' && upload
          ? upload.existingBase64 ?? (upload.file ? await this.fileToBase64(upload.file) : '')
          : '';
        const empty = field.type === 'image' ? !upload : field.content.trim().length === 0;

        return {
          empty,
          elementPosition: this.elementPositionMap[field.key] ?? field.key.toUpperCase(),
          elementType: this.elementTypeMap[field.type],
          textValue: field.type === 'text' ? field.content : '',
          imageValue: field.type === 'image' ? imageValueBase64 : '',
          elementAlignment: this.elementAlignmentMap[field.alignment],
          elementSize: this.elementSizeMap[field.size]
        };
      })
    );

    return {
      userId,
      company: companyDto,
      accentColor: this.accentColor(),
      customElementsList: customElementsListDto,
      show_invoicePosition: true,
      show_unitPrice: this.unitPrice(),
      show_taxLetter: this.taxRateAsWords()
    };
  }

  /** Called when the submit button is clicked; saves the personalization to the backend. Returns whether it succeeded. */
  async submit(): Promise<boolean> {
    this.submitted.set(true);
    this.submitSuccess.set(false);

    if (!this.isFormValid()) {
      this.submitError.set(
        'Bitte fülle alle Pflichtfelder aus (Logo, Name, Straße, Hausnummer, Ort, PLZ und Land).'
      );
      return false;
    }

    this.isSubmitting.set(true);
    this.submitError.set(null);

    let userId: number;
    let payload: PersonalizationCreatePayload;
    try {
      userId = await firstValueFrom(this.currentUserService.resolveCurrentUserId());
      payload = await this.buildPersonalizationPayload(userId);
    } catch (err) {
      console.error('Fehler beim Aufbereiten der Formulardaten:', err);
      this.submitError.set('Die Formulardaten (z. B. Bilder) konnten nicht verarbeitet werden.');
      this.isSubmitting.set(false);
      return false;
    }

    const selectedId = this.selectedPersonalizationId();
    const request$ = selectedId != null
      ? this.apiService.updatePersonalization(selectedId, payload)
      : this.apiService.createPersonalization(payload);

    try {
      const created = await firstValueFrom(request$);
      console.log(selectedId != null ? 'Personalisierung erfolgreich aktualisiert.' : 'Personalisierung erfolgreich gespeichert.');
      this.isSubmitting.set(false);
      this.submitted.set(false);
      this.submitSuccess.set(true);
      setTimeout(() => this.submitSuccess.set(false), 5000);
      this.refreshPersonalizationList(userId);
      if (selectedId == null) {
        // Mark the just-created personalization as selected instead of resetting to a blank
        // "new" draft - otherwise the "new personalization" box would reappear immediately.
        this.selectedPersonalizationId.set(created.id);
        sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      }
      this.formBaselineSnapshot.set(this.captureFormSnapshot());
      return true;
    } catch (err) {
      console.error('Fehler beim Speichern der Personalisierung:', err);
      this.submitError.set('Speichern fehlgeschlagen. Bitte versuche es erneut.');
      this.isSubmitting.set(false);
      return false;
    }
  }

  getCustomField(key: string): CustomElement | undefined {
    return this.customFields().find(f => f.key === key);
  }

  /**
   * The two halves of a personalization box's address line ("Straße Hausnummer," / "PLZ Ort Land"),
   * kept separate so the template can render them as two non-breaking segments - if the address
   * doesn't fit on one line, it wraps exactly between them instead of at an arbitrary word/mid-word.
   */
  getStreetLine(company: CompanyAddressDto): string {
    return [company.street?.trim(), company.houseNumber?.trim()].filter(Boolean).join(' ');
  }

  getCityLine(company: CompanyAddressDto): string {
    return [company.postalCode?.trim(), company.city?.trim(), company.country?.trim()].filter(Boolean).join(' ');
  }

}
