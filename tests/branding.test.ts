import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('branding files', () => {
  it.each(['kalblade-logo.webp', 'favicon.png', 'favicon-32.png', 'apple-touch-icon.png'])('ships %s', (file) => {
    expect(existsSync(`public/${file}`)).toBe(true);
  });
  it('points every page at the icons', () => {
    const layout = readFileSync('src/layouts/Page.astro', 'utf8');
    for (const href of ['/favicon-32.png', '/favicon.png', '/apple-touch-icon.png']) expect(layout).toContain(`href="${href}"`);
  });
});
