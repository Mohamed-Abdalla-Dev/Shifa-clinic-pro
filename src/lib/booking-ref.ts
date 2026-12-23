import crypto from "node:crypto";

// Crockford Base32 alphabet (omits confusing characters: I, L, O, U)
const BASE32_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/**
 * Generates a collision-resistant, human-readable booking reference:
 * Example: `SHF-2612-8K4M9P`
 * Entropy: 32^6 = 1,073,741,824 unique IDs per month via CSPRNG (`crypto.randomBytes`).
 * Combined with PostgreSQL UNIQUE index + retry loop => guaranteed zero collisions.
 */
export function generateBookingRef(prefix = "SHF"): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");

  const bytes = crypto.randomBytes(6);
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += BASE32_ALPHABET[bytes[i] % BASE32_ALPHABET.length];
  }

  return `${prefix}-${yy}${mm}-${code}`;
}
