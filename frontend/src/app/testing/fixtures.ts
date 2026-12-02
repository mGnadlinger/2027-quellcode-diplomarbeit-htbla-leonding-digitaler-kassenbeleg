import { PersonalizationOverviewDto } from '../core/models/personalization-overview-dto';

// shared test fixture builder for PersonalizationOverviewDto, used by customize.spec.ts and
// invoice-overview.spec.ts
export function makePersonalizationOverview(overrides: Partial<PersonalizationOverviewDto> = {}): PersonalizationOverviewDto {
  return {
    id: 1,
    personalizationCashRegisterId: '11111111-1111-1111-1111-111111111111',
    name: null,
    company: {
      name: 'Musterfirma GmbH',
      street: 'Hauptstraße',
      houseNumber: '1',
      city: 'Steyr',
      postalCode: '4400',
      country: 'AUT',
    },
    ...overrides,
  };
}
