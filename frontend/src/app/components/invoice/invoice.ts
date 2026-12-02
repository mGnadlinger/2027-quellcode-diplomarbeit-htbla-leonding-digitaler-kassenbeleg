import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {ActivatedRoute, Router} from '@angular/router';
import {ApiService} from '../../service/api-service';
import {InvoiceDto} from '../../core/models/invoice-dto';
import {DatePipe, NgClass, NgTemplateOutlet} from '@angular/common';
import {DomSanitizer, SafeHtml} from '@angular/platform-browser';
import {firstValueFrom} from 'rxjs';
import {ReceiptSkeleton} from '../receipt-skeleton/receipt-skeleton';

@Component({
  selector: 'app-invoice',
  imports: [DatePipe, NgTemplateOutlet, NgClass, ReceiptSkeleton],
  templateUrl: './invoice.html',
  styleUrl: './invoice.css',
})
export class Invoice implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private http = inject(ApiService);
  protected sanitizer = inject(DomSanitizer);

  invoice = signal<InvoiceDto | null>(null);
  loading = signal(true);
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

  private invoiceId: string | null = null;
  private pdfBlobPromise: Promise<Blob> | null = null;

  // Error message shown near the download button when fetching/saving the PDF fails
  downloadError = signal<string | null>(null);

  receiptQrCode = computed<SafeHtml | null>(() => {
    const qrCode = this.invoice()?.receiptQrCode;
    return qrCode ? this.sanitizer.bypassSecurityTrustHtml(qrCode) : null;
  });

  companyLogo = computed<SafeHtml | null>(() => {
    const logoString = this.invoice()?.personalizationDto?.companyDto?.logo;
    return logoString ? this.sanitizer.bypassSecurityTrustHtml(logoString) : null;
  });

  // Custom element images arrive as self-contained SVG strings, normalized on the backend
  // the same way companyDto.logo is (see PersonalizationDtoService.toSvgString) - rendered
  // directly via [innerHTML], the same way as the company logo above.
  customElementImage(imageValue: string | null | undefined): SafeHtml | null {
    return imageValue ? this.sanitizer.bypassSecurityTrustHtml(imageValue) : null;
  }

  // Personalizations created without going through the full customize flow (e.g. the initial
  // personalization from the signup form) have an empty customElementsListDto, so indices 0-3
  // aren't guaranteed to exist - this checks presence before reading isEmpty.
  hasCustomElement(index: number): boolean {
    const el = this.invoice()?.personalizationDto?.customElementsListDto?.[index];
    return !!el && !el.isEmpty;
  }

  /** Returns the VAT rate either as "20%" or, if the personalization opted in, as its letter code (e.g. "A"). */
  getTaxLabel(ratePercent: number, letter: string | null | undefined): string {
    if (this.invoice()?.personalizationDto?.show_taxLetter && letter && letter.trim() !== '') {
      return letter;
    }
    return `${ratePercent}%`;
  }

  /**
   * Label for the VAT summary/breakdown: unlike getTaxLabel() (used in the invoice table), this
   * keeps the percentage alongside the letter (e.g. "A (20%)") so it's still clear which rate the
   * letter stands for, instead of just "20%" or just "A".
   */
  getTaxSummaryLabel(ratePercent: number, letter: string | null | undefined): string {
    if (this.invoice()?.personalizationDto?.show_taxLetter && letter && letter.trim() !== '') {
      return `${letter} (${ratePercent}%)`;
    }
    return `${ratePercent}%`;
  }


  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      const id = params.get('id');

      if (!id) {
        this.router.navigate(['/page-not-found']);
        return;
      }

      this.invoiceId = id;
      this.http.getInvoice(id).subscribe({
        next: (data) => {
          this.invoice.set(data);
          this.loading.set(false);
          if (data.personalizationDto.accentColor) {
            this.accentColor.set(data.personalizationDto.accentColor);
          }
          // Preload the PDF right away so the download button responds without delay
          this.getPdfBlob();
        },
        error: (err) => {
          console.error('Failed to load invoice:', err);
          this.router.navigate(['/page-not-found']);
        }
      });

      // Fire-and-forget: a failed view count must never block showing the invoice itself
      this.http.trackInvoiceView(id).subscribe({
        error: (err) => console.error('Failed to record invoice view:', err),
      });
    });
  }

  downloadPdf(): void {
    const promise = this.getPdfBlob();
    if (!promise) {
      this.router.navigate(['/page-not-found']);
      return;
    }

    this.downloadError.set(null);
    promise
      .then(blob => this.triggerDownload(blob, this.filename()))
      .catch(err => {
        console.error('Failed to download PDF:', err);
        this.downloadError.set('PDF konnte nicht heruntergeladen werden. Bitte versuche es erneut.');
        // Drop the cached (now-rejected) promise so the next click actually retries the request
        // instead of replaying the same failure forever.
        this.pdfBlobPromise = null;
      });
  }

  // Opens the PDF directly in the browser (a real document, not a client-side blob) so the phone's
  // native share button can be used. navigator.share() with a File built in JS is not reliable for
  // this: target apps like BMD Go, which register as document importers (not as classic share
  // extensions), don't show up in that share sheet.
  // Only visible on mobile, see .share-button in invoice.css.
  share(): void {
    if (!this.invoiceId) {
      this.router.navigate(['/page-not-found']);
      return;
    }

    window.open(this.http.getInvoicePdfUrl(this.invoiceId), '_blank');
  }

  private filename(): string {
    const receiptNumber = this.invoice()?.receiptNumber;
    return receiptNumber ? `Beleg_${receiptNumber}.pdf` : `rechnung-${this.invoiceId}.pdf`;
  }

  private getPdfBlob(): Promise<Blob> | null {
    if (!this.invoiceId) {
      return null;
    }
    if (!this.pdfBlobPromise) {
      this.pdfBlobPromise = firstValueFrom(this.http.getInvoicePdf(this.invoiceId));
    }
    return this.pdfBlobPromise;
  }

  private triggerDownload(blob: Blob, filename: string): void {
    // Deliberately re-type the blob as octet-stream, otherwise some browsers open
    // application/pdf blobs in the built-in PDF viewer instead of downloading them.
    const url = window.URL.createObjectURL(new Blob([blob], {type: 'application/octet-stream'}));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => window.URL.revokeObjectURL(url), 1000);
  }
}
