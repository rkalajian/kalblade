# Beyblade Inventory

Tracks Beyblades, parts, stadiums and accessories. Each user signs in with GitHub and picks a
repository. The collection is saved there as `beyblade-inventory.json`, one commit per change.

## 1. Create the Netlify site
Put this folder in its own Git repository and import it into Netlify, or run
`netlify deploy --prod` from the folder with the Netlify CLI. Dragging only `public/` into
Netlify will not work, because the login function would be missing. Note your site URL.

## 2. Register a GitHub App
GitHub > Settings > Developer settings > GitHub Apps > New GitHub App.

- Homepage URL: your site URL
- Callback URL: `https://YOUR-SITE/api/callback`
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
1. Create a repository for the inventory. Make it private, and initialize it with a README.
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
- "Download backup" and "Restore backup" work independently of GitHub.
