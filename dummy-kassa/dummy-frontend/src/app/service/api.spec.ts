import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { ApiService } from './api';

const API_BASE = '/api';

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

  it('createInvoice() sends a POST request without a query param when personalizationCode is null', () => {
    const mockResponse = { qrCode: '<svg></svg>', invoiceUrl: 'http://localhost:8081/invoice/1' };

    service.createInvoice(1, null).subscribe(result => {
      expect(result).toEqual(mockResponse);
    });

    const req = httpMock.expectOne(`${API_BASE}/trigger/1`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();
    req.flush(mockResponse);
  });

  it('createInvoice() sends a POST request without a query param when personalizationCode is an empty string', () => {
    const mockResponse = { qrCode: '<svg></svg>', invoiceUrl: 'http://localhost:8081/invoice/1' };

    service.createInvoice(1, '').subscribe(result => {
      expect(result).toEqual(mockResponse);
    });

    const req = httpMock.expectOne(`${API_BASE}/trigger/1`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();
    req.flush(mockResponse);
  });

  it('createInvoice() appends the encoded personalizationCode as a query param when it is non-empty', () => {
    const mockResponse = { qrCode: '<svg></svg>', invoiceUrl: 'http://localhost:8081/invoice/1' };

    service.createInvoice(1, 'AB 12/34').subscribe(result => {
      expect(result).toEqual(mockResponse);
    });

    const req = httpMock.expectOne(`${API_BASE}/trigger/1?personalizationCode=${encodeURIComponent('AB 12/34')}`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();
    req.flush(mockResponse);
  });
});
