import { CompanyDto } from './company-dto';
import { CustomElementDto } from './custom-element-dto';

export interface PersonalizationDto {
  companyDto: CompanyDto;
  accentColor: string;
  customElementsListDto: CustomElementDto[];
  show_invoicePosition: boolean;
  show_unitPrice: boolean;
  show_taxLetter: boolean;
}
