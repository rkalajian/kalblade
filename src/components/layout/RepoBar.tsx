import type { Repo } from '../../client/api';
import { Button, buttonClass } from '../ui/Button';

type Props = {
  repos: Repo[];
  repo: string;
  disabled: boolean;
  installUrl: string;
  onChoose: (repo: string) => void;
  onReload: () => void;
};

export function RepoBar({ repos, repo, disabled, installUrl, onChoose, onReload }: Props) {
  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="repo" className="font-bold">Repository</label>
        <select id="repo" className="flex-1 basis-56" value={repo} disabled={disabled} onChange={(e) => onChoose(e.target.value)}>
          <option value="">Choose a repository</option>
          {repos.map((r) => <option key={r.name}>{r.name}</option>)}
        </select>
        <Button onClick={onReload} disabled={disabled}>Reload</Button>
        <a className={buttonClass()} href={installUrl} target="_blank" rel="noopener">Add or remove repositories</a>
      </div>
      <p className="mt-1 text-sm text-muted">Only private repositories are listed.</p>
    </div>
  );
}
