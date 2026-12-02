// minimal view of a user for resolving "the current user" (id + name + email), also the response
// shape of the name+email sign-in check (see ApiService.login)
export interface UserSummaryDto {
  id: number;
  name: string;
  email: string;
}
