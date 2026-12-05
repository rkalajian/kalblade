// GitHub sign-in and repository storage. The token stays in an encrypted, HttpOnly cookie.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export const config = { path: "/api/*" };

const FILE = "beyblade-inventory.json";
const env = (name) => {
  const v = process.env[name];
  if (!v) throw new HttpError(500, `Server is missing the ${name} setting.`);
  return v;
};
class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const key = () => createHash("sha256").update(env("SESSION_SECRET")).digest();
function seal(obj) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(JSON.stringify(obj)), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64url");
}
function unseal(text) {
  try {
    const b = Buffer.from(text, "base64url");
    const d = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12), { authTagLength: 16 });
    d.setAuthTag(b.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString());
  } catch { return null; }
}
const readCookie = (req, name) =>
  (req.headers.get("cookie") || "").split(/;\s*/).find((c) => c.startsWith(name + "="))?.slice(name.length + 1);
const cookie = (name, value, maxAge) =>
  `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
const SIX_MONTHS = 15897600;

async function tokenRequest(params) {
  const r = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify({
      client_id: env("GITHUB_CLIENT_ID"),
      client_secret: env("GITHUB_CLIENT_SECRET"),
      ...params,
    }),
  });
  const j = await r.json().catch(() => ({}));
  if (!j.access_token) throw new HttpError(401, "GitHub sign-in expired or failed. Sign in again.");
  return {
    token: j.access_token,
    refresh: j.refresh_token || null,
    expires: j.expires_in ? Date.now() + j.expires_in * 1000 : null,
  };
}

// Returns the session, refreshing an expiring token and queueing the new cookie.
async function session(req, headers) {
  let s = unseal(readCookie(req, "bey_session") || "");
  if (!s) throw new HttpError(401, "Not signed in.");
  if (s.expires && Date.now() > s.expires - 60000) {
    if (!s.refresh) throw new HttpError(401, "Sign in again.");
    s = await tokenRequest({ grant_type: "refresh_token", refresh_token: s.refresh });
    headers.append("set-cookie", cookie("bey_session", seal(s), SIX_MONTHS));
  }
  return s;
}

const gh = (s, path, opts = {}) =>
  fetch("https://api.github.com" + path, {
    ...opts,
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${s.token}`,
      "user-agent": "beyblade-inventory",
      ...opts.headers,
    },
  });

async function ghJson(s, path) {
  const r = await gh(s, path);
  if (r.status === 401) throw new HttpError(401, "Sign in again.");
  if (!r.ok) throw new HttpError(502, `GitHub returned ${r.status}.`);
  return r.json();
}

async function pages(s, path, field) {
  const out = [];
  for (let page = 1; page <= 10; page++) {
    const j = await ghJson(s, `${path}?per_page=100&page=${page}`);
    out.push(...j[field]);
    if (j[field].length < 100) break;
  }
  return out;
}

function contentsPath(url) {
  const repo = url.searchParams.get("repo") || "";
  const [owner, name, extra] = repo.split("/");
  const ok = (p) => p && /^[A-Za-z0-9_.-]+$/.test(p) && p !== "." && p !== "..";
  if (!ok(owner) || !ok(name) || extra !== undefined) throw new HttpError(400, "Choose a repository.");
  return { base: `/repos/${owner}/${name}`, file: `/repos/${owner}/${name}/contents/${FILE}` };
}

async function readData(s, url) {
  const { base, file } = contentsPath(url);
  // "object" media type works up to 100 MB; larger than 1 MB comes back without content.
  const r = await gh(s, file, { headers: { accept: "application/vnd.github.object+json" } });
  if (r.status === 404) {
    await ghJson(s, base); // distinguishes "no file yet" from "no access to repository"
    return { data: null, sha: null };
  }
  if (r.status === 401) throw new HttpError(401, "Sign in again.");
  if (!r.ok) throw new HttpError(502, `GitHub returned ${r.status} while reading.`);
  const j = await r.json();
  const b64 = j.content || (await ghJson(s, `${base}/git/blobs/${j.sha}`)).content;
  let data;
  try { data = JSON.parse(Buffer.from(b64, "base64").toString("utf8")); }
  catch { data = false; } // the page refuses to overwrite an unreadable file
  return { data, sha: j.sha };
}

