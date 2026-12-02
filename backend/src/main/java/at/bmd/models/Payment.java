package at.bmd.models;

import jakarta.persistence.*;
import jakarta.xml.bind.annotation.*;
import java.math.BigDecimal;

// one payment line (e.g. cash tendered, change given) as sent by the cash register
@Entity
@XmlAccessorType(XmlAccessType.FIELD)
public class Payment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @XmlTransient
    Long id;

    @XmlElement(name = "Paymenttypenumber")
    Integer paymentTypeNumber;

    // "Descripton" (sic) matches the external Receipt XSD, not a typo to fix here
    @XmlElement(name = "Descripton")
    String description;

    @XmlElement(name = "Amount")
    BigDecimal amount;

    // Getter/Setter
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Integer getPaymentTypeNumber() {
        return paymentTypeNumber;
    }

    public void setPaymentTypeNumber(Integer paymentTypeNumber) {
        this.paymentTypeNumber = paymentTypeNumber;
    }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public BigDecimal getAmount() { return amount; }
    public void setAmount(BigDecimal amount) { this.amount = amount; }
}