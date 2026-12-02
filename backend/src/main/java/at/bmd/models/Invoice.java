package at.bmd.models;

import jakarta.persistence.*;
import jakarta.xml.bind.annotation.*;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

// an invoice/receipt as sent by the cash register, mapped 1:1 to the "Receipt" XML the register submits
@Entity
@XmlRootElement(name = "Receipt")
@XmlAccessorType(XmlAccessType.FIELD)
public class Invoice {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @XmlTransient
    Long id;

    // public identifier used in URLs (QR-Code link, PDF download, ...) instead of the internal id
    @Column(unique = true, nullable = false, updatable = false)
    @XmlTransient
    UUID publicId = UUID.randomUUID();

    // number of times the public invoice link (publicId) was opened, incremented via
    // InvoiceDataAPI.trackView; not touched by internal previews (e.g. the merchant's own overview)
    // columnDefinition sets a DB-side default so the "add column ... not null" migration doesn't
    // fail against rows that already exist in the table
    @Column(nullable = false, columnDefinition = "bigint default 0")
    @XmlTransient
    long viewCount = 0;

    // linked InvoicePersonalization applied when rendering this invoice (see at.bmd.models.customize)
    @XmlTransient
    Long personalizationId;

    // personalizationCashRegisterId typed in at the cash register; resolved to personalizationId by
    // InvoiceAPI.createInvoice and never persisted itself
    @Transient
    @XmlTransient
    UUID personalizationCashRegisterId;

    // QR-Code (SVG) linking to the web view of this invoice, generated on demand via InvoiceQRCodeAPI
    @Column(columnDefinition = "text")
    @XmlTransient
    String qrCode;

    @XmlElement(name = "Receiptnumber")
    Long receiptNumber;

    @XmlElement(name = "Receiptdate")
    LocalDateTime receiptDate;

    // raw RKSV signature string printed as a verification QR-Code on the receipt,
    // e.g. "_R1-AT1_1_1-1058_2026-07-07T14:52:12_61,60_...", also used as a fallback
    // to derive cashRegisterNumber/receiptNumber/receiptDate when those are missing
    @XmlElement(name = "ReceiptQRCode")
    String receiptQrCode;

    @XmlElement(name = "CashRegisterNumber")
    Integer cashRegisterNumber;

    @Embedded
    @XmlElement(name = "Customer")
    Customer customer;

    @OneToMany(cascade = CascadeType.ALL, orphanRemoval = true)
    @JoinColumn(name = "invoice_id")
    @XmlElementWrapper(name = "ItemList")
    @XmlElement(name = "Item")
    List<Item> items;

    @OneToMany(cascade = CascadeType.ALL, orphanRemoval = true)
    @JoinColumn(name = "invoice_id")
    @XmlElementWrapper(name = "PaymentList")
    @XmlElement(name = "Payment")
    List<Payment> payments;

    // Getter/Setter
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public UUID getPublicId() { return publicId; }
    public void setPublicId(UUID publicId) { this.publicId = publicId; }

    public long getViewCount() { return viewCount; }
    public void setViewCount(long viewCount) { this.viewCount = viewCount; }

    public Long getPersonalizationId() {
        return personalizationId;
    }

    public void setPersonalizationId(Long personalizationId) {
        this.personalizationId = personalizationId;
    }

    public UUID getPersonalizationCashRegisterId() {
        return personalizationCashRegisterId;
    }

    public void setPersonalizationCashRegisterId(UUID personalizationCashRegisterId) {
        this.personalizationCashRegisterId = personalizationCashRegisterId;
    }

    public String getQrCode() {return qrCode;}
    public void setQrCode(String qrCode) {
        this.qrCode = qrCode;
    }

    public Long getReceiptNumber() { return receiptNumber; }
    public void setReceiptNumber(Long receiptNumber) { this.receiptNumber = receiptNumber; }

    public LocalDateTime getReceiptDate() { return receiptDate; }
    public void setReceiptDate(LocalDateTime receiptDate) { this.receiptDate = receiptDate; }

    public String getReceiptQrCode() {
        return receiptQrCode;
    }

    public void setReceiptQrCode(String receiptQrCode) {
        this.receiptQrCode = receiptQrCode;
    }

    public Integer getCashRegisterNumber() { return cashRegisterNumber; }
    public void setCashRegisterNumber(Integer cashRegisterNumber) { this.cashRegisterNumber = cashRegisterNumber; }

    public Customer getCustomer() { return customer; }
    public void setCustomer(Customer customer) { this.customer = customer; }

    public List<Item> getItems() { return items; }
    public void setItems(List<Item> items) { this.items = items; }

    public List<Payment> getPayments() { return payments; }
    public void setPayments(List<Payment> payments) { this.payments = payments; }
}