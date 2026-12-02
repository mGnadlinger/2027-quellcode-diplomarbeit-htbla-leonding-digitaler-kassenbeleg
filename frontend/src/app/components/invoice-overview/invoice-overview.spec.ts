import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';

import { InvoiceOverview } from './invoice-overview';
import { ApiService } from '../../service/api-service';
import { InvoiceSummaryDto } from '../../core/models/invoice-summary-dto';
import { PersonalizationOverviewDto } from '../../core/models/personalization-overview-dto';
import { InvoiceDto } from '../../core/models/invoice-dto';
import { makePersonalizationOverview } from '../../testing/fixtures';

function makeInvoiceSummary(overrides: Partial<InvoiceSummaryDto> = {}): InvoiceSummaryDto {
  return {
    publicId: 'abc-123',
    receiptNumber: 1058,
    receiptDate: '2026-07-21T14:52:12',
    receiptSum: 61.6,
    personalizationId: 1,
    personalizationCashRegisterId: '11111111-1111-1111-1111-111111111111',
    company: {
      name: 'Musterfirma GmbH',
      street: 'Hauptstraße',
      houseNumber: '1',
      city: 'Steyr',
      postalCode: '4400',
      country: 'AUT',
    },
    viewCount: 0,
    ...overrides,
  };
}

function makeInvoice(overrides: Partial<InvoiceDto> = {}): InvoiceDto {
  return {
    receiptNumber: 1058,
    receiptDate: '2026-07-21T14:52:12',
    receiptQrCode: '<svg>qr</svg>',
    receiptQrCodeBase64: '',
    cashRegisterNumber: 1,
    customer: {
      name: 'Muster GmbH',
      customerNumber: '4711',
      street: 'Musterstraße 1',
      town: 'Musterstadt',
      zip: '1234',
      country: 'AUT',
    },
    items: [],
    payments: [],
    receiptSum: 61.6,
    taxes: [],
    personalizationDto: {
      companyDto: {} as unknown as InvoiceDto['personalizationDto']['companyDto'],
      accentColor: '#ff701a',
      customElementsListDto: [],
      show_invoicePosition: true,
      show_unitPrice: true,
      show_taxLetter: false,
    },
    ...overrides,
  };
}

