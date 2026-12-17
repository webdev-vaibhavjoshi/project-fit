/**
 * @file Unit test for MySQL migration registry and UUID binary roundtrip.
 */
import { bytesToUuid, uuidToBytes, uuidv7 } from '@nutritrack/shared';
import { describe, expect, it } from 'vitest';
import { MYSQL_MIGRATIONS } from './migrator.js';

describe('MySQL schema registry & UUID binary mapping', () => {
  it('registers ordered 001_initial migration', () => {
    expect(Object.keys(MYSQL_MIGRATIONS)).toEqual(['001_initial']);
  });

  it('converts UUIDv7 cleanly to 16-byte Buffer and back', () => {
    const id = uuidv7();
    const buf = Buffer.from(uuidToBytes(id));
    expect(buf).toHaveLength(16);
    expect(bytesToUuid(buf)).toBe(id);
  });
});
