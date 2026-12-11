// Admin recovery codes: 12 characters from a 31-character alphabet (about 59 bits each).
// Letters and digits that are easy to confuse (0/O, 1/I/L) are left out.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const LIMIT = 256 - (256 % ALPHABET.length); // rejection sampling keeps characters uniform

export const RECOVERY_CODE_COUNT = 10;

function randomChars(n: number): string {
  let s = '';
  while (s.length < n) {
    for (const b of crypto.getRandomValues(new Uint8Array(n * 2))) {
      if (b < LIMIT) s += ALPHABET[b % ALPHABET.length];
      if (s.length === n) break;
    }
  }
  return s;
}

export function generateRecoveryCodes(count = RECOVERY_CODE_COUNT): string[] {
  const out = new Set<string>();
  while (out.size < count) {
    const s = randomChars(12);
    out.add(`${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`);
  }
  return [...out];
}

/** Upper-case and drop spaces/dashes so "abcd efgh-ijkl" matches "ABCD-EFGH-IJKL". */
export function normalizeRecoveryCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, '');
}
