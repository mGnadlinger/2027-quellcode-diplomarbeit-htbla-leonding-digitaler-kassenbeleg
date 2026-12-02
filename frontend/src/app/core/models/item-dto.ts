// a single invoice line item, with derived unitPrice/price for display
export interface ItemDto {
  invoicePosition: number;
  articleNumber: string;
  description: string;
  quantity: number;
  unitName: string;
  unitPrice: number; // gross price per unit
  price: number;     // gross price for the full line (unitPrice * quantity)
  taxRate: number;
  taxLetter: string; // single character
}
