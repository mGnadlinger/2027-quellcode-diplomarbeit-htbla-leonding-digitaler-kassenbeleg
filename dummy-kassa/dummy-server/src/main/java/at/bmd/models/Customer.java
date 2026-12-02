package at.bmd.models;

import jakarta.xml.bind.annotation.XmlAccessType;
import jakarta.xml.bind.annotation.XmlAccessorType;
import jakarta.xml.bind.annotation.XmlElement;

@XmlAccessorType(XmlAccessType.FIELD)
public class Customer {

    @XmlElement(name = "Name", namespace = Invoice.NS)
    String name;

    @XmlElement(name = "Street", namespace = Invoice.NS)
    String street;

    @XmlElement(name = "Town", namespace = Invoice.NS)
    String town;

    @XmlElement(name = "Zip", namespace = Invoice.NS)
    String zip;

    @XmlElement(name = "Country", namespace = Invoice.NS)
    String country;

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getStreet() { return street; }
    public void setStreet(String street) { this.street = street; }

    public String getTown() { return town; }
    public void setTown(String town) { this.town = town; }

    public String getZip() { return zip; }
    public void setZip(String zip) { this.zip = zip; }

    public String getCountry() { return country; }
    public void setCountry(String country) { this.country = country; }
}
