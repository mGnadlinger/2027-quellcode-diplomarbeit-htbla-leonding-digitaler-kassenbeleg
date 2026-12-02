// The three enums below (ElementPosition, ElementType, ElementAlignment) were not
// included in the uploaded files, so they're typed as placeholder string unions.
// Replace with the real values from at.bmd.models.enums.{ElementPosition,ElementType,ElementAlignment}.

// TODO: replace with the real values from at.bmd.models.enums.ElementPosition
export type ElementPosition = string;

// TODO: replace with the real values from at.bmd.models.enums.ElementType
export type ElementType = string;

// TODO: replace with the real values from at.bmd.models.enums.ElementAlignment
export type ElementAlignment = string;

// TODO: replace with the real values from at.bmd.models.enums.ElementSize
export type ElementSize = string;

export interface CustomElementDto {
  isEmpty: boolean;
  elementPosition: ElementPosition;
  elementType: ElementType;
  textValue: string;
  imageValue: string;
  imageValueBase64: string;
  elementAlignment: ElementAlignment;
  elementSize: ElementSize;
}
