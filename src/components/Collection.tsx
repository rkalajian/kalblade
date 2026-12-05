import { useState } from 'react';
import type { Repo, User } from '../client/api';
import { useInventory } from '../hooks/useInventory';
import { Header } from './layout/Header';
import { RepoBar } from './layout/RepoBar';
import { Status } from './layout/Status';
import { Button } from './ui/Button';
import { Workspace } from './Workspace';

const REMEMBERED = 'bey-repo';

function remembered(repos: Repo[]): string {
  try {
    const last = localStorage.getItem(REMEMBERED);
    return repos.find((r) => r.name === last)?.name ?? '';
  } catch {
    return '';
  }
}

type Props = { user: User; repos: Repo[]; error: string; onSignOut: () => void; onExpire: () => void };

/** Everything a signed-in user sees. */
export function Collection({ user, repos, error, onSignOut, onExpire }: Props) {
  const [repo, setRepo] = useState(() => remembered(repos));
  const store = useInventory(repo, onExpire);

  const choose = (next: string) => {
    setRepo(next);
    try {
      localStorage.setItem(REMEMBERED, next);
    } catch {
      // Remembering the choice is optional; storage may be blocked.
    }
  };

  const prompt = repos.length
    ? `Signed in as ${user.login}. Choose a repository.`
    : 'No repositories yet. Choose Add or remove repositories, then reload this page.';
  const status = error || (repo ? store.message : prompt);

  return (
    <>
      <Header>
        <Button onClick={onSignOut}>Sign out</Button>
      </Header>
      <Status>{store.saving ? 'Saving…' : status}</Status>
      <RepoBar
        repos={repos}
        repo={repo}
        disabled={store.saving}
        installUrl={user.installUrl}
        onChoose={choose}
        onReload={() => void store.reload()}
      />
      <Workspace store={store} />
    </>
  );
}
