// one payment line (e.g. cash, change) shown on the invoice
export interface PaymentDto {
  paymentTypeNumber: number;
  description: string;
  amount: number;
}
