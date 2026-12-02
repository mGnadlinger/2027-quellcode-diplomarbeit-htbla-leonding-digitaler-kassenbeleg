package at.bmd.models.dto;

import at.bmd.models.Company;
import at.bmd.models.CustomElement;

import java.util.List;

public record PersonalizationFrontendDto(
        Long userId,
        Company company,
        String accentColor,
        List<CustomElement> customElementsList,
        boolean show_invoicePosition,
        boolean show_unitPrice,
        boolean show_taxLetter
) {

}
