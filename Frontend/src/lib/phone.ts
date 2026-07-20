import { parsePhoneNumberFromString, isValidPhoneNumber } from "libphonenumber-js";
import type { CountryCode } from "libphonenumber-js";

export function validatePhone(national: string, country: CountryCode): { valid: boolean; formatted: string } {
  const clean = national.replace(/[^\d]/g, "");
  if (!clean) return { valid: false, formatted: "" };
  const valid = isValidPhoneNumber(clean, country);
  const parsed = parsePhoneNumberFromString(clean, country);
  return { valid, formatted: parsed?.formatInternational() ?? clean };
}
