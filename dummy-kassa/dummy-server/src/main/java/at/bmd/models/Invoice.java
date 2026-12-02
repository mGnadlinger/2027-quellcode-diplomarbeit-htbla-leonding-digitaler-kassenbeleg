package at.bmd.models;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.persistence.Column;
import jakarta.xml.bind.annotation.*;
import jakarta.xml.bind.annotation.adapters.XmlJavaTypeAdapter;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

// id is assigned exclusively by the backend when persisting to the DB (analogous to Personalization
// in the backend); the cash register doesn't know/send an id, so this model has no id field
@XmlRootElement(name = "Receipt", namespace = Invoice.NS)
@XmlAccessorType(XmlAccessType.FIELD)
@JsonIgnoreProperties(ignoreUnknown = true)
public class Invoice {

    static final String NS = "http://www.bmd.at/xsd/RECEIPT/1.0/";

    @XmlTransient
    UUID publicId = UUID.randomUUID();

    @XmlTransient
    String qrCode;

    // not part of the RKSV XML; set by the trigger endpoint from the code entered at the cash register
    @XmlTransient
    String personalizationCashRegisterId;

    @XmlElement(name = "Receiptnumber", namespace = NS)
    Long receiptNumber;

    @XmlElement(name = "Receiptdate", namespace = NS)
    @XmlJavaTypeAdapter(LocalDateTimeAdapter.class)
    LocalDateTime receiptDate;

    @XmlElement(name = "ReceiptQRCode", namespace = NS)
    String receiptQrCode;

    @XmlElement(name = "Customer", namespace = NS)
    Customer customer;

    @XmlElementWrapper(name = "ItemList", namespace = NS)
    @XmlElement(name = "Item", namespace = NS)
    List<Item> items;

    @XmlElementWrapper(name = "PaymentList", namespace = NS)
    @XmlElement(name = "Payment", namespace = NS)
    List<Payment> payments;

    // Getter/Setter
    public UUID getPublicId() {
        return publicId;
    }

    public void setPublicId(UUID publicId) {
        this.publicId = publicId;
    }

    public Long getReceiptNumber() {
        return receiptNumber;
    }

    public void setReceiptNumber(Long receiptNumber) {
        this.receiptNumber = receiptNumber;
    }

    public LocalDateTime getReceiptDate() {
        return receiptDate;
    }

    public void setReceiptDate(LocalDateTime receiptDate) {
        this.receiptDate = receiptDate;
    }

    public String getQrCode() {
        return qrCode;
    }

    public String getPersonalizationCashRegisterId() {
        return personalizationCashRegisterId;
    }

    public void setPersonalizationCashRegisterId(String personalizationCashRegisterId) {
        this.personalizationCashRegisterId = personalizationCashRegisterId;
    }

    public String getReceiptQrCode() {
        return receiptQrCode;
    }

    public void setReceiptQrCode(String receiptQrCode) {
        this.receiptQrCode = receiptQrCode;
    }

    public Customer getCustomer() {
        return customer;
    }

    public void setCustomer(Customer customer) {
        this.customer = customer;
    }

    public List<Item> getItems() {
        return items;
    }

    public void setItems(List<Item> items) {
        this.items = items;
    }

    public List<Payment> getPayments() {
        return payments;
    }

    public void setPayments(List<Payment> payments) {
        this.payments = payments;
    }
}
