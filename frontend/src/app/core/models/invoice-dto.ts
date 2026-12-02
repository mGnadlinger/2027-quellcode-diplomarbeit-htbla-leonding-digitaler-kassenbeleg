import { CustomerDto } from './customer-dto';
import { ItemDto } from './item-dto';
import { PaymentDto } from './payment-dto';
import { TaxDto } from './tax-dto';
import { PersonalizationDto } from './personalization-dto';

// invoice data sent to the frontend / used to render the PDF
export interface InvoiceDto {
  receiptNumber: number;
  receiptDate: string;            // LocalDateTime as ISO string
  receiptQrCode: string;          // verification QR-Code as an SVG-String
  receiptQrCodeBase64: string;    // verification QR-Code as a Base64 encoded PNG, for embedding in the PDF
  cashRegisterNumber: number;
  customer: CustomerDto;
  items: ItemDto[];
  payments: PaymentDto[];
  receiptSum: number;
  taxes: TaxDto[];
  personalizationDto: PersonalizationDto;
}
