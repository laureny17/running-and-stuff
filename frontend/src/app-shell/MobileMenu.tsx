import { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../auth/useAuth.js';
import { useProfile } from '../features/profile/useProfile.js';
import { useMyCategories } from '../features/categories/queries.js';
import { CloseIcon } from './icons.js';
import styles from './MobileMenu.module.css';

export function MobileMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { signOut } = useAuth();
  const profileQuery = useProfile();
  const { data: myCategories } = useMyCategories();

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  if (!open) return null;

  const customCategories = (myCategories ?? []).filter((c) => c.key === null);

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="menu">
      <div className={styles.header}>
        <span className={styles.displayName}>{profileQuery.data?.displayName ?? ''}</span>
        <button
          type="button"
          className={styles.closeButton}
          aria-label="close menu"
          onClick={onClose}
        >
          <CloseIcon />
        </button>
      </div>

      <nav className={styles.list}>
        <NavLink to="/explore" className={styles.link} onClick={onClose}>
          explore
        </NavLink>

        {customCategories.length > 0 && (
          <>
            <div className={styles.sectionLabel}>your categories</div>
            {customCategories.map((category) => (
              <NavLink
                key={category.id}
                to={`/categories/${category.id}`}
                className={styles.link}
                onClick={onClose}
              >
                {category.name}
              </NavLink>
            ))}
          </>
        )}

        <hr className={styles.divider} />

        <NavLink to="/settings" className={styles.link} onClick={onClose}>
          settings
        </NavLink>
        <button
          type="button"
          className={styles.logoutButton}
          onClick={() => {
            onClose();
            void signOut();
          }}
        >
          log out
        </button>
      </nav>
    </div>
  );
}
