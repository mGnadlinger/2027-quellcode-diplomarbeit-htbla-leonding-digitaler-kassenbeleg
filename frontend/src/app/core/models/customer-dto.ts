// customer/billing address shown on the invoice
export interface CustomerDto {
  name: string;
  customerNumber: string;
  street: string;
  town: string;
  zip: string;
  country: string;
}
