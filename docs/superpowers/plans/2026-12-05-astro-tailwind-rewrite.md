# Astro + Tailwind 4 Rewrite Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild Beyblade Inventory on Astro, React and Tailwind 4 with the same features, GitHub login and GitHub storage.

**Architecture:** A prerendered Astro page mounts one client-only React app. One on-demand catch-all endpoint hands `/api/*` to framework-free server modules. Domain rules are pure TypeScript shared by browser and server.

**Tech Stack:** Astro 7.4, `@astrojs/react` 7.1, `@astrojs/netlify` 8.2, React 19.3, Tailwind + `@tailwindcss/vite` 4.3, Zod 4.6, Vitest 5.1, TypeScript ~6.0.3 (`@astrojs/check` 0.9 does not accept 7), Testing Library + jsdom, `@fontsource/chakra-petch`, `@fontsource-variable/source-sans-3`, npm.

**Spec:** `docs/superpowers/specs/2026-12-05-astro-tailwind-rewrite-design.md`

**Behavior reference:** the old app on `main`: `git show main:public/app.js`, `git show main:public/app.css`, `git show main:public/index.html`, `git show main:netlify/functions/api.mjs`. Where this plan says "port", user-facing strings and rules are copied from there exactly.

## Global Constraints

- Work on branch `rewrite/astro-tailwind`. Never push to `main`; never merge.
- Data file `beyblade-inventory.json`, shape `{ parts, tops, gear, systems }`; slots keyed by slot name; `'__na'` means built into another part; built-in system ids and slot names unchanged.
- Schema accepts every file the old `valid()` accepts. Unknown record fields survive load, edit and save.
- Data lives only in a private repository: `/api/repos` lists only private ones; `GET` and `PUT /api/data` check repository metadata and answer 403 `Choose a private repository. This one is public.` unless `private === true`. The `Repo` type is `{ name: string }`.
- Env vars: `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_APP_SLUG`, `SESSION_SECRET`; read at runtime, never in client bundles.
- Cookies `bey_session`, `bey_login`; same sealing format. `localStorage` key `bey-repo`.
- `src/domain/` imports nothing from React, Astro or Node. Browser code never imports `src/server/`.
- No state or data-fetching library. No inline `style` attributes. No `dangerouslySetInnerHTML`. No `'unsafe-inline'` for scripts.
- WCAG 2.2 AA: labelled controls, visible focus, targets at least 24x24px, `role="status"` / `role="alert"` for messages, reduced motion respected.
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

- Existing file with odd optional values (`value: "5"`, `notes: null`, extra fields, `slots: []`) loads, totals stay numeric, extras survive save (Tasks 2, 3).
- Session expires during a save: user is signed out, no success message, nothing claimed saved (Task 6).
- Repository switched while a load is in flight: stale response is ignored, never saved into the new repository (Task 6).
- Beyblade pointing at a missing system or part: card renders and edit dialog opens (Tasks 7, 8).
- Non-Latin names and emoji survive the base64 round trip to GitHub (Task 5).

## File Structure

```
astro.config.mjs  vitest.config.ts  tsconfig.json  netlify.toml  .nvmrc
src/pages/index.astro
src/pages/api/[...path].ts
src/server/{errors,config,session,oauth,github,storage,router}.ts
src/domain/{schema,systems,math,mutations,search,csv,backup}.ts
src/client/{api,download}.ts
src/hooks/{useSession,useInventory}.ts
src/components/App.tsx
src/components/ui/        Button, Field, Dialog, Card, EmptyState, Toast, Skeleton
src/components/layout/    Header, SignIn, RepoBar, Summary, Tabs, FilterBar
src/components/{beyblades,parts,gear,systems}/   list + form per type
src/styles/global.css
tests/{domain,server,hooks,components}/   tests/fixtures/inventory.ts
```

---

### Task 1: Scaffold

**Files:** Create root configs, `src/pages/index.astro`, `src/components/App.tsx` (heading only), `src/styles/global.css`. Delete `public/index.html`, `public/app.js`, `public/app.css`, `netlify/`. Modify `netlify.toml`, `.gitignore` (add `.astro/`).

