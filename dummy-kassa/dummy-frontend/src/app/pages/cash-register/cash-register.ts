import { Component, inject, signal } from '@angular/core';
import { ApiService } from '../../service/api';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import {TriggerResponse} from '../../models/triggerResponse';

export interface DemoProduct {
  name: string;
  qty: number;
  /** Line total (qty x unit price), in EUR. */
  lineTotal: number;
}

export interface DemoInvoice {
  /** First (max. 5) line items of the invoice, for the preview. */
  products: DemoProduct[];
  /** Actual number of distinct line items on the invoice (can be > products.length). */
  itemCount: number;
  /** Grand total of the invoice (sum of all line items, not just the ones shown), in EUR. */
  total: number;
}

/** First products + grand total per demo invoice (from the backend's sample data), for the preview on the selection buttons. */
const DEMO_INVOICES: Record<number, DemoInvoice> = {
  1: {
    products: [
      { name: 'Laser Mouse USB', qty: 1, lineTotal: 39.90 },
      { name: 'Stromkabel 1,8 m', qty: 1, lineTotal: 1.80 },
      { name: 'Druckpatrone BMD-Edition schwarz für HP Officejet 4620', qty: 1, lineTotal: 19.90 },
    ],
    itemCount: 3,
    total: 61.60,
  },
  2: {
    products: [
      { name: 'Ersatzteileset für HP Officejet 4620', qty: 1, lineTotal: 12.00 },
      { name: 'Reparatur HP Officejet 4620', qty: 1, lineTotal: 126.00 },
    ],
    itemCount: 2,
    total: 138.00,
  },
  3: {
    products: [
      { name: 'Apple MacBook Pro 15" 4 GB', qty: 1, lineTotal: 2199.00 },
      { name: 'Service - Einrichtung MacBook', qty: 1, lineTotal: 126.00 },
    ],
    itemCount: 2,
    total: 2325.00,
  },
  4: {
    products: [
      { name: 'Kochbuch Alpenküche', qty: 1, lineTotal: 24.90 },
      { name: 'BMD Tasse', qty: 2, lineTotal: 13.00 },
      { name: 'USB-Stick 32GB', qty: 1, lineTotal: 14.90 },
    ],
    itemCount: 3,
    total: 52.80,
  },
  5: {
    products: [
      { name: 'Schnittblumen Strauß', qty: 1, lineTotal: 18.00 },
      { name: 'Gartenerde 20L', qty: 3, lineTotal: 13.50 },
      { name: 'Fachbuch Botanik', qty: 1, lineTotal: 32.00 },
    ],
    itemCount: 3,
    total: 63.50,
  },
  6: {
    products: [
      { name: 'Kreuzschlitzschraube 4x30', qty: 5, lineTotal: 6.00 },
      { name: 'Holzbohrer 8mm', qty: 2, lineTotal: 7.00 },
      { name: 'Malerkrepp 30mm', qty: 4, lineTotal: 7.20 },
      { name: 'Arbeitshandschuhe Gr.9', qty: 1, lineTotal: 4.90 },
      { name: 'LED Leuchtmittel E27', qty: 3, lineTotal: 8.70 },
    ],
    itemCount: 20,
    total: 146.40,
  },
  7: {
    products: [
      { name: 'Vollkornbrot', qty: 1, lineTotal: 3.20 },
      { name: 'Bio-Eier', qty: 1, lineTotal: 3.80 },
      { name: 'Milch 1L', qty: 3, lineTotal: 3.60 },
      { name: 'Butter 250g', qty: 2, lineTotal: 4.80 },
      { name: 'Käse Gouda 300g', qty: 1, lineTotal: 4.50 },
    ],
    itemCount: 27,
    total: 102.29,
  },
  8: {
    products: [
      { name: 'Orchidee im Topf', qty: 1, lineTotal: 16.90 },
    ],
    itemCount: 1,
    total: 16.90,
  },
  9: {
    products: [
      { name: 'Museumseintritt Erwachsene', qty: 2, lineTotal: 24.00 },
      { name: 'Museumseintritt Kinder', qty: 1, lineTotal: 6.00 },
      { name: 'Souvenir Postkarten-Set', qty: 1, lineTotal: 4.50 },
      { name: 'Museumsführer Buch', qty: 1, lineTotal: 14.90 },
      { name: 'Kaffee to go', qty: 2, lineTotal: 6.40 },
    ],
    itemCount: 6,
    total: 60.00,
  },
};

const PERSONALIZATION_CODE_STORAGE_KEY = 'cashRegister.personalizationCode';

@Component({
  selector: 'app-cash-register',
  standalone: true,
  imports: [],
  templateUrl: './cash-register.html',
  styleUrl: './cash-register.css',
})
export class CashRegister {
  api = inject(ApiService);
  sanitizer = inject(DomSanitizer);

  demoInvoices = DEMO_INVOICES;

  usedDemoInvoice = signal(1)
  response = signal(false);
  loading = signal(false);
  qrcode = signal<SafeHtml | null>(null);
  invoiceUrl = signal<string | null>(null);
  err = signal<string | null>(null);

  personalizationCode = signal(sessionStorage.getItem(PERSONALIZATION_CODE_STORAGE_KEY) ?? '');
  personalizationCodeError = signal<string | null>(null);

  selectInvoice(value: number) {
    this.usedDemoInvoice.set(value);
  }

  onPersonalizationCodeChange(value: string) {
    this.personalizationCode.set(value);
    this.personalizationCodeError.set(null);
    sessionStorage.setItem(PERSONALIZATION_CODE_STORAGE_KEY, value);
  }

  /** Returns from the full-screen QR-Code view back to the input form (selections are kept). */
  goBack(): void {
    this.response.set(false);
  }

  createQRCode() {
    if (!this.personalizationCode().trim()) {
      this.personalizationCodeError.set('Bitte einen Personalisierungscode eingeben.');
      return;
    }

    console.log('Now sending Request for QR code');
    this.err.set(null);
    this.loading.set(true);

    this.api.createInvoice(this.usedDemoInvoice(), this.personalizationCode()).subscribe({
      next: (data: TriggerResponse) => {
        this.loading.set(false);
        this.response.set(true);
        this.qrcode.set(this.sanitizer.bypassSecurityTrustHtml(data.qrCode));
        this.invoiceUrl.set(data.invoiceUrl);
      },
      error: (err) => {
        this.loading.set(false);
        this.response.set(false);
        this.err.set('Beim Laden des QR-Codes ist ein Fehler aufgetreten.');
        console.error('Fehler beim Laden des QR-Codes:', err);
      },
    });
  }
}
