import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

/* Sessions live only in AES-256-GCM sealed, HttpOnly cookies: iv(12) + tag(16) + ciphertext. */

export type Session = { token: string; refresh: string | null; expires: number | null };

export const SESSION_COOKIE = 'bey_session';
export const LOGIN_COOKIE = 'bey_login';
export const SIX_MONTHS = 15897600;

const keyFrom = (secret: string) => createHash('sha256').update(secret).digest();

export function seal(value: unknown, secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', keyFrom(secret), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(value)), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url');
}

export function unseal<T>(text: string, secret: string): T | null {
  try {
    const bytes = Buffer.from(text, 'base64url');
    const decipher = createDecipheriv('aes-256-gcm', keyFrom(secret), bytes.subarray(0, 12), { authTagLength: 16 });
    decipher.setAuthTag(bytes.subarray(12, 28));
    return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString()) as T;
  } catch {
    return null;
  }
}

export const readCookie = (request: Request, name: string): string | undefined =>
  (request.headers.get('cookie') ?? '')
    .split(/;\s*/)
    .find((c) => c.startsWith(name + '='))
    ?.slice(name.length + 1);

export const serializeCookie = (name: string, value: string, maxAge: number): string =>
  `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
