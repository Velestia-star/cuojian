import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useTheme } from '../../app/useTheme';
import { BackupReminder } from './BackupReminder';
import { MoreMenu } from './MoreMenu';
import styles from './AppLayout.module.css';

const navClass = ({ isActive }: { isActive: boolean }): string =>
  isActive ? `${styles.link} ${styles.active}` : styles.link;

export function AppLayout() {
  const { theme, toggle } = useTheme();
  const nextLabel = theme === 'dark' ? '浅色' : '深色';
  // 提醒只挂在题库页：作答/录入时打断人是最没必要的打扰
  const onLibrary = useLocation().pathname === '/';

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <NavLink to="/" className={styles.brand}>
          <span className={styles.dot} aria-hidden="true" />
          <span>错笺</span>
          <span className={styles.brandEn}>CuoJian</span>
        </NavLink>
        <nav className={styles.nav}>
          <NavLink to="/" end className={navClass}>
            题库
          </NavLink>
          <NavLink to="/new" className={navClass}>
            录入
          </NavLink>
          <button
            type="button"
            className="btn btnGhost"
            onClick={toggle}
            aria-label={`切换到${nextLabel}主题`}
            title={`切换到${nextLabel}主题`}
          >
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
          <MoreMenu />
        </nav>
      </header>
      <main className={styles.main}>
        {onLibrary ? <BackupReminder /> : null}
        <Outlet />
      </main>
      <footer className={styles.footer}>
        数据只在本机 · 无账号 · 不联网 · 支持导出备份
      </footer>
    </div>
  );
}
