import {Component, computed, inject, OnDestroy, OnInit, signal} from '@angular/core';
import {CurrencyPipe, DatePipe, NgClass, NgTemplateOutlet} from '@angular/common';
import {DomSanitizer, SafeHtml} from '@angular/platform-browser';
import {catchError, forkJoin, of, Subscription, switchMap} from 'rxjs';
import {ApiService} from '../../service/api-service';
import {CurrentUserService} from '../../service/current-user-service';
import {InvoiceSummaryDto} from '../../core/models/invoice-summary-dto';
import {CompanyAddressDto} from '../../core/models/company-address-dto';
import {PersonalizationOverviewDto} from '../../core/models/personalization-overview-dto';
import {InvoiceDto} from '../../core/models/invoice-dto';
import {ReceiptSkeleton} from '../receipt-skeleton/receipt-skeleton';

@Component({
  selector: 'app-invoice-overview',
  imports: [
    CurrencyPipe,
    DatePipe,
    NgClass,
    NgTemplateOutlet,
    ReceiptSkeleton
  ],
  templateUrl: './invoice-overview.html',
  styleUrl: './invoice-overview.css',
})
export class InvoiceOverview implements OnInit, OnDestroy {
  private http = inject(ApiService);
  private currentUserService = inject(CurrentUserService);
  protected sanitizer = inject(DomSanitizer);

  // Accent color as a hex value (e.g. for branding/theming)
  accentColor = signal('#ff701a');

  // Accent color actually shown in the preview: the loaded invoice's own accent color while one is
  // selected, otherwise the editable demo color above.
  readonly effectiveAccentColor = computed(() => this.selectedInvoice()?.personalizationDto?.accentColor || this.accentColor());

  // Determines, based on the perceived brightness of the accent color, whether the text/border
  // on the action buttons should be black (light color) or white (dark color).
  readonly accentContrastColor = computed(() => (this.isColorDark(this.effectiveAccentColor()) ? '#ffffff' : '#000000'));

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

  // ========== Real invoices, loaded from the backend ==========

  invoices = signal<InvoiceSummaryDto[]>([]);
  invoicesLoading = signal(true);

  // Every personalization the user has, including ones without any invoices yet
  personalizations = signal<PersonalizationOverviewDto[]>([]);

  // Cards are shown newest first
  readonly sortedInvoices = computed(() =>
    [...this.invoices()].sort((a, b) => new Date(b.receiptDate).getTime() - new Date(a.receiptDate).getTime())
  );

  // One group per personalization (even those without invoices, so their cash-register code is
  // still visible/copyable), labeled with its company name + address. Groups with invoices come
  // first, newest invoice first; groups without any invoice are appended at the end.
  readonly invoiceGroups = computed(() => {
    const invoicesByPersonalizationId = new Map<number, InvoiceSummaryDto[]>();
    for (const invoice of this.sortedInvoices()) {
      if (invoice.personalizationId === null) {
        continue;
      }
      const list = invoicesByPersonalizationId.get(invoice.personalizationId) ?? [];
      list.push(invoice);
      invoicesByPersonalizationId.set(invoice.personalizationId, list);
    }

    const groups = this.personalizations().map(personalization => ({
      personalizationId: personalization.id,
      heading: this.formatCompanyHeading(personalization.company),
      cashRegisterId: personalization.personalizationCashRegisterId,
      invoices: invoicesByPersonalizationId.get(personalization.id) ?? [],
    }));

    return [...groups].sort((a, b) => {
      const aDate = a.invoices[0]?.receiptDate;
      const bDate = b.invoices[0]?.receiptDate;
      if (!aDate && !bDate) return 0;
      if (!aDate) return 1;
      if (!bDate) return -1;
      return new Date(bDate).getTime() - new Date(aDate).getTime();
    });
  });

  // Builds the group heading as "name, street houseNumber, postalCode city", joined with an
  // em dash after the name (e.g. "Acme Inc – Main St 1, 1010 Vienna"); any missing part is
  // dropped rather than leaving stray separators.
  private formatCompanyHeading(company: CompanyAddressDto | null): string {
    if (!company) {
      return 'Unbekannte Firma';
    }
    const streetLine = [company.street, company.houseNumber].filter(Boolean).join(' ');
    const cityLine = [company.postalCode, company.city].filter(Boolean).join(' ');
    return [company.name, [streetLine, cityLine].filter(Boolean).join(', ')].filter(Boolean).join(' – ');
  }

  // Personalization ids whose cash-register code is currently shown in plaintext (hidden behind dots otherwise)
  revealedCashRegisterIds = signal<ReadonlySet<number | null>>(new Set());

  // Personalization id that just got its code copied, used to briefly show a "kopiert" confirmation
  copiedCashRegisterId = signal<number | null>(null);

  /** Toggles the cash-register code for this personalization between dots and plaintext. */
  toggleCashRegisterVisibility(personalizationId: number | null): void {
    const revealed = new Set(this.revealedCashRegisterIds());
    if (revealed.has(personalizationId)) {
      revealed.delete(personalizationId);
    } else {
      revealed.add(personalizationId);
    }
    this.revealedCashRegisterIds.set(revealed);
  }

