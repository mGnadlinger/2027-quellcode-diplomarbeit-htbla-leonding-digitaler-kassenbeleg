package at.bmd.models.dto;

import jakarta.persistence.Column;

public record CompanyDto(

        String logo,
        String logoBase64,
        String name,
        String street,
        String houseNumber,
        String city,
        String postalCode,
        String country,
        String website,
        String email,
        String phone,
        String additionalText,
        String taxNumber,
        String vatId
) {
}
