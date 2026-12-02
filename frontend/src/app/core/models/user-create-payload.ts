import {CompanyCreatePayload} from './personalization-create-payload';

/**
 * Shape expected by POST /userPersonalization/saveUser.
 *
 * Deserialized directly into the at.bmd.models.User (name/email) and at.bmd.models.Company JPA
 * entities - see CompanyCreatePayload for why company.logo is a plain base64 string.
 */
export interface UserCreatePayload {
  name: string;
  email: string;
  company: CompanyCreatePayload;
  accentColor: string;
}
