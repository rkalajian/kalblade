# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A Netlify app for tracking Beyblades, parts, stadiums and accessories. Users sign in with GitHub; the collection is stored as `beyblade-inventory.json` in a private repository they choose, one commit per change. There is no database. Built with Astro, React and Tailwind 4.

## Commands

- `npm run dev` (reads secrets from `.env`; see `README.md`)
- `npm test`; one file: `npx vitest run tests/domain/math.test.ts`; one test: add `-t "name"`
- `npm run check` (types) and `npm run build`
- The Content Security Policy only applies to a production build, not `astro dev`.

## Architecture

`src/pages/index.astro` is a prerendered shell mounting one client-only React app. `src/pages/api/[...path].ts` is the only on-demand route and hands everything to `src/server/router.ts`.

- `src/domain/`: pure TypeScript shared by browser and server (schema, built-in systems, value math, mutations, search, CSV, backup). Imports nothing from React, Astro or Node.
- `src/server/`: sealed-cookie sessions, GitHub OAuth (state and PKCE), repository storage. Never imported by browser code.
- `src/hooks/`: `useSession` and `useInventory`. No state or data-fetching library.
- `src/components/`: grouped by feature; shared pieces in `ui/`, `forms/`, `layout/`.

### Saving

Mutations are pure functions returning `{ ok, inventory }` or `{ ok: false, error }`. `useInventory.commit` shows the result at once, diffs it against the previous inventory (`domain/changes.ts`), PUTs only the changed records with the file's blob `sha`, and rolls back on failure. The server applies them to the latest file. If the file moved on, it fetches the version at `sha` and merges per record (`mergeChanges`), returning the merged inventory; it answers 409 only when a record this change touches was edited, or the result would dangle or overuse a part. A 409 reloads and asks the user to redo the change. One save runs at a time. The old body (`{ data }`, the whole inventory) is still accepted for pages opened before this change.

## Data model constraints

- Users' files must keep loading: `parseInventory` is deliberately lenient and keeps unknown fields. Tightening it or adding a required field locks people out of their own data. Saving a record must spread the existing one first.
- A top's `slots` maps **slot name** to part id, or `'__na'` (built into another part). Renaming a built-in system id or slot name orphans saved data.
- A part's `qty` includes copies installed in tops; spare counts are derived, never stored.
- A top's own `paid`/`value` replaces the sum of its parts; `topSum`, `totalOf` and `unpricedCount` depend on this.
- `ownerId` on tops, parts and gear points at `people`. That list was added later: `parseInventory` defaults it and drops bad entries rather than refusing the file. Value follows the owner of the record that carries it (a priced top, otherwise each part).
- A Beyblade's owner owns its parts: `settleOwners` splits a part record per owner and runs on load, save and restore.
- Photos are JPEG files at `images/<id>.jpg`; records hold `{ id, alt }`. Upload before saving the record and delete only after, so a record never points at a missing file.
- Money fields may be strings or missing in old files; read them through `toAmount`.

## Security constraints

- Only private repositories: the list filters them and every read and write re-checks.
- The GitHub token stays in an AES-256-GCM sealed, HttpOnly cookie. Cookie names and sealing format are shared with existing sessions.
- Non-GET requests need a same-origin `Origin` header (Astro's own `checkOrigin` is off). New state-changing routes go below that check.
- Astro generates the policy with script hashes (`security.csp`); For `/` Netlify serves that policy instead of the one in `netlify.toml`, so page directives belong in `astro.config.mjs`. `img-src` allows `blob:` for photo previews. No inline `style` attributes, no external style or font origins (fonts are self-hosted, and `assetsInlineLimit` is 0 to avoid `data:` URLs).
- CSV cells go through `cell()` to block formula injection.

## Testing notes

- DOM tests opt in with `// @vitest-environment jsdom`.
- Server tests mock `astro:env/server`, which otherwise snapshots the environment at load.
