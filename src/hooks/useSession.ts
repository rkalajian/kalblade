import { useCallback, useEffect, useState } from 'react';
import { ApiError, api, type Repo, type User } from '../client/api';

type SessionState = {
  status: 'checking' | 'signedOut' | 'signedIn';
  me: User | null;
  repos: Repo[];
  error: string;
};

const signedOut = (error = ''): SessionState => ({ status: 'signedOut', me: null, repos: [], error });

export function useSession() {
  const [session, setSession] = useState<SessionState>({ ...signedOut(), status: 'checking' });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const me = await api.me();
        const repos = await api.repos();
        if (active) setSession({ status: 'signedIn', me, repos, error: '' });
      } catch (error) {
        const expected = error instanceof ApiError && error.status === 401;
        if (active) setSession(signedOut(expected ? '' : (error as Error).message));
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const expire = useCallback(() => setSession(signedOut()), []);

  const signOut = useCallback(async () => {
    try {
      await api.logout();
      expire();
    } catch (error) {
      setSession((current) => ({ ...current, error: (error as Error).message }));
    }
  }, [expire]);

  return { ...session, expire, signOut };
}
