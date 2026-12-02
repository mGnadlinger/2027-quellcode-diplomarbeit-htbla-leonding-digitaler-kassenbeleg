package at.bmd.models.dto;

// request body for renaming a personalization's display label (see PersonalizationAPI.renamePersonalization)
public record RenamePersonalizationDto(
        String name
) {
}