**Interfaces:** Produces scripts `dev`, `build`, `check` (`astro check`), `test` (`vitest run`); `export default function App()`.

- [ ] **Step 1:** Create `package.json` (`"type": "module"`, `engines.node` equal to Astro's) and install the Tech Stack versions. `.nvmrc`: `24`. `tsconfig.json` extends `astro/tsconfigs/strict`, `jsx: "react-jsx"`.
- [ ] **Step 2:** `astro.config.mjs`: `output: 'static'`, `adapter: netlify({ staticHeaders: true })`, `integrations: [react()]`, `vite.plugins: [tailwindcss()]`, `vite.build.assetsInlineLimit: 0` (inlined `data:` fonts would violate the policy), `security: { checkOrigin: false /* router enforces Origin */, csp: { directives: ["default-src 'self'", "base-uri 'none'"] } }`, and `env.schema` declaring the four variables as optional server secrets. Verify option names against the installed Astro types.
- [ ] **Step 3:** `vitest.config.ts` uses `getViteConfig` from `astro/config`; default environment `node`, `jsdom` per file via `// @vitest-environment jsdom`.
- [ ] **Step 4:** `index.astro` imports `global.css` and the two font packages, sets `lang="en"`, title `Beyblade Inventory`, renders `<App client:only="react" />`. `global.css` starts with `@import "tailwindcss";`.
- [ ] **Step 5:** `netlify.toml`: `command = "npm run build"`, `publish = "dist"`, remove `[functions]`; headers keep `frame-ancestors 'none'; base-uri 'none'` as the only CSP, plus `nosniff` and `no-referrer`.
- [ ] **Step 6:** Run `npm run check && npm run build`. Expected: no errors. `npx vitest run --passWithNoTests` exits 0.
- [ ] **Step 7:** Commit `chore: scaffold Astro, React and Tailwind`.

### Task 2: Schema, systems, inventory math

**Files:** Create `src/domain/{schema,systems,math}.ts`, `tests/fixtures/inventory.ts`, `tests/domain/{schema,math}.test.ts`.

**Interfaces — Produces:**

```ts
// schema.ts — all record schemas are loose objects; types below keep an index signature
type Common = { id: string; name: string; brand?: string; condition?: string; paid?: number | null; value?: number | null; notes?: string };
type Part = Common & { fam: string; slot: string; color?: string; qty: number };
type Top = Common & { sys: string; spin?: string; slots: Record<string, string> };
type Gear = Common & { kind?: string; cat?: string; fam?: string; qty: number };
type SystemSlot = { n: string; opt?: boolean };
type System = { id: string; name: string; fam: string; slots: SystemSlot[] };
type Inventory = { parts: Part[]; tops: Top[]; gear: Gear[]; systems: System[] };
export const NOT_APPLICABLE = '__na';
export function emptyInventory(): Inventory;
export function parseInventory(input: unknown): Inventory | null; // duplicate ids: last wins, as the old Map did
// systems.ts
export const BUILTIN_SYSTEMS: readonly System[]; FAMILY_NAMES; BRANDS; CONDITIONS; SPINS; ACCESSORY_CATEGORIES;
export function allSystems(inv): System[]; findSystem(inv, id): System | undefined; families(inv): string[];
export function familyName(fam?: string): string; slotsInFamily(inv, fam): string[];
// math.ts
type MoneyKey = 'paid' | 'value';
export function usedCount(inv, partId, exceptTopId?): number;
export function spareCount(inv, part: Part, exceptTopId?): number;
export function topSum(inv, top, key: MoneyKey): number | null;
export function totalOf(inv, key: MoneyKey): number;
export function unpricedCount(inv): number;
export function formatMoney(v: number | null | undefined): string; // 'not set' or '$1,234.50'
export function summarize(inv): { label: string; value: string }[]; // the seven old figures, old order and labels
```

Validation rules (old `okId`, `okQty`, `check`): `id` matches `/^[A-Za-z0-9_-]+$/`; `name` is a string; parts need positive integer `qty` and truthy `fam`, `slot`; tops need truthy `sys` and truthy object-typed `slots` (arrays included); gear needs positive integer `qty`; systems need truthy `fam` and array `slots`. Nothing else is checked. Math converts money fields with `Number()`, treating null, undefined, `''` and non-finite as absent.

- [ ] **Step 1:** Fixture `sample()`: part `p1` (qty 3, value 10, paid 4), part `p2` (qty 1, no value), top `t1` (sys `bx`, slots `{Blade:'p1', Ratchet:'p2', Bit:'__na'}`), top `t2` (sys `bx`, value 50, slots `{Blade:'p1'}`), gear `g1` (kind `stadium`, qty 2, value 5).
- [ ] **Step 2:** Write failing tests:

```ts
expect(usedCount(inv,'p1')).toBe(2); expect(spareCount(inv, p1)).toBe(1);
expect(topSum(inv, t1, 'value')).toBe(10); expect(topSum(inv, t2, 'value')).toBe(50);
expect(totalOf(inv,'value')).toBe(80);   // p1 2×10 (one covered by t2) + t2 50 + g1 2×5
expect(totalOf(inv,'paid')).toBe(12);    // p1 3×4
expect(unpricedCount(inv)).toBe(1);      // p2
expect(formatMoney(null)).toBe('not set'); expect(formatMoney(1234.5)).toBe('$1,234.50');
expect(parseInventory({parts:[],tops:[],gear:[]})).toBeNull();
expect(parseInventory(withPart({qty:0}))).toBeNull(); expect(parseInventory(withPart({id:'a b'}))).toBeNull();
const odd = parseInventory(withPart({value:'5', notes:null, extra:1, qty:2}));
expect(odd!.parts[0]).toMatchObject({extra:1}); expect(totalOf(odd!,'value')).toBe(10);
expect(parseInventory(withTop({slots:[]}))).not.toBeNull();
expect(BUILTIN_SYSTEMS.map(s=>s.id)).toEqual(['pl','pleg','hms','mf','m4d','mzg','bs','bcz','bgt','bsk','bdb','bqd','bx','cx','cxx']);
```

(`withPart(o)` / `withTop(o)`: empty inventory holding one valid record overridden by `o`; define in fixtures.)

- [ ] **Step 3:** `npm test` — FAIL, modules missing.
- [ ] **Step 4:** Implement the three modules; port built-in system definitions and option lists verbatim.
- [ ] **Step 5:** `npm test` — PASS. Commit `feat: add inventory domain model and math`.

### Task 3: Mutations

**Files:** Create `src/domain/mutations.ts`, `tests/domain/mutations.test.ts`.

**Interfaces — Consumes:** Task 2. **Produces:**

```ts
type Result = { ok: true; inventory: Inventory } | { ok: false; error: string };
type Details = { brand: string; condition: string; paid: number | null; value: number | null; notes: string };
type PartInput = Details & { id?: string; name: string; fam: string; slot: string; color: string; qty: number };
type SlotPick = { slot: string; choice: string; newName: string }; // choice: '' | part id | '__new' | '__na'
type TopInput = Details & { id?: string; name: string; sys: string; spin: string; picks: SlotPick[] };
type GearInput = Details & { id?: string; kind: 'stadium' | 'accessory'; name: string; cat: string; fam: string; qty: number };
type SystemInput = { id?: string; name: string; fam: string; slotsText: string };
export const NEW_PART = '__new';
export function savePart(inv, input, newId: () => string): Result;  // same shape: saveTop, saveGear, saveSystem
export function deletePart(inv, id): Result;  // same shape: deleteTop, deleteGear, deleteSystem
export function createId(): string;
```

Rules: port `editPart`, `editTop`, `editGear`, `editSystem` save and delete handlers, including every error string. Never mutate the argument. Saving over a record spreads the old record first. A used part keeps its `fam` and `slot`. Saving an in-use system returns the inventory unchanged. Inputs are trimmed.

- [ ] **Step 1:** Failing tests, using `sample()`:

```ts
expect(savePart(inv,{...p1Input, qty:1},id)).toEqual({ok:false,error:'2 of these are in Beyblades. Take them out before lowering the quantity.'});
expect(deletePart(inv,'p1')).toEqual({ok:false,error:'This part is in a Beyblade. Remove it from that Beyblade first.'});
expect(saveTop(inv, newTopWith('Blade','__new','Dran Sword'),id)) // twice for same name and brand
  // first adds part qty 1; second reuses nothing spare, so that part becomes qty 2
expect(saveTop(inv, newTopWith('Blade','__new',''),id)).toEqual({ok:false,error:'Enter a name for the new Blade, or choose another option.'});
expect(saveTop(inv, newTopWith('Ratchet','p2'),id)).toEqual({ok:false,error:'A chosen part is no longer spare. Pick another.'});
expect(savePart(withExtra, p1Input, id).inventory.parts[0].extra).toBe(1);
expect(saveSystem(inv,{name:'S',fam:'X',slotsText:'A\nB?\n\n'},id).inventory.systems[0].slots).toEqual([{n:'A',opt:false},{n:'B',opt:true}]);
expect(saveSystem(inv,{name:'S',fam:'X',slotsText:'A\nA'},id)).toEqual({ok:false,error:'Each part type needs a different name.'});
expect(inv).toEqual(sample()); // input untouched
```

- [ ] **Step 2:** `npm test` — FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` — PASS. Commit `feat: add inventory mutations`.

### Task 4: Search, CSV, backup

**Files:** Create `src/domain/{search,csv,backup}.ts`, `tests/domain/{search,csv,backup}.test.ts`.

**Interfaces — Produces:**

```ts
type Filter = { query: string; family: string };
export function filterTops(inv,f): Top[]; filterParts(inv,f): Part[]; filterGear(inv,kind,f): Gear[]; filterSystems(inv,f): System[];
export function toCsv(inv): string;
export function toBackup(inv): string;                 // JSON, indent 1
export function parseBackup(text: string): Inventory | null;
export function mergeBackup(inv, backup): { inventory: Inventory; count: number };
```

- [ ] **Step 1:** Failing tests: query matches a top by one of its part names; gear without `fam` passes any family filter; lists sorted by name except systems; a part named `=1+1` yields cell `"'=1+1"`; quotes doubled; header row equals the old one; rows joined with `\r\n`; `parseBackup('nope')` is null; `mergeBackup` replaces same id, keeps records absent from the backup, `count` equals records in the backup.
- [ ] **Step 2:** `npm test` — FAIL. **Step 3:** Port `render` filtering, `cell`, `csvText`, restore. **Step 4:** `npm test` — PASS. Commit `feat: add search, CSV and backup`.

### Task 5: Server and API route

**Files:** Create `src/server/*.ts`, `src/pages/api/[...path].ts`, `tests/server/{session,router}.test.ts`.

**Interfaces — Consumes:** `parseInventory`. **Produces:**

```ts
class HttpError extends Error { constructor(readonly status: number, message: string) }
type Session = { token: string; refresh: string | null; expires: number | null };
export function requireEnv(name): string;                 // getSecret from 'astro:env/server'
export function seal(value: unknown, secret: string): string; unseal<T>(text: string, secret: string): T | null;
export function readCookie(req, name): string | undefined; serializeCookie(name, value, maxAge): string;
export function handleApi(request: Request): Promise<Response>;   // router.ts
```

`[...path].ts`: `export const prerender = false; export const ALL: APIRoute = ({ request }) => handleApi(request);`

Port order and behavior of the old `handler` exactly (login and callback, then Origin check, logout, session, routes, 404). Every API response also sets `cache-control: no-store`, `x-content-type-options: nosniff`, `referrer-policy: no-referrer`, `content-security-policy: default-src 'none'; frame-ancestors 'none'`. `PUT /api/data` rejects with 400 `That is not an inventory.` when `parseInventory` returns null, and writes the submitted object's records (unknown fields intact).

- [ ] **Step 1:** Failing tests, `fetch` stubbed with `vi.stubGlobal`, secrets set in `process.env`:
  - `unseal(seal({a:1},'s'),'s')` equals `{a:1}`; wrong secret or tampered text gives null.
  - A value sealed by the old algorithm (SHA-256 key; base64url of iv(12) + tag(16) + body) unseals.
  - `GET /api/login`: 302 to `github.com/login/oauth/authorize` with `code_challenge_method=S256`; sets `bey_login` with `HttpOnly; Secure; SameSite=Lax`.
  - Callback with wrong `state`: 302 `/`, no `bey_session`.
  - `PUT /api/data` with foreign or missing `Origin`: 403 `Request blocked.`
  - `GET /api/me` without cookie: 401, clears `bey_session`.
  - Expired session with refresh token: refreshes and sets new cookie.
  - `repo=a/../b` and `repo=a`: 400 `Choose a repository.`
  - `/api/repos` omits public repositories; `GET` and `PUT /api/data` on a public one give 403 and never touch the contents endpoint.
  - Read: file 404 + repo 200 gives `{data:null,sha:null}`; bad JSON gives `data:false`; empty `content` falls back to the blobs endpoint.
  - Write: GitHub 409 and 422 give 409; 403 and 404 give 403; name `ベイ 🌀` decodes intact from the sent base64.
- [ ] **Step 2:** `npm test` — FAIL. **Step 3:** Implement. **Step 4:** `npm test && npm run check` — PASS. Commit `feat: port GitHub auth and storage API`.

### Task 6: Browser client and hooks

**Files:** Create `src/client/{api,download}.ts`, `src/hooks/{useSession,useInventory}.ts`, `tests/hooks/useInventory.test.ts`.

**Interfaces — Consumes:** Tasks 2, 3. **Produces:**

```ts
class ApiError extends Error { status: number }
type Repo = { name: string };
export const api: { me(): Promise<{login:string;installUrl:string}>; repos(): Promise<Repo[]>; load(repo): Promise<{data: unknown; sha: string|null}>;
  save(repo, body: {data: Inventory; sha: string|null; message: string}): Promise<{sha:string}>; logout(): Promise<void> };
export function downloadText(filename, text, type): void;
export function useSession(): { status: 'checking'|'signedOut'|'signedIn'; me; repos: Repo[]; error: string; signOut(): void; expire(): void };
export function useInventory(repo: string, onUnauthorized: () => void): {
  inventory: Inventory; state: 'idle'|'loading'|'ready'|'blocked'; saving: boolean; message: string;
  reload(): Promise<void>; commit(change: (inv: Inventory) => Result, message: string): Promise<string /* '' on success */> };
