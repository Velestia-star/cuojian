import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAppStore } from '../../app/useAppStore';
import { useTheme, type ThemePreference } from '../../app/useTheme';
import { useUiMode, type UiMode } from '../../app/uiMode';
import {
  APP_BUILD_TIME,
  APP_VERSION,
  CHANGELOG_URL,
  RELEASES_URL,
  REPO_URL,
  formatBuildTime,
  versionLabel,
} from '../../features/about/appInfo';
import { formatDateTime } from '../../features/backup/backup';
import styles from './SettingsPage.module.css';

const UI_OPTIONS: { value: UiMode; label: string }[] = [
  { value: 'monet', label: '纸笺' },
  { value: 'classic', label: '原生' },
];

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'light', label: '浅色' },
  { value: 'dark', label: '深色' },
  { value: 'auto', label: '跟随系统' },
];

type IconName =
  | 'arrowLeft'
  | 'layers'
  | 'sun'
  | 'moon'
  | 'book'
  | 'check'
  | 'archive'
  | 'shield'
  | 'upload'
  | 'info'
  | 'download'
  | 'pen'
  | 'lock'
  | 'chevronRight';

/** 原生界面不引新版图标组件，只在本页保留一套同样线条风格的本地 SVG。 */
const ICON_PATHS: Record<IconName, ReactNode> = {
  arrowLeft: <path d="M19 12H5M11 18l-6-6 6-6" />,
  layers: (
    <>
      <path d="m12 3.5 8.5 4.6L12 12.7 3.5 8.1Z" />
      <path d="m3.5 12 8.5 4.6 8.5-4.6M3.5 15.9 12 20.5l8.5-4.6" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M18.8 5.2l-1.4 1.4M6.6 17.4l-1.4 1.4" />
    </>
  ),
  moon: <path d="M20.2 14.6A8.4 8.4 0 0 1 9.4 3.8a8.4 8.4 0 1 0 10.8 10.8Z" />,
  book: (
    <>
      <path d="M3.5 5.2A2.2 2.2 0 0 1 5.7 3h4.6a2 2 0 0 1 2 2v15a1.6 1.6 0 0 0-1.6-1.6H5.7a2.2 2.2 0 0 1-2.2-2.2Z" />
      <path d="M20.5 5.2A2.2 2.2 0 0 0 18.3 3h-4a2 2 0 0 0-2 2v15a1.6 1.6 0 0 1 1.6-1.6h5a2.2 2.2 0 0 0 2.2-2.2Z" />
    </>
  ),
  check: <path d="m5 12.5 4.2 4.2L19 6.8" />,
  archive: (
    <>
      <path d="M4 7.5h16v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" />
      <path d="M3 4.5h18v3H3zM9.5 12h5" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3 4.8 5.6v5.7c0 4.4 3 8.1 7.2 9.7 4.2-1.6 7.2-5.3 7.2-9.7V5.6Z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  upload: <path d="M12 20V9M7.5 13.5 12 9l4.5 4.5M4.5 4.5h15" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.4M12 7.6v.2" />
    </>
  ),
  download: <path d="M12 3.5v11M7.5 10.5 12 15l4.5-4.5M4.5 19h15" />,
  pen: (
    <path d="m14.8 4.8 4.4 4.4M4 20l4.3-1 10.9-10.9a1.6 1.6 0 0 0 0-2.3l-1-1a1.6 1.6 0 0 0-2.3 0L5 15.7 4 20Z" />
  ),
  lock: (
    <>
      <rect x="4.5" y="10" width="15" height="10" rx="2.4" />
      <path d="M8 10V7.5a4 4 0 0 1 8 0V10" />
    </>
  ),
  chevronRight: <path d="m9 6 6 6-6 6" />,
};

function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {ICON_PATHS[name]}
    </svg>
  );
}

function SettingsHeader({ title, backTo }: { title: string; backTo: '/' | '/settings' }) {
  const backLabel = backTo === '/' ? '返回题库' : '返回设置';
  return (
    <header className={styles.head}>
      <Link to={backTo} className={styles.back} aria-label={backLabel} title={backLabel}>
        <Icon name="arrowLeft" size={20} />
      </Link>
      <h1 className={styles.title}>{title}</h1>
      <span className={styles.headSpacer} aria-hidden="true" />
    </header>
  );
}

function themeLabel(preference: ThemePreference): string {
  return preference === 'light' ? '浅色' : preference === 'dark' ? '深色' : '跟随系统';
}

/**
 * 原生界面设置首页：外观 / 数据 / 关于为三行独立入口，共用偏好状态与版本来源，
 * 子页沿用原生绿松石 token，不引新版组件。
 */
