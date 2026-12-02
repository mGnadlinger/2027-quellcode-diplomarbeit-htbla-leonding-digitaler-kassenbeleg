package at.bmd.models.enums;

import io.quarkus.qute.TemplateEnum;

// @TemplateEnum makes the constants directly referenceable in Qute templates (e.g. "elementType == ElementType.IMAGE")
@TemplateEnum
public enum ElementType {

    IMAGE,
    TEXT
}
