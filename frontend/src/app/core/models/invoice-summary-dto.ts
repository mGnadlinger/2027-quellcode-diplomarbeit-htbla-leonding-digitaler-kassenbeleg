import {CompanyAddressDto} from './company-address-dto';

// minimal view of an invoice for populating the invoice overview list (date, receipt number, total amount);
// personalizationId/company let the frontend group invoices by personalization and label each group
export interface InvoiceSummaryDto {
  publicId: string;
  receiptNumber: number;
  receiptDate: string; // LocalDateTime as ISO string
  receiptSum: number;
  personalizationId: number | null;
  personalizationCashRegisterId: string | null;
  company: CompanyAddressDto | null;
  viewCount: number;
}
