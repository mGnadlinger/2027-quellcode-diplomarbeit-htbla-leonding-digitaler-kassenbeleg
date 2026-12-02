package at.bmd.models;

import jakarta.persistence.*;
import jakarta.xml.bind.annotation.*;
import java.math.BigDecimal;

// one invoice line item, as sent by the cash register
@Entity
@XmlAccessorType(XmlAccessType.FIELD)
public class Item {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @XmlTransient
    Long id;

    Integer invoicePosition;

    @XmlElement(name = "Articlenumber")
    String articleNumber;

    // "Descripton" (sic) matches the external Receipt XSD, not a typo to fix here
    @XmlElement(name = "Descripton")
    String description;

    @XmlElement(name = "Quantity")
    Integer quantity;

    @XmlElement(name = "Unitname")
    String unitName;

    // gross price per unit (not the total for the line, see InvoiceDtoService)
    @XmlElement(name = "Amount")
    BigDecimal amount;

    @XmlElement(name = "Taxrate")
    Double taxRate;

    char taxLetter;


    // Getter/Setter
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Integer getInvoicePosition() {
        return invoicePosition;
    }

    public void setInvoicePosition(Integer invoicePosition) {
        this.invoicePosition = invoicePosition;
    }

    public String getArticleNumber() { return articleNumber; }
    public void setArticleNumber(String articleNumber) { this.articleNumber = articleNumber; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public Integer getQuantity() { return quantity; }
    public void setQuantity(Integer quantity) { this.quantity = quantity; }

    public String getUnitName() { return unitName; }
    public void setUnitName(String unitName) { this.unitName = unitName; }

    public BigDecimal getAmount() { return amount; }
    public void setAmount(BigDecimal amount) { this.amount = amount; }

    public Double getTaxRate() { return taxRate; }
    public void setTaxRate(Double taxRate) { this.taxRate = taxRate; }

    public char getTaxLetter() {
        return taxLetter;
    }

    public void setTaxLetter(char taxLetter) {
        this.taxLetter = taxLetter;
    }
}