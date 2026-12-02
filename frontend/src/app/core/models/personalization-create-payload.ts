/**
 * Shape expected by POST /saveInvoicePersonalization/personalization.
 *
 * This is deserialized directly into the at.bmd.models.Personalization JPA entity (not into
 * PersonalizationDto, which is only used for reading). Company.logo and CustomElement.imageValue
 * are byte[] fields there, so Jackson (de)serializes them as a base64 string under exactly those
 * field names - there is no separate "logoBase64"/"imageValueBase64" field on the entity, and
 * CustomElement's "isEmpty" getter/setter pair (isEmpty()/setEmpty()) makes Jackson use "empty"
 * as the property name, not "isEmpty". Sending the CompanyDto/CustomElementDto (read-side) shapes
 * here causes those fields to be silently dropped by Jackson instead of a visible error.
 */
export interface CompanyCreatePayload {
  logo: string;
  name: string;
  street: string;
  houseNumber: string;
  city: string;
  postalCode: string;
  country: string;
  website: string;
  email: string;
  phone: string;
  additionalText: string;
  taxNumber: string;
  vatId: string;
}

export interface CustomElementCreatePayload {
  empty: boolean;
  elementPosition: string;
  elementType: string;
  textValue: string;
  imageValue: string;
  elementAlignment: string;
  elementSize: string;
}

export interface PersonalizationCreatePayload {
  userId: number;
  company: CompanyCreatePayload;
  accentColor: string;
  customElementsList: CustomElementCreatePayload[];
  show_invoicePosition: boolean;
  show_unitPrice: boolean;
  show_taxLetter: boolean;
}
