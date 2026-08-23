import { useState, type FormEvent } from 'react';
import { useAuth } from '../../auth/useAuth.js';
import { useProfile, useUpdateProfile } from '../profile/useProfile.js';
import { LoadingState } from '../../components/LoadingState.js';
import styles from './SettingsPage.module.css';

export function SettingsPage() {
  const { signOut } = useAuth();
  const profileQuery = useProfile();

  if (profileQuery.isPending) return <LoadingState />;
  if (profileQuery.isError) {
    return <p>couldn't load your profile. try refreshing.</p>;
  }

  return (
    <div>
      <h1 className={styles.heading}>settings</h1>

      <section className={styles.section}>
        <DisplayNameForm currentName={profileQuery.data.displayName} />
      </section>

      <section className={styles.section}>
        <button type="button" className={styles.logoutButton} onClick={() => void signOut()}>
          log out
        </button>
      </section>
    </div>
  );
}

function DisplayNameForm({ currentName }: { currentName: string }) {
  const updateProfile = useUpdateProfile();
  const [displayName, setDisplayName] = useState(currentName);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = displayName.trim();
    if (trimmed && trimmed !== currentName) {
      updateProfile.mutate(trimmed);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <label className={styles.label} htmlFor="displayName">
        display name
      </label>
      <div className={styles.row}>
        <input
          id="displayName"
          className={styles.input}
          type="text"
          maxLength={20}
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
        />
        <button
          type="submit"
          className={styles.saveButton}
          disabled={
            updateProfile.isPending || !displayName.trim() || displayName.trim() === currentName
          }
        >
          save
        </button>
      </div>
      {updateProfile.isSuccess && (
        <p className={`${styles.hint} ${styles.savedHint}`} role="status">
          saved.
        </p>
      )}
      {updateProfile.isError && (
        <p className={`${styles.hint} ${styles.errorHint}`} role="alert">
          couldn't save. try again.
        </p>
      )}
    </form>
  );
}
