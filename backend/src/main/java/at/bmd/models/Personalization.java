package at.bmd.models;

import jakarta.persistence.*;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "invoice_personalization")
public class Personalization {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;

    @Column(unique = true, nullable = false, updatable = false)
    UUID personalizationCashRegisterId = UUID.randomUUID();

    @Embedded
    Company company;

    // Display label shown in the personalization box on the customize page (distinct from
    // company.name) - defaults to the company name when the personalization is created, but can
    // be renamed independently afterward. Nullable so older rows created before this field existed
    // don't need a backfill; the frontend falls back to company.name when it's null.
    // Explicit column name: Company is @Embedded into this same table and already has a "name"
    // column (company.name), which would otherwise collide with this field.
    @Column(name = "personalization_name")
    String name;

    @Column(nullable = false)
    String accentColor;

    @ElementCollection
    @CollectionTable(name = "custom_element", joinColumns = @JoinColumn(name = "personalization_id"))
    @OrderColumn(name = "list_index")
    List<CustomElement> customElementsList = new ArrayList<>(4);

    @Column(nullable = false)
    boolean show_invoicePosition;

    @Column(nullable = false)
    boolean show_unitPrice;

    @Column(nullable = false)
    boolean show_taxLetter;

    // Getter/Setter
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public UUID getPersonalizationCashRegisterId() { return personalizationCashRegisterId; }
    public void setPersonalizationCashRegisterId(UUID personalizationCashRegisterId) { this.personalizationCashRegisterId = personalizationCashRegisterId; }

    public Company getCompany() { return company; }
    public void setCompany(Company company) { this.company = company; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getAccentColor() { return accentColor; }
    public void setAccentColor(String accentColor) { this.accentColor = accentColor; }

    public List<CustomElement> getCustomElementsList() { return customElementsList; }
    public void setCustomElementsList(List<CustomElement> customElementsList) { this.customElementsList = customElementsList; }

    public boolean isShow_invoicePosition() { return show_invoicePosition; }
    public void setShow_invoicePosition(boolean show_invoicePosition) { this.show_invoicePosition = show_invoicePosition; }

    public boolean isShow_unitPrice() { return show_unitPrice; }
    public void setShow_unitPrice(boolean show_unitPrice) { this.show_unitPrice = show_unitPrice; }

    public boolean isShow_taxLetter() { return show_taxLetter; }
    public void setShow_taxLetter(boolean show_taxLetter) { this.show_taxLetter = show_taxLetter; }

}
