import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { ApiService } from './api-service';
import { PersonalizationCreatePayload } from '../core/models/personalization-create-payload';
import { PersonalizationOverviewDto } from '../core/models/personalization-overview-dto';
import { PersonalizationDto } from '../core/models/personalization-dto';

const API_BASE = '/api';

class FakeEventSource {
  static instances: FakeEventSource[] = [];
  onmessage: ((event: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  close = vi.fn();

  constructor(public url: string) {
    FakeEventSource.instances.push(this);
  }
}

describe('ApiService', () => {
  let service: ApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(ApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('getInvoice() sends a GET request to /invoices/search/:id', () => {
    const mockInvoice = { receiptNumber: 1058 };

    service.getInvoice('123').subscribe(result => {
      expect(result).toEqual(mockInvoice);
    });

    const req = httpMock.expectOne(`${API_BASE}/invoices/search/123`);
    expect(req.request.method).toBe('GET');
    req.flush(mockInvoice);
  });

  it('getAllInvoices() sends a GET request to /invoices/all/:userId', () => {
    const mockInvoices = [{
      publicId: 'abc-123',
      receiptNumber: 1058,
      receiptDate: '2026-07-21T14:52:12',
      receiptSum: 61.6,
      personalizationId: 1,
      personalizationCashRegisterId: '11111111-1111-1111-1111-111111111111',
      company: { name: 'Musterfirma GmbH', street: 'Hauptstraße', houseNumber: '1', city: 'Steyr', postalCode: '4400', country: 'AUT' },
    }];

    service.getAllInvoices(1).subscribe(result => {
      expect(result).toEqual(mockInvoices);
    });

    const req = httpMock.expectOne(`${API_BASE}/invoices/all/1`);
    expect(req.request.method).toBe('GET');
    req.flush(mockInvoices);
  });

  it('getAllUsers() sends a GET request to /userPersonalization/users', () => {
    const mockUsers = [{ id: 1, name: 'Test User', email: 'test1@example.com' }];

    service.getAllUsers().subscribe(result => {
      expect(result).toEqual(mockUsers);
    });

    const req = httpMock.expectOne(`${API_BASE}/userPersonalization/users`);
    expect(req.request.method).toBe('GET');
    req.flush(mockUsers);
  });

  it('login() sends a GET request to /userPersonalization/login with name and email as query params', () => {
    const mockUser = { id: 1, name: 'Test User', email: 'test1@example.com' };

    service.login('Test User', 'test1@example.com').subscribe(result => {
      expect(result).toEqual(mockUser);
    });

    const req = httpMock.expectOne(
      `${API_BASE}/userPersonalization/login?name=Test%20User&email=test1@example.com`
    );
    expect(req.request.method).toBe('GET');
    req.flush(mockUser);
  });

  it('registerUser() sends a POST request with the payload as the body', () => {
    const payload = {
      name: 'Test User',
      email: 'test1@example.com',
      company: {
        logo: '',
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
      accentColor: '#ff701a',
    };
    const mockResponse = { id: 1, name: payload.name, email: payload.email };

    service.registerUser(payload).subscribe(result => {
      expect(result).toEqual(mockResponse);
    });

    const req = httpMock.expectOne(`${API_BASE}/userPersonalization/saveUser`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush(mockResponse);
  });

  it('getInvoicePdf() sends a GET request expecting a blob response', () => {
    const mockBlob = new Blob(['pdf-content'], { type: 'application/pdf' });

    service.getInvoicePdf('123').subscribe(result => {
      expect(result).toEqual(mockBlob);
    });

    const req = httpMock.expectOne(`${API_BASE}/createPdf/123`);
    expect(req.request.method).toBe('GET');
    expect(req.request.responseType).toBe('blob');
    req.flush(mockBlob);
  });

  it('getInvoicePdfUrl() returns the PDF URL without making a request', () => {
    expect(service.getInvoicePdfUrl('123')).toBe(`${API_BASE}/createPdf/123`);
    httpMock.expectNone(`${API_BASE}/createPdf/123`);
  });

  it('createPersonalization() sends a POST request with the payload as the body', () => {
    const payload: PersonalizationCreatePayload = {
      userId: 1,
      company: {
        logo: '',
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
      accentColor: '#ff701a',
      customElementsList: [],
      show_invoicePosition: true,
      show_unitPrice: true,
      show_taxLetter: false,
    };

    service.createPersonalization(payload).subscribe(result => {
      expect(result).toEqual(payload);
    });

    const req = httpMock.expectOne(`${API_BASE}/saveInvoicePersonalization/personalization`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush(payload);
  });

  it('getPersonalizationsForUser() sends a GET request to /userPersonalization/:userId/personalizations', () => {
    const mockPersonalizations: PersonalizationOverviewDto[] = [{
      id: 1,
      personalizationCashRegisterId: '11111111-1111-1111-1111-111111111111',
      name: 'Hauptfiliale',
      company: {
        name: 'Musterfirma GmbH',
        street: 'Hauptstraße',
        houseNumber: '1',
        city: 'Steyr',
        postalCode: '4400',
        country: 'AUT',
      },
    }];

    service.getPersonalizationsForUser(1).subscribe(result => {
      expect(result).toEqual(mockPersonalizations);
    });

    const req = httpMock.expectOne(`${API_BASE}/userPersonalization/1/personalizations`);
    expect(req.request.method).toBe('GET');
    req.flush(mockPersonalizations);
  });

  it('getPersonalizationDetail() sends a GET request to /saveInvoicePersonalization/personalization/:id', () => {
    const mockDetail: PersonalizationDto = {
      companyDto: {
        logo: '',
        logoBase64: 'base64-data',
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
      accentColor: '#ff701a',
      customElementsListDto: [],
      show_invoicePosition: true,
      show_unitPrice: true,
      show_taxLetter: false,
    };

    service.getPersonalizationDetail(1).subscribe(result => {
      expect(result).toEqual(mockDetail);
    });

    const req = httpMock.expectOne(`${API_BASE}/saveInvoicePersonalization/personalization/1`);
    expect(req.request.method).toBe('GET');
    req.flush(mockDetail);
  });

  it('updatePersonalization() sends a PUT request with the payload as the body', () => {
    const payload: PersonalizationCreatePayload = {
      userId: 1,
      company: {
        logo: '',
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
      accentColor: '#ff701a',
      customElementsList: [],
      show_invoicePosition: true,
      show_unitPrice: true,
      show_taxLetter: false,
    };
    const mockResponse = { id: 1 };

    service.updatePersonalization(1, payload).subscribe(result => {
      expect(result).toEqual(mockResponse);
    });

    const req = httpMock.expectOne(`${API_BASE}/saveInvoicePersonalization/personalization/1`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(payload);
    req.flush(mockResponse);
  });

  it('renamePersonalization() sends a PATCH request to /saveInvoicePersonalization/personalization/:id/name with the new name', () => {
    service.renamePersonalization(1, 'Filiale Steyr').subscribe(result => {
      expect(result).toBeNull();
    });

    const req = httpMock.expectOne(`${API_BASE}/saveInvoicePersonalization/personalization/1/name`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ name: 'Filiale Steyr' });
    req.flush(null);
  });

  describe('invoiceEvents()', () => {
    let originalEventSource: typeof EventSource;

    beforeEach(() => {
      originalEventSource = (globalThis as any).EventSource;
      FakeEventSource.instances = [];
      (globalThis as any).EventSource = FakeEventSource;
    });

    afterEach(() => {
      (globalThis as any).EventSource = originalEventSource;
    });

    it('opens an EventSource connection to /invoices/events when subscribed to', () => {
      service.invoiceEvents().subscribe();

      expect(FakeEventSource.instances).toHaveLength(1);
      expect(FakeEventSource.instances[0].url).toBe(`${API_BASE}/invoices/events`);
    });

    it('emits the event data when the EventSource receives a message', () => {
      const received: string[] = [];
      service.invoiceEvents().subscribe(value => received.push(value));

      const instance = FakeEventSource.instances[0];
      instance.onmessage?.({ data: 'invoice-created' });

      expect(received).toEqual(['invoice-created']);
    });

    it('closes the EventSource connection when the subscription is torn down', () => {
      const subscription = service.invoiceEvents().subscribe();
      const instance = FakeEventSource.instances[0];

      subscription.unsubscribe();

      expect(instance.close).toHaveBeenCalled();
    });

    it('does not error the Observable when the EventSource reports an error', () => {
      const errorSpy = vi.fn();
      service.invoiceEvents().subscribe({ error: errorSpy });

      const instance = FakeEventSource.instances[0];
      expect(() => instance.onerror?.()).not.toThrow();
      expect(errorSpy).not.toHaveBeenCalled();
    });
  });
});
