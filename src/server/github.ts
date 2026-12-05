import { HttpError, signInAgain } from './errors';
import type { Session } from './session';

export function github(session: Session, path: string, init: RequestInit = {}): Promise<Response> {
  return fetch('https://api.github.com' + path, {
    ...init,
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${session.token}`,
      'user-agent': 'beyblade-inventory',
      ...(init.headers as Record<string, string> | undefined),
    },
  });
}

export async function githubJson<T>(session: Session, path: string): Promise<T> {
  const response = await github(session, path);
  if (response.status === 401) throw signInAgain();
  if (!response.ok) throw new HttpError(502, `GitHub returned ${response.status}.`);
  return (await response.json()) as T;
}

async function allPages<T>(session: Session, path: string, field: string): Promise<T[]> {
  const out: T[] = [];
  for (let page = 1; page <= 10; page++) {
    const json = await githubJson<Record<string, T[]>>(session, `${path}?per_page=100&page=${page}`);
    const batch = json[field] ?? [];
    out.push(...batch);
    if (batch.length < 100) break;
  }
  return out;
}

type Repository = { full_name: string; private: boolean; permissions?: { push?: boolean } };

/** Private repositories the app is installed on and the user can write to. */
export async function listRepositories(session: Session): Promise<{ name: string }[]> {
  const found: { name: string }[] = [];
  for (const { id } of await allPages<{ id: number }>(session, '/user/installations', 'installations')) {
    const repos = await allPages<Repository>(session, `/user/installations/${id}/repositories`, 'repositories');
    for (const repo of repos) if (repo.private && repo.permissions?.push) found.push({ name: repo.full_name });
  }
  return found.sort((a, b) => a.name.localeCompare(b.name));
}