```

`commit` applies the change to the screen at once, then saves; on failure restores. One save at a time: a second call returns `Wait for the inventory to finish loading or saving.` (guard with a ref, not state). Port the status, conflict, unreadable-file and `Not saved. …` strings. `blocked` covers unreadable file and load errors; nothing is written in that state.

- [ ] **Step 1:** Failing tests (jsdom, `renderHook`, `api` mocked):
  - new inventory is visible while `save` is still pending; `sha` from the result is sent on the next save.
  - `save` rejects 500: inventory restored, returns `Not saved. <message>`.
  - rejects 409: reloads, returns `The file changed on GitHub, so this was not saved. The latest copy is loaded. Close this and make the change again.`
  - rejects 401: `onUnauthorized` called, no success message.
  - second `commit` during a pending one is refused and `save` called once.
  - repo changes while first load pending; first resolves last: inventory shows second repo.
  - `data: false`: state `blocked`, `commit` does not call `save`.
- [ ] **Step 2:** `npm test` — FAIL. **Step 3:** Implement. **Step 4:** `npm test` — PASS. Commit `feat: add API client and inventory hooks`.

### Task 7: Theme, layout and lists

**Files:** Modify `global.css`, `App.tsx`. Create `components/ui/`, `components/layout/`, the four list components, `tests/components/app.test.tsx`.

**Interfaces — Consumes:** Tasks 2, 4, 6. **Produces:** `Dialog({title, onClose, children})` over native `<dialog>` with `showModal`; `Button({variant: 'primary'|'default'|'danger'})`; `Field({label, wide?, children})`; each list takes `{ inventory, filter, onEdit(record) }`.

Theme tokens in `@theme`, from old CSS: background `#eef1f5`/`#0f1420`, panel `#fff`/`#19202f`, ink `#141b2b`/`#e8ecf4`, muted `#5a6478`/`#9aa5ba`, line `#d3d9e4`/`#2e384d`, accent `#c8321f`/`#ff6a52`, steel `#1f4e8c`/`#7fb0f0` (light/dark via `prefers-color-scheme`); display font Chakra Petch, body Source Sans 3. Use the `frontend-design` skill for refinement within these.

