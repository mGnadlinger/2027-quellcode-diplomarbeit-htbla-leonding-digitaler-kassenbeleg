package at.bmd.service;

import at.bmd.models.Invoice;
import at.bmd.models.Item;
import at.bmd.models.Payment;
import at.bmd.models.Personalization;
import at.bmd.models.dto.*;
import at.bmd.repository.InvoiceRepository;
import at.bmd.repository.PersonalizationRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.ws.rs.WebApplicationException;
import jakarta.ws.rs.core.Response;
import org.jboss.logging.Logger;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@ApplicationScoped
public class InvoiceDtoService {

    // index of the "<cashRegisterNumber>-<receiptNumber>" segment in the "_"-separated receipt signature
    private static final int CASH_REGISTER_AND_RECEIPT_NUMBER_INDEX = 3;
    // index of the receipt date/time segment in the "_"-separated receipt signature
    private static final int RECEIPT_DATE_INDEX = 4;

    private static final Logger LOG = Logger.getLogger(InvoiceDtoService.class);

    @Inject
    InvoiceRepository invoiceRepository;

    @Inject
    PersonalizationRepository personalizationRepository;

    @Inject
    InvoiceQRCodeService invoiceQRCodeService;

    @Inject
    PersonalizationDtoService personalizationDtoService;

    private record ParsedReceiptQrCode(Integer cashRegisterNumber, Long receiptNumber, LocalDateTime receiptDate) {
    }

    // receiptNumber/receiptDate/cashRegisterNumber, resolved from the entity with a fallback to the
    // parsed receipt signature for whichever of those fields aren't set directly on the entity
    private record ResolvedReceiptMeta(Long receiptNumber, LocalDateTime receiptDate, Integer cashRegisterNumber) {
    }

    // running net/tax/gross totals for one tax rate, plus its RKSV tax letter (shared by all items of that rate)
    private record TaxTotals(BigDecimal net, BigDecimal taxAmount, BigDecimal gross, char taxLetter) {
        TaxTotals add(TaxTotals other) {
            return new TaxTotals(net.add(other.net), taxAmount.add(other.taxAmount), gross.add(other.gross), taxLetter);
        }
    }

    // parse cashRegisterNumber, receiptNumber and receiptDate out of the RKSV receipt signature,
    // e.g. "_R1-AT1_1_1-1058_2026-07-07T14:52:12_61,60_..." -> cashRegisterNumber=1, receiptNumber=1058
    // returns null if receiptQrCode isn't in the expected RKSV signature format
    private ParsedReceiptQrCode parseReceiptQrCode(String receiptQrCode) {
        try {
            String[] segments = receiptQrCode.split("_");
            String[] cashRegisterAndReceiptNumber = segments[CASH_REGISTER_AND_RECEIPT_NUMBER_INDEX].split("-");

            return new ParsedReceiptQrCode(
                    Integer.parseInt(cashRegisterAndReceiptNumber[0]),
                    Long.parseLong(cashRegisterAndReceiptNumber[1]),
                    LocalDateTime.parse(segments[RECEIPT_DATE_INDEX])
            );
        } catch (RuntimeException e) {
            LOG.debugf(e, "parseReceiptQrCode: '%s' is not in the expected RKSV signature format", receiptQrCode);
            return null;
        }
    }

    // resolves receiptNumber/receiptDate/cashRegisterNumber, falling back to the parsed receipt
    // signature for whichever of those fields aren't set directly on the entity
    private ResolvedReceiptMeta resolveReceiptMeta(Invoice invoice) {
        Long receiptNumber = invoice.getReceiptNumber();
        LocalDateTime receiptDate = invoice.getReceiptDate();
        Integer cashRegisterNumber = invoice.getCashRegisterNumber();

        if (invoice.getReceiptQrCode() != null && (receiptNumber == null || receiptDate == null || cashRegisterNumber == null)) {
            ParsedReceiptQrCode parsed = parseReceiptQrCode(invoice.getReceiptQrCode());
            if (parsed != null) {
                receiptNumber = receiptNumber != null ? receiptNumber : parsed.receiptNumber();
                receiptDate = receiptDate != null ? receiptDate : parsed.receiptDate();
                cashRegisterNumber = cashRegisterNumber != null ? cashRegisterNumber : parsed.cashRegisterNumber();
            }
        }

        return new ResolvedReceiptMeta(receiptNumber, receiptDate, cashRegisterNumber);
    }

