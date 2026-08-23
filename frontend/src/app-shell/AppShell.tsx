import { Outlet } from 'react-router-dom';
import { DesktopNav } from './DesktopNav.js';
import { MobileHeader } from './MobileHeader.js';
import styles from './AppShell.module.css';

export function AppShell() {
  return (
    <div>
      <DesktopNav />
      <MobileHeader />
      <main className={styles.content}>
        <Outlet />
      </main>
    </div>
  );
}
