# Kalblade: Beyblade Inventory

Kalblade tracks Beyblades, parts, stadiums and accessories. Each user signs in with GitHub and picks a
private repository. The collection is saved there as `beyblade-inventory.json`, one commit per
change. There is no database.

Live site: <https://kalblade.netlify.app>

## Features
- Beyblades built from parts, with spare counts worked out for you.
- Stadiums, launchers, grips and other accessories.
- Built-in part layouts for most generations, plus your own.
- Owners for people sharing a collection.
- Up to four photos per item.
- Tournament decks of built Beyblades, checked against the WBO deck rules for Beyblade X, Burst, Metal Fight, Plastic and HMS.
- Estimated value and amount paid, with a link to eBay's sold listings.
- Search, filters, sorting by name or value, CSV export, backup and restore.
- Add many parts at once, and see value by generation.
- Date bought, where from and who has an item on loan.
- Built to WCAG 2.2 AA: keyboard use, visible focus, screen reader labels, and light and dark themes with checked contrast.

## Using it
The site has a [How to Use page](https://kalblade.netlify.app/how-to/) (`src/pages/how-to.astro`).
Keep it and this section in step.

**Beyblades and parts.** Choose Add Beyblade, pick a system and name its parts. A new name is added
to Parts for you; a matching spare is used first. A slot can also be left empty or marked as built
into another part. Deleting a Beyblade takes it apart and keeps its parts as spares.

Choose **Add many parts** on the Parts tab to enter a pile at once: one name per line, all of one
type. A name already in Parts gains a copy.

**Finding things.** Search covers names, parts, notes and who has an item on loan. Narrow by
generation and by owner, and sort by name or by value (items with no value come last).

**Decks.** On the Decks tab, name a deck, choose a format and pick a built Beyblade for each slot, in battle
order. Formats are 3-on-3 and counter battle (one to three Beyblades) for Beyblade X, Burst, Metal Fight, Plastic and HMS,
plus 5G (five) for Burst and Metal Fight. Each slot lists only your Beyblades from the format's generation, so
choose the format first. The deck shows "Tournament legal" or lists the problems: an empty slot, the same
Beyblade twice, a Beyblade from another generation or missing a required part, or a part used in more than one
Beyblade. A deck can be saved while it is illegal.

Some parts may repeat: Beyblade X basic lock chips (Valkyrie and Emperor may not, and the two Lightning L-Drago
blades cannot share a deck), Metal Fight Faces and Burst Level Chips. For Beyblade X the check also flags the
banned MN bit and Gravity with Eclipse. Parts count as the same when they share a name, so give re-releases the
same name. The rules are in `src/domain/decks.ts`, written from the WBO rulebooks. Plastic and HMS use the Alternate Deck Construction rule (Plastic: no shared Attack Ring or Blade Base; HMS: no shared Running Core). Registered side decks, Plastic Sub Attack Rings and tip mode changes, and the rest of the rulebooks are not covered. Deleting a
Beyblade leaves an empty slot in its decks. Decks are in backups, not in the CSV.

**Value.** Enter what you paid and an estimated value on each part, or on a whole Beyblade to
replace the sum of its parts. "Check sold prices" opens eBay's sold listings for the item's name.
Prices are not fetched for you. **Value breakdown**, under the totals, shows value by generation and
the five most valuable items; it follows the owner filter.

**Where it came from.** Each item can record the date bought, where it was bought and who has it on
loan. They are shown in the CSV as the last three columns (Acquired, Bought from, Loaned to).

**People.** Add household members on the People tab, then set an owner on any item. Whoever owns a
Beyblade owns its parts, and copies of a part with different owners are listed separately. Taking the
Beyblade apart leaves the parts with that owner. The owner filter also narrows the totals. Someone
who still owns items cannot be deleted.

**Photos.** Add up to four to a Beyblade, part, stadium or accessory; the first appears on its card.
The browser shrinks each picture to a JPEG of at most 1600 pixels before it is saved to `images/` in
your repository. Add a description for people using screen readers.

## Built-in systems
| Generation | Systems |
| --- | --- |
| Plastic (original) | Standard, Engine Gear |
| Hard Metal System | HMS |
| Metal Fight / Fusion | Fusion / Masters, 4D (Metal Fury), Shogun Steel / Zero-G |
| Burst | Single, dual and God; Cho-Z / Turbo; GT / Rise; Superking / Surge; Dynamite Battle / BU; QuadDrive / QuadStrike |
| Burst Pro Series | Pro Series, Pro Series GT |
| Beyblade X | Basic and Unique (BX, UX), Custom (CX), Custom Expand (CX) |

Anything else can be defined on the Systems tab.

## Develop
Built with Astro, React, Tailwind 4 and TypeScript. Needs the Node version in `.nvmrc` (or any
version allowed by `engines` in `package.json`).

```
npm install
npm run dev      # http://localhost:4321
npm test         # all tests, including an axe-core accessibility check of every tab and form
npm run check    # type check
npm run build    # production build in dist/
```

For sign-in while developing, put the four variables from step 3 in a `.env` file (ignored by
Git) and add `http://localhost:4321/api/callback` as a callback URL in your GitHub App.

| Folder | Contents |
| --- | --- |
| `src/domain/` | Inventory rules in plain TypeScript, shared by browser and server |
| `src/server/` | GitHub sign-in, sessions, inventory and photo storage |
| `src/client/` | Calls to the server, downloads and photo resizing |
| `src/hooks/`, `src/components/` | The React interface |
| `src/pages/`, `src/layouts/` | The Astro pages (home, How to Use, 404) and the `/api/*` endpoint |
| `.github/workflows/` | CI: type check, tests and build on every pull request |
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
- Only the item you edit is sent. If the file changed on GitHub in the meantime, your change is
  merged into the latest copy, unless that same item was changed too (or the result would not add up, for
  example a part used more often than you own it). Then your save is refused, the latest copy is loaded
  and you make the change again.
- Files are written to the repository's default branch. Branch protection that blocks direct
  commits will block saving.
- Each save sends only the changed records, but the server still reads and rewrites the whole file,
  and restoring a large backup sends many records at once. Netlify limits the size of a request to a
  function; check the current limit in Netlify's docs if your collection grows very large.
- "Download backup" and "Restore backup" work independently of GitHub. A backup refers to photos but
  does not contain them; clone the repository for a full copy.
- Removing a photo deletes the file, but it stays in the repository's Git history. Closing a form
  after a refused save can leave an unused file in `images/`.
- If the browser cannot read a picture, try a JPEG or PNG.
- After the site is updated, reload pages that were already open. An older page can miss new
  features, and one opened before saves were sent item by item can overwrite newer changes.

## License
MIT. See `LICENSE`. "Beyblade" is a trademark of its owners; this is an unofficial fan tool.

## Security
- The GitHub token is kept in an encrypted, HttpOnly cookie and is never readable by page scripts.
- Only private repositories are read or written. Photos are served only to a signed-in user, and
  browsers may keep a private copy for up to an hour.
- A Content Security Policy allows only the site's own scripts, styles, fonts and images (plus
  previews of pictures you are adding). Scripts that
  Netlify injects into pages (such as its preview toolbar) can be blocked by it and show as
  console errors.
