import {inject, Injectable} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {InvoiceDto} from '../core/models/invoice-dto';
import {InvoiceSummaryDto} from '../core/models/invoice-summary-dto';
import {PersonalizationSummaryDto} from '../core/models/personalization-summary-dto';
import {PersonalizationCreatePayload} from '../core/models/personalization-create-payload';
import {PersonalizationOverviewDto} from '../core/models/personalization-overview-dto';
import {PersonalizationDto} from '../core/models/personalization-dto';
import {UserSummaryDto} from '../core/models/user-summary-dto';
import {UserCreatePayload} from '../core/models/user-create-payload';
import {Observable} from 'rxjs';

// Relative path, proxied to the backend by nginx (see docker/nginx.conf) - works
// regardless of the host/IP the app is actually served from.
const API_BASE = '/api';

@Injectable({ providedIn: 'root' })
export class ApiService {
  http = inject(HttpClient);

  /** Fetches the invoice data (line items, totals, QR code, ...) matching the given id. */
  getInvoice(id: string) {
    return this.http.get<InvoiceDto>(`${API_BASE}/invoices/search/${id}`);
  }

  /**
   * Records one open of the public invoice link, incrementing its viewCount. Call only from the
   * public /invoice/:id page (e.g. opened via the QR code) - not from internal previews, so the
   * count reflects actual customer-facing link opens.
   */
  trackInvoiceView(id: string): Observable<void> {
    return this.http.post<void>(`${API_BASE}/invoices/${id}/view`, null);
  }

  /** Fetches the given user's invoices as lightweight summaries (date, receipt number, total amount), for the invoice overview list. */
  getAllInvoices(userId: number): Observable<InvoiceSummaryDto[]> {
    return this.http.get<InvoiceSummaryDto[]>(`${API_BASE}/invoices/all/${userId}`);
  }

  /** Fetches all users as id + name + email, used to resolve "the current user" until a real login flow exists. */
  getAllUsers(): Observable<UserSummaryDto[]> {
    return this.http.get<UserSummaryDto[]>(`${API_BASE}/userPersonalization/users`);
  }

  /**
   * Sign-in without a password: looks up an existing account purely by name + email matching
   * exactly (case-insensitive on the name). Returns a 404 if no account matches.
   */
  login(name: string, email: string): Observable<UserSummaryDto> {
    return this.http.get<UserSummaryDto>(`${API_BASE}/userPersonalization/login`, {
      params: { name, email }
    });
  }

  /**
   * Sign-up: creates a new account (name + email, no password) together with its starter
   * personalization (company info, logo, accent color).
   * POST /userPersonalization/saveUser
   */
  registerUser(payload: UserCreatePayload): Observable<UserSummaryDto> {
    return this.http.post<UserSummaryDto>(`${API_BASE}/userPersonalization/saveUser`, payload);
  }

  /** Fetches every personalization belonging to this user, including ones without any invoices yet. */
  getPersonalizationsForUser(userId: number): Observable<PersonalizationOverviewDto[]> {
    return this.http.get<PersonalizationOverviewDto[]>(`${API_BASE}/userPersonalization/${userId}/personalizations`);
  }

  /**
   * Opens a Server-Sent Events stream (GET /invoices/events) that emits whenever any invoice is
   * created, so the invoice overview list can refetch instead of polling. The connection is closed
   * when the subscription is torn down (e.g. on component destroy).
   */
  invoiceEvents(): Observable<string> {
    return new Observable<string>(subscriber => {
      const eventSource = new EventSource(`${API_BASE}/invoices/events`);
      eventSource.onmessage = (event) => subscriber.next(event.data);
      // EventSource reconnects automatically on a dropped connection - nothing to do here
      // besides logging, letting the subscription stay open for the retry.
      eventSource.onerror = () => console.warn('Invoice event stream connection lost, retrying...');
      return () => eventSource.close();
    });
  }

  /** Fetches the rendered invoice PDF as a Blob, e.g. to trigger a file download. */
  getInvoicePdf(id: string): Observable<Blob> {
    return this.http.get(`${API_BASE}/createPdf/${id}`, {
      responseType: 'blob'
    });
  }

  /** URL for opening the PDF directly in the browser (e.g. for the native share button on mobile). */
  getInvoicePdfUrl(id: string): string {
    return `${API_BASE}/createPdf/${id}`;
  }

  /**
   * Saves a newly created personalization.
   * POST /saveInvoicePersonalization/personalization
   *
   * The backend expects plain JSON here (no multipart/form-data) — the logo and
   * custom element images are therefore converted to base64 strings client-side
   * beforehand (logoBase64 / imageValueBase64) and are part of the payload.
   */
  createPersonalization(payload: PersonalizationCreatePayload): Observable<{ id: number }> {
    return this.http.post<{ id: number }>(
      `${API_BASE}/saveInvoicePersonalization/personalization`,
      payload
    );
  }

  /** Fetches full data (incl. base64 logo/custom-element images) for a single personalization, e.g. to populate the customize form for editing. */
  getPersonalizationDetail(id: number): Observable<PersonalizationDto> {
    return this.http.get<PersonalizationDto>(`${API_BASE}/saveInvoicePersonalization/personalization/${id}`);
  }

  /** Updates an already-saved personalization in place. PUT /saveInvoicePersonalization/personalization/{id} */
  updatePersonalization(id: number, payload: PersonalizationCreatePayload): Observable<{ id: number }> {
    return this.http.put<{ id: number }>(
      `${API_BASE}/saveInvoicePersonalization/personalization/${id}`,
      payload
    );
  }

  /**
   * Renames a personalization's display label (the box on the customize page) without touching
   * any other field. PATCH /saveInvoicePersonalization/personalization/{id}/name
   */
  renamePersonalization(id: number, name: string): Observable<void> {
    return this.http.patch<void>(
      `${API_BASE}/saveInvoicePersonalization/personalization/${id}/name`,
      { name }
    );
  }
}
