import { buttonClass } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';

/** Shown when the app is installed on no private repository yet. */
export function NoRepos({ installUrl }: { installUrl: string }) {
  return (
    <div className="mt-6">
      <EmptyState>
        <h2 className="text-2xl font-bold">No repositories yet</h2>
        <p className="my-3">Your collection needs a private GitHub repository to live in.</p>
        <ol className="mb-4 flex list-decimal flex-col gap-2 pl-6">
          <li>On GitHub, create a <b>private</b> repository and initialize it with a README.</li>
          <li>Choose <b>Add or remove repositories</b> below and install the app on that repository only.</li>
          <li>Reload this page and pick the repository.</li>
        </ol>
        <div className="flex flex-wrap items-center gap-4">
          <a className={buttonClass('primary')} href={installUrl} target="_blank" rel="noopener">
            Add or remove repositories
          </a>
          <a className="py-1 underline" href="/how-to/#setup">Read the setup steps</a>
        </div>
      </EmptyState>
    </div>
  );
}
