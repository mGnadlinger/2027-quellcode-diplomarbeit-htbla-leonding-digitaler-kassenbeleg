import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';

import { Invoice } from './invoice';
import { ApiService } from '../../service/api-service';
import { InvoiceDto } from '../../core/models/invoice-dto';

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

describe('Invoice', () => {
  let router: { navigate: ReturnType<typeof vi.fn> };
  let apiService: {
    getInvoice: ReturnType<typeof vi.fn>;
    getInvoicePdf: ReturnType<typeof vi.fn>;
    getInvoicePdfUrl: ReturnType<typeof vi.fn>;
  };
  let paramMap$: Subject<ReturnType<typeof convertToParamMap>>;

  function createComponent(): ComponentFixture<Invoice> {
    paramMap$ = new Subject();
    router = { navigate: vi.fn() };
    apiService = {
      getInvoice: vi.fn().mockReturnValue(of(makeInvoice())),
      getInvoicePdf: vi.fn().mockReturnValue(of(new Blob(['pdf-content']))),
      getInvoicePdfUrl: vi.fn().mockReturnValue('http://localhost:8080/createPdf/123'),
    };

    TestBed.configureTestingModule({
      imports: [Invoice],
      providers: [
        { provide: ActivatedRoute, useValue: { paramMap: paramMap$.asObservable() } },
        { provide: Router, useValue: router },
        { provide: ApiService, useValue: apiService },
      ],
    });

    const fixture = TestBed.createComponent(Invoice);
    fixture.detectChanges(); // triggers ngOnInit and subscribes to paramMap
    return fixture;
  }

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should create', () => {
    const fixture = createComponent();
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('redirects to the not-found page when no id is present in the route', () => {
    const fixture = createComponent();
    paramMap$.next(convertToParamMap({}));

    expect(router.navigate).toHaveBeenCalledWith(['/page-not-found']);
    expect(apiService.getInvoice).not.toHaveBeenCalled();
    expect(fixture.componentInstance.loading()).toBe(true);
  });

  it('loads the invoice matching the route id and stops the loading state', () => {
    const fixture = createComponent();
    const invoiceDto = makeInvoice({ receiptNumber: 42 });
    apiService.getInvoice.mockReturnValue(of(invoiceDto));

    paramMap$.next(convertToParamMap({ id: '123' }));

    expect(apiService.getInvoice).toHaveBeenCalledWith('123');
    expect(fixture.componentInstance.invoice()).toEqual(invoiceDto);
    expect(fixture.componentInstance.loading()).toBe(false);
  });

  it('preloads the PDF as soon as the invoice has loaded', () => {
    createComponent();
    paramMap$.next(convertToParamMap({ id: '123' }));

    expect(apiService.getInvoicePdf).toHaveBeenCalledWith('123');
  });

  it('redirects to the not-found page when loading the invoice fails', () => {
    apiService = {
      getInvoice: vi.fn().mockReturnValue(throwError(() => new Error('not found'))),
      getInvoicePdf: vi.fn(),
      getInvoicePdfUrl: vi.fn(),
    };
    paramMap$ = new Subject();
    router = { navigate: vi.fn() };

    TestBed.configureTestingModule({
      imports: [Invoice],
      providers: [
        { provide: ActivatedRoute, useValue: { paramMap: paramMap$.asObservable() } },
        { provide: Router, useValue: router },
        { provide: ApiService, useValue: apiService },
      ],
    });
    const fixture = TestBed.createComponent(Invoice);
    fixture.detectChanges();

    paramMap$.next(convertToParamMap({ id: '123' }));

    expect(router.navigate).toHaveBeenCalledWith(['/page-not-found']);
  });

  it('exposes the QR code as sanitized HTML once the invoice is loaded', () => {
    const fixture = createComponent();
    expect(fixture.componentInstance.receiptQrCode()).toBeNull();

    paramMap$.next(convertToParamMap({ id: '123' }));

    expect(fixture.componentInstance.receiptQrCode()).not.toBeNull();
  });

  it('redirects to the not-found page when downloadPdf() is called without an id', () => {
    const fixture = createComponent();
    // No paramMap event was emitted yet, so no invoiceId has been set.
    fixture.componentInstance.downloadPdf();

    expect(router.navigate).toHaveBeenCalledWith(['/page-not-found']);
  });

  it('downloads the PDF as "Beleg_<receiptNumber>.pdf" once the invoice is loaded', async () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-url');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    // Use a real anchor element (so appendChild/remove work) but stub click() to avoid jsdom's
    // "not implemented" navigation noise, and intercept createElement('a') to return it.
    const originalCreateElement = document.createElement.bind(document);
    const anchor = originalCreateElement('a') as HTMLAnchorElement;
    const clickSpy = vi.spyOn(anchor, 'click').mockImplementation(() => {});
    vi.spyOn(document, 'createElement').mockImplementation(((tag: string) =>
      tag === 'a' ? anchor : originalCreateElement(tag)) as typeof document.createElement);

    const fixture = createComponent();
    paramMap$.next(convertToParamMap({ id: '123' }));

    fixture.componentInstance.downloadPdf();
    await Promise.resolve();
    await Promise.resolve();

    expect(clickSpy).toHaveBeenCalled();
    expect(anchor.download).toBe('Beleg_1058.pdf');
  });

  it('redirects to the not-found page when share() is called without an id', () => {
    const fixture = createComponent();
    fixture.componentInstance.share();

    expect(router.navigate).toHaveBeenCalledWith(['/page-not-found']);
  });

  it('opens the invoice PDF URL in a new tab when share() is called', () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const fixture = createComponent();
    paramMap$.next(convertToParamMap({ id: '123' }));

    fixture.componentInstance.share();

    expect(apiService.getInvoicePdfUrl).toHaveBeenCalledWith('123');
    expect(openSpy).toHaveBeenCalledWith('http://localhost:8080/createPdf/123', '_blank');
  });

  describe('getTaxLabel()', () => {
    it('shows the tax rate as a percentage when show_taxLetter is off', () => {
      const fixture = createComponent();
      apiService.getInvoice.mockReturnValue(of(makeInvoice({
        personalizationDto: { ...makeInvoice().personalizationDto, show_taxLetter: false },
      })));
      paramMap$.next(convertToParamMap({ id: '123' }));

      expect(fixture.componentInstance.getTaxLabel(20, 'A')).toBe('20%');
    });

    it('shows the tax rate as its letter code when show_taxLetter is on', () => {
      const fixture = createComponent();
      apiService.getInvoice.mockReturnValue(of(makeInvoice({
        personalizationDto: { ...makeInvoice().personalizationDto, show_taxLetter: true },
      })));
      paramMap$.next(convertToParamMap({ id: '123' }));

      expect(fixture.componentInstance.getTaxLabel(20, 'A')).toBe('A');
    });

    it('falls back to the percentage when show_taxLetter is on but no letter is available', () => {
      const fixture = createComponent();
      apiService.getInvoice.mockReturnValue(of(makeInvoice({
        personalizationDto: { ...makeInvoice().personalizationDto, show_taxLetter: true },
      })));
      paramMap$.next(convertToParamMap({ id: '123' }));

      expect(fixture.componentInstance.getTaxLabel(20, ' ')).toBe('20%');
    });
  });

  describe('getTaxSummaryLabel()', () => {
    it('shows just the percentage when show_taxLetter is off', () => {
      const fixture = createComponent();
      apiService.getInvoice.mockReturnValue(of(makeInvoice({
        personalizationDto: { ...makeInvoice().personalizationDto, show_taxLetter: false },
      })));
      paramMap$.next(convertToParamMap({ id: '123' }));

      expect(fixture.componentInstance.getTaxSummaryLabel(20, 'A')).toBe('20%');
    });

    it('shows the letter together with the percentage when show_taxLetter is on', () => {
      const fixture = createComponent();
      apiService.getInvoice.mockReturnValue(of(makeInvoice({
        personalizationDto: { ...makeInvoice().personalizationDto, show_taxLetter: true },
      })));
      paramMap$.next(convertToParamMap({ id: '123' }));

      expect(fixture.componentInstance.getTaxSummaryLabel(20, 'A')).toBe('A (20%)');
    });

    it('falls back to just the percentage when show_taxLetter is on but no letter is available', () => {
      const fixture = createComponent();
      apiService.getInvoice.mockReturnValue(of(makeInvoice({
        personalizationDto: { ...makeInvoice().personalizationDto, show_taxLetter: true },
      })));
      paramMap$.next(convertToParamMap({ id: '123' }));

      expect(fixture.componentInstance.getTaxSummaryLabel(20, ' ')).toBe('20%');
    });
  });

  describe('companyLogo', () => {
    it('is null before an invoice has loaded', () => {
      const fixture = createComponent();
      expect(fixture.componentInstance.companyLogo()).toBeNull();
    });

    it('is null when the company has no logo', () => {
      const fixture = createComponent();
      apiService.getInvoice.mockReturnValue(of(makeInvoice({
        personalizationDto: { ...makeInvoice().personalizationDto, companyDto: { logo: '' } as any },
      })));
      paramMap$.next(convertToParamMap({ id: '123' }));

      expect(fixture.componentInstance.companyLogo()).toBeNull();
    });

    it('is sanitized HTML when the company has a logo', () => {
      const fixture = createComponent();
      apiService.getInvoice.mockReturnValue(of(makeInvoice({
        personalizationDto: { ...makeInvoice().personalizationDto, companyDto: { logo: '<svg>logo</svg>' } as any },
      })));
      paramMap$.next(convertToParamMap({ id: '123' }));

      expect(fixture.componentInstance.companyLogo()).not.toBeNull();
    });
  });

  describe('customElementImage()', () => {
    it('returns null for a missing/empty image value', () => {
      const fixture = createComponent();
      expect(fixture.componentInstance.customElementImage(null)).toBeNull();
      expect(fixture.componentInstance.customElementImage(undefined)).toBeNull();
      expect(fixture.componentInstance.customElementImage('')).toBeNull();
    });

    it('returns sanitized HTML for a real image value', () => {
      const fixture = createComponent();
      expect(fixture.componentInstance.customElementImage('<svg>el</svg>')).not.toBeNull();
    });
  });

  describe('hasCustomElement()', () => {
    it('is false before an invoice has loaded', () => {
      const fixture = createComponent();
      expect(fixture.componentInstance.hasCustomElement(0)).toBe(false);
    });

    it('is false for an index that does not exist in the list', () => {
      const fixture = createComponent();
      apiService.getInvoice.mockReturnValue(of(makeInvoice({
        personalizationDto: { ...makeInvoice().personalizationDto, customElementsListDto: [] },
      })));
      paramMap$.next(convertToParamMap({ id: '123' }));

      expect(fixture.componentInstance.hasCustomElement(0)).toBe(false);
    });

    it('is false when the element at that index is marked empty', () => {
      const fixture = createComponent();
      apiService.getInvoice.mockReturnValue(of(makeInvoice({
        personalizationDto: {
          ...makeInvoice().personalizationDto,
          customElementsListDto: [{ isEmpty: true } as any],
        },
      })));
      paramMap$.next(convertToParamMap({ id: '123' }));

      expect(fixture.componentInstance.hasCustomElement(0)).toBe(false);
    });

    it('is true when the element at that index exists and is not empty', () => {
      const fixture = createComponent();
      apiService.getInvoice.mockReturnValue(of(makeInvoice({
        personalizationDto: {
          ...makeInvoice().personalizationDto,
          customElementsListDto: [{ isEmpty: false } as any],
        },
      })));
      paramMap$.next(convertToParamMap({ id: '123' }));

      expect(fixture.componentInstance.hasCustomElement(0)).toBe(true);
    });
  });

  describe('accentContrastColor', () => {
    it('picks black text for a light accent color', () => {
      const fixture = createComponent();
      apiService.getInvoice.mockReturnValue(of(makeInvoice({
        personalizationDto: { ...makeInvoice().personalizationDto, accentColor: '#ffffff' },
      })));
      paramMap$.next(convertToParamMap({ id: '123' }));

      expect(fixture.componentInstance.accentContrastColor()).toBe('#000000');
    });

    it('picks white text for a dark accent color', () => {
      const fixture = createComponent();
      apiService.getInvoice.mockReturnValue(of(makeInvoice({
        personalizationDto: { ...makeInvoice().personalizationDto, accentColor: '#000000' },
      })));
      paramMap$.next(convertToParamMap({ id: '123' }));

      expect(fixture.componentInstance.accentContrastColor()).toBe('#ffffff');
    });
  });

  describe('downloadPdf() error handling', () => {
    it('shows a visible error and allows retrying when the PDF request fails', async () => {
      const fixture = createComponent();
      apiService.getInvoicePdf.mockReturnValue(throwError(() => new Error('network error')));
      paramMap$.next(convertToParamMap({ id: '123' }));

      // let the preload's (also-failing) fetch settle first
      await Promise.resolve();
      await Promise.resolve();

      fixture.componentInstance.downloadPdf();
      await Promise.resolve();
      await Promise.resolve();

      expect(fixture.componentInstance.downloadError()).toBeTruthy();

      // retry should hit the API again instead of replaying the same cached rejection
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-url');
      vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
      apiService.getInvoicePdf.mockClear();
      apiService.getInvoicePdf.mockReturnValue(of(new Blob(['pdf-content'])));

      fixture.componentInstance.downloadPdf();
      await Promise.resolve();
      await Promise.resolve();

      expect(apiService.getInvoicePdf).toHaveBeenCalledTimes(1);
      expect(fixture.componentInstance.downloadError()).toBeNull();
    });
  });
});
