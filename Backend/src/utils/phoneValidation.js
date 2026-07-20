import { parsePhoneNumberFromString } from 'libphonenumber-js';

export const validatePhone = (phone, countryCode) => {
  try {
    // libphonenumber-js works best when combining country code and phone.
    // However, parsePhoneNumberFromString can take just the raw string if it has a + country code
    // Or we can provide a default country like 'US', 'PK', etc., but countryCode here is likely like '+92'
    
    let fullNumber = phone;
    if (!phone.startsWith('+')) {
      fullNumber = `${countryCode}${phone}`;
    }

    const phoneNumber = parsePhoneNumberFromString(fullNumber);
    if (phoneNumber && phoneNumber.isValid()) {
      return { isValid: true, phoneNumber: phoneNumber.format('E.164') };
    }
    return { isValid: false };
  } catch (err) {
    return { isValid: false };
  }
};
