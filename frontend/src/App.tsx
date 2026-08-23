import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/useAuth.js';
import { AuthScreen } from './features/auth/AuthScreen.js';
import { AwaitingActivation } from './features/auth/AwaitingActivation.js';
import { useProfile } from './features/profile/useProfile.js';
import { AppShell } from './app-shell/AppShell.js';
import { HomePage } from './features/home/HomePage.js';
import { RunningPage } from './features/running/RunningPage.js';
import { LeetcodePage } from './features/leetcode/LeetcodePage.js';
import { ExplorePage } from './features/explore/ExplorePage.js';
import { SettingsPage } from './features/settings/SettingsPage.js';
import { CategoryPage } from './features/category/CategoryPage.js';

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
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/running" element={<RunningPage />} />
          <Route path="/leetcode" element={<LeetcodePage />} />
          <Route path="/explore" element={<ExplorePage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/categories/:id" element={<CategoryPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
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