    // get the invoices belonging to the given personalizations (i.e. one user's invoices) as lightweight
    // summaries (publicId, receiptNumber, receiptDate, receiptSum), for the invoice overview list -
    // without the cost of rendering QR-Codes/tax breakdowns
    public List<InvoiceSummaryDto> getInvoiceSummariesForUser(List<Long> personalizationIds) {
        if (personalizationIds.isEmpty()) {
            return List.of();
        }

        return invoiceRepository.list("personalizationId in ?1 order by receiptDate", personalizationIds).stream()
                .map(this::toInvoiceSummaryDto)
                .toList();
    }

    private InvoiceSummaryDto toInvoiceSummaryDto(Invoice invoice) {
        List<Item> items = invoice.getItems() != null ? invoice.getItems() : List.of();

        BigDecimal totalSum = BigDecimal.ZERO;
        for (var item : items) {
            BigDecimal unitPrice = item.getAmount() != null ? item.getAmount() : BigDecimal.ZERO;
            int quantity = item.getQuantity() != null ? item.getQuantity() : 0;
            totalSum = totalSum.add(BigDecimal.valueOf(quantity).multiply(unitPrice));
        }

        ResolvedReceiptMeta meta = resolveReceiptMeta(invoice);

        // null if personalizationId is null or doesn't resolve to a Personalization (e.g. an invoice
        // created before its personalization was set up)
        Personalization personalization = invoice.getPersonalizationId() != null
                ? personalizationRepository.findById(invoice.getPersonalizationId())
                : null;

        return new InvoiceSummaryDto(
                invoice.getPublicId(),
                meta.receiptNumber(),
                meta.receiptDate(),
                totalSum.setScale(2, RoundingMode.HALF_UP),
                invoice.getPersonalizationId(),
                personalization != null ? personalization.getPersonalizationCashRegisterId() : null,
                personalization != null ? toCompanyAddressDto(personalization) : null,
                invoice.getViewCount()
        );
    }

    private CompanyAddressDto toCompanyAddressDto(Personalization personalization) {
        return new CompanyAddressDto(
                personalization.getCompany().getName(),
                personalization.getCompany().getStreet(),
                personalization.getCompany().getHouseNumber(),
                personalization.getCompany().getCity(),
                personalization.getCompany().getPostalCode(),
                personalization.getCompany().getCountry()
        );
    }

    // get the invoice Dto sent to the frontend
    public InvoiceDto getInvoiceDto(UUID publicId) {
        List<Invoice> invoices = invoiceRepository.list("publicId", publicId);

        if (invoices == null || invoices.isEmpty()) {
            LOG.warnf("getInvoiceDto: no invoice found for publicId=%s", publicId);
            throw new WebApplicationException(
                    Response.status(Response.Status.NOT_FOUND)
                            .entity("Invoice not found for ID: " + publicId).build());
        }

        if (invoices.size() > 1) {
            LOG.errorf("getInvoiceDto: %d invoices found for publicId=%s (expected exactly 1)", invoices.size(), publicId);
            throw new WebApplicationException(
                    Response.status(Response.Status.CONFLICT)
                            .entity("Multiple invoices found for this ID").build());
        }

        return toInvoiceDto(invoices.getFirst());
    }

