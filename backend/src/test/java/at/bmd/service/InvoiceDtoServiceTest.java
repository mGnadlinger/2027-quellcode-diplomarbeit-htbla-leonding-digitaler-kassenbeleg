package at.bmd.service;

import at.bmd.models.Company;
import at.bmd.models.Customer;
import at.bmd.models.Invoice;
import at.bmd.models.Item;
import at.bmd.models.Payment;
import at.bmd.models.Personalization;
import at.bmd.models.dto.InvoiceDto;
import at.bmd.models.dto.TaxDto;
import at.bmd.repository.PersonalizationRepository;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.WebApplicationException;
import jakarta.ws.rs.core.Response;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

@QuarkusTest
class InvoiceDtoServiceTest {

    @Inject
    InvoiceDtoService invoiceDtoService;

    @Inject
    PersonalizationRepository personalizationRepository;

    Invoice baseInvoice() {
        Invoice invoice = new Invoice();
        invoice.setReceiptNumber(9001L);
        invoice.setReceiptDate(LocalDateTime.of(2026, 7, 15, 9, 0));
        invoice.setPersonalizationId(persistPersonalization());
        return invoice;
    }

    @Transactional
    Long persistPersonalization() {
        Company company = new Company();
        company.setName("Musterfirma GmbH");
        company.setStreet("Hauptstraße");
        company.setHouseNumber("1");
        company.setCity("Steyr");
        company.setPostalCode("4400");
        company.setCountry("AUT");

        Personalization personalization = new Personalization();
        personalization.setCompany(company);
        personalization.setAccentColor("#000000");
        personalization.setCustomElementsList(List.of());
        personalization.setShow_invoicePosition(true);
        personalization.setShow_unitPrice(true);
        personalization.setShow_taxLetter(true);

        personalizationRepository.persist(personalization);
        return personalization.getId();
    }

    Item item(String articleNumber, String description, int quantity, BigDecimal amount, double taxRate) {
        Item item = new Item();
        item.setArticleNumber(articleNumber);
        item.setDescription(description);
        item.setQuantity(quantity);
        item.setUnitName("Stk");
        item.setAmount(amount);
        item.setTaxRate(taxRate);
        return item;
    }

    @Test
    void toInvoiceDto_withCustomer_mapsAllCustomerFields() {
        Invoice invoice = baseInvoice();
        Customer customer = new Customer();
        customer.setName("Max Mustermann");
        customer.setCustomerNumber("K1");
        customer.setStreet("Hauptstraße 1");
        customer.setTown("Steyr");
        customer.setZip("4400");
        customer.setCountry("AUT");
        invoice.setCustomer(customer);
        invoice.setItems(List.of());
        invoice.setPayments(List.of());

        InvoiceDto dto = invoiceDtoService.toInvoiceDto(invoice);

        assertEquals("Max Mustermann", dto.customer().name());
        assertEquals("K1", dto.customer().customerNumber());
        assertEquals("Hauptstraße 1", dto.customer().street());
        assertEquals("Steyr", dto.customer().town());
        assertEquals("4400", dto.customer().zip());
        assertEquals("AUT", dto.customer().country());
    }

    @Test
    void toInvoiceDto_withNullCustomer_returnsNullCustomerDto() {
        Invoice invoice = baseInvoice();
        invoice.setCustomer(null);
        invoice.setItems(List.of());
        invoice.setPayments(List.of());

        InvoiceDto dto = invoiceDtoService.toInvoiceDto(invoice);

        assertNull(dto.customer());
    }

    @Test
    void toInvoiceDto_mapsUnitPriceAndComputesLineTotalFromQuantity() {
        Invoice invoice = baseInvoice();
        invoice.setItems(List.of(item("a1", "Widget", 2, new BigDecimal("10.05"), 20.0)));
        invoice.setPayments(List.of());

        InvoiceDto dto = invoiceDtoService.toInvoiceDto(invoice);

        assertEquals(new BigDecimal("10.05"), dto.items().get(0).unitPrice());
        assertEquals(new BigDecimal("20.10"), dto.items().get(0).price());
    }

