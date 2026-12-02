package at.bmd.models;

import jakarta.xml.bind.annotation.XmlAccessType;
import jakarta.xml.bind.annotation.XmlAccessorType;
import jakarta.xml.bind.annotation.XmlElement;
import jakarta.xml.bind.annotation.XmlTransient;

import java.math.BigDecimal;

@XmlAccessorType(XmlAccessType.FIELD)
public class Payment {

    @XmlTransient
    Long id;

    @XmlElement(name = "Paymenttypenumber", namespace = Invoice.NS)
    Integer paymentTypeNumber;

    @XmlElement(name = "Descripton", namespace = Invoice.NS)
    String description;

    @XmlElement(name = "Amount", namespace = Invoice.NS)
    BigDecimal amount;

    // Getter/Setter
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Integer getPaymentTypeNumber() { return paymentTypeNumber; }
    public void setPaymentTypeNumber(Integer paymentTypeNumber) { this.paymentTypeNumber = paymentTypeNumber; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public BigDecimal getAmount() { return amount; }
    public void setAmount(BigDecimal amount) { this.amount = amount; }
}
