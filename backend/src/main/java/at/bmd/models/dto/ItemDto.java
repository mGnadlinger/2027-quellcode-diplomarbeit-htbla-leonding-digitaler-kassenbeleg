package at.bmd.models.dto;

import java.math.BigDecimal;

// a single invoice line item, with derived unitPrice/price for display
public record ItemDto(
        Integer invoicePosition,
        String articleNumber,
        String description,
        Integer quantity,
        String unitName,
        BigDecimal unitPrice,  // gross price per unit
        BigDecimal price,      // gross price for the full line (unitPrice * quantity)
        Double taxRate,
        char taxLetter
) {
}
