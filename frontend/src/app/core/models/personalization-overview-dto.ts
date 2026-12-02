import {CompanyAddressDto} from './company-address-dto';

// minimal view of a personalization for the invoice overview page (id, cash-register code, company)
export interface PersonalizationOverviewDto {
  id: number;
  personalizationCashRegisterId: string;
  // display label for the box on the customize page - null for personalizations created before
  // this field existed, in which case the box falls back to company.name
  name: string | null;
  company: CompanyAddressDto;
}
