/**
 * Normalizes phone numbers into canonical international digits (no leading +).
 * Handles common MENA / Libya formats:
 * - "0912345678"        -> "218912345678"
 * - "+218 091-2345678"  -> "218912345678" (strips accidental trunk 0 after 218)
 * - "00218912345678"    -> "218912345678"
 */
export function normalizePhone(
  rawPhone: string,
  defaultCountryCode = "218",
): string {
  let digits = rawPhone.replace(/\D/g, "");

  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  }

  // Local Libyan mobile starting with 09...
  if (digits.startsWith("0") && digits.length <= 10) {
    digits = `${defaultCountryCode}${digits.slice(1)}`;
  }

  // Strip accidental trunk zero immediately after country code (e.g. 21809... -> 2189...)
  if (digits.startsWith(`${defaultCountryCode}0`)) {
    digits = `${defaultCountryCode}${digits.slice(defaultCountryCode.length + 1)}`;
  }

  return digits;
}

/**
 * Privacy-safe phone verification: compares the last 7 digits so patients can enter
 * local ("0912345678") or international ("+218 91 2345678") formats interchangeably.
 */
export function phonesMatchLast7(savedPhone: string, inputPhone: string): boolean {
  const savedDigits = normalizePhone(savedPhone);
  const inputDigits = normalizePhone(inputPhone);
  if (inputDigits.length < 7 || savedDigits.length < 7) {
    return false;
  }
  return savedDigits.slice(-7) === inputDigits.slice(-7);
}
