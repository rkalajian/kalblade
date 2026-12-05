import { describe, expect, it } from 'vitest';
import config from '../astro.config.mjs';

describe('page security policy', () => {
  // Netlify sends Astro's policy for the page in place of the one in netlify.toml,
  // so anything the page needs has to be listed here.
  it('forbids framing', () => {
    const csp = config.security!.csp as { directives: string[] };
    expect(csp.directives).toContain("frame-ancestors 'none'");
  });
});

describe('page images', () => {
  it('allows photo previews made in the browser', () => {
    const csp = config.security!.csp as { directives: string[] };
    expect(csp.directives).toContain("img-src 'self' blob:");
  });
});
