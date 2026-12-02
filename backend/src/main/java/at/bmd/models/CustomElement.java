package at.bmd.models;

import at.bmd.models.enums.ElementAlignment;
import at.bmd.models.enums.ElementPosition;
import at.bmd.models.enums.ElementSize;
import at.bmd.models.enums.ElementType;
import jakarta.persistence.*;

@Embeddable
public class CustomElement {

    // Personalization.customElementsList is a fixed-size, index-ordered list (see @OrderColumn
    // "list_index") where each slot corresponds to a fixed position: index 0 is the element shown
    // above the receipt body, indices 1-3 are TOP/BOTTOM_LEFT/BOTTOM_CENTER/BOTTOM_RIGHT slots
    // shown below it (invoice.html indexes into this list positionally). isEmpty marks a slot as
    // an unused placeholder so the list keeps 4 entries without rendering anything for that slot.
    boolean isEmpty;

    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    ElementPosition elementPosition;

    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    ElementType elementType;

    // only one of these two is set, depending on elementType (TEXT -> textValue, IMAGE -> imageValue)
    @Column(name = "text_value")
    String textValue;

    @Column(name = "image_value")
    byte[] imageValue;

    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    ElementAlignment elementAlignment;

    // only relevant for elementType == IMAGE; nullable because rows created before this field
    // existed have no value - treat null as MEDIUM (the previous fixed size) wherever this is read
    @Enumerated(EnumType.STRING)
    ElementSize elementSize;

    // Getter/Setter
    public boolean isEmpty() { return isEmpty; }
    public void setEmpty(boolean empty) { isEmpty = empty; }

    public ElementPosition getElementPosition() { return elementPosition; }
    public void setElementPosition(ElementPosition elementPosition) { this.elementPosition = elementPosition; }

    public ElementType getElementType() { return elementType; }
    public void setElementType(ElementType elementType) { this.elementType = elementType; }

    public String getTextValue() { return textValue; }
    public void setTextValue(String textValue) { this.textValue = textValue; }

    public byte[] getImageValue() { return imageValue; }
    public void setImageValue(byte[] imageValue) { this.imageValue = imageValue; }

    public ElementAlignment getElementAlignment() {
        return elementAlignment;
    }
    public void setElementAlignment(ElementAlignment elementAlignment) {
        this.elementAlignment = elementAlignment;
    }

    public ElementSize getElementSize() {
        return elementSize;
    }
    public void setElementSize(ElementSize elementSize) {
        this.elementSize = elementSize;
    }
}