export function SettingsPage() {
  const questions = useAppStore((s) => s.questions);
  const { preference } = useTheme();
  const { mode } = useUiMode();
  const lookSummary = `${mode === 'classic' ? '原生' : '纸笺'} · ${themeLabel(preference)}`;

  return (
    <div className={styles.wrap}>
      <SettingsHeader title="设置" backTo="/" />

      <nav className={styles.card} aria-label="设置分类">
        <Link
          to="/settings/appearance"
          className={styles.entryRow}
          aria-label="外观"
          aria-describedby="classic-settings-appearance-summary"
        >
          <span className={`${styles.icon} ${styles.toneAccent}`} aria-hidden="true">
            <Icon name="layers" />
          </span>
          <span className={styles.entryTitle}>外观</span>
          <span id="classic-settings-appearance-summary" className={styles.entryValue}>
            {lookSummary}
          </span>
          <Icon name="chevronRight" size={17} />
        </Link>

        <Link
          to="/settings/data"
          className={styles.entryRow}
          aria-label="数据"
          aria-describedby="classic-settings-data-summary"
        >
          <span className={`${styles.icon} ${styles.toneSage}`} aria-hidden="true">
            <Icon name="book" />
          </span>
          <span className={styles.entryTitle}>数据</span>
          <span id="classic-settings-data-summary" className={styles.entryValue}>
            {questions.length} 题
          </span>
          <Icon name="chevronRight" size={17} />
        </Link>

        <Link
          to="/settings/about"
          className={styles.entryRow}
          aria-label="关于"
          aria-describedby="classic-settings-about-summary"
        >
          <span className={`${styles.icon} ${styles.toneAmber}`} aria-hidden="true">
            <Icon name="info" />
          </span>
          <span className={styles.entryTitle}>关于</span>
          <span id="classic-settings-about-summary" className={styles.entryValue}>
            {versionLabel(APP_VERSION)}
          </span>
          <Icon name="chevronRight" size={17} />
        </Link>
      </nav>

      <div className={styles.footNote}>
        <Icon name="lock" size={14} />
        <p>
          <strong>错笺自身不联网</strong>：设置与数据只在本机，无账号、无统计。
        </p>
      </div>
    </div>
  );
}

