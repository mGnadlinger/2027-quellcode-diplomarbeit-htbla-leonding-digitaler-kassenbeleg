package at.bmd.models.dto;

import java.util.UUID;

// minimal view of a personalization for the invoice overview page - lets the frontend show a
// group (heading + cash-register code) for every personalization a user has, even ones without
// any invoices yet
public record PersonalizationOverviewDto(
        Long id,
        UUID personalizationCashRegisterId,
        String name,
        CompanyAddressDto company
) {
}
