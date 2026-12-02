package at.bmd.models.dto;

import java.math.BigDecimal;

// one payment line (e.g. cash, change) shown on the invoice
public record PaymentDto(
        Integer paymentTypeNumber,
        String description,
        BigDecimal amount
) {
}
