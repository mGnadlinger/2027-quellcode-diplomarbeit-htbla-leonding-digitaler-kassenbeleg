package at.bmd.models.dto;

import at.bmd.models.enums.ElementAlignment;
import at.bmd.models.enums.ElementPosition;
import at.bmd.models.enums.ElementSize;
import at.bmd.models.enums.ElementType;
import jakarta.persistence.Column;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;

public record CustomElementDto(
        boolean isEmpty,
        ElementPosition elementPosition,
        ElementType elementType,
        String textValue,
        String imageValue,
        String imageValueBase64,
        ElementAlignment elementAlignment,
        ElementSize elementSize
) {
}
