package at.bmd.models.dto;

// customer/billing address shown on the invoice
public record CustomerDto(
        String name,
        String customerNumber,
        String street,
        String town,
        String zip,
        String country
) {
}
