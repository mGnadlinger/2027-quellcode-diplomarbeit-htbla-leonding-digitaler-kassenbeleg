package at.bmd.service;

import at.bmd.models.dto.CompanyDto;
import at.bmd.models.dto.CustomElementDto;
import at.bmd.models.dto.CustomerDto;
import at.bmd.models.dto.InvoiceDto;
import at.bmd.models.dto.ItemDto;
import at.bmd.models.dto.PersonalizationDto;
import at.bmd.models.enums.ElementAlignment;
import at.bmd.models.enums.ElementPosition;
import at.bmd.models.enums.ElementSize;
import at.bmd.models.enums.ElementType;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertTrue;

@QuarkusTest
class InvoicePdfServiceTest {

    @Inject
    InvoicePdfService invoicePdfService;

    InvoiceDto invoiceDto(CustomerDto customer) {
        ItemDto item = new ItemDto(1, "a1", "Testartikel", 2, "Stk",
                new BigDecimal("9.99"), new BigDecimal("19.98"), 20.0, 'A');

        return new InvoiceDto(
                5001L,
                LocalDateTime.of(2026, 7, 14, 10, 0),
                "<svg>qr</svg>",
                "cXI=",
                1,
                customer,
                List.of(item),
                List.of(),
                new BigDecimal("19.98"),
                List.of(),
                null
        );
    }

    String extractText(byte[] pdf) throws IOException {
        try (PDDocument document = PDDocument.load(new ByteArrayInputStream(pdf))) {
            return new PDFTextStripper().getText(document);
        }
    }

    @Test
    void createPdf_returnsBytesStartingWithPdfMagicNumber() {
        byte[] pdf = invoicePdfService.createPdf(invoiceDto(null));

        assertTrue(pdf.length > 0);
        String magicBytes = new String(pdf, 0, 4);
        assertTrue(magicBytes.equals("%PDF"), "PDF should start with the %PDF magic bytes");
    }

    @Test
    void createPdf_rendersInvoiceDataIntoPdfText() throws IOException {
        CustomerDto customer = new CustomerDto("Max Mustermann", "K1", "Hauptstraße 1", "Steyr", "4400", "AUT");
        byte[] pdf = invoicePdfService.createPdf(invoiceDto(customer));

        String text = extractText(pdf);

        assertTrue(text.contains("5001"), "Expected receipt number in PDF text");
        assertTrue(text.contains("Max Mustermann"), "Expected customer name in PDF text");
        assertTrue(text.contains("Testartikel"), "Expected item description in PDF text");
        assertTrue(text.contains("19.98"), "Expected receipt sum in PDF text");
    }

    @Test
    void createPdf_withoutCustomer_doesNotCrash() throws IOException {
        byte[] pdf = invoicePdfService.createPdf(invoiceDto(null));

        assertTrue(pdf.length > 0);
        String magicBytes = new String(pdf, 0, 4);
        assertTrue(magicBytes.equals("%PDF"));

        String text = extractText(pdf);
        assertTrue(text.contains("5001"), "Expected receipt number in PDF text even without a customer");
    }

    CompanyDto company() {
        return new CompanyDto(null, null, "Musterfirma GmbH", "Hauptstraße", "1", "Steyr", "4400", "AUT",
                null, null, null, null, null, null);
    }

    InvoiceDto invoiceDtoWithPersonalization(PersonalizationDto personalizationDto, char itemTaxLetter) {
        ItemDto item = new ItemDto(1, "a1", "Testartikel", 2, "Stk",
                new BigDecimal("9.99"), new BigDecimal("19.98"), 20.0, itemTaxLetter);

        return new InvoiceDto(
                5002L,
                LocalDateTime.of(2026, 7, 14, 10, 0),
                "<svg>qr</svg>",
                "cXI=",
                1,
                null,
                List.of(item),
                List.of(),
                new BigDecimal("19.98"),
                List.of(),
                personalizationDto
        );
    }

    // regression test: invoice.html indexes customElementsListDto.get(0)..get(3) unconditionally.
    // An empty list (e.g. a personalization that was never given custom elements) used to throw
    // IndexOutOfBoundsException and crash PDF generation entirely.
    @Test
    void createPdf_withEmptyCustomElementsList_doesNotCrash() {
        PersonalizationDto personalizationDto = new PersonalizationDto(company(), "#000000", List.of(),
                true, true, true);

        byte[] pdf = invoicePdfService.createPdf(invoiceDtoWithPersonalization(personalizationDto, 'A'));

        assertTrue(pdf.length > 0);
        String magicBytes = new String(pdf, 0, 4);
        assertTrue(magicBytes.equals("%PDF"), "PDF should still be generated for a personalization with no custom elements");
    }

    // regression test: same IndexOutOfBoundsException risk, but for a partial list (fewer than the
    // usual 4 entries) rather than a fully empty one - e.g. only the TOP entry present, none of the
    // BOTTOM_* entries that the template also indexes into.
    @Test
    void createPdf_withPartialCustomElementsList_doesNotCrash() {
        List<CustomElementDto> partial = List.of(
                new CustomElementDto(false, ElementPosition.TOP, ElementType.TEXT, "Willkommen!", null, null, ElementAlignment.CENTER, ElementSize.MEDIUM)
        );
        PersonalizationDto personalizationDto = new PersonalizationDto(company(), "#000000",
                partial, true, true, true);

        byte[] pdf = invoicePdfService.createPdf(invoiceDtoWithPersonalization(personalizationDto, 'A'));

        assertTrue(pdf.length > 0);
        String magicBytes = new String(pdf, 0, 4);
        assertTrue(magicBytes.equals("%PDF"));
    }
}