- [ ] **Step 1:** Failing tests (api mocked): signed out shows `Sign in with GitHub` linking `/api/login`; signed in with `bey-repo` stored loads that repo and shows its tops; a remembered repo that is no longer listed (for example made public) is not selected; tab switch shows parts with `Own 3, 1 spare`; a top with unknown `sys` and missing part id renders.
- [ ] **Step 2:** `npm test` — FAIL.
- [ ] **Step 3:** Build layout and lists; port card content, empty-state and status wording. Loading skeletons while `loading`. Tabs are buttons with `aria-current`. Repository select and Reload disabled while saving.
- [ ] **Step 4:** `npm test && npm run check` — PASS. Commit `feat: build app shell and inventory views`.

### Task 8: Forms, data tools, feedback

**Files:** Create four form components, `ui/Toast`, `tests/components/forms.test.tsx`; modify `App.tsx`, `Header`.

**Interfaces — Consumes:** Task 3 inputs, `commit`, `Dialog`. **Produces:** each form `{ inventory, record?, defaultFamily, onSubmit(change, message): Promise<string>, onClose }`.

- [ ] **Step 1:** Failing tests: adding a part calls save with message `Save: <name>`; delete needs a second click labelled `Confirm delete` and sends `Delete: <name>`; refused save keeps dialog open with `role="alert"` text and typed values; used part has generation and type disabled with the lock hint; editing a top with unknown `sys` opens on the first built-in system; restoring an invalid file shows `That file is not a backup from this page.`; valid restore reports `Restored N records. Records not in the backup were left as they were.`
- [ ] **Step 2:** `npm test` — FAIL.
- [ ] **Step 3:** Port the four dialogs (fields, defaults, hints), CSV and backup downloads (`beyblade-inventory.csv`, `beyblade-backup.json`), restore (commit message `Restore backup`). Submit shows `Saving…` and is disabled meanwhile. Success shows a toast `Saved to <repo>.`; entry and exit transitions use `motion-safe:`.
- [ ] **Step 4:** `npm test && npm run check && npm run build` — PASS. Commit `feat: add editing, backup and export`.

### Task 9: Verification, docs, pull request

**Files:** Modify `README.md`, `CLAUDE.md`, possibly `astro.config.mjs`, `netlify.toml`.

- [ ] **Step 1:** Run `npm run build`; confirm no secret names' values or `src/server` code appear in client bundles (`dist/_astro`), and find where the policy with script hashes was emitted.
- [ ] **Step 2:** Update `README.md` (setup, local dev with `.env`, scripts) and rewrite `CLAUDE.md` for the new structure and commands.
- [ ] **Step 3:** `npm test && npm run check && npm run build` — PASS. Commit `docs: update for Astro rewrite`.
- [ ] **Step 4:** Push `rewrite/astro-tailwind`; open a pull request against `main`.
- [ ] **Step 5:** On the Netlify deploy preview: page renders, console shows no CSP violations, response `content-security-policy` has script hashes and no script `'unsafe-inline'`, no horizontal scroll at 360px, keyboard-only add/edit/delete works. Signing in on a preview needs its `/api/callback` URL registered in the GitHub App; ask the owner to do that or to test sign-in and one save themselves. Report anything not verified.
