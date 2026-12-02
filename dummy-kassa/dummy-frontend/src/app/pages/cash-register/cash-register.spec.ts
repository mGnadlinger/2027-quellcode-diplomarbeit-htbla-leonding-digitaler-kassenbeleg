import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { CashRegister } from './cash-register';
import { ApiService } from '../../service/api';
import { TriggerResponse } from '../../models/triggerResponse';

const STORAGE_KEY = 'cashRegister.personalizationCode';

describe('CashRegister', () => {
  let component: CashRegister;
  let fixture: ComponentFixture<CashRegister>;
  let apiService: { createInvoice: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    sessionStorage.clear();
    apiService = { createInvoice: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [CashRegister],
      providers: [{ provide: ApiService, useValue: apiService }],
    }).compileComponents();

    fixture = TestBed.createComponent(CashRegister);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('selectInvoice() updates the usedDemoInvoice signal', () => {
    expect(component.usedDemoInvoice()).toBe(1);

    component.selectInvoice(5);

    expect(component.usedDemoInvoice()).toBe(5);
  });

  describe('onPersonalizationCodeChange()', () => {
    it('updates the personalizationCode signal and clears a previous error', () => {
      component.personalizationCodeError.set('some error');

      component.onPersonalizationCodeChange('AB12-CD34');

      expect(component.personalizationCode()).toBe('AB12-CD34');
      expect(component.personalizationCodeError()).toBeNull();
    });

    it('persists the code to sessionStorage', () => {
      component.onPersonalizationCodeChange('AB12-CD34');

      expect(sessionStorage.getItem(STORAGE_KEY)).toBe('AB12-CD34');
    });
  });

  describe('goBack()', () => {
    it('sets the response signal back to false', () => {
      component.response.set(true);

      component.goBack();

      expect(component.response()).toBe(false);
    });
  });

  describe('createQRCode()', () => {
    it('shows an error and does not call the API when the personalization code is blank', () => {
      component.personalizationCode.set('   ');

      component.createQRCode();

      expect(component.personalizationCodeError()).toBeTruthy();
      expect(apiService.createInvoice).not.toHaveBeenCalled();
    });

    it('sets response, qrcode and invoiceUrl on a successful call', () => {
      component.personalizationCode.set('AB12-CD34');
      const mockResponse: TriggerResponse = { qrCode: '<svg>qr</svg>', invoiceUrl: 'http://localhost:8081/invoice/1' };
      apiService.createInvoice.mockReturnValue(of(mockResponse));

      component.createQRCode();

      expect(apiService.createInvoice).toHaveBeenCalledWith(component.usedDemoInvoice(), 'AB12-CD34');
      expect(component.response()).toBe(true);
      expect(component.invoiceUrl()).toBe(mockResponse.invoiceUrl);
      expect(component.qrcode()).toBeTruthy();
    });

    it('sets response back to false and shows an error message when the API call fails', () => {
      component.personalizationCode.set('AB12-CD34');
      apiService.createInvoice.mockReturnValue(throwError(() => new Error('network error')));

      component.createQRCode();

      expect(component.response()).toBe(false);
      expect(component.err()).toBeTruthy();
    });
  });
});