    // build the InvoiceDto for the frontend/PDF: resolves net/tax/gross per item and per tax rate,
    // renders the verification QR-Code, and fills receiptNumber/receiptDate/cashRegisterNumber from the
    // receipt signature if they aren't already set on the entity
    public InvoiceDto toInvoiceDto(Invoice invoice) {
        var customer = invoice.getCustomer();
        CustomerDto customerDto = customer == null ? null : new CustomerDto(
                customer.getName(),
                customer.getCustomerNumber(),
                customer.getStreet(),
                customer.getTown(),
                customer.getZip(),
                customer.getCountry()
        );

        BigDecimal totalSum = BigDecimal.ZERO;
        List<ItemDto> itemDtos = new LinkedList<>();
        Map<Double, TaxTotals> taxTotalsByRate = new TreeMap<>();

        List<Item> items = invoice.getItems() != null ? invoice.getItems() : List.of();
        for (var item : items) {
            try {
                if (item.getQuantity() == null || item.getTaxRate() == null) {
                    throw new WebApplicationException(
                            Response.status(Response.Status.BAD_REQUEST)
                                    .entity("Item " + item.getArticleNumber() + " is missing quantity or taxRate").build());
                }

                BigDecimal unitPrice = item.getAmount() != null ? item.getAmount() : BigDecimal.ZERO;
                BigDecimal lineTotal = BigDecimal.valueOf(item.getQuantity())
                        .multiply(unitPrice);

                totalSum = totalSum.add(lineTotal);

                // NOTE: lineTotal is a gross amount (see Item.amount), so this computes taxAmount
                // as taxRate% of the gross total directly, then derives netAmount by subtraction.
                // This is not the standard gross-to-net VAT extraction formula (which divides by
                // (1 + taxRate/100)); it's kept as-is to match the values already on existing
                // invoices, but should be reviewed if exact net/tax figures become important.
                BigDecimal taxFraction = BigDecimal.valueOf(item.getTaxRate() / 100);
                BigDecimal taxAmount = lineTotal.multiply(taxFraction);
                BigDecimal netAmount = lineTotal.subtract(taxAmount);

                // char defaults to ' ' (NUL) if never set; emitting that raw into the PDF's XML
                // content breaks the whole render (invalid XML character), so fall back to a blank
                char taxLetter = item.getTaxLetter() == ' ' ? ' ' : item.getTaxLetter();

                taxTotalsByRate.merge(item.getTaxRate(),
                        new TaxTotals(netAmount, taxAmount, lineTotal, taxLetter),
                        TaxTotals::add);

                itemDtos.add(new ItemDto(
                        item.getInvoicePosition(),
                        item.getArticleNumber(),
                        item.getDescription(),
                        item.getQuantity(),
                        item.getUnitName(),
                        unitPrice,
                        lineTotal,
                        item.getTaxRate(),
                        taxLetter
                ));

            } catch (WebApplicationException e) {
                LOG.warnf("Invalid item articleNumber=%s on invoice publicId=%s: %s",
                        item.getArticleNumber(), invoice.getPublicId(), e.getMessage());
                throw e;
            } catch (RuntimeException e) {
                LOG.errorf(e, "Failed to process item articleNumber=%s, quantity=%s, taxRate=%s of invoice publicId=%s",
                        item.getArticleNumber(), item.getQuantity(), item.getTaxRate(), invoice.getPublicId());
                throw e;
            }
        }

        List<TaxDto> taxDtos = taxTotalsByRate.entrySet().stream()
                .map(e -> new TaxDto(
                        e.getKey(),
                        e.getValue().net().setScale(2, RoundingMode.HALF_UP),
                        e.getValue().taxAmount().setScale(2, RoundingMode.HALF_UP),
                        e.getValue().gross().setScale(2, RoundingMode.HALF_UP),
                        e.getValue().taxLetter()
                ))
                .collect(Collectors.toList());

        List<Payment> payments = invoice.getPayments() != null ? invoice.getPayments() : List.of();
        List<PaymentDto> paymentDtos = payments.stream()
                .map(p -> new PaymentDto(
                        p.getPaymentTypeNumber(),
                        p.getDescription(),
                        p.getAmount()
                ))
                .collect(Collectors.toList());

        String receiptQrCode = invoice.getReceiptQrCode() == null
                ? null
                : invoiceQRCodeService.createQRCode(invoice.getReceiptQrCode());

        String receiptQrCodeBase64 = invoice.getReceiptQrCode() == null
                ? null
                : invoiceQRCodeService.createQRCodeBase64(invoice.getReceiptQrCode());

        ResolvedReceiptMeta meta = resolveReceiptMeta(invoice);

        return new InvoiceDto(
                meta.receiptNumber(),
                meta.receiptDate(),
                receiptQrCode,
                receiptQrCodeBase64,
                meta.cashRegisterNumber(),
                customerDto,
                itemDtos,
                paymentDtos,
                totalSum,
                taxDtos,
                personalizationDtoService.toPersonalizationDto(invoice.getPersonalizationId())
        );
    }
}
