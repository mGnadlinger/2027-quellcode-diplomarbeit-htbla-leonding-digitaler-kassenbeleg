package at.bmd.models.enums;

import io.quarkus.qute.TemplateEnum;

// @TemplateEnum makes the constants directly referenceable in Qute templates (e.g. "elementSize == ElementSize:SMALL")
// only relevant for elementType == IMAGE; text elements ignore this
@TemplateEnum
public enum ElementSize {

    SMALL,
    MEDIUM,
    LARGE

}
