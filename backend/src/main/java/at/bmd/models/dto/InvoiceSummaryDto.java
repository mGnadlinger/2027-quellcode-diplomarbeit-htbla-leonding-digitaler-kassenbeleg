package at.bmd.models.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

// minimal view of an invoice for populating the invoice overview list (date, receipt number, total amount);
// personalizationId/company let the frontend group invoices by personalization and label each group;
// personalizationCashRegisterId is the code typed in at the cash register to link new invoices to this
// personalization (see InvoiceAPI.createInvoice) - shown in the overview so it can be copied for reuse
public record InvoiceSummaryDto(
        UUID publicId,
        Long receiptNumber,
        LocalDateTime receiptDate,
        BigDecimal receiptSum,
        Long personalizationId,
        UUID personalizationCashRegisterId,
        CompanyAddressDto company,
        long viewCount
) {
}
