import { useAuth } from '../../auth/useAuth.js';
import styles from './AuthScreen.module.css';

export function AwaitingActivation({ displayName }: { displayName: string }) {
  const { signOut } = useAuth();

  return (
    <div className={styles.wrap}>
      <div className={styles.card}>
        <h1 className={styles.title}>hey {displayName}</h1>
        <p className={styles.subtitle}>
          your account is created but not yet activated. an admin needs to turn it on before you can
          use the app - check back soon.
        </p>
        <button className={styles.submit} type="button" onClick={() => signOut()}>
          sign out
        </button>
      </div>
    </div>
  );
}