  /** Copies the cash-register code to the clipboard and briefly shows a "kopiert" confirmation. */
  copyCashRegisterId(personalizationId: number | null, cashRegisterId: string): void {
    this.writeToClipboard(cashRegisterId).then(() => {
      this.copiedCashRegisterId.set(personalizationId);
      setTimeout(() => {
        if (this.copiedCashRegisterId() === personalizationId) {
          this.copiedCashRegisterId.set(null);
        }
      }, 1500);
    });
  }

  // navigator.clipboard only exists in secure contexts (HTTPS or localhost) - e.g. it's undefined
  // when the app is opened via a plain-HTTP LAN address, which silently no-ops the whole optional
  // chain below. document.execCommand('copy') is deprecated but still works there as a fallback.
  private writeToClipboard(text: string): Promise<void> {
    if (navigator.clipboard) {
      return navigator.clipboard.writeText(text);
    }

    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    try {
      document.execCommand('copy');
      return Promise.resolve();
    } catch (err) {
      return Promise.reject(err);
    } finally {
      textarea.remove();
    }
  }

  selectedInvoiceId = signal<string | null>(null);
  selectedInvoice = signal<InvoiceDto | null>(null);
  selectedInvoiceLoading = signal(false);

  // Error message shown in the preview when loading the selected invoice fails
  selectedInvoiceError = signal<string | null>(null);

  // Whether the preview should show its card styling (accent bar, background, border) -
  // hidden while no invoice is selected so only the plain hint text remains
  readonly hasSelectedInvoice = computed(() => this.selectedInvoiceLoading() || this.selectedInvoice() !== null);

  private eventSubscription?: Subscription;

  ngOnInit(): void {
    this.loadInvoicesAndPersonalizations();

    // refetch whenever any invoice is created (e.g. by the cash register), instead of polling
    this.eventSubscription = this.http.invoiceEvents().subscribe({
      next: () => this.loadInvoicesAndPersonalizations(),
      error: (err) => console.error('Invoice event stream failed:', err),
    });
  }

  ngOnDestroy(): void {
    this.eventSubscription?.unsubscribe();
  }

  private loadInvoicesAndPersonalizations(): void {
    this.currentUserService.resolveCurrentUserId().pipe(
      switchMap(userId => forkJoin({
        // no invoices yet is a valid state (e.g. a freshly created personalization) - the backend
        // returns 404 for that, so treat it the same as an empty list instead of an error
        invoices: this.http.getAllInvoices(userId).pipe(catchError(() => of([]))),
        personalizations: this.http.getPersonalizationsForUser(userId),
      }))
    ).subscribe({
      next: ({ invoices, personalizations }) => {
        this.invoices.set(invoices);
        this.personalizations.set(personalizations);
        this.invoicesLoading.set(false);
      },
      error: (err) => {
        console.error('Failed to load invoices:', err);
        this.invoicesLoading.set(false);
      }
    });
  }

  /** Loads the given invoice into the preview; clicking the already-selected card again deselects it. */
  selectInvoice(publicId: string): void {
    if (this.selectedInvoiceId() === publicId) {
      this.selectedInvoiceId.set(null);
      this.selectedInvoice.set(null);
      return;
    }

    this.selectedInvoiceId.set(publicId);
    this.selectedInvoice.set(null);
    this.selectedInvoiceLoading.set(true);
    this.selectedInvoiceError.set(null);

    this.http.getInvoice(publicId).subscribe({
      next: (data) => {
        this.selectedInvoice.set(data);
        this.selectedInvoiceLoading.set(false);
      },
      error: (err) => {
        console.error('Failed to load invoice:', err);
        this.selectedInvoiceLoading.set(false);
        this.selectedInvoiceError.set('Rechnung konnte nicht geladen werden. Bitte versuche es erneut.');
      }
    });
  }

  readonly selectedCompanyLogo = computed<SafeHtml | null>(() => {
    const logo = this.selectedInvoice()?.personalizationDto?.companyDto?.logo;
    return logo ? this.sanitizer.bypassSecurityTrustHtml(logo) : null;
  });

  readonly selectedReceiptQrCode = computed<SafeHtml | null>(() => {
    const qrCode = this.selectedInvoice()?.receiptQrCode;
    return qrCode ? this.sanitizer.bypassSecurityTrustHtml(qrCode) : null;
  });

  // Custom element images arrive as self-contained SVG strings, normalized on the backend
  // the same way companyDto.logo is - rendered directly via [innerHTML].
  customElementImage(imageValue: string | null | undefined): SafeHtml | null {
    return imageValue ? this.sanitizer.bypassSecurityTrustHtml(imageValue) : null;
  }

  /** Returns the VAT rate either as "20%" or, if the invoice's personalization opted in, as its letter code (e.g. "A"). */
  getRealTaxLabel(ratePercent: number, letter: string | null | undefined): string {
    if (this.selectedInvoice()?.personalizationDto?.show_taxLetter && letter && letter.trim() !== '') {
      return letter;
    }
    return `${ratePercent}%`;
  }

}
