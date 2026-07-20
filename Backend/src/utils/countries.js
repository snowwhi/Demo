import { getCountries, getCountryCallingCode } from 'libphonenumber-js';

const NAME_OVERRIDES = {
  US: 'United States',
  GB: 'United Kingdom',
  PK: 'Pakistan',
  IN: 'India',
  CA: 'Canada',
  AU: 'Australia',
  DE: 'Germany',
  FR: 'France',
  ES: 'Spain',
  IT: 'Italy',
  NL: 'Netherlands',
  SE: 'Sweden',
  NO: 'Norway',
  DK: 'Denmark',
  FI: 'Finland',
  BR: 'Brazil',
  MX: 'Mexico',
  AR: 'Argentina',
  JP: 'Japan',
  CN: 'China',
  KR: 'South Korea',
  SG: 'Singapore',
  MY: 'Malaysia',
  ID: 'Indonesia',
  PH: 'Philippines',
  TH: 'Thailand',
  VN: 'Vietnam',
  AE: 'United Arab Emirates',
  SA: 'Saudi Arabia',
  QA: 'Qatar',
  KW: 'Kuwait',
  BH: 'Bahrain',
  OM: 'Oman',
  EG: 'Egypt',
  ZA: 'South Africa',
  NG: 'Nigeria',
  KE: 'Kenya',
  TR: 'Turkey',
  RU: 'Russia',
  UA: 'Ukraine',
  PL: 'Poland',
  IE: 'Ireland',
  CH: 'Switzerland',
  AT: 'Austria',
  BE: 'Belgium',
  PT: 'Portugal',
  GR: 'Greece',
  NZ: 'New Zealand',
  BD: 'Bangladesh',
  LK: 'Sri Lanka',
  NP: 'Nepal'
};

const buildCountryIndex = () => {
  const byName = new Map();
  const byCallingCode = new Map();

  for (const code of getCountries()) {
    let callingCode;
    try {
      callingCode = `+${getCountryCallingCode(code)}`;
    } catch {
      continue;
    }
    const name = NAME_OVERRIDES[code] ?? code;
    byName.set(name.toLowerCase(), { code, name, callingCode });
    if (!byCallingCode.has(callingCode)) {
      byCallingCode.set(callingCode, { code, name, callingCode });
    }
  }

  return { byName, byCallingCode };
};

const { byName, byCallingCode } = buildCountryIndex();

export const isValidCountryName = (country) => {
  if (!country || !country.trim()) return false;
  return byName.has(country.trim().toLowerCase());
};

export const getCountryByName = (country) => byName.get(country.trim().toLowerCase()) ?? null;

export const isValidCountryCode = (countryCode) => {
  if (!countryCode || !countryCode.trim()) return false;
  const normalized = countryCode.startsWith('+') ? countryCode : `+${countryCode}`;
  return byCallingCode.has(normalized);
};
