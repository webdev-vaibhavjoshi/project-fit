/**
 * @file RFC 9562 UUIDv7 generator and MySQL BINARY(16) <-> UUID string mappers.
 */

const HEX_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ANY_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const LOCAL_ANON_USER_ID = '00000000-0000-7000-8000-000000000000';

/**
 * Generate a time-ordered UUIDv7 string using Web Crypto / Node CSPRNG.
 */
export function uuidv7(nowMs: number = Date.now()): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);

  const ts = BigInt(Math.max(0, Math.trunc(nowMs)));
  bytes[0] = Number((ts >> 40n) & 0xffn);
  bytes[1] = Number((ts >> 32n) & 0xffn);
  bytes[2] = Number((ts >> 24n) & 0xffn);
  bytes[3] = Number((ts >> 16n) & 0xffn);
  bytes[4] = Number((ts >> 8n) & 0xffn);
  bytes[5] = Number(ts & 0xffn);

  // Version 7 and RFC 4122/9562 variant bits
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x70;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;

  return bytesToUuid(bytes);
}

/**
 * Validate whether a string is a properly formatted UUID (v7 preferred).
 */
export function isUuid(value: string): boolean {
  return ANY_UUID_RE.test(value);
}

/**
 * Validate whether a string is strictly a UUIDv7.
 */
export function isUuidV7(value: string): boolean {
  return HEX_RE.test(value);
}

/**
 * Convert a UUID string into a 16-byte Uint8Array for MySQL BINARY(16) columns.
 */
export function uuidToBytes(uuid: string): Uint8Array {
  if (!ANY_UUID_RE.test(uuid)) {
    throw new Error(`Invalid UUID: ${uuid}`);
  }
  const hex = uuid.replace(/-/g, '').toLowerCase();
  const out = new Uint8Array(16);
  for (let i = 0; i < 16; i++) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

/**
 * Format a 16-byte Uint8Array from MySQL BINARY(16) back to a canonical UUID string.
 */
export function bytesToUuid(bytes: Uint8Array): string {
  if (bytes.length !== 16) {
    throw new Error(`Expected 16 bytes for UUID, got ${bytes.length}`);
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
