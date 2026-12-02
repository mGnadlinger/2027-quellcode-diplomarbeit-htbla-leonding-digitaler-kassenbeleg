package at.bmd.models.dto;

import at.bmd.models.Company;
import at.bmd.models.CustomElement;
import jakarta.persistence.*;

import java.util.ArrayList;
import java.util.List;

public record PersonalizationDto(

        CompanyDto companyDto,
        String accentColor,
        List<CustomElementDto> customElementsListDto,
        boolean show_invoicePosition,
        boolean show_unitPrice,
        boolean show_taxLetter

) {

}
