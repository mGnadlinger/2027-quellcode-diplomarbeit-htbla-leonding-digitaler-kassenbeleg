package at.bmd.models;

import jakarta.persistence.Embeddable;
import jakarta.xml.bind.annotation.XmlAccessType;
import jakarta.xml.bind.annotation.XmlAccessorType;
import jakarta.xml.bind.annotation.XmlElement;

// customer/billing address, embedded directly into the Invoice table (not a separate entity)
@Embeddable
@XmlAccessorType(XmlAccessType.FIELD)
public class Customer {

    @XmlElement(name = "Name")
    String name;

    String customerNumber;

    @XmlElement(name = "Street")
    String street;

    @XmlElement(name = "Town")
    String town;

    @XmlElement(name = "Zip")
    String zip;

    @XmlElement(name = "Country")
    String country;

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getCustomerNumber() {
        return customerNumber;
    }

    public void setCustomerNumber(String customerNumber) {
        this.customerNumber = customerNumber;
    }

    public String getStreet() { return street; }
    public void setStreet(String street) { this.street = street; }

    public String getTown() { return town; }
    public void setTown(String town) { this.town = town; }

    public String getZip() { return zip; }
    public void setZip(String zip) { this.zip = zip; }

    public String getCountry() { return country; }
    public void setCountry(String country) { this.country = country; }
}
