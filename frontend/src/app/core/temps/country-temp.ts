// List of countries offered in the company address form's country dropdown.
// `code` is the ISO 3166-1 alpha-3 country code; `name` is the German display name shown to the user.
export interface Country {
  code: string;
  name: string;
}

export const COUNTRIES: Country[] = [
  { code: 'AUT', name: 'Österreich' },
  { code: 'DEU', name: 'Deutschland' },
  { code: 'CHE', name: 'Schweiz' },
  { code: 'LIE', name: 'Liechtenstein' },
  { code: 'BEL', name: 'Belgien' },
  { code: 'BGR', name: 'Bulgarien' },
  { code: 'DNK', name: 'Dänemark' },
  { code: 'EST', name: 'Estland' },
  { code: 'FIN', name: 'Finnland' },
  { code: 'FRA', name: 'Frankreich' },
  { code: 'GRC', name: 'Griechenland' },
  { code: 'IRL', name: 'Irland' },
  { code: 'ITA', name: 'Italien' },
  { code: 'HRV', name: 'Kroatien' },
  { code: 'LVA', name: 'Lettland' },
  { code: 'LTU', name: 'Litauen' },
  { code: 'LUX', name: 'Luxemburg' },
  { code: 'MLT', name: 'Malta' },
  { code: 'NLD', name: 'Niederlande' },
  { code: 'NOR', name: 'Norwegen' },
  { code: 'POL', name: 'Polen' },
  { code: 'PRT', name: 'Portugal' },
  { code: 'ROU', name: 'Rumänien' },
  { code: 'SWE', name: 'Schweden' },
  { code: 'SVK', name: 'Slowakei' },
  { code: 'SVN', name: 'Slowenien' },
  { code: 'ESP', name: 'Spanien' },
  { code: 'CZE', name: 'Tschechien' },
  { code: 'HUN', name: 'Ungarn' },
  { code: 'GBR', name: 'Vereinigtes Königreich' },
  { code: 'USA', name: 'Vereinigte Staaten' },
  { code: 'CAN', name: 'Kanada' }
];
