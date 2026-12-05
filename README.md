# Beyblade Inventory

Tracks Beyblades, parts, stadiums and accessories. Each user signs in with GitHub and picks a
private repository. The collection is saved there as `beyblade-inventory.json`, one commit per
change. There is no database.

Live site: <https://kalblade.netlify.app>

## Features
- Beyblades built from parts, with spare counts worked out for you.
- Built-in layouts from the original plastic generation to Beyblade X, including Burst Pro Series, plus your own custom systems.
- Estimated value and amount paid, priced per part or per whole Beyblade.
- "Check sold prices" on each item opens eBay's sold listings for its name, so you can set a value.
- Add the people in your household on the People tab, give items an owner, and filter and total by person. Whoever owns a Beyblade owns its parts; copies with different owners are listed separately.
- Up to four photos on each Beyblade, part, stadium or accessory, saved to `images/` in your repository.
- Search and filter by generation.
- CSV export, backup download and restore.

## Develop
Built with Astro, React, Tailwind 4 and TypeScript. Needs the Node version in `.nvmrc` (or any
version allowed by `engines` in `package.json`).

```
npm install
npm run dev      # http://localhost:4321
npm test         # all tests
npm run check    # type check
npm run build    # production build in dist/
```

For sign-in while developing, put the four variables from step 3 in a `.env` file (ignored by
Git) and add `http://localhost:4321/api/callback` as a callback URL in your GitHub App.

| Folder | Contents |
| --- | --- |
| `src/domain/` | Inventory rules in plain TypeScript, shared by browser and server |
| `src/server/` | GitHub sign-in, sessions and repository storage |
| `src/hooks/`, `src/components/` | The React interface |
| `src/pages/` | The Astro page and the `/api/*` endpoint |
| `tests/` | Vitest tests |

## 1. Create the Netlify site
Import this repository into Netlify; `netlify.toml` holds the build settings. Note your site URL.
Pushes to `main` deploy to production, and pull requests get a deploy preview.

## 2. Register a GitHub App
GitHub > Settings > Developer settings > GitHub Apps > New GitHub App.

- Homepage URL: your site URL
- Callback URL: `https://YOUR-SITE/api/callback` (add one for each other address you sign in on,
  such as a deploy preview or localhost)
- Webhook: turn off "Active"
- Repository permissions: **Contents: Read and write** (nothing else needs to be added)
- Where can it be installed: "Any account" if other people will use it

Copy the Client ID, generate a client secret, and note the app's slug (the last part of its
public URL, `github.com/apps/SLUG`).

## 3. Set environment variables in Netlify
| Name | Value |
| --- | --- |
| `GITHUB_CLIENT_ID` | the app's Client ID |
| `GITHUB_CLIENT_SECRET` | the client secret |
| `GITHUB_APP_SLUG` | the app's slug |
| `SESSION_SECRET` | a long random string, for example from `openssl rand -base64 32` |

Redeploy after setting them.

## 4. Each user
1. Create a **private** repository for the inventory and initialize it with a README. Public
   repositories are not listed, and the server refuses to read or write them.
2. Open the site and sign in with GitHub.
3. Choose "Add or remove repositories", install the app on that repository only, then reload.
4. Pick the repository from the list.

## Behavior to know about
- If the file changes on GitHub while you have the page open, your save is refused and the
  latest copy is loaded. Make the change again.
- The file is written to the repository's default branch. Branch protection that blocks direct
  commits will block saving.
- Netlify limits the size of a request to a function. Check the current limit in Netlify's docs
  if your collection grows very large.
- "Download backup" and "Restore backup" work independently of GitHub. A backup refers to photos but
  does not contain them; clone the repository for a full copy.
- Removing a photo deletes the file, but it stays in the repository's Git history.

## Security
- The GitHub token is kept in an encrypted, HttpOnly cookie and is never readable by page scripts.
- A Content Security Policy allows only the site's own scripts, styles and fonts. Scripts that
  Netlify injects into pages (such as its preview toolbar) can be blocked by it and show as
  console errors.