export function SettingsAppearancePage() {
  const { theme, preference, setPreference } = useTheme();
  const { mode, setMode } = useUiMode();

  return (
    <div className={styles.wrap}>
      <SettingsHeader title="外观" backTo="/settings" />

      <section className={styles.card} aria-label="外观选项">
        <div className={styles.prefRow}>
          <div className={styles.rowLead}>
            <span className={`${styles.icon} ${styles.toneAccent}`} aria-hidden="true">
              <Icon name="layers" />
            </span>
            <div className={styles.rowText}>
              <span className={styles.rowTitle}>界面风格</span>
              <span className={styles.rowHint}>两套界面共用同一份数据，随时能切回来。</span>
            </div>
          </div>
          <div className={styles.seg} role="group" aria-label="界面风格">
            {UI_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`${styles.segBtn} ${mode === option.value ? styles.segOn : ''}`}
                aria-pressed={mode === option.value}
                onClick={() => setMode(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.prefRow}>
          <div className={styles.rowLead}>
            <span className={`${styles.icon} ${styles.toneAmber}`} aria-hidden="true">
              <Icon name={theme === 'dark' ? 'moon' : 'sun'} />
            </span>
            <div className={styles.rowText}>
              <span className={styles.rowTitle}>主题</span>
              <span className={styles.rowHint}>
                顶栏的月亮按钮也改这里；当前生效：{theme === 'dark' ? '深色' : '浅色'}。
              </span>
            </div>
          </div>
          <div className={styles.seg} role="group" aria-label="主题">
            {THEME_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`${styles.segBtn} ${preference === option.value ? styles.segOn : ''}`}
                aria-pressed={preference === option.value}
                onClick={() => setPreference(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

export function SettingsDataPage() {
  const questions = useAppStore((s) => s.questions);
  const lastBackupAt = useAppStore((s) => s.lastBackupAt);
  const archived = questions.filter((b) => b.question.archivedAt !== null).length;
  const inPool = questions.length - archived;

  return (
    <div className={styles.wrap}>
      <SettingsHeader title="数据" backTo="/settings" />

      <section className={styles.card} aria-label="数据与备份">
        <dl className={styles.stats}>
          <div className={styles.row}>
            <dt className={styles.statLabel}>
              <span className={`${styles.icon} ${styles.toneAccent}`} aria-hidden="true">
                <Icon name="book" size={17} />
              </span>
              题目
            </dt>
            <dd className={styles.statValue}>{questions.length}</dd>
          </div>
          <div className={styles.row}>
            <dt className={styles.statLabel}>
              <span className={`${styles.icon} ${styles.toneSage}`} aria-hidden="true">
                <Icon name="check" size={17} />
              </span>
              在池
            </dt>
            <dd className={styles.statValue}>{inPool}</dd>
          </div>
          <div className={styles.row}>
            <dt className={styles.statLabel}>
              <span className={`${styles.icon} ${styles.toneAmber}`} aria-hidden="true">
                <Icon name="archive" size={17} />
              </span>
              已划去
            </dt>
            <dd className={styles.statValue}>{archived}</dd>
          </div>
          <div className={styles.row}>
            <dt className={styles.statLabel}>
              <span className={`${styles.icon} ${styles.toneNeutral}`} aria-hidden="true">
                <Icon name="shield" size={17} />
              </span>
              最近备份
            </dt>
            <dd className={`${styles.statValue} ${styles.statText}`}>
              {lastBackupAt === null ? '还没有' : formatDateTime(lastBackupAt)}
            </dd>
          </div>
        </dl>

        <Link
          to="/backup"
          className={styles.linkRow}
          aria-label="备份与恢复"
          aria-describedby="classic-settings-backup-hint"
        >
          <span className={`${styles.icon} ${styles.toneAccent}`} aria-hidden="true">
            <Icon name="upload" />
          </span>
          <span className={styles.rowText}>
            <span className={styles.rowTitle}>备份与恢复</span>
            <span id="classic-settings-backup-hint" className={styles.rowHint}>
              导出整库 JSON，或从备份恢复
            </span>
          </span>
          <Icon name="chevronRight" size={17} />
        </Link>
      </section>
    </div>
  );
}

export function SettingsAboutPage() {
  return (
    <div className={styles.wrap}>
      <SettingsHeader title="关于" backTo="/settings" />

      <section className={styles.card} aria-label="关于错笺">
        <div className={styles.row}>
          <span className={`${styles.icon} ${styles.toneAccent}`} aria-hidden="true">
            <Icon name="info" />
          </span>
          <div className={styles.rowText}>
            <span className={styles.rowTitle}>版本</span>
            <span className={styles.build}>构建 {formatBuildTime(APP_BUILD_TIME)}</span>
          </div>
          <span className={styles.version}>{versionLabel(APP_VERSION)}</span>
        </div>

        <a
          className={styles.linkRow}
          href={RELEASES_URL}
          target="_blank"
          rel="noreferrer noopener"
          aria-label="检查更新"
          aria-describedby="classic-settings-update-hint"
        >
          <span className={`${styles.icon} ${styles.toneSage}`} aria-hidden="true">
            <Icon name="download" />
          </span>
          <span className={styles.rowText}>
            <span className={styles.rowTitle}>检查更新</span>
            <span id="classic-settings-update-hint" className={styles.rowHint}>
              打开 GitHub 发布页（应用自身不联网）
            </span>
          </span>
          <Icon name="chevronRight" size={17} />
        </a>

        <a
          className={styles.linkRow}
          href={CHANGELOG_URL}
          target="_blank"
          rel="noreferrer noopener"
          aria-label="更新日志"
          aria-describedby="classic-settings-changelog-hint"
        >
          <span className={`${styles.icon} ${styles.toneAmber}`} aria-hidden="true">
            <Icon name="book" />
          </span>
          <span className={styles.rowText}>
            <span className={styles.rowTitle}>更新日志</span>
            <span id="classic-settings-changelog-hint" className={styles.rowHint}>
              看每个版本改了什么
            </span>
          </span>
          <Icon name="chevronRight" size={17} />
        </a>

        <a
          className={styles.linkRow}
          href={REPO_URL}
          target="_blank"
          rel="noreferrer noopener"
          aria-label="开源地址"
          aria-describedby="classic-settings-repo-hint"
        >
          <span className={`${styles.icon} ${styles.toneNeutral}`} aria-hidden="true">
            <Icon name="pen" />
          </span>
          <span className={styles.rowText}>
            <span className={styles.rowTitle}>开源地址</span>
            <span id="classic-settings-repo-hint" className={styles.rowHint}>
              github.com/Velestia-star/cuojian
            </span>
          </span>
          <Icon name="chevronRight" size={17} />
        </a>
      </section>

      <div className={styles.footNote}>
        <Icon name="lock" size={14} />
        <p>
          <strong>错笺自身不联网</strong>
          ：点「检查更新」只是把 GitHub 发布页交给浏览器打开，应用不会在后台发任何请求。安卓版下载新 APK 覆盖安装即可，本地题库会保留。数据只在本机，无账号、无统计。
        </p>
      </div>
    </div>
  );
}