    // regression test: char fields default to the NUL character if never explicitly set (e.g. an
    // item whose taxRate didn't match any known tax letter, or one persisted outside the normal
    // InvoiceAPI flow). Emitting that raw NUL byte into the PDF's XML content used to make
    // openhtmltopdf reject the whole document with "invalid XML character" and crash PDF generation -
    // toInvoiceDto() must never pass an unset taxLetter through as-is.
    @Test
    void toInvoiceDto_withUnsetTaxLetter_doesNotPassThroughNulCharacter() {
        Invoice invoice = baseInvoice();
        invoice.setItems(List.of(item("a1", "Widget", 1, new BigDecimal("10.00"), 20.0)));
        invoice.setPayments(List.of());

        InvoiceDto dto = invoiceDtoService.toInvoiceDto(invoice);

        assertTrue(dto.items().get(0).taxLetter() != '\u0000', "taxLetter must not be the NUL character");
        assertTrue(dto.taxes().get(0).taxLetter() != '\u0000', "taxLetter must not be the NUL character");
    }

    @Test
    void toInvoiceDto_taxBruttoTotalsSumToReceiptSum() {
        Invoice invoice = baseInvoice();
        invoice.setItems(List.of(
                item("a1", "Widget", 3, new BigDecimal("10.00"), 20.0),
                item("a2", "Gadget", 2, new BigDecimal("5.00"), 10.0)
        ));
        invoice.setPayments(List.of());

        InvoiceDto dto = invoiceDtoService.toInvoiceDto(invoice);

        double grossSum = dto.taxes().stream().mapToDouble(t -> t.gross().doubleValue()).sum();
        assertEquals(dto.receiptSum().doubleValue(), grossSum, 0.0001);
    }

    @Test
    void toInvoiceDto_sumsMultipleItemsIntoTotalSum() {
        Invoice invoice = baseInvoice();
        invoice.setItems(List.of(
                item("a1", "Widget", 2, new BigDecimal("10.00"), 20.0),
                item("a2", "Gadget", 1, new BigDecimal("5.00"), 20.0)
        ));
        invoice.setPayments(List.of());

        InvoiceDto dto = invoiceDtoService.toInvoiceDto(invoice);

        assertEquals(new BigDecimal("25.00"), dto.receiptSum());
    }

    @Test
    void toInvoiceDto_withNullItems_returnsEmptyItemsAndZeroSum() {
        Invoice invoice = baseInvoice();
        invoice.setItems(null);
        invoice.setPayments(List.of());

        InvoiceDto dto = invoiceDtoService.toInvoiceDto(invoice);

        assertTrue(dto.items().isEmpty());
        assertTrue(dto.taxes().isEmpty());
        assertEquals(0, BigDecimal.ZERO.compareTo(dto.receiptSum()));
    }

    @Test
    void toInvoiceDto_withNullPayments_returnsEmptyPaymentList() {
        Invoice invoice = baseInvoice();
        invoice.setItems(List.of());
        invoice.setPayments(null);

        InvoiceDto dto = invoiceDtoService.toInvoiceDto(invoice);

        assertTrue(dto.payments().isEmpty());
    }

    @Test
    void toInvoiceDto_mapsPaymentFields() {
        Invoice invoice = baseInvoice();
        invoice.setItems(List.of());
        Payment payment = new Payment();
        payment.setPaymentTypeNumber(1);
        payment.setDescription("BARZAHLUNG EUR");
        payment.setAmount(new BigDecimal("19.98"));
        invoice.setPayments(List.of(payment));

        InvoiceDto dto = invoiceDtoService.toInvoiceDto(invoice);

        assertEquals(1, dto.payments().get(0).paymentTypeNumber());
        assertEquals("BARZAHLUNG EUR", dto.payments().get(0).description());
        assertEquals(new BigDecimal("19.98"), dto.payments().get(0).amount());
    }

    @Test
    void toInvoiceDto_withMissingQuantity_throwsBadRequest() {
        Invoice invoice = baseInvoice();
        Item item = item("a1", "Widget", 1, new BigDecimal("10.00"), 20.0);
        item.setQuantity(null);
        invoice.setItems(List.of(item));
        invoice.setPayments(List.of());

        WebApplicationException exception = assertThrows(WebApplicationException.class,
                () -> invoiceDtoService.toInvoiceDto(invoice));
        assertEquals(Response.Status.BAD_REQUEST.getStatusCode(), exception.getResponse().getStatus());
    }

    @Test
    void toInvoiceDto_withMissingTaxRate_throwsBadRequest() {
        Invoice invoice = baseInvoice();
        Item item = item("a1", "Widget", 1, new BigDecimal("10.00"), 20.0);
        item.setTaxRate(null);
        invoice.setItems(List.of(item));
        invoice.setPayments(List.of());

        WebApplicationException exception = assertThrows(WebApplicationException.class,
                () -> invoiceDtoService.toInvoiceDto(invoice));
        assertEquals(Response.Status.BAD_REQUEST.getStatusCode(), exception.getResponse().getStatus());
    }

