import { useCallback, useState } from 'react';
import type { Repo, User } from '../client/api';
import { useInventory, type Commit } from '../hooks/useInventory';
import { DataTools } from './layout/DataTools';
import { Header } from './layout/Header';
import { RepoBar } from './layout/RepoBar';
import { Status } from './layout/Status';
import { Button } from './ui/Button';
import { Toast } from './ui/Toast';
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
  const [notice, setNotice] = useState('');
  const [toast, setToast] = useState('');
  const clearToast = useCallback(() => setToast(''), []);

  const commit: Commit = async (change, message) => {
    setNotice('');
    const failure = await store.commit(change, message);
    if (!failure) setToast(`Saved to ${repo}.`);
    return failure;
  };

  const choose = (next: string) => {
    setRepo(next);
    setNotice('');
    try {
      localStorage.setItem(REMEMBERED, next);
    } catch {
      // Remembering the choice is optional; storage may be blocked.
    }
  };

  const reload = () => {
    setNotice('');
    void store.reload();
  };

  const prompt = repos.length
    ? `Signed in as ${user.login}. Choose a repository.`
    : 'No repositories yet. Choose Add or remove repositories, then reload this page.';
  const status = error || notice || (repo ? store.message : prompt);

  return (
    <>
      <Header>
        <DataTools
          inventory={store.inventory}
          disabled={store.state !== 'ready' || store.saving}
          onCommit={commit}
          onNotice={setNotice}
        />
        <Button onClick={onSignOut}>Sign out</Button>
      </Header>
      <Status>{store.saving ? 'Saving…' : status}</Status>
      <RepoBar
        repos={repos}
        repo={repo}
        disabled={store.saving}
        installUrl={user.installUrl}
        onChoose={choose}
        onReload={reload}
      />
      <Workspace repo={repo} store={store} onCommit={commit} />
      <Toast message={toast} onDone={clearToast} />
    </>
  );
}
