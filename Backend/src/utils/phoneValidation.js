import { parsePhoneNumberFromString, isValidPhoneNumber } from 'libphonenumber-js';
import { getCountryByName } from './countries.js';

export const validatePhone = (phone, countryCode, countryName = null) => {
  try {
    if (!phone || !String(phone).trim()) {
      return { isValid: false };
    }

    const countryMeta = countryName ? getCountryByName(countryName) : null;
    const isoCode = countryMeta?.code;

    const cleanNational = String(phone).replace(/[^\d]/g, '');
    if (!cleanNational) {
      return { isValid: false };
    }

    if (isoCode && isValidPhoneNumber(cleanNational, isoCode)) {
      const parsed = parsePhoneNumberFromString(cleanNational, isoCode);
      return { isValid: true, phoneNumber: parsed.format('E.164') };
    }

    let fullNumber = String(phone).trim();
    if (!fullNumber.startsWith('+')) {
      const code = countryCode?.startsWith('+') ? countryCode : `+${countryCode || ''}`;
      fullNumber = `${code}${cleanNational}`;
    }

    const phoneNumber = parsePhoneNumberFromString(fullNumber);
    if (phoneNumber?.isValid()) {
      return { isValid: true, phoneNumber: phoneNumber.format('E.164') };
    }

    return { isValid: false };
  } catch {
    return { isValid: false };
  }
};

export const parseSourcesInput = (sources) => {
  if (Array.isArray(sources)) return sources;
  if (typeof sources === 'string') {
    try {
      const parsed = JSON.parse(sources);
      return Array.isArray(parsed) ? parsed : [sources];
    } catch {
      return sources.split(',').map((s) => s.trim()).filter(Boolean);
    }
  }
  return [];
};
