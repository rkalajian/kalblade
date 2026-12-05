# Design: rewrite Beyblade Inventory on Astro and Tailwind 4

Date: 2026-12-05. Status: approved 2026-12-05. Baseline is on `main` and the Netlify site is live at `https://kalblade.netlify.app`.

## Intent

Rewrite from the ground up to form a stable foundation for future work. The owner asked for Astro, Tailwind 4, a modern and dynamic interface at senior-developer quality, and organized, human-readable code. Login and data storage stay on GitHub.

## Goals

- Same features as today (see "Behavior to keep").
- Typed, modular code where domain rules can be tested without a browser.
- Existing `beyblade-inventory.json` files, backups, GitHub App registration and environment variables keep working.

## Non-goals

New features, a database, another login provider, multi-user sharing, offline support.

## Anti-goals

- A user's file stops loading, or loses data on save.
- Security gets weaker than today.
- Layers or dependencies added for hypothetical future needs.

## Constraints

- Current app: `public/index.html`, `public/app.css`, `public/app.js`, `netlify/functions/api.mjs`. It is the reference for behavior. `README.md` and `CLAUDE.md` describe it.
- Hosting stays on Netlify.
- WCAG 2.2 AA. OWASP Top 10 protections.
- Repository: `https://github.com/rkalajian/kalblade.git` (no refs as of 2026-12-05). The local folder is not yet a git repository.

## Approaches

| Approach | Gain | Cost |
| --- | --- | --- |
| **A. Astro shell + one React app island, Astro API routes** | One codebase, components, room to grow | Most dependencies; UI mostly runs in the browser |
| B. Astro + plain TypeScript | Few dependencies | Hand-written rendering and state, which gets messy as features grow |
| C. Astro server-rendered pages with form posts | URL per section, little browser JavaScript | Reads GitHub on each page load, less dynamic, harder conflict handling |

The owner picked **A**: best fit for a dynamic interface that will keep growing.

## Stack

Latest versions on npm on 2026-12-05: Astro 7.4, `@astrojs/react` 7.1, `@astrojs/netlify` 8.2, React 19.3, Tailwind and `@tailwindcss/vite` 4.3, Zod 4.6, Vitest 5.1. TypeScript strict; the builder picks a TypeScript version that `astro check` supports (7.0 is newest, compatibility unverified). npm. Node version pinned for local and Netlify builds, satisfying Astro's `engines`.

## Structure

```
src/
  pages/index.astro        prerendered shell, mounts the app island (client-only)
  pages/api/*.ts           on-demand endpoints, thin
  server/                  session cookie sealing, OAuth, GitHub client, HttpError
  domain/                  pure TypeScript: schema, built-in systems, inventory math,
                           mutations, CSV, backup
  components/              React, grouped by feature (beyblades, parts, gear, systems, ui)
  hooks/                   session, repository, inventory loading and saving
  styles/global.css        Tailwind import and theme tokens
tests/
```

Rules: `domain/` imports nothing from React, Astro or Node. `server/` is never imported by browser code. State uses React's own tools (reducer and context); no state or data-fetching library.

## Server

Port the current behavior exactly, split into modules:

- Routes: `GET /api/login`, `GET /api/callback`, `POST /api/logout`, `GET /api/me`, `GET /api/repos`, `GET|PUT /api/data?repo=owner/name`.
- OAuth with state and PKCE; token only in the AES-256-GCM sealed HttpOnly cookie; refresh on expiry; same cookie names and sealing format.
- Same-origin `Origin` check on non-GET requests. Check how Astro's built-in origin check interacts and keep one clear rule covering JSON requests.
- Same status codes and messages; 401 clears the session; `cache-control: no-store`.
- Large files (over 1 MB) still read through the blob API; unreadable JSON is never overwritten.
- `PUT /api/data` validates with the shared schema.
- Same environment variables: `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_APP_SLUG`, `SESSION_SECRET`, read at runtime and never bundled into client code.
- `netlify/functions/` and `public/app.*` are removed once replaced.

## Data

- File name and shape unchanged: `{ parts, tops, gear, systems }`. Slots keyed by slot name; `'__na'` means built into another part; built-in system ids and slot names unchanged.
- The Zod schema must accept every file the current `valid()` accepts. It must not be stricter on optional fields.
- Unknown fields on records are preserved through load, edit and save.
- Spare counts stay derived. A top's own `paid`/`value` replaces the sum of its parts.

## Behavior to keep

- Sign in and out; repository picker, remembered under `localStorage` key `bey-repo`; "Add or remove repositories"; Reload.
- **Changed (owner, 2026-12-05):** data is stored only in a private repository the user chooses. Only private repositories are listed, and the server refuses to read or write a public one. This replaces the old public-repository warning.
- Summary figures; tabs for Beyblades, Parts, Stadiums, Accessories, Systems; text search and generation filter.
- Add, edit, delete (with confirm) for each type, including typing a new part while building a Beyblade, optional and "built into another part" slots, custom systems, and all current in-use locks and quantity checks.
- One commit per change with the same message style; rollback on failure; on conflict reload and ask the user to redo it.
- One save at a time, as today: while a save runs, further saves, repository switching and Reload are blocked. No save queue.
- CSV download with formula-injection guard; backup download; restore that merges by id.
- Existing status, empty-state and error wording unless there is a clear reason to improve it.

## Interface

Builder's visual work, within these calls (proposed, not requested):

- Keep the current identity: accent red, steel blue, Chakra Petch and Source Sans 3, the stacked-parts card. Rebuild it as Tailwind theme tokens.
- Light and dark follow the system setting.
- "Dynamic" means: changes appear immediately with a visible saving state and roll back if refused, loading skeletons, brief save confirmations, short transitions that respect reduced motion.
- Responsive from phone width up. Native `<dialog>` for forms. Active tab stays as in-page state.

## Security headers

- Self-host both fonts, so no external style or font origin is needed.
- Use Astro's CSP support so hydration scripts are allowed by hash, with no `'unsafe-inline'` for scripts. With the Netlify adapter, `staticHeaders: true` sends it as a header for prerendered pages. Documentation does not explicitly confirm hydration scripts are hashed, and CSP does not run in `astro dev`, so verify on a production build and a Netlify deploy preview.
- `netlify.toml` keeps `frame-ancestors 'none'`, `base-uri 'none'`, `nosniff` and `no-referrer`. Remove its `default-src` there if Astro's policy supplies it, so the two policies do not block each other. API responses keep equivalent headers.
- No inline `style` attributes in components.

## Testing and quality

- Vitest. Write tests first for `domain/`: value totals without double counting, spare counts, schema acceptance of old files, mutation guards, CSV escaping.
- API tests with GitHub mocked: sealing, origin check, conflict mapping, 401 handling.
- Scripts: `dev`, `build`, `check` (`astro check`), `test`. All pass before the pull request.
- Update `README.md` and `CLAUDE.md`.

## Delivery

1. `git init`, commit the current app and this document as the baseline on `main`, push to the repository above.
2. Rewrite on a branch; open a pull request. Merging is the owner's decision.
3. Real GitHub sign-in needs the owner's GitHub App and Netlify settings, so the owner checks that on a deploy preview or local run.

## Left to the builder

File names within the structure, component boundaries, theme token values, test layout, linting and formatting setup (keep it light).