async function writeData(s, url, req) {
  const { file } = contentsPath(url);
  const body = await req.json().catch(() => null);
  const d = body?.data;
  if (!d || !["parts", "tops", "gear", "systems"].every((k) => Array.isArray(d[k])))
    throw new HttpError(400, "That is not an inventory.");
  const r = await gh(s, file, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      message: String(body.message || "Update inventory").slice(0, 200),
      content: Buffer.from(JSON.stringify(d, null, 2) + "\n").toString("base64"),
      ...(body.sha ? { sha: body.sha } : {}),
    }),
  });
  if (r.status === 409 || r.status === 422) throw new HttpError(409, "The file changed on GitHub.");
  if (r.status === 401) throw new HttpError(401, "Sign in again.");
  if (r.status === 403 || r.status === 404)
    throw new HttpError(403, "GitHub refused the write. Check that the app has Contents read and write access to this repository.");
  if (!r.ok) throw new HttpError(502, `GitHub returned ${r.status} while saving.`);
  return { sha: (await r.json()).content.sha };
}

export default async function handler(req) {
  const url = new URL(req.url);
  const route = `${req.method} ${url.pathname}`;
  const headers = new Headers({ "cache-control": "no-store" });
  const json = (obj, status = 200) => {
    headers.set("content-type", "application/json");
    return new Response(JSON.stringify(obj), { status, headers });
  };
  const redirect = (to) => {
    headers.set("location", to);
    return new Response(null, { status: 302, headers });
  };
  try {
    const callback = `${url.origin}/api/callback`;
    if (route === "GET /api/login") {
      const state = randomBytes(16).toString("base64url");
      const verifier = randomBytes(32).toString("base64url");
      headers.append("set-cookie", cookie("bey_login", seal({ state, verifier }), 600));
      return redirect("https://github.com/login/oauth/authorize?" + new URLSearchParams({
        client_id: env("GITHUB_CLIENT_ID"),
        redirect_uri: callback,
        state,
        code_challenge: createHash("sha256").update(verifier).digest("base64url"),
        code_challenge_method: "S256",
      }));
    }
    if (route === "GET /api/callback") {
      const login = unseal(readCookie(req, "bey_login") || "");
      const code = url.searchParams.get("code");
      headers.append("set-cookie", cookie("bey_login", "", 0));
      if (!login || !code || url.searchParams.get("state") !== login.state) return redirect("/");
      const s = await tokenRequest({ code, redirect_uri: callback, code_verifier: login.verifier });
      headers.append("set-cookie", cookie("bey_session", seal(s), SIX_MONTHS));
      return redirect("/");
    }
    // Everything that changes state must come from this site.
    if (req.method !== "GET" && req.headers.get("origin") !== url.origin)
      throw new HttpError(403, "Request blocked.");
    if (route === "POST /api/logout") {
      headers.append("set-cookie", cookie("bey_session", "", 0));
      return json({ ok: true });
    }
    const s = await session(req, headers);
    if (route === "GET /api/me") {
      const user = await ghJson(s, "/user");
      return json({
        login: user.login,
        installUrl: `https://github.com/apps/${encodeURIComponent(env("GITHUB_APP_SLUG"))}/installations/new`,
      });
    }
    if (route === "GET /api/repos") {
      const repos = [];
      for (const i of await pages(s, "/user/installations", "installations"))
        for (const r of await pages(s, `/user/installations/${i.id}/repositories`, "repositories"))
          if (r.permissions?.push) repos.push({ name: r.full_name, private: r.private });
      return json({ repos: repos.sort((a, b) => a.name.localeCompare(b.name)) });
    }
    if (route === "GET /api/data") return json(await readData(s, url));
    if (route === "PUT /api/data") return json(await writeData(s, url, req));
    throw new HttpError(404, "Not found.");
  } catch (e) {
    if (e.status === 401) headers.append("set-cookie", cookie("bey_session", "", 0));
    return json({ error: e.status ? e.message : "Something went wrong on the server." }, e.status || 500);
  }
}
