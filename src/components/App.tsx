import { useSession } from '../hooks/useSession';
import { Collection } from './Collection';
import { Home } from './home/Home';
import { Footer } from './layout/Footer';
import { Header } from './layout/Header';
import { Status } from './layout/Status';

function Screen() {
  const { status, me, repos, error, signOut, expire } = useSession();
  if (status === 'signedIn' && me)
    return <Collection user={me} repos={repos} error={error} onSignOut={signOut} onExpire={expire} />;
  return (
    <>
      <Header />
      <Status>{status === 'checking' ? 'Checking your sign-in…' : error}</Status>
      {status === 'signedOut' && <Home />}
    </>
  );
}

export default function App() {
  return (
    <div className="mx-auto max-w-5xl px-4 pt-5 pb-16">
      <Screen />
      <Footer />
    </div>
  );
}
