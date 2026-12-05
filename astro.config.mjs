import netlify from '@astrojs/netlify';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, envField } from 'astro/config';

const secret = () => envField.string({ context: 'server', access: 'secret', optional: true });

export default defineConfig({
  output: 'static',
  adapter: netlify({ staticHeaders: true }),
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
    // Inlined `data:` fonts would violate the Content Security Policy.
    build: { assetsInlineLimit: 0 },
  },
  security: {
    // The API router enforces the Origin header on every non-GET request.
    checkOrigin: false,
    csp: { directives: ["default-src 'self'", "img-src 'self' blob:", "base-uri 'none'", "frame-ancestors 'none'"] },
  },
  env: {
    schema: {
      GITHUB_CLIENT_ID: secret(),
      GITHUB_CLIENT_SECRET: secret(),
      GITHUB_APP_SLUG: secret(),
      SESSION_SECRET: secret(),
    },
  },
});
