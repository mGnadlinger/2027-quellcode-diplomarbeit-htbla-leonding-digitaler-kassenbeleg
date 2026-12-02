package at.bmd.models.dto;

import java.math.BigDecimal;

// aggregated totals for one tax rate, across all items sharing that rate
public record TaxDto(
        Double tax,         // tax rate in percent, e.g. 20.0
        BigDecimal net,
        BigDecimal taxAmount,
        BigDecimal gross,
        char taxLetter
) {
}
