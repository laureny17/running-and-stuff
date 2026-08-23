import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/useAuth.js';
import { AuthScreen } from './features/auth/AuthScreen.js';
import { AwaitingActivation } from './features/auth/AwaitingActivation.js';
import { useProfile } from './features/profile/useProfile.js';
import { AppShell } from './app-shell/AppShell.js';
import { LoadingState } from './components/LoadingState.js';

// route-level code splitting - RunningPage alone pulls in recharts, easily the single biggest
// dependency in the app, so there's no reason to make every visitor download it up front.
const HomePage = lazy(() =>
  import('./features/home/HomePage.js').then((m) => ({ default: m.HomePage })),
);
const RunningPage = lazy(() =>
  import('./features/running/RunningPage.js').then((m) => ({ default: m.RunningPage })),
);
const LeetcodePage = lazy(() =>
  import('./features/leetcode/LeetcodePage.js').then((m) => ({ default: m.LeetcodePage })),
);
const ExplorePage = lazy(() =>
  import('./features/explore/ExplorePage.js').then((m) => ({ default: m.ExplorePage })),
);
const SettingsPage = lazy(() =>
  import('./features/settings/SettingsPage.js').then((m) => ({ default: m.SettingsPage })),
);
const CategoryPage = lazy(() =>
  import('./features/category/CategoryPage.js').then((m) => ({ default: m.CategoryPage })),
);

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
          <Route
            path="/"
            element={
              <Suspense fallback={<LoadingState />}>
                <HomePage />
              </Suspense>
            }
          />
          <Route
            path="/running"
            element={
              <Suspense fallback={<LoadingState />}>
                <RunningPage />
              </Suspense>
            }
          />
          <Route
            path="/leetcode"
            element={
              <Suspense fallback={<LoadingState />}>
                <LeetcodePage />
              </Suspense>
            }
          />
          <Route
            path="/explore"
            element={
              <Suspense fallback={<LoadingState />}>
                <ExplorePage />
              </Suspense>
            }
          />
          <Route
            path="/settings"
            element={
              <Suspense fallback={<LoadingState />}>
                <SettingsPage />
              </Suspense>
            }
          />
          <Route
            path="/categories/:id"
            element={
              <Suspense fallback={<LoadingState />}>
                <CategoryPage />
              </Suspense>
            }
          />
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
