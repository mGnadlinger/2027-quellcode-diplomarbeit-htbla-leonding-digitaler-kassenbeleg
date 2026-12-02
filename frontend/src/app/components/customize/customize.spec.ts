import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { Customize } from './customize';
import { ApiService } from '../../service/api-service';
import { PersonalizationCreatePayload } from '../../core/models/personalization-create-payload';
import { PersonalizationOverviewDto } from '../../core/models/personalization-overview-dto';
import { PersonalizationDto } from '../../core/models/personalization-dto';
import { makePersonalizationOverview as makeOverview } from '../../testing/fixtures';

function makeFile(name = 'logo.png', type = 'image/png'): File {
  return new File(['file-content'], name, { type });
}

function makeDetail(overrides: Partial<PersonalizationDto> = {}): PersonalizationDto {
  return {
    companyDto: {
      logo: '',
      logoBase64: '',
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
    accentColor: '#123456',
    customElementsListDto: [],
    show_invoicePosition: true,
    show_unitPrice: true,
    show_taxLetter: false,
    ...overrides,
  };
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

const REQUIRED_FIELDS_ERROR =
  'Bitte fülle alle Pflichtfelder aus (Logo, Name, Straße, Hausnummer, Ort, PLZ und Land).';

describe('Customize', () => {
  let component: Customize;
  let fixture: ComponentFixture<Customize>;
  let apiService: {
    createPersonalization: ReturnType<typeof vi.fn>;
    updatePersonalization: ReturnType<typeof vi.fn>;
    renamePersonalization: ReturnType<typeof vi.fn>;
    getAllUsers: ReturnType<typeof vi.fn>;
    getPersonalizationsForUser: ReturnType<typeof vi.fn>;
    getPersonalizationDetail: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    sessionStorage.clear();
    apiService = {
      createPersonalization: vi.fn().mockReturnValue(of({})),
      updatePersonalization: vi.fn().mockReturnValue(of({ id: 1 })),
      renamePersonalization: vi.fn().mockReturnValue(of(undefined)),
      getAllUsers: vi.fn().mockReturnValue(of([{ id: 1, email: 'test1@example.com' }])),
      // Empty by default so the constructor's initPersonalizations() falls back to restoreDraft()
      // without needing every test to care about it - tests that DO care override this.
      getPersonalizationsForUser: vi.fn().mockReturnValue(of([])),
      getPersonalizationDetail: vi.fn().mockReturnValue(of(makeDetail())),
    };

    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-url');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    await TestBed.configureTestingModule({
      imports: [Customize],
      providers: [{ provide: ApiService, useValue: apiService }],
    }).compileComponents();

    fixture = TestBed.createComponent(Customize);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows only the letter in the invoice table, and the letter plus percentage in the VAT summary, once the toggle is switched on', () => {
    fixture.detectChanges();
    component.onTaxRateAsWordsChange(true);
    fixture.detectChanges();

    const ustWert: HTMLElement = fixture.nativeElement.querySelector('.tax-container .tax-value');
    const ustCells: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('td.col-tax'));

    expect(ustWert.textContent?.trim()).toBe('A (20%)');
    ustCells.forEach(cell => expect(cell.textContent?.trim()).toBe('A'));
  });

  describe('getTaxSummaryLabel()', () => {
    it('returns just the percentage when the letter toggle is off', () => {
      expect(component.getTaxSummaryLabel(20)).toBe('20%');
    });

    it('returns the letter with the percentage in parentheses when the letter toggle is on', () => {
      component.onTaxRateAsWordsChange(true);
      expect(component.getTaxSummaryLabel(20)).toBe('A (20%)');
    });

    it('falls back to just the percentage for a rate with no mapped letter', () => {
      component.onTaxRateAsWordsChange(true);
      expect(component.getTaxSummaryLabel(99)).toBe('99%');
    });
  });

  describe('cards', () => {
    it('starts with every card expanded', () => {
      expect(component.cards()).toEqual({ logo: true, companyInfo: true, accentColor: true });
    });

    it('toggleCard() flips only the targeted card', () => {
      component.toggleCard('logo');
      expect(component.cards()).toEqual({ logo: false, companyInfo: true, accentColor: true });

      component.toggleCard('logo');
      expect(component.cards().logo).toBe(true);
    });
  });

  describe('company form', () => {
    it('updateCompanyField() updates a single field without touching the others', () => {
      component.updateCompanyField('name', 'Muster GmbH');
      component.updateCompanyField('city', 'Steyr');

      expect(component.company().name).toBe('Muster GmbH');
      expect(component.company().city).toBe('Steyr');
      expect(component.company().street).toBe('');
    });

    it('companyRequiredFieldsValid is false until all required fields are filled', () => {
      expect(component.companyRequiredFieldsValid()).toBe(false);

      component.updateCompanyField('name', 'Muster GmbH');
      component.updateCompanyField('street', 'Musterstraße');
      component.updateCompanyField('houseNumber', '12A');
      component.updateCompanyField('city', 'Steyr');
      component.updateCompanyField('postalCode', '4400');
      expect(component.companyRequiredFieldsValid()).toBe(false); // country still missing

      component.updateCompanyField('country', 'AUT');
      expect(component.companyRequiredFieldsValid()).toBe(true);
    });

    it('treats whitespace-only values as empty', () => {
      component.updateCompanyField('name', '   ');
      component.updateCompanyField('street', 'Musterstraße');
      component.updateCompanyField('houseNumber', '12A');
      component.updateCompanyField('city', 'Steyr');
      component.updateCompanyField('postalCode', '4400');
      component.updateCompanyField('country', 'AUT');

      expect(component.companyRequiredFieldsValid()).toBe(false);
    });
  });

  describe('address preview', () => {
    it('shows a placeholder address when no address field has been filled in', () => {
      expect(component.hasAddressInfo()).toBe(false);
      expect(component.addressPreviewLine()).toBe('Müllerstraße 12A, 1234 Musterstadt AUT');
    });

    it('builds the preview line from the filled-in fields as "Straße Hausnummer, PLZ Ort Land"', () => {
      component.updateCompanyField('city', 'Steyr');
      component.updateCompanyField('country', 'AUT');
      component.updateCompanyField('postalCode', '4400');
      component.updateCompanyField('street', 'Musterstraße');
      component.updateCompanyField('houseNumber', '12A');

      expect(component.hasAddressInfo()).toBe(true);
      expect(component.addressPreviewLine()).toBe('Musterstraße 12A, 4400 Steyr AUT');
    });

    it('omits parts that are still empty instead of leaving stray commas', () => {
      component.updateCompanyField('city', 'Steyr');

      expect(component.addressPreviewLine()).toBe('Steyr');
    });
  });

  describe('accentContrastColor', () => {
    it('picks black text for a light accent color', () => {
      component.accentColor.set('#ffffff');
      expect(component.accentContrastColor()).toBe('#000000');
    });

    it('picks white text for a dark accent color', () => {
      component.accentColor.set('#000000');
      expect(component.accentContrastColor()).toBe('#ffffff');
    });
  });

  describe('onAccentColorHexInput()', () => {
    it('adds the leading "#" back when a bare hex code is pasted', () => {
      component.onAccentColorHexInput('F5821F');
      expect(component.accentColor()).toBe('#F5821F');
    });

    it('re-adds the "#" when it was deleted, leaving a valid 6-digit hex behind', () => {
      component.onAccentColorHexInput('ff701a');
      expect(component.accentColor()).toBe('#ff701a');
    });

    it('leaves an already-valid "#RRGGBB" value untouched', () => {
      component.onAccentColorHexInput('#abcdef');
      expect(component.accentColor()).toBe('#abcdef');
    });

    it('keeps an incomplete value as-is while still mid-edit', () => {
      component.onAccentColorHexInput('#12');
      expect(component.accentColor()).toBe('#12');
    });

    it('keeps a value that is not valid hex as-is', () => {
      component.onAccentColorHexInput('zzzzzz');
      expect(component.accentColor()).toBe('zzzzzz');
    });
  });

  describe('custom fields', () => {
    it('toggleCustomField() expands/collapses only the targeted card', () => {
      component.toggleCustomField(0);
      expect(component.customFields()[0].expanded).toBe(true);
      expect(component.customFields()[1].expanded).toBe(false);

      component.toggleCustomField(0);
      expect(component.customFields()[0].expanded).toBe(false);
    });

    it('updateCustomField() updates a single field of a single entry', () => {
      component.updateCustomField(0, 'content', 'Hello world');
      expect(component.customFields()[0].content).toBe('Hello world');
      expect(component.customFields()[1].content).toBe('');
    });

    it('clearCustomField() empties the content and collapses the card', () => {
      component.updateCustomField(0, 'content', 'Hello world');
      component.updateCustomField(0, 'expanded', true);

      component.clearCustomField(0, component.customFields()[0]);

      expect(component.customFields()[0].content).toBe('');
      expect(component.customFields()[0].expanded).toBe(false);
    });

    it('clearCustomField() also removes the uploaded file for image elements', () => {
      const imageField = component.customFields()[1]; // 'bottom-left' is type 'image'
      const input = fileSelectedEvent(makeFile());
      component.onFileSelected(input, imageField.key);
      expect(component.fileUploads()[imageField.key]).toBeTruthy();

      component.clearCustomField(1, imageField);

      expect(component.fileUploads()[imageField.key]).toBeFalsy();
    });

    it('getCustomField() looks up an entry by key', () => {
      expect(component.getCustomField('top')?.title).toBe('Custom Element TOP');
      expect(component.getCustomField('does-not-exist')).toBeUndefined();
    });
  });

  describe('file uploads', () => {
    it('accepts an allowed image type via the file input', () => {
      const file = makeFile('logo.png', 'image/png');
      component.onFileSelected(fileSelectedEvent(file), 'logo');

      expect(component.fileErrors()['logo']).toBeNull();
      expect(component.fileUploads()['logo']).toEqual({ file, previewUrl: 'blob:mock-url' });
      expect(component.hasLogo()).toBe(true);
    });

    it('rejects a disallowed file type and does not store it', () => {
      const file = makeFile('document.pdf', 'application/pdf');
      component.onFileSelected(fileSelectedEvent(file), 'logo');

      expect(component.fileErrors()['logo']).toContain('Nur Bilddateien sind erlaubt');
      expect(component.fileUploads()['logo']).toBeUndefined();
      expect(component.hasLogo()).toBe(false);
    });

    it('accepts a dropped file and resets the drag-over state', () => {
      const file = makeFile();
      component.onDragOver(dragEvent(), 'logo');
      expect(component.isDragOver()['logo']).toBe(true);

      component.onDrop(dropEvent(file), 'logo');

      expect(component.isDragOver()['logo']).toBe(false);
      expect(component.fileUploads()['logo']).toBeTruthy();
    });

    it('onDragLeave() clears the drag-over state', () => {
      component.onDragOver(dragEvent(), 'logo');
      component.onDragLeave('logo');
      expect(component.isDragOver()['logo']).toBe(false);
    });

    it('removeFile() clears both the upload and any previous error', () => {
      component.onFileSelected(fileSelectedEvent(makeFile()), 'logo');
      component.removeFile('logo');

      expect(component.fileUploads()['logo']).toBeUndefined();
      expect(component.fileErrors()['logo']).toBeNull();
      expect(component.hasLogo()).toBe(false);
    });

    it('replacing a file revokes the previous preview URL', () => {
      const revokeSpy = vi.spyOn(URL, 'revokeObjectURL');
      component.onFileSelected(fileSelectedEvent(makeFile('first.png')), 'logo');
      component.onFileSelected(fileSelectedEvent(makeFile('second.png')), 'logo');

      expect(revokeSpy).toHaveBeenCalledWith('blob:mock-url');
    });
  });

  describe('isFormValid', () => {
    function fillRequiredCompanyFields(): void {
      component.updateCompanyField('name', 'Muster GmbH');
      component.updateCompanyField('street', 'Musterstraße');
      component.updateCompanyField('houseNumber', '12A');
      component.updateCompanyField('city', 'Steyr');
      component.updateCompanyField('postalCode', '4400');
      component.updateCompanyField('country', 'AUT');
    }

    it('is false when the logo is missing, even if all other fields are filled', () => {
      fillRequiredCompanyFields();
      expect(component.isFormValid()).toBe(false);
    });

    it('is false when the logo is present but required fields are missing', () => {
      component.onFileSelected(fileSelectedEvent(makeFile()), 'logo');
      expect(component.isFormValid()).toBe(false);
    });

    it('is true once both the required fields and the logo are present', () => {
      fillRequiredCompanyFields();
      component.onFileSelected(fileSelectedEvent(makeFile()), 'logo');
      expect(component.isFormValid()).toBe(true);
    });
  });

  describe('submit()', () => {
    function fillValidForm(): void {
      component.updateCompanyField('name', 'Muster GmbH');
      component.updateCompanyField('street', 'Musterstraße');
      component.updateCompanyField('houseNumber', '12A');
      component.updateCompanyField('city', 'Steyr');
      component.updateCompanyField('postalCode', '4400');
      component.updateCompanyField('country', 'AUT');
      component.onFileSelected(fileSelectedEvent(makeFile()), 'logo');
      // fileToBase64() is private and relies on FileReader, which isn't reliable in jsdom —
      // stub it so submit() tests can focus on the payload shape instead.
      vi.spyOn(component as any, 'fileToBase64').mockResolvedValue('base64-data');
    }

    it('does not call the API and shows an error when the form is invalid', async () => {
      await component.submit();

      expect(component.submitted()).toBe(true);
      expect(component.submitError()).toBe(REQUIRED_FIELDS_ERROR);
      expect(apiService.createPersonalization).not.toHaveBeenCalled();
    });

    it('builds the payload and calls the API when the form is valid', async () => {
      fillValidForm();

      await component.submit();

      expect(apiService.createPersonalization).toHaveBeenCalledTimes(1);
      const payload = apiService.createPersonalization.mock.calls[0][0] as PersonalizationCreatePayload;
      expect(payload.company.name).toBe('Muster GmbH');
      expect(payload.company.logo).toBe('base64-data');
      expect(payload.accentColor).toBe(component.accentColor());
      expect(payload.customElementsList).toHaveLength(4);
      expect(payload.customElementsList[0].elementPosition).toBe('TOP');
      expect(payload.customElementsList[0].elementType).toBe('TEXT');
      expect(payload.show_taxLetter).toBe(component.taxRateAsWords());
    });

    it('marks an empty custom text field as empty, and a filled one as not empty', async () => {
      fillValidForm();
      component.updateCustomField(0, 'content', 'Thank you for your purchase!');

      await component.submit();

      const payload = apiService.createPersonalization.mock.calls[0][0] as PersonalizationCreatePayload;
      const [topField, , , bottomRightField] = payload.customElementsList;
      expect(topField.empty).toBe(false);
      expect(topField.textValue).toBe('Thank you for your purchase!');
      expect(bottomRightField.empty).toBe(true);
    });

    it('sets submitSuccess on a successful save and clears the submitting flag', async () => {
      fillValidForm();
      apiService.createPersonalization.mockReturnValue(of({}));

      await component.submit();

      expect(component.submitSuccess()).toBe(true);
      expect(component.isSubmitting()).toBe(false);
      expect(component.submitted()).toBe(false);
      expect(component.submitError()).toBeNull();
    });

    it('sets submitError and clears the submitting flag when the API call fails', async () => {
      fillValidForm();
      apiService.createPersonalization.mockReturnValue(throwError(() => new Error('network error')));

      await component.submit();

      expect(component.submitError()).toBe('Speichern fehlgeschlagen. Bitte versuche es erneut.');
      expect(component.isSubmitting()).toBe(false);
      expect(component.submitSuccess()).toBe(false);
    });

    it('hides the success message again after a few seconds', async () => {
      vi.useFakeTimers();
      fillValidForm();
      apiService.createPersonalization.mockReturnValue(of({}));

      await component.submit();
      expect(component.submitSuccess()).toBe(true);

      vi.advanceTimersByTime(5000);
      expect(component.submitSuccess()).toBe(false);

      vi.useRealTimers();
    });
  });

  describe('initPersonalizations()', () => {
    it('auto-selects and loads the first personalization when the user has any', async () => {
      const list = [makeOverview({ id: 42 }), makeOverview({ id: 43 })];
      apiService.getPersonalizationsForUser.mockReturnValue(of(list));
      apiService.getPersonalizationDetail.mockReturnValue(of(makeDetail({ accentColor: '#abcdef' })));

      await (component as any).initPersonalizations();

      expect(component.personalizations()).toEqual(list);
      expect(component.selectedPersonalizationId()).toBe(42);
      expect(apiService.getPersonalizationDetail).toHaveBeenCalledWith(42);
      expect(component.accentColor()).toBe('#abcdef');
    });

    it('falls back to restoring a draft when the user has no personalizations', async () => {
      const draft = {
        company: { ...component.company(), name: 'Draft Company' },
        accentColor: '#ff0000',
        customFields: component.customFields(),
        taxRateAsWords: true,
        unitPrice: true,
      };
      sessionStorage.setItem('personalizationDraft', JSON.stringify(draft));
      apiService.getPersonalizationsForUser.mockReturnValue(of([]));

      await (component as any).initPersonalizations();

      expect(component.selectedPersonalizationId()).toBeNull();
      expect(component.company().name).toBe('Draft Company');
      expect(component.accentColor()).toBe('#ff0000');
      expect(component.taxRateAsWords()).toBe(true);
    });

    it('falls back to restoring a draft when loading the personalization list fails', async () => {
      apiService.getPersonalizationsForUser.mockReturnValue(throwError(() => new Error('network error')));
      sessionStorage.setItem('personalizationDraft', JSON.stringify({
        company: { ...component.company(), name: 'Offline Draft' },
        accentColor: '#00ff00',
        customFields: component.customFields(),
        taxRateAsWords: false,
        unitPrice: false,
      }));

      await (component as any).initPersonalizations();

      expect(component.company().name).toBe('Offline Draft');
    });
  });

  describe('selectPersonalization() / loadPersonalizationIntoForm()', () => {
    it('populates the form from the fetched personalization detail', async () => {
      apiService.getPersonalizationDetail.mockReturnValue(of(makeDetail({
        accentColor: '#654321',
        show_taxLetter: true,
        show_unitPrice: false,
      })));

      await component.selectPersonalization(7);

      expect(component.selectedPersonalizationId()).toBe(7);
      expect(component.isLoadingPersonalization()).toBe(false);
      expect(component.company().name).toBe('Muster GmbH');
      expect(component.accentColor()).toBe('#654321');
      expect(component.taxRateAsWords()).toBe(true);
      expect(component.unitPrice()).toBe(false);
    });

    it('translates backend custom-element enum values back into frontend keys/types/alignments', async () => {
      apiService.getPersonalizationDetail.mockReturnValue(of(makeDetail({
        customElementsListDto: [
          {
            isEmpty: false,
            elementPosition: 'TOP',
            elementType: 'IMAGE',
            textValue: '',
            imageValue: '<svg></svg>',
            imageValueBase64: 'base64image',
            elementAlignment: 'RIGHT',
          },
          {
            isEmpty: true,
            elementPosition: 'BOTTOM_LEFT',
            elementType: 'TEXT',
            textValue: '',
            imageValue: '',
            imageValueBase64: '',
            elementAlignment: 'LEFT',
          },
        ],
      })));

      await component.selectPersonalization(7);

      const topField = component.getCustomField('top');
      expect(topField?.type).toBe('image');
      expect(topField?.alignment).toBe('right');
      expect(component.fileUploads()['top']?.existingBase64).toBe('base64image');

      // isEmpty=true entries are skipped, leaving the default initial field untouched
      const bottomLeftField = component.getCustomField('bottom-left');
      expect(bottomLeftField?.type).toBe('image');
    });

    it('revokes previously selected file object URLs before loading a new personalization', async () => {
      const revokeSpy = vi.spyOn(URL, 'revokeObjectURL');
      component.onFileSelected(fileSelectedEvent(makeFile()), 'logo');
      apiService.getPersonalizationDetail.mockReturnValue(of(makeDetail()));

      // Calls the private loader directly (bypassing selectPersonalization()'s unsaved-changes
      // guard, covered separately) since uploading the file above left unsaved changes.
      await (component as any).loadPersonalization(7);

      expect(revokeSpy).toHaveBeenCalledWith('blob:mock-url');
    });

    it('sets isLoadingPersonalization while the request is in flight and clears it afterward', async () => {
      apiService.getPersonalizationDetail.mockReturnValue(of(makeDetail()));

      const promise = component.selectPersonalization(7);
      expect(component.isLoadingPersonalization()).toBe(true);
      await promise;
      expect(component.isLoadingPersonalization()).toBe(false);
    });

    it('clears isLoadingPersonalization even when the request fails', async () => {
      apiService.getPersonalizationDetail.mockReturnValue(throwError(() => new Error('network error')));

      await component.selectPersonalization(7);

      expect(component.isLoadingPersonalization()).toBe(false);
    });
  });

  describe('unsaved-changes dialog', () => {
    function makeDirty(): void {
      component.updateCompanyField('name', 'Changed Name');
    }

    function fillValidForm(): void {
      component.updateCompanyField('name', 'Muster GmbH');
      component.updateCompanyField('street', 'Musterstraße');
      component.updateCompanyField('houseNumber', '12A');
      component.updateCompanyField('city', 'Steyr');
      component.updateCompanyField('postalCode', '4400');
      component.updateCompanyField('country', 'AUT');
      component.onFileSelected(fileSelectedEvent(makeFile()), 'logo');
      vi.spyOn(component as any, 'fileToBase64').mockResolvedValue('base64-data');
    }

    it('does not open the dialog when the form matches the last loaded/saved state', async () => {
      await component.selectPersonalization(7);

      expect(component.unsavedChangesDialogOpen()).toBe(false);
      expect(apiService.getPersonalizationDetail).toHaveBeenCalled();
      expect(component.selectedPersonalizationId()).toBe(7);
    });

    it('opens the dialog instead of loading immediately when there are unsaved changes', async () => {
      makeDirty();

      await component.selectPersonalization(7);

      expect(component.unsavedChangesDialogOpen()).toBe(true);
      expect(apiService.getPersonalizationDetail).not.toHaveBeenCalled();
      expect(component.selectedPersonalizationId()).not.toBe(7);
    });

    it('discardUnsavedChanges() proceeds with the deferred navigation and closes the dialog', async () => {
      makeDirty();
      await component.selectPersonalization(7);

      component.discardUnsavedChanges();
      await fixture.whenStable();

      expect(component.unsavedChangesDialogOpen()).toBe(false);
      expect(component.selectedPersonalizationId()).toBe(7);
    });

    it('cancelUnsavedChangesDialog() closes the dialog without navigating', async () => {
      makeDirty();
      await component.selectPersonalization(7);

      component.cancelUnsavedChangesDialog();

      expect(component.unsavedChangesDialogOpen()).toBe(false);
      expect(component.selectedPersonalizationId()).not.toBe(7);
      expect(apiService.getPersonalizationDetail).not.toHaveBeenCalled();
    });

    it('saveUnsavedChangesAndContinue() saves and then continues to the deferred personalization', async () => {
      fillValidForm();
      apiService.createPersonalization.mockReturnValue(of({ id: 99 }));

      await component.selectPersonalization(7);
      expect(component.unsavedChangesDialogOpen()).toBe(true);

      await component.saveUnsavedChangesAndContinue();
      await fixture.whenStable();

      expect(apiService.createPersonalization).toHaveBeenCalledTimes(1);
      expect(component.unsavedChangesDialogOpen()).toBe(false);
      expect(component.selectedPersonalizationId()).toBe(7);
    });

    it('saveUnsavedChangesAndContinue() keeps the dialog closed but drops the pending navigation when saving fails', async () => {
      makeDirty(); // dirty, but missing required fields -> submit() fails validation

      await component.selectPersonalization(7);
      expect(component.unsavedChangesDialogOpen()).toBe(true);

      await component.saveUnsavedChangesAndContinue();

      expect(component.submitError()).toBe(REQUIRED_FIELDS_ERROR);
      expect(component.unsavedChangesDialogOpen()).toBe(false);
      expect(component.selectedPersonalizationId()).not.toBe(7);
      expect(apiService.getPersonalizationDetail).not.toHaveBeenCalled();
    });
  });

  // canDeactivate() is the router hook (see customize.guard.ts) that shows the same dialog when
  // navigating away to another page entirely, not just when switching personalizations.
  describe('canDeactivate()', () => {
    function makeDirty(): void {
      component.updateCompanyField('name', 'Changed Name');
    }

    function fillValidForm(): void {
      component.updateCompanyField('name', 'Muster GmbH');
      component.updateCompanyField('street', 'Musterstraße');
      component.updateCompanyField('houseNumber', '12A');
      component.updateCompanyField('city', 'Steyr');
      component.updateCompanyField('postalCode', '4400');
      component.updateCompanyField('country', 'AUT');
      component.onFileSelected(fileSelectedEvent(makeFile()), 'logo');
      vi.spyOn(component as any, 'fileToBase64').mockResolvedValue('base64-data');
    }

    it('allows navigation immediately when there are no unsaved changes', () => {
      expect(component.canDeactivate()).toBe(true);
      expect(component.unsavedChangesDialogOpen()).toBe(false);
    });

    it('opens the dialog and resolves true once the changes are discarded', async () => {
      makeDirty();

      const result = component.canDeactivate();
      expect(component.unsavedChangesDialogOpen()).toBe(true);

      component.discardUnsavedChanges();

      await expect(result).resolves.toBe(true);
      expect(component.unsavedChangesDialogOpen()).toBe(false);
    });

    it('opens the dialog and resolves false when the dialog is cancelled', async () => {
      makeDirty();

      const result = component.canDeactivate();
      component.cancelUnsavedChangesDialog();

      await expect(result).resolves.toBe(false);
    });

    it('resolves true once the changes are saved successfully', async () => {
      fillValidForm();
      apiService.createPersonalization.mockReturnValue(of({ id: 99 }));

      const result = component.canDeactivate();
      await component.saveUnsavedChangesAndContinue();

      await expect(result).resolves.toBe(true);
    });

    it('resolves false when saving fails', async () => {
      makeDirty(); // dirty, but missing required fields -> submit() fails validation

      const result = component.canDeactivate();
      await component.saveUnsavedChangesAndContinue();

      await expect(result).resolves.toBe(false);
    });
  });

  describe('rename flow', () => {
    function selectFirstPersonalization(overview: PersonalizationOverviewDto): void {
      apiService.getPersonalizationsForUser.mockReturnValue(of([overview]));
      component.personalizations.set([overview]);
    }

    it('startRenaming() enters rename mode with the current label prefilled', () => {
      const p = makeOverview({ id: 5, name: 'Custom Label' });
      selectFirstPersonalization(p);

      component.startRenaming(p, { stopPropagation: vi.fn() } as unknown as Event);

      expect(component.renamingId()).toBe(5);
      expect(component.renameDraft()).toBe('Custom Label');
    });

    it('startRenaming() falls back to the company name when no custom label is set', () => {
      const p = makeOverview({ id: 5, name: null });
      selectFirstPersonalization(p);

      component.startRenaming(p, { stopPropagation: vi.fn() } as unknown as Event);

      expect(component.renameDraft()).toBe('Musterfirma GmbH');
    });

    it('commitRename() saves the new name and updates the list', async () => {
      const p = makeOverview({ id: 5, name: 'Old Name' });
      selectFirstPersonalization(p);
      component.startRenaming(p, { stopPropagation: vi.fn() } as unknown as Event);
      component.renameDraft.set('New Name');

      await component.commitRename(5);

      expect(apiService.renamePersonalization).toHaveBeenCalledWith(5, 'New Name');
      expect(component.personalizations()[0].name).toBe('New Name');
      expect(component.renamingId()).toBeNull();
    });

    it('commitRename() does nothing if the name is unchanged', async () => {
      const p = makeOverview({ id: 5, name: 'Same Name' });
      selectFirstPersonalization(p);
      component.startRenaming(p, { stopPropagation: vi.fn() } as unknown as Event);

      await component.commitRename(5);

      expect(apiService.renamePersonalization).not.toHaveBeenCalled();
    });

    it('commitRename() does nothing if the new name is blank', async () => {
      const p = makeOverview({ id: 5, name: 'Old Name' });
      selectFirstPersonalization(p);
      component.startRenaming(p, { stopPropagation: vi.fn() } as unknown as Event);
      component.renameDraft.set('   ');

      await component.commitRename(5);

      expect(apiService.renamePersonalization).not.toHaveBeenCalled();
    });

    it('commitRename() shows a visible error and keeps the old name when the API call fails', async () => {
      const p = makeOverview({ id: 5, name: 'Old Name' });
      selectFirstPersonalization(p);
      apiService.renamePersonalization.mockReturnValue(throwError(() => new Error('network error')));
      component.startRenaming(p, { stopPropagation: vi.fn() } as unknown as Event);
      component.renameDraft.set('New Name');

      await component.commitRename(5);

      expect(component.personalizations()[0].name).toBe('Old Name');
      expect(component.renameError()).toBeTruthy();
    });

    it('cancelRenaming() reverts the draft and leaves rename mode without saving', () => {
      const p = makeOverview({ id: 5, name: 'Old Name' });
      selectFirstPersonalization(p);
      component.startRenaming(p, { stopPropagation: vi.fn() } as unknown as Event);
      component.renameDraft.set('Something else entirely');

      component.cancelRenaming();

      expect(component.renamingId()).toBeNull();
      expect(component.renameDraft()).toBe('Old Name');
      expect(apiService.renamePersonalization).not.toHaveBeenCalled();
    });
  });

  describe('restoreDraft()', () => {
    it('restores company/accentColor/customFields/toggles from sessionStorage', () => {
      sessionStorage.setItem('personalizationDraft', JSON.stringify({
        company: { ...component.company(), name: 'Restored Co' },
        accentColor: '#112233',
        customFields: component.customFields(),
        taxRateAsWords: true,
        unitPrice: true,
      }));

      (component as any).restoreDraft();

      expect(component.company().name).toBe('Restored Co');
      expect(component.accentColor()).toBe('#112233');
      expect(component.taxRateAsWords()).toBe(true);
      expect(component.unitPrice()).toBe(true);
    });

    it('does nothing when no draft was saved', () => {
      const originalCompany = component.company();

      (component as any).restoreDraft();

      expect(component.company()).toEqual(originalCompany);
    });

    it('does not throw when the saved draft is corrupted JSON', () => {
      sessionStorage.setItem('personalizationDraft', '{not valid json');

      expect(() => (component as any).restoreDraft()).not.toThrow();
    });
  });

  describe('resetForm() / clearForm()', () => {
    it('clearForm() resets company, accentColor, custom fields and removes the draft', () => {
      component.updateCompanyField('name', 'Something');
      component.accentColor.set('#000000');
      component.onFileSelected(fileSelectedEvent(makeFile()), 'logo');
      sessionStorage.setItem('personalizationDraft', 'irrelevant');

      component.clearForm();

      expect(component.company().name).toBe('');
      expect(component.accentColor()).toBe('#ff701a');
      expect(component.fileUploads()['logo']).toBeUndefined();
      expect(sessionStorage.getItem('personalizationDraft')).toBeNull();
    });
  });

  describe('startNewPersonalization()', () => {
    it('prefills name, accent color and logo from the base (first) personalization', async () => {
      const base = makeOverview({ id: 1 });
      component.personalizations.set([base]);
      apiService.getPersonalizationDetail.mockReturnValue(of(makeDetail({
        accentColor: '#00ffff',
        companyDto: { ...makeDetail().companyDto, name: 'Base Co', logo: '<svg></svg>', logoBase64: 'base64logo' },
      })));

      await component.startNewPersonalization();

      expect(component.selectedPersonalizationId()).toBeNull();
      expect(component.company().name).toBe('Base Co');
      expect(component.accentColor()).toBe('#00ffff');
      expect(component.fileUploads()['logo']?.existingBase64).toBe('base64logo');
    });

    it('does nothing beyond resetting the form when there is no base personalization', async () => {
      component.personalizations.set([]);

      await component.startNewPersonalization();

      expect(apiService.getPersonalizationDetail).not.toHaveBeenCalled();
      expect(component.company().name).toBe('');
    });
  });

  describe('refreshPersonalizationList()', () => {
    it('updates the personalization list on success', () => {
      const list = [makeOverview({ id: 9 })];
      apiService.getPersonalizationsForUser.mockReturnValue(of(list));

      (component as any).refreshPersonalizationList(1);

      expect(component.personalizations()).toEqual(list);
      expect(component.personalizationListError()).toBeNull();
    });

    it('shows a visible error when refreshing the list fails', () => {
      apiService.getPersonalizationsForUser.mockReturnValue(throwError(() => new Error('network error')));

      (component as any).refreshPersonalizationList(1);

      expect(component.personalizationListError()).toBeTruthy();
    });
  });

  describe('getTaxLabel()', () => {
    it('returns just the percentage when the letter toggle is off', () => {
      expect(component.getTaxLabel(20)).toBe('20%');
    });

    it('returns just the letter when the letter toggle is on', () => {
      component.onTaxRateAsWordsChange(true);
      expect(component.getTaxLabel(20)).toBe('A');
    });

    it('falls back to the percentage for a rate with no mapped letter', () => {
      component.onTaxRateAsWordsChange(true);
      expect(component.getTaxLabel(99)).toBe('99%');
    });
  });

  describe('getStreetLine() / getCityLine()', () => {
    it('joins street and house number', () => {
      expect(component.getStreetLine({
        name: 'Co', street: 'Hauptstraße', houseNumber: '1', city: 'Steyr', postalCode: '4400', country: 'AUT',
      })).toBe('Hauptstraße 1');
    });

    it('joins postal code, city and country', () => {
      expect(component.getCityLine({
        name: 'Co', street: 'Hauptstraße', houseNumber: '1', city: 'Steyr', postalCode: '4400', country: 'AUT',
      })).toBe('4400 Steyr AUT');
    });

    it('omits missing parts instead of leaving stray whitespace', () => {
      expect(component.getStreetLine({
        name: 'Co', street: '', houseNumber: '1', city: '', postalCode: '', country: '',
      })).toBe('1');
      expect(component.getCityLine({
        name: 'Co', street: '', houseNumber: '', city: 'Steyr', postalCode: '', country: '',
      })).toBe('Steyr');
    });
  });
});
