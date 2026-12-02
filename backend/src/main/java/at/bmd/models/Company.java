package at.bmd.models;

import jakarta.persistence.*;

@Embeddable
public class Company {

    // raw logo file bytes (as uploaded, e.g. SVG/PNG), stored as bytea - matches how Invoice.qrCode
    // keeps the raw source and derives representations (Base64, ...) on read instead of persisting them
    byte[] logo;

    @Column(nullable = false)
    String name;
    @Column(nullable = false)
    String street;
    @Column(nullable = false)
    String houseNumber;
    @Column(nullable = false)
    String city;
    @Column(nullable = false)
    String postalCode;
    @Column(nullable = false)
    String country;

    String website;
    String email;
    String phone;

    String additionalText;

    String taxNumber;   // tax number, e.g. "123/456/78901"
    String vatId;       // VAT ID, e.g. "DE123456789"

    // Getter/Setter
    public byte[] getLogo() { return logo; }
    public void setLogo(byte[] logo) { this.logo = logo; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getStreet() { return street; }
    public void setStreet(String street) { this.street = street; }

    public String getHouseNumber() { return houseNumber; }
    public void setHouseNumber(String houseNumber) { this.houseNumber = houseNumber; }

    public String getCity() { return city; }
    public void setCity(String city) { this.city = city; }

    public String getPostalCode() { return postalCode; }
    public void setPostalCode(String postalCode) { this.postalCode = postalCode; }

    public String getCountry() { return country; }
    public void setCountry(String country) { this.country = country; }

    public String getWebsite() { return website; }
    public void setWebsite(String website) { this.website = website; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }

    public String getAdditionalText() { return additionalText; }
    public void setAdditionalText(String additionalText) { this.additionalText = additionalText; }

    public String getTaxNumber() { return taxNumber; }
    public void setTaxNumber(String taxNumber) { this.taxNumber = taxNumber; }

    public String getVatId() { return vatId; }
    public void setVatId(String vatId) { this.vatId = vatId; }
}
