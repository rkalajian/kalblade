import type { Inventory } from '../domain/schema';

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export type User = { login: string; installUrl: string };
export type Repo = { name: string };
export type SaveBody = { data: Inventory; sha: string | null; message: string };

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(response.status, body.error || 'Request failed');
  return body as T;
}

const dataPath = (repo: string) => '/api/data?repo=' + encodeURIComponent(repo);

const photoPath = (repo: string, id: string) =>
  `/api/photo?repo=${encodeURIComponent(repo)}&id=${encodeURIComponent(id)}`;

export const api = {
  photoUrl: photoPath,
  uploadPhoto: async (repo: string, id: string, picture: Blob) => {
    await request(photoPath(repo, id), { method: 'PUT', headers: { 'content-type': 'image/jpeg' }, body: picture });
  },
  deletePhoto: async (repo: string, id: string) => {
    await request(photoPath(repo, id), { method: 'DELETE' });
  },
  me: () => request<User>('/api/me'),
  repos: async () => (await request<{ repos: Repo[] }>('/api/repos')).repos,
  load: (repo: string) => request<{ data: unknown; sha: string | null }>(dataPath(repo)),
  save: (repo: string, body: SaveBody) =>
    request<{ sha: string }>(dataPath(repo), {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  logout: async () => {
    await request('/api/logout', { method: 'POST' });
  },
};