    @Test
    void toInvoiceDto_withReceiptQrCode_generatesSvgQrCode() {
        Invoice invoice = baseInvoice();
        invoice.setItems(List.of());
        invoice.setPayments(List.of());
        invoice.setReceiptQrCode("http://localhost:4200/invoice/some-id");

        InvoiceDto dto = invoiceDtoService.toInvoiceDto(invoice);

        assertTrue(dto.receiptQrCode().startsWith("<svg"));
    }

    @Test
    void toInvoiceDto_withNullReceiptQrCode_leavesReceiptQrCodeNull() {
        Invoice invoice = baseInvoice();
        invoice.setItems(List.of());
        invoice.setPayments(List.of());
        invoice.setReceiptQrCode(null);

        InvoiceDto dto = invoiceDtoService.toInvoiceDto(invoice);

        assertNull(dto.receiptQrCode());
    }

    @Test
    void toInvoiceDto_withNullPersonalizationId_doesNotCrashAndLeavesPersonalizationDtoNull() {
        Invoice invoice = baseInvoice();
        invoice.setPersonalizationId(null);
        invoice.setItems(List.of());
        invoice.setPayments(List.of());

        InvoiceDto dto = invoiceDtoService.toInvoiceDto(invoice);

        assertNull(dto.personalizationDto());
    }

    @Test
    void toInvoiceDto_withUnresolvablePersonalizationId_doesNotCrashAndLeavesPersonalizationDtoNull() {
        Invoice invoice = baseInvoice();
        invoice.setPersonalizationId(999999L);
        invoice.setItems(List.of());
        invoice.setPayments(List.of());

        InvoiceDto dto = invoiceDtoService.toInvoiceDto(invoice);

        assertNull(dto.personalizationDto());
    }

    @Test
    void toInvoiceDto_withoutReceiptNumberOrDate_parsesThemFromTheReceiptSignature() {
        Invoice invoice = baseInvoice();
        invoice.setReceiptNumber(null);
        invoice.setReceiptDate(null);
        invoice.setCashRegisterNumber(null);
        invoice.setReceiptQrCode("_R1-AT1_1_1-1058_2026-07-07T14:52:12_61,60_DEMODEMODEMO=_DEMO1234_");
        invoice.setItems(List.of());
        invoice.setPayments(List.of());

        InvoiceDto dto = invoiceDtoService.toInvoiceDto(invoice);

        assertEquals(1058L, dto.receiptNumber());
        assertEquals(LocalDateTime.of(2026, 7, 7, 14, 52, 12), dto.receiptDate());
        assertEquals(1, dto.cashRegisterNumber());
    }

    @Test
    void toInvoiceDto_withReceiptNumberAndDateAlreadySet_doesNotOverrideThemFromTheSignature() {
        Invoice invoice = baseInvoice();
        invoice.setCashRegisterNumber(7);
        invoice.setReceiptQrCode("_R1-AT1_1_1-1058_2026-07-07T14:52:12_61,60_DEMODEMODEMO=_DEMO1234_");
        invoice.setItems(List.of());
        invoice.setPayments(List.of());

        InvoiceDto dto = invoiceDtoService.toInvoiceDto(invoice);

        // receiptNumber/receiptDate were already set by baseInvoice() (9001L / 2026-07-15T09:00),
        // so the signature's values (1058 / 2026-07-07T14:52:12) must not overwrite them
        assertEquals(9001L, dto.receiptNumber());
        assertEquals(LocalDateTime.of(2026, 7, 15, 9, 0), dto.receiptDate());
        assertEquals(7, dto.cashRegisterNumber());
    }

    @Test
    void toInvoiceDto_withMalformedReceiptQrCode_leavesReceiptNumberAndDateNull() {
        Invoice invoice = baseInvoice();
        invoice.setReceiptNumber(null);
        invoice.setReceiptDate(null);
        invoice.setReceiptQrCode("not-a-valid-rksv-signature");
        invoice.setItems(List.of());
        invoice.setPayments(List.of());

        InvoiceDto dto = invoiceDtoService.toInvoiceDto(invoice);

        assertNull(dto.receiptNumber());
        assertNull(dto.receiptDate());
    }
}
