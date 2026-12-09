import { Link } from 'react-router-dom';
import { useAppStore } from '../app/useAppStore';
import { useTheme, type ThemePreference } from '../app/useTheme';
import { useUiMode, type UiMode } from '../app/uiMode';
import {
  DownloadIcon,
  GearIcon,
  LockIcon,
  ShieldIcon,
  SparkIcon,
} from '../components/Icons';
import {
  APP_BUILD_TIME,
  APP_NAME,
  APP_SUBTITLE,
  APP_VERSION,
  CHANGELOG_URL,
  RELEASES_URL,
  REPO_URL,
  formatBuildTime,
  versionLabel,
} from '../features/about/appInfo';
import { formatDateTime } from '../features/backup/backup';
import styles from './SettingsPage.module.css';

const UI_OPTIONS: { value: UiMode; label: string; hint: string }[] = [
  { value: 'monet', label: '纸笺', hint: '暖纸与玻璃' },
  { value: 'classic', label: '原生', hint: '旧版单列' },
];

const THEME_OPTIONS: { value: ThemePreference; label: string; hint: string }[] = [
  { value: 'light', label: '浅色', hint: '始终用亮色' },
  { value: 'dark', label: '深色', hint: '始终用暗色' },
  { value: 'auto', label: '跟随系统', hint: '随设备深浅色切换' },
];

/**
 * 设置中心：外观（界面风格 / 主题）、本地数据概况、关于（版本 / 检查更新）。
 *
 * 放在独立页面而不是弹层，是因为「版本与更新」在手机上本来就需要能滚动、
 * 能长按复制、能被系统链接识别；弹层做这些事只会更别扭。
 */
export function SettingsPage() {
  const questions = useAppStore((s) => s.questions);
  const lastBackupAt = useAppStore((s) => s.lastBackupAt);
  const { theme, preference, setPreference } = useTheme();
  const { mode, setMode } = useUiMode();
  const archived = questions.filter((b) => b.question.archivedAt !== null).length;
  const inPool = questions.length - archived;

  return (
    <div className={styles.wrap}>
      <header className={styles.head}>
        <span className="eyebrow">Preferences · 偏好</span>
        <h1 className={styles.title}>设置</h1>
        <p className={styles.sub}>
          外观、本地数据与版本都在这里。偏好只存在这台设备上，不上传、不同步。
        </p>
      </header>

      <section className={`glass ${styles.section}`} aria-labelledby="settings-look">
        <div className={styles.sectionHead}>
          <span className={styles.sectionIcon} aria-hidden="true">
            <SparkIcon size={18} />
          </span>
          <div className={styles.sectionText}>
            <h2 id="settings-look" className={styles.sectionTitle}>
              外观
            </h2>
            <p className={styles.sectionSub}>
              只换视觉与布局，题库、筛选和正在作答的一轮都不受影响。
            </p>
          </div>
        </div>

        <div className={styles.field}>
          <div className={styles.fieldText}>
            <span className={styles.fieldLabel}>界面风格</span>
            <span className={styles.fieldHint}>两套界面共用同一份数据，随时能切回来。</span>
          </div>
          <div className={styles.choices} role="group" aria-label="界面风格">
            {UI_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`${styles.choice} ${mode === option.value ? styles.choiceOn : ''}`}
                aria-pressed={mode === option.value}
                title={option.hint}
                onClick={() => setMode(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.field}>
          <div className={styles.fieldText}>
            <span className={styles.fieldLabel}>主题</span>
            <span className={styles.fieldHint}>
              顶栏的月亮按钮也改这里；当前生效：{theme === 'dark' ? '深色' : '浅色'}。
            </span>
          </div>
          <div className={styles.choices} role="group" aria-label="主题">
            {THEME_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`${styles.choice} ${preference === option.value ? styles.choiceOn : ''}`}
                aria-pressed={preference === option.value}
                title={option.hint}
                onClick={() => setPreference(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className={`glass ${styles.section}`} aria-labelledby="settings-data">
        <div className={styles.sectionHead}>
          <span className={styles.sectionIcon} aria-hidden="true">
            <ShieldIcon size={18} />
          </span>
          <div className={styles.sectionText}>
            <h2 id="settings-data" className={styles.sectionTitle}>
              数据
            </h2>
            <p className={styles.sectionSub}>所有题目与作答记录都在本机，导出与恢复也在本机完成。</p>
          </div>
        </div>

        <dl className={styles.stats}>
          <div className={styles.stat}>
            <dt>题目</dt>
            <dd>{questions.length}</dd>
          </div>
          <div className={styles.stat}>
            <dt>在池</dt>
            <dd>{inPool}</dd>
          </div>
          <div className={styles.stat}>
            <dt>已划去</dt>
            <dd>{archived}</dd>
          </div>
          <div className={styles.stat}>
            <dt>最近备份</dt>
            <dd className={styles.statText}>
              {lastBackupAt === null ? '还没有' : formatDateTime(lastBackupAt)}
            </dd>
          </div>
        </dl>

        <div className={styles.row}>
          <Link to="/backup" className="btn">
            备份与恢复
          </Link>
        </div>
        <p className={styles.note}>
          数据存在浏览器 IndexedDB 里。清缓存、换手机之前，先去备份页导一份 JSON。
        </p>
      </section>

      <section className={`glass ${styles.section}`} aria-labelledby="settings-about">
        <div className={styles.sectionHead}>
          <span className={styles.sectionIcon} aria-hidden="true">
            <GearIcon size={18} />
          </span>
          <div className={styles.sectionText}>
            <h2 id="settings-about" className={styles.sectionTitle}>
              关于
            </h2>
            <p className={styles.sectionSub}>版本号来自构建时的 package.json，不会和发布页对不上。</p>
          </div>
        </div>

        <div className={styles.aboutCard}>
          <span className={styles.version}>{versionLabel(APP_VERSION)}</span>
          <span className={styles.aboutName}>
            {APP_NAME} · {APP_SUBTITLE}
          </span>
          <span className={styles.buildTag}>构建 {formatBuildTime(APP_BUILD_TIME)}</span>
        </div>

        <div className={styles.row}>
          <a
            className={`btn btnPrimary ${styles.linkBtn}`}
            href={RELEASES_URL}
            target="_blank"
            rel="noreferrer noopener"
          >
            <DownloadIcon size={16} />
            检查更新
          </a>
          <a
            className={`btn ${styles.linkBtn}`}
            href={CHANGELOG_URL}
            target="_blank"
            rel="noreferrer noopener"
          >
            更新日志
          </a>
          <a
            className={`btn ${styles.linkBtn}`}
            href={REPO_URL}
            target="_blank"
            rel="noreferrer noopener"
          >
            开源地址
          </a>
        </div>

        <p className={styles.note}>
          <strong>错笺自身不联网</strong>
          {'：点「检查更新」只是把 GitHub 发布页交给浏览器打开，应用不会在后台发任何请求。安卓版下载新 APK 覆盖安装即可，本地题库会保留。'}
        </p>

        <p className={styles.privacy}>
          <LockIcon size={13} />
          数据只在本机 · 无账号 · 无统计
        </p>
      </section>
    </div>
  );
}
