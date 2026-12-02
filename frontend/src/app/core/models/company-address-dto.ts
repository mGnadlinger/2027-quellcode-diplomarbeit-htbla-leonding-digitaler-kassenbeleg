// minimal company view (name + address), used to label groups of invoices by personalization
export interface CompanyAddressDto {
  name: string;
  street: string;
  houseNumber: string;
  city: string;
  postalCode: string;
  country: string;
}
