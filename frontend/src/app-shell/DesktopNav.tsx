import { useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useMyCategories } from '../features/categories/queries.js';
import { useOverflowNav } from './useOverflowNav.js';
import styles from './DesktopNav.module.css';

interface NavItem {
  to: string;
  label: string;
}

export function DesktopNav() {
  const { data: myCategories } = useMyCategories();
  const customCategories = (myCategories ?? []).filter((c) => c.key === null);

  const items: NavItem[] = [
    { to: '/running', label: 'running' },
    { to: '/leetcode', label: 'leetcode' },
    { to: '/explore', label: 'explore' },
    ...customCategories.map((c) => ({ to: `/categories/${c.id}`, label: c.name })),
  ];

  const containerRef = useRef<HTMLDivElement>(null);
  const { visibleCount, measureRef } = useOverflowNav(items, containerRef);
  const visibleItems = items.slice(0, visibleCount);
  const overflowItems = items.slice(visibleCount);

  return (
    <nav className={styles.bar} aria-label="primary">
      <NavLink to="/" className={styles.brand}>
        home
      </NavLink>

      <div className={styles.itemsContainer} ref={containerRef}>
        <div className={styles.itemsVisible}>
          {visibleItems.map((item) => (
            <NavItemLink key={item.to} item={item} />
          ))}
          {overflowItems.length > 0 && <MoreMenu items={overflowItems} />}
        </div>
      </div>

      <div className={styles.measure} ref={measureRef} aria-hidden="true">
        {items.map((item) => (
          <span key={item.to} className={styles.navLink}>
            {item.label}
          </span>
        ))}
      </div>

      <NavLink
        to="/settings"
        className={({ isActive }) =>
          `${styles.settingsLink} ${isActive ? styles.navLinkActive : ''}`
        }
      >
        settings
      </NavLink>
    </nav>
  );
}

function NavItemLink({ item }: { item: NavItem }) {
  return (
    <NavLink
      to={item.to}
      className={({ isActive }) => `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`}
    >
      {item.label}
    </NavLink>
  );
}

function MoreMenu({ items }: { items: NavItem[] }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div className={styles.moreWrap} ref={wrapRef}>
      <button
        type="button"
        className={styles.moreButton}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((o) => !o)}
      >
        more...
      </button>
      {open && (
        <div className={styles.moreMenu} role="menu">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={styles.moreMenuLink}
              role="menuitem"
              onClick={() => setOpen(false)}
            >
              {item.label}
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}
