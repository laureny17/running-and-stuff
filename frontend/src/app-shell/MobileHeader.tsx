import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { HomeIcon, LeetcodeIcon, MenuIcon, ProfileIcon, RunningIcon } from './icons.js';
import { MobileMenu } from './MobileMenu.js';
import styles from './MobileHeader.module.css';

export function MobileHeader() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <header className={styles.bar}>
        <div className={styles.leftGroup}>
          <NavIconLink to="/" label="home">
            <HomeIcon />
          </NavIconLink>
          <NavIconLink to="/running" label="running">
            <RunningIcon />
          </NavIconLink>
          <NavIconLink to="/leetcode" label="leetcode">
            <LeetcodeIcon />
          </NavIconLink>
        </div>
        <div className={styles.rightGroup}>
          <NavIconLink to="/settings" label="profile">
            <ProfileIcon />
          </NavIconLink>
          <button
            type="button"
            className={styles.iconButton}
            aria-label="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
          >
            <MenuIcon />
          </button>
        </div>
      </header>
      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
}

function NavIconLink({
  to,
  label,
  children,
}: {
  to: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      aria-label={label}
      className={({ isActive }) =>
        `${styles.iconButton} ${isActive ? styles.iconButtonActive : ''}`
      }
    >
      {children}
    </NavLink>
  );
}
