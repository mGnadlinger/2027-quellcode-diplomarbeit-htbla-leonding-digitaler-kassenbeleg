package at.bmd.models.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

// invoice data sent to the frontend / used to render the PDF
public record InvoiceDto(
        Long receiptNumber,
        LocalDateTime receiptDate,
        String receiptQrCode,          // verification QR-Code as an SVG-String
        String receiptQrCodeBase64,    // verification QR-Code as a Base64 encoded PNG, for embedding in the PDF
        Integer cashRegisterNumber,
        CustomerDto customer,
        List<ItemDto> items,
        List<PaymentDto> payments,
        BigDecimal receiptSum,
        List<TaxDto> taxes,
        PersonalizationDto personalizationDto

) {
}
