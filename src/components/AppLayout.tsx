import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useTheme } from '../app/useTheme';
import { AmbientCanvas } from './AmbientCanvas';
import { BackupReminder } from './BackupReminder';
import { MoreMenu } from './MoreMenu';
import {
  BookIcon,
  GearIcon,
  LockIcon,
  MoonIcon,
  PenIcon,
  ShieldIcon,
  SunIcon,
} from './Icons';
import styles from './AppLayout.module.css';

const navClass = ({ isActive }: { isActive: boolean }): string =>
  isActive ? `${styles.link} ${styles.active}` : styles.link;

export function AppLayout() {
  const { theme, toggle } = useTheme();
  const nextLabel = theme === 'dark' ? '浅色' : '深色';
  const { pathname } = useLocation();
  // 提醒只挂在题库页：作答/录入时打断人是最没必要的打扰
  const onLibrary = pathname === '/';
  const inStudyFlow = pathname === '/practice' || pathname === '/summary';
  const studying = pathname === '/' || inStudyFlow;
  const libraryClass = ({ isActive }: { isActive: boolean }): string =>
    isActive || inStudyFlow ? `${styles.link} ${styles.active}` : styles.link;
  const onSettings = pathname === '/settings' || pathname.startsWith('/settings/');

  return (
    <div className={styles.shell}>
      <AmbientCanvas />

      <header className={styles.header}>
        <div className={`glass ${styles.headerBar}`}>
          <Link to="/" className={styles.brand} aria-label="错笺首页">
            <span className={styles.seal} aria-hidden="true">
              笺
            </span>
            <span className={styles.brandText}>
              <span className={styles.brandZh}>错笺</span>
              <span className={styles.brandEn}>CuoJian · 本地错题笺</span>
            </span>
          </Link>

          <nav className={styles.nav} aria-label="主导航">
            <NavLink
              to="/"
              end
              className={libraryClass}
              aria-current={inStudyFlow ? 'page' : undefined}
            >
              题库
            </NavLink>
            <NavLink to="/new" className={navClass}>
              录入
            </NavLink>
          </nav>

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.iconBtn}
              onClick={toggle}
              aria-label={`切换到${nextLabel}主题`}
              title={`切换到${nextLabel}主题`}
            >
              {theme === 'dark' ? <SunIcon size={19} /> : <MoonIcon size={19} />}
            </button>
            <div className={styles.moreWrap}>
              <MoreMenu />
            </div>
            <Link
              to="/settings"
              className={`${styles.iconBtn} ${onSettings ? styles.iconBtnOn : ''}`}
              aria-label="设置"
              title="设置"
              aria-current={onSettings ? 'page' : undefined}
            >
              <GearIcon size={19} />
            </Link>
          </div>
        </div>
      </header>

      <main className={styles.main}>
        {onLibrary ? <BackupReminder /> : null}
        <Outlet />
      </main>

      <footer className={styles.footer}>
        <span className={styles.footerInner}>
          <LockIcon size={13} />
          数据只在本机 · 无账号 · 不联网 · 支持导出备份
        </span>
      </footer>

      <nav className={`glass ${styles.dock}`} aria-label="移动端导航">
        <Link
          to="/"
          className={`${styles.dockLink} ${studying ? styles.dockActive : ''}`}
          aria-current={studying ? 'page' : undefined}
        >
          <BookIcon size={20} />
          <span>题库</span>
        </Link>
        <NavLink
          to="/new"
          className={({ isActive }) =>
            isActive ? `${styles.dockLink} ${styles.dockActive}` : styles.dockLink
          }
        >
          <PenIcon size={20} />
          <span>录入</span>
        </NavLink>
        <NavLink
          to="/backup"
          className={({ isActive }) =>
            isActive ? `${styles.dockLink} ${styles.dockActive}` : styles.dockLink
          }
        >
          <ShieldIcon size={20} />
          <span>备份</span>
        </NavLink>
      </nav>
    </div>
  );
}
