package at.bmd.models;

import jakarta.xml.bind.annotation.XmlAccessType;
import jakarta.xml.bind.annotation.XmlAccessorType;
import jakarta.xml.bind.annotation.XmlElement;
import jakarta.xml.bind.annotation.XmlTransient;

import java.math.BigDecimal;

@XmlAccessorType(XmlAccessType.FIELD)
public class Item {

    @XmlTransient
    Long id;

    @XmlElement(name = "Articlenumber", namespace = Invoice.NS)
    String articleNumber;

    @XmlElement(name = "Descripton", namespace = Invoice.NS)
    String description;

    @XmlElement(name = "Quantity", namespace = Invoice.NS)
    Integer quantity;

    @XmlElement(name = "Unitname", namespace = Invoice.NS)
    String unitName;

    @XmlElement(name = "Amount", namespace = Invoice.NS)
    BigDecimal amount;

    @XmlElement(name = "Taxrate", namespace = Invoice.NS)
    Double taxRate;

    // Getter/Setter
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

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
}
