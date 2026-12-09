import { Link } from 'react-router-dom';
import { useAppStore } from '../../app/useAppStore';
import { useTheme, type ThemePreference } from '../../app/useTheme';
import { useUiMode, type UiMode } from '../../app/uiMode';
import {
  APP_BUILD_TIME,
  APP_NAME,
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

/**
 * 原生界面的设置页。与新版共用同一份偏好状态（uiMode / useTheme）和同一个版本来源，
 * 只是这套 CSS 是冻结的旧视觉，所以结构单独写一份，不 import 新版组件。
 */
export function SettingsPage() {
  const questions = useAppStore((s) => s.questions);
  const lastBackupAt = useAppStore((s) => s.lastBackupAt);
  const { preference, setPreference } = useTheme();
  const { mode, setMode } = useUiMode();
  const archived = questions.filter((b) => b.question.archivedAt !== null).length;
  const inPool = questions.length - archived;

  return (
    <div className={styles.wrap}>
      <header className={styles.head}>
        <h1 className={styles.title}>设置</h1>
        <p className={styles.sub}>外观、本地数据与版本。偏好只存这台设备，不上传。</p>
      </header>

      <section className={styles.card} aria-labelledby="classic-settings-look">
        <h2 id="classic-settings-look" className={styles.cardTitle}>
          外观
        </h2>

        <div className={styles.field}>
          <div className={styles.fieldText}>
            <span className={styles.label}>界面风格</span>
            <span className={styles.hint}>两套界面共用同一份数据，随时能切回来。</span>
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

        <div className={styles.field}>
          <div className={styles.fieldText}>
            <span className={styles.label}>主题</span>
            <span className={styles.hint}>顶栏的月亮按钮也改这里。</span>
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

      <section className={styles.card} aria-labelledby="classic-settings-data">
        <h2 id="classic-settings-data" className={styles.cardTitle}>
          数据
        </h2>
        <ul className={styles.stats}>
          <li>
            <span>题目</span>
            <b>{questions.length}</b>
          </li>
          <li>
            <span>在池</span>
            <b>{inPool}</b>
          </li>
          <li>
            <span>已划去</span>
            <b>{archived}</b>
          </li>
          <li>
            <span>最近备份</span>
            <b className={styles.statText}>
              {lastBackupAt === null ? '还没有' : formatDateTime(lastBackupAt)}
            </b>
          </li>
        </ul>
        <div className={styles.row}>
          <Link to="/backup" className="btn">
            备份与恢复
          </Link>
        </div>
        <p className={styles.note}>清缓存、换手机之前，先去备份页导一份 JSON。</p>
      </section>

      <section className={styles.card} aria-labelledby="classic-settings-about">
        <h2 id="classic-settings-about" className={styles.cardTitle}>
          关于
        </h2>
        <p className={styles.version}>
          {versionLabel(APP_VERSION)}
          <span className={styles.appName}>{APP_NAME}</span>
        </p>
        <p className={styles.build}>构建 {formatBuildTime(APP_BUILD_TIME)}</p>
        <div className={styles.row}>
          <a
            className="btn btnPrimary"
            href={RELEASES_URL}
            target="_blank"
            rel="noreferrer noopener"
          >
            检查更新
          </a>
          <a className="btn" href={CHANGELOG_URL} target="_blank" rel="noreferrer noopener">
            更新日志
          </a>
          <a className="btn" href={REPO_URL} target="_blank" rel="noreferrer noopener">
            开源地址
          </a>
        </div>
        <p className={styles.note}>
          {'错笺自身不联网：点「检查更新」只是把 GitHub 发布页交给浏览器打开。安卓版下载新 APK 覆盖安装即可，本地题库会保留。'}
        </p>
      </section>
    </div>
  );
}
