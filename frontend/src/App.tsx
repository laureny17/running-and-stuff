import { useAuth } from './auth/useAuth.js';
import { AuthScreen } from './features/auth/AuthScreen.js';
import { AwaitingActivation } from './features/auth/AwaitingActivation.js';
import { useProfile } from './features/profile/useProfile.js';

function App() {
  const { session, loading: authLoading } = useAuth();
  const profileQuery = useProfile();

  if (authLoading) {
    return <CenteredMessage text="loading..." />;
  }

  if (!session) {
    return <AuthScreen />;
  }

  if (profileQuery.isPending) {
    return <CenteredMessage text="loading..." />;
  }

  if (profileQuery.isError) {
    return <CenteredMessage text="couldn't load your profile. try refreshing." />;
  }

  const profile = profileQuery.data;

  if (!profile.activated) {
    return <AwaitingActivation displayName={profile.displayName} />;
  }

  return (
    <main style={{ padding: '2rem', textAlign: 'center' }}>
      <h1>running & stuff</h1>
      <p style={{ color: 'var(--color-muted)' }}>hey {profile.displayName} - you're in.</p>
    </main>
  );
}

function CenteredMessage({ text }: { text: string }) {
  return (
    <div
      style={{
        minHeight: '100svh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'var(--color-muted)',
      }}
    >
      {text}
    </div>
  );
}

export default App;
