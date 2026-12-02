package at.bmd.models.dto;

// minimal company view (name + address) for grouping/labeling invoices by personalization
public record CompanyAddressDto(
        String name,
        String street,
        String houseNumber,
        String city,
        String postalCode,
        String country
) {
}
