import { createCipheriv, createHash, randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { seal, unseal } from '../../src/server/session';

describe('sealed values', () => {
  it('round-trips', () => expect(unseal(seal({ a: 1 }, 's'), 's')).toEqual({ a: 1 }));
  it('rejects a wrong secret, tampering and junk', () => {
    const text = seal({ a: 1 }, 's');
    const bytes = Buffer.from(text, 'base64url');
    bytes[bytes.length - 1]! ^= 1;
    expect(unseal(text, 'other')).toBeNull();
    expect(unseal(bytes.toString('base64url'), 's')).toBeNull();
    expect(unseal('', 's')).toBeNull();
  });
  it('reads cookies sealed by the previous version', () => {
    const iv = randomBytes(12);
    const c = createCipheriv('aes-256-gcm', createHash('sha256').update('s').digest(), iv);
    const body = Buffer.concat([c.update(JSON.stringify({ token: 't' })), c.final()]);
    const old = Buffer.concat([iv, c.getAuthTag(), body]).toString('base64url');
    expect(unseal(old, 's')).toEqual({ token: 't' });
  });
});
