package at.bmd.models.enums;

import io.quarkus.qute.TemplateEnum;

// @TemplateEnum makes the constants directly referenceable in Qute templates (e.g. "elementAlignment == ElementAlignment:LEFT")
@TemplateEnum
public enum ElementAlignment {

    LEFT,
    CENTER,
    RIGHT

}
