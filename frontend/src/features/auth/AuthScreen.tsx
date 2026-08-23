import { useState, type FormEvent } from 'react';
import { useAuth } from '../../auth/useAuth.js';
import { formatAuthError } from '../../lib/formatAuthError.js';
import styles from './AuthScreen.module.css';

type Mode = 'sign-in' | 'sign-up';

export function AuthScreen() {
  const [mode, setMode] = useState<Mode>('sign-in');
  const { signIn, signUp } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [signedUp, setSignedUp] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    const result =
      mode === 'sign-in'
        ? await signIn({ email, password })
        : await signUp({ email, password, displayName: displayName.trim() });

    setSubmitting(false);

    if (result.error) {
      setError(formatAuthError(result.error));
      return;
    }

    if (mode === 'sign-up') {
      setSignedUp(true);
    }
  }

  function switchMode() {
    setMode((current) => (current === 'sign-in' ? 'sign-up' : 'sign-in'));
    setError(null);
    setSignedUp(false);
  }

  if (signedUp) {
    return (
      <div className={styles.wrap}>
        <div className={styles.card}>
          <h1 className={styles.title}>check your email</h1>
          <p className={styles.subtitle}>
            confirm your email to finish signing up. once you're confirmed, an admin still needs to
            activate your account before you can use the app.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.card}>
        <h1 className={styles.title}>running & stuff</h1>
        <p className={styles.subtitle}>
          {mode === 'sign-in' ? 'sign in to continue' : 'create an account'}
        </p>

        {error && (
          <div className={styles.error} role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          {mode === 'sign-up' && (
            <div className={styles.field}>
              <label className={styles.label} htmlFor="displayName">
                display name
              </label>
              <input
                id="displayName"
                className={styles.input}
                type="text"
                autoComplete="nickname"
                maxLength={20}
                required
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
              />
              <span className={styles.hint}>{20 - displayName.length} characters left</span>
            </div>
          )}

          <div className={styles.field}>
            <label className={styles.label} htmlFor="email">
              email
            </label>
            <input
              id="email"
              className={styles.input}
              type="email"
              inputMode="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="password">
              password
            </label>
            <input
              id="password"
              className={styles.input}
              type="password"
              autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
              minLength={6}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>

          <button className={styles.submit} type="submit" disabled={submitting}>
            {submitting ? 'please wait...' : mode === 'sign-in' ? 'sign in' : 'sign up'}
          </button>
        </form>

        <div className={styles.switchRow}>
          {mode === 'sign-in' ? "don't have an account? " : 'already have an account? '}
          <button type="button" className={styles.switchButton} onClick={switchMode}>
            {mode === 'sign-in' ? 'sign up' : 'sign in'}
          </button>
        </div>
      </div>
    </div>
  );
}
