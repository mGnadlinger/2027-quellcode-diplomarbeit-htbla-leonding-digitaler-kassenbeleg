package at.bmd.models.dto;

import at.bmd.models.Company;

public record UserDto(

        String name,
        String email,
        Company company,
        String accentColor

) {
}
