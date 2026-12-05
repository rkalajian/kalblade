# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A Netlify app for tracking Beyblades, parts, stadiums and accessories. Each user signs in with GitHub and picks a repository; the collection is stored there as `beyblade-inventory.json`, one commit per change. There is no database.

## Commands

There is no `package.json`, build step, linter or test suite, and no dependencies.

- Syntax check: `node --check public/app.js` and `node --check netlify/functions/api.mjs`
- Run locally with functions (needs Netlify CLI): `netlify dev`. Sign-in also needs the environment variables below and a GitHub App whose callback URL matches the local origin.
- Deploy: `netlify deploy --prod`. Uploading only `public/` does not work, because the login function would be missing.

Environment variables: `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_APP_SLUG`, `SESSION_SECRET`. `README.md` covers GitHub App registration (the only repository permission is Contents read and write) and per-user setup.

## Architecture

Two halves: a static client (`public/`) and one function (`netlify/functions/api.mjs`) that serves all of `/api/*`.

### Server

- A thin proxy to GitHub. Routing is a chain of `method pathname` comparisons in `handler`; errors are thrown as `HttpError(status, message)`, and any 401 also clears the session cookie.
- OAuth uses state and PKCE. The GitHub token lives only in an AES-256-GCM sealed, HttpOnly cookie (key derived from `SESSION_SECRET`) and is refreshed in `session()`. The client never sees it.
- Non-GET requests must have a same-origin `Origin` header. New state-changing routes must stay below that check.
- Concurrency is the file's blob `sha`: a GitHub 409/422 becomes a 409, and the client reloads and asks the user to redo the change.
- `writeData` only checks that the four collections are arrays. Per-record validation is client-side.

### Client

- Plain script, densely written; follow the existing style. All DOM is built with the `h()` helper (no `innerHTML`).
- State is four `Map`s in `data`: `parts`, `tops`, `gear` (stadiums and accessories, split by `kind`) and `systems` (user-defined only; built-ins are in `BUILTIN`).
- Every mutation goes through `commit(change, message)`: snapshot, apply, PUT the whole inventory, roll back on failure. `change` returns an error string to abort, or nothing to proceed. `save()`/`remove()` alone only touch memory.
- `render()` redraws everything from `data`. Add/edit dialogs are built per type (`editPart`, `editTop`, `editGear`, `editSystem`) on top of `openForm`.

### Data model constraints

- A top's `slots` maps **slot name** to part id, or to `'__na'` ("built into another part"). Renaming a slot or a system id in `BUILTIN` orphans saved data.
- A part's `qty` includes copies installed in tops; spare count is derived (`used`/`spare`), never stored.
- A top-level `paid`/`value` on a top replaces the sum of its parts. `topSum`, `total` and `unpriced` all depend on this to avoid double counting.
- `valid()`/`check` reject the entire file if any record fails, and the app then refuses to write. Tightening a check or adding a required field breaks existing user files.
- Restoring a backup merges by id; records not in the backup are kept.

## Constraints

- The CSP in `netlify.toml` allows scripts only from the site itself (no inline scripts), and Google Fonts is the only external style/font origin.
- `cell()` in the CSV export guards against formula injection; keep new columns going through it.
