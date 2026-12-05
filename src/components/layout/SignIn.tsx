import { buttonClass } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';

export function SignIn() {
  return (
    <div className="mt-4">
      <EmptyState>
        <h2 className="text-2xl font-bold">Sign in to open your inventory</h2>
        <p className="my-3">Your collection is saved as a file in a private GitHub repository you choose.</p>
        <a className={buttonClass('primary')} href="/api/login">Sign in with GitHub</a>
      </EmptyState>
    </div>
  );
}
