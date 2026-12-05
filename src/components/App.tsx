import { useSession } from '../hooks/useSession';
import { Collection } from './Collection';
import { Header } from './layout/Header';
import { SignIn } from './layout/SignIn';
import { Status } from './layout/Status';

function Screen() {
  const { status, me, repos, error, signOut, expire } = useSession();
  if (status === 'signedIn' && me)
    return <Collection user={me} repos={repos} error={error} onSignOut={signOut} onExpire={expire} />;
  return (
    <>
      <Header />
      <Status>{status === 'checking' ? 'Checking your sign-in…' : error}</Status>
      {status === 'signedOut' && <SignIn />}
    </>
  );
}

export default function App() {
  return (
    <div className="mx-auto max-w-5xl px-4 pt-5 pb-16">
      <Screen />
    </div>
  );
}
