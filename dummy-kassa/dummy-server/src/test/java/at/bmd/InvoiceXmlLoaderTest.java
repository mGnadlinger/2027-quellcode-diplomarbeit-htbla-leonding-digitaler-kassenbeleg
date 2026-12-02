package at.bmd;

import at.bmd.models.Invoice;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class InvoiceXmlLoaderTest {

    private final InvoiceXmlLoader loader = new InvoiceXmlLoader();

    @Test
    void loadInvoice_firstFile_parsesReceiptAndCustomerCorrectly() throws Exception {
        Invoice invoice = loader.loadInvoice(0);

        assertEquals(1058L, invoice.getReceiptNumber());
        assertEquals(LocalDateTime.of(2026, 7, 7, 14, 52, 12), invoice.getReceiptDate());
        assertEquals("Allinger Hoch & Tiefbau GesmbH.", invoice.getCustomer().getName());
        assertEquals("Zellergasse 13", invoice.getCustomer().getStreet());
        assertEquals("Steyr", invoice.getCustomer().getTown());
        assertEquals("4400", invoice.getCustomer().getZip());
        assertEquals("Österreich", invoice.getCustomer().getCountry());
    }

    @Test
    void loadInvoice_firstFile_parsesItemsAndPayments() throws Exception {
        Invoice invoice = loader.loadInvoice(0);

        assertEquals(3, invoice.getItems().size());
        assertEquals("z002", invoice.getItems().get(0).getArticleNumber());
        assertEquals("Laser Mouse USB", invoice.getItems().get(0).getDescription());
        assertEquals(1, invoice.getItems().get(0).getQuantity());
        assertEquals(0, new BigDecimal("39.90").compareTo(invoice.getItems().get(0).getAmount()));
        assertEquals(20, invoice.getItems().get(0).getTaxRate());

        assertEquals(2, invoice.getPayments().size());
        assertEquals("BARZAHLUNG EUR", invoice.getPayments().get(0).getDescription());
        assertEquals(0, new BigDecimal("65.00").compareTo(invoice.getPayments().get(0).getAmount()));
        assertEquals(0, new BigDecimal("-3.40").compareTo(invoice.getPayments().get(1).getAmount()));
    }

    @Test
    void loadInvoice_eachKnownIndex_loadsWithoutError() throws Exception {
        for (int i = 0; i < 9; i++) {
            Invoice invoice = loader.loadInvoice(i);
            assertEquals(1058L + i, invoice.getReceiptNumber());
        }
    }

    @Test
    void loadInvoice_indexOutOfRange_throws() {
        assertThrows(ArrayIndexOutOfBoundsException.class, () -> loader.loadInvoice(99));
        assertThrows(ArrayIndexOutOfBoundsException.class, () -> loader.loadInvoice(-1));
    }
}