describe('InvoiceOverview', () => {
  let apiService: {
    getAllInvoices: ReturnType<typeof vi.fn>;
    getAllUsers: ReturnType<typeof vi.fn>;
    getPersonalizationsForUser: ReturnType<typeof vi.fn>;
    getInvoice: ReturnType<typeof vi.fn>;
    invoiceEvents: ReturnType<typeof vi.fn>;
  };

  function createComponent(overrides: Partial<typeof apiService> = {}): ComponentFixture<InvoiceOverview> {
    apiService = {
      getAllInvoices: vi.fn().mockReturnValue(of([makeInvoiceSummary()])),
      getAllUsers: vi.fn().mockReturnValue(of([
        { id: 1, email: 'test1@example.com' },
        { id: 4, email: 'test2@example.com' },
        { id: 6, email: 'test3@example.com' },
      ])),
      getPersonalizationsForUser: vi.fn().mockReturnValue(of([makePersonalizationOverview()])),
      getInvoice: vi.fn().mockReturnValue(of(makeInvoice())),
      invoiceEvents: vi.fn().mockReturnValue(of()),
      ...overrides,
    };

    TestBed.configureTestingModule({
      imports: [InvoiceOverview],
      providers: [{ provide: ApiService, useValue: apiService }],
    });

    const fixture = TestBed.createComponent(InvoiceOverview);
    fixture.detectChanges(); // triggers ngOnInit
    return fixture;
  }

  beforeEach(() => {
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should create', () => {
    const fixture = createComponent();
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('loads the invoice summaries on init and stops the loading state', () => {
    const fixture = createComponent();

    expect(apiService.getAllInvoices).toHaveBeenCalled();
    expect(fixture.componentInstance.invoices()).toEqual([makeInvoiceSummary()]);
    expect(fixture.componentInstance.invoicesLoading()).toBe(false);
  });

  it('keeps the invoice list empty and stops loading when fetching it fails', () => {
    const fixture = createComponent({
      getAllInvoices: vi.fn().mockReturnValue(throwError(() => new Error('network error'))),
      getInvoice: vi.fn(),
    });

    expect(fixture.componentInstance.invoices()).toEqual([]);
    expect(fixture.componentInstance.invoicesLoading()).toBe(false);
  });

  it('loads the full invoice into the preview when a card is selected', () => {
    const fixture = createComponent();
    const invoiceDto = makeInvoice({ receiptNumber: 42 });
    apiService.getInvoice.mockReturnValue(of(invoiceDto));

    fixture.componentInstance.selectInvoice('abc-123');

    expect(apiService.getInvoice).toHaveBeenCalledWith('abc-123');
    expect(fixture.componentInstance.selectedInvoiceId()).toBe('abc-123');
    expect(fixture.componentInstance.selectedInvoice()).toEqual(invoiceDto);
  });

  it('deselects the invoice when its already-active card is clicked again', () => {
    const fixture = createComponent();

    fixture.componentInstance.selectInvoice('abc-123');
    expect(fixture.componentInstance.selectedInvoiceId()).toBe('abc-123');

    fixture.componentInstance.selectInvoice('abc-123');

    expect(fixture.componentInstance.selectedInvoiceId()).toBeNull();
    expect(fixture.componentInstance.selectedInvoice()).toBeNull();
  });

  describe('getRealTaxLabel()', () => {
    it('shows the tax rate as a percentage when the selected invoice has show_taxLetter off', () => {
      const fixture = createComponent();
      apiService.getInvoice.mockReturnValue(of(makeInvoice({
        personalizationDto: { ...makeInvoice().personalizationDto, show_taxLetter: false },
      })));
      fixture.componentInstance.selectInvoice('abc-123');

      expect(fixture.componentInstance.getRealTaxLabel(20, 'A')).toBe('20%');
    });

    it('shows the tax rate as its letter code when the selected invoice has show_taxLetter on', () => {
      const fixture = createComponent();
      apiService.getInvoice.mockReturnValue(of(makeInvoice({
        personalizationDto: { ...makeInvoice().personalizationDto, show_taxLetter: true },
      })));
      fixture.componentInstance.selectInvoice('abc-123');

      expect(fixture.componentInstance.getRealTaxLabel(20, 'A')).toBe('A');
    });

    it('falls back to the percentage when no letter is available, even with show_taxLetter on', () => {
      const fixture = createComponent();
      apiService.getInvoice.mockReturnValue(of(makeInvoice({
        personalizationDto: { ...makeInvoice().personalizationDto, show_taxLetter: true },
      })));
      fixture.componentInstance.selectInvoice('abc-123');

      expect(fixture.componentInstance.getRealTaxLabel(20, ' ')).toBe('20%');
    });
  });

  describe('selectInvoice() error handling', () => {
    it('shows a visible error and stops loading when fetching the invoice fails', () => {
      const fixture = createComponent();
      apiService.getInvoice.mockReturnValue(throwError(() => new Error('network error')));

      fixture.componentInstance.selectInvoice('abc-123');

      expect(fixture.componentInstance.selectedInvoiceLoading()).toBe(false);
      expect(fixture.componentInstance.selectedInvoiceError()).toBeTruthy();
    });

    it('clears any previous error when a selection succeeds', () => {
      const fixture = createComponent();
      apiService.getInvoice.mockReturnValue(throwError(() => new Error('network error')));
      fixture.componentInstance.selectInvoice('abc-123');
      expect(fixture.componentInstance.selectedInvoiceError()).toBeTruthy();

      apiService.getInvoice.mockReturnValue(of(makeInvoice()));
      fixture.componentInstance.selectInvoice('def-456');

      expect(fixture.componentInstance.selectedInvoiceError()).toBeNull();
    });
  });

  describe('sortedInvoices', () => {
    it('orders invoices newest first', () => {
      const fixture = createComponent({
        getAllInvoices: vi.fn().mockReturnValue(of([
          makeInvoiceSummary({ publicId: 'old', receiptDate: '2026-01-01T00:00:00' }),
          makeInvoiceSummary({ publicId: 'new', receiptDate: '2026-06-01T00:00:00' }),
        ])),
        getPersonalizationsForUser: vi.fn().mockReturnValue(of([])),
        getInvoice: vi.fn(),
      });

      const ids = fixture.componentInstance.sortedInvoices().map(i => i.publicId);
      expect(ids).toEqual(['new', 'old']);
    });
  });

  describe('invoiceGroups', () => {
    function createComponentWith(invoices: InvoiceSummaryDto[], personalizations: PersonalizationOverviewDto[]): ComponentFixture<InvoiceOverview> {
      return createComponent({
        getAllInvoices: vi.fn().mockReturnValue(of(invoices)),
        getPersonalizationsForUser: vi.fn().mockReturnValue(of(personalizations)),
        getInvoice: vi.fn(),
      });
    }

    it('groups invoices by their personalizationId', () => {
      const fixture = createComponentWith(
        [
          makeInvoiceSummary({ publicId: 'a', personalizationId: 1, receiptDate: '2026-01-01T00:00:00' }),
          makeInvoiceSummary({ publicId: 'b', personalizationId: 2, receiptDate: '2026-02-01T00:00:00' }),
        ],
        [
          makePersonalizationOverview({ id: 1 }),
          makePersonalizationOverview({ id: 2 }),
        ],
      );

      const groups = fixture.componentInstance.invoiceGroups();
      expect(groups).toHaveLength(2);
      expect(groups.find(g => g.personalizationId === 1)?.invoices.map(i => i.publicId)).toEqual(['a']);
      expect(groups.find(g => g.personalizationId === 2)?.invoices.map(i => i.publicId)).toEqual(['b']);
    });

    it('sorts groups by their newest invoice, and appends groups with no invoices at the end', () => {
      const fixture = createComponentWith(
        [
          makeInvoiceSummary({ publicId: 'old', personalizationId: 1, receiptDate: '2026-01-01T00:00:00' }),
          makeInvoiceSummary({ publicId: 'new', personalizationId: 2, receiptDate: '2026-06-01T00:00:00' }),
        ],
        [
          makePersonalizationOverview({ id: 1 }),
          makePersonalizationOverview({ id: 2 }),
          makePersonalizationOverview({ id: 3 }), // no invoices at all
        ],
      );

      const groupIds = fixture.componentInstance.invoiceGroups().map(g => g.personalizationId);
      expect(groupIds).toEqual([2, 1, 3]);
    });

    it('skips invoices with a null personalizationId when grouping', () => {
      const fixture = createComponentWith(
        [makeInvoiceSummary({ publicId: 'orphan', personalizationId: null })],
        [makePersonalizationOverview({ id: 1 })],
      );

      const group = fixture.componentInstance.invoiceGroups()[0];
      expect(group.invoices).toEqual([]);
    });

    it('labels each group using formatCompanyHeading()', () => {
      const fixture = createComponentWith(
        [],
        [makePersonalizationOverview({
          id: 1,
          company: { name: 'Acme Inc', street: 'Main St', houseNumber: '1', city: 'Vienna', postalCode: '1010', country: 'AUT' },
        })],
      );

      expect(fixture.componentInstance.invoiceGroups()[0].heading).toBe('Acme Inc – Main St 1, 1010 Vienna');
    });

    it('falls back to "Unbekannte Firma" when a group has no company info', () => {
      const fixture = createComponentWith(
        [],
        [makePersonalizationOverview({ id: 1, company: null as any })],
      );

      expect(fixture.componentInstance.invoiceGroups()[0].heading).toBe('Unbekannte Firma');
    });
  });

  describe('cash register code visibility', () => {
    it('toggleCashRegisterVisibility() reveals then hides the code again', () => {
      const fixture = createComponent();

      fixture.componentInstance.toggleCashRegisterVisibility(1);
      expect(fixture.componentInstance.revealedCashRegisterIds().has(1)).toBe(true);

      fixture.componentInstance.toggleCashRegisterVisibility(1);
      expect(fixture.componentInstance.revealedCashRegisterIds().has(1)).toBe(false);
    });

    it('copyCashRegisterId() copies to the clipboard and briefly shows a confirmation', async () => {
      vi.useFakeTimers();
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
      const fixture = createComponent();

      fixture.componentInstance.copyCashRegisterId(1, 'cash-register-code');
      await Promise.resolve();

      expect(writeText).toHaveBeenCalledWith('cash-register-code');
      expect(fixture.componentInstance.copiedCashRegisterId()).toBe(1);

      vi.advanceTimersByTime(1500);
      expect(fixture.componentInstance.copiedCashRegisterId()).toBeNull();

      vi.useRealTimers();
    });
  });

  describe('sanitized preview computeds', () => {
    it('selectedCompanyLogo is null until an invoice with a logo is selected', () => {
      const fixture = createComponent();
      expect(fixture.componentInstance.selectedCompanyLogo()).toBeNull();

      apiService.getInvoice.mockReturnValue(of(makeInvoice({
        personalizationDto: { ...makeInvoice().personalizationDto, companyDto: { logo: '<svg>logo</svg>' } as any },
      })));
      fixture.componentInstance.selectInvoice('abc-123');

      expect(fixture.componentInstance.selectedCompanyLogo()).not.toBeNull();
    });

    it('selectedReceiptQrCode is null until an invoice with a QR code is selected', () => {
      const fixture = createComponent();
      expect(fixture.componentInstance.selectedReceiptQrCode()).toBeNull();

      fixture.componentInstance.selectInvoice('abc-123');

      expect(fixture.componentInstance.selectedReceiptQrCode()).not.toBeNull();
    });

    it('customElementImage() returns null for empty input and sanitized HTML otherwise', () => {
      const fixture = createComponent();
      expect(fixture.componentInstance.customElementImage(null)).toBeNull();
      expect(fixture.componentInstance.customElementImage('<svg>el</svg>')).not.toBeNull();
    });
  });

  describe('accentContrastColor / effectiveAccentColor', () => {
    it('uses the editable demo accent color while no invoice is selected', () => {
      const fixture = createComponent();
      fixture.componentInstance.accentColor.set('#ffffff');

      expect(fixture.componentInstance.effectiveAccentColor()).toBe('#ffffff');
      expect(fixture.componentInstance.accentContrastColor()).toBe('#000000');
    });

    it('uses the selected invoice\'s own accent color once one is selected', () => {
      const fixture = createComponent();
      apiService.getInvoice.mockReturnValue(of(makeInvoice({
        personalizationDto: { ...makeInvoice().personalizationDto, accentColor: '#000000' },
      })));

      fixture.componentInstance.selectInvoice('abc-123');

      expect(fixture.componentInstance.effectiveAccentColor()).toBe('#000000');
      expect(fixture.componentInstance.accentContrastColor()).toBe('#ffffff');
    });
  });

  describe('hasSelectedInvoice', () => {
    it('is false when nothing is selected', () => {
      const fixture = createComponent();
      expect(fixture.componentInstance.hasSelectedInvoice()).toBe(false);
    });

    it('is true while a selection is loading', () => {
      const fixture = createComponent();
      apiService.getInvoice.mockReturnValue(new Subject<InvoiceDto>());

      fixture.componentInstance.selectInvoice('abc-123');

      expect(fixture.componentInstance.hasSelectedInvoice()).toBe(true);
    });

    it('is true once an invoice has loaded', () => {
      const fixture = createComponent();
      fixture.componentInstance.selectInvoice('abc-123');
      expect(fixture.componentInstance.hasSelectedInvoice()).toBe(true);
    });
  });

  describe('invoice event stream', () => {
    function createComponentWithEventStream(eventSubject: Subject<string>): ComponentFixture<InvoiceOverview> {
      return createComponent({
        invoiceEvents: vi.fn().mockReturnValue(eventSubject.asObservable()),
      });
    }

    it('refetches invoices and personalizations whenever the stream emits', () => {
      const eventSubject = new Subject<string>();
      createComponentWithEventStream(eventSubject);
      apiService.getAllInvoices.mockClear();

      eventSubject.next('invoice-created');

      expect(apiService.getAllInvoices).toHaveBeenCalled();
    });

    it('ngOnDestroy() unsubscribes from the invoice event stream', () => {
      const eventSubject = new Subject<string>();
      const fixture = createComponentWithEventStream(eventSubject);
      expect(eventSubject.observed).toBe(true);

      fixture.componentInstance.ngOnDestroy();

      expect(eventSubject.observed).toBe(false);
    });
  });
});
