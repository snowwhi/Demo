import { getCountries, getCountryCallingCode } from "libphonenumber-js";
import type { CountryCode } from "libphonenumber-js";

const NAMES: Record<string, string> = {
  US: "United States", GB: "United Kingdom", PK: "Pakistan", IN: "India",
  CA: "Canada", AU: "Australia", DE: "Germany", FR: "France", ES: "Spain",
  IT: "Italy", NL: "Netherlands", SE: "Sweden", NO: "Norway", DK: "Denmark",
  FI: "Finland", BR: "Brazil", MX: "Mexico", AR: "Argentina", JP: "Japan",
  CN: "China", KR: "South Korea", SG: "Singapore", MY: "Malaysia", ID: "Indonesia",
  PH: "Philippines", TH: "Thailand", VN: "Vietnam", AE: "United Arab Emirates",
  SA: "Saudi Arabia", QA: "Qatar", KW: "Kuwait", BH: "Bahrain", OM: "Oman",
  EG: "Egypt", ZA: "South Africa", NG: "Nigeria", KE: "Kenya", TR: "Turkey",
  RU: "Russia", UA: "Ukraine", PL: "Poland", IE: "Ireland", CH: "Switzerland",
  AT: "Austria", BE: "Belgium", PT: "Portugal", GR: "Greece", NZ: "New Zealand",
  BD: "Bangladesh", LK: "Sri Lanka", NP: "Nepal",
};

export interface Country {
  code: CountryCode;
  name: string;
  callingCode: string;
  flag: string;
}

export function countryFlag(code: string): string {
  if (!code || code.length !== 2) return "🏳";
  const base = 0x1f1e6 - 65;
  return String.fromCodePoint(
    ...[...code.toUpperCase()].map(c => base + c.charCodeAt(0))
  );
}

export const COUNTRIES: Country[] = getCountries()
  .map((code) => {
    let callingCode = "";
    try {
      callingCode = getCountryCallingCode(code);
    } catch {
      return null;
    }
    return {
      code,
      name: NAMES[code] ?? code,
      callingCode: `+${callingCode}`,
      flag: countryFlag(code),
    };
  })
  .filter((c): c is Country => c !== null)
  .sort((a, b) => a.name.localeCompare(b.name));
