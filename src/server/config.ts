import { getSecret } from 'astro:env/server';
import { HttpError } from './errors';

type Setting = 'GITHUB_CLIENT_ID' | 'GITHUB_CLIENT_SECRET' | 'GITHUB_APP_SLUG' | 'SESSION_SECRET';

/** Read at request time, so secrets are never built into any bundle. */
export function requireEnv(name: Setting): string {
  const value = getSecret(name);
  if (!value) throw new HttpError(500, `Server is missing the ${name} setting.`);
  return value;
}
