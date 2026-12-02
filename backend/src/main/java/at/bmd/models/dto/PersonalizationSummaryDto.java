package at.bmd.models.dto;

// minimal view of a personalization for populating a selection dropdown (id + company name only)
public record PersonalizationSummaryDto(
        Long id,
        String companyName
) {
}
