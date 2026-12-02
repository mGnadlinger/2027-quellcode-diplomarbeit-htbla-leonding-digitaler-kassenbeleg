// aggregated totals for one tax rate, across all items sharing that rate
export interface TaxDto {
  tax: number;       // tax rate in percent, e.g. 20.0
  net: number;
  taxAmount: number;
  gross: number;
  taxLetter: string; // single character
}
