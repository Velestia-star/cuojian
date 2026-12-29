import { Link } from 'react-router-dom';
import { useAppStore } from '../app/useAppStore';
import { useTheme, type ThemePreference } from '../app/useTheme';
import { useUiMode, type UiMode } from '../app/uiMode';
import {
  ArchiveIcon,
  ArrowLeftIcon,
  BookIcon,
  CheckIcon,
  ChevronRightIcon,
  DownloadIcon,
  InfoIcon,
  LayersIcon,
  LockIcon,
  MoonIcon,
  PenIcon,
  ShieldIcon,
  SunIcon,
  UploadIcon,
} from '../components/Icons';
import {
  APP_BUILD_TIME,
  APP_NAME,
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
 * 设置中心：外观（界面风格 / 主题）、本地数据概况与备份、关于（版本 / 更新）。
 *
 * 版式参考移动端分组设置页：顶部返回圆钮 + 居中标题，内容按板块拆成
 * 「小标题 + 圆角列表卡片」，每行左侧圆形图标、中间标题与说明、右侧控件或箭头。
 * 放在独立页面而不是弹层，是因为版本、链接与说明需要能滚动、长按复制和系统识别。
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
        <Link to="/" className={styles.back} aria-label="返回题库" title="返回题库">
          <ArrowLeftIcon size={20} />
        </Link>
        <h1 className={styles.title}>设置</h1>
        <span className={styles.headSpacer} aria-hidden="true" />
      </header>

      <section className={styles.group} aria-labelledby="settings-look">
        <h2 id="settings-look" className={styles.groupLabel}>
          外观
        </h2>
        <div className={styles.card}>
          <div className={styles.prefRow}>
            <div className={styles.rowLead}>
              <span className={`${styles.icon} ${styles.toneAccent}`} aria-hidden="true">
                <LayersIcon size={18} />
              </span>
              <div className={styles.rowText}>
                <span className={styles.rowTitle}>界面风格</span>
                <span className={styles.rowHint}>两套界面共用同一份数据，随时能切回来。</span>
              </div>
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

          <div className={styles.prefRow}>
            <div className={styles.rowLead}>
              <span className={`${styles.icon} ${styles.toneAmber}`} aria-hidden="true">
                {theme === 'dark' ? <MoonIcon size={18} /> : <SunIcon size={18} />}
              </span>
              <div className={styles.rowText}>
                <span className={styles.rowTitle}>主题</span>
                <span className={styles.rowHint}>
                  顶栏的月亮按钮也改这里；当前生效：{theme === 'dark' ? '深色' : '浅色'}。
                </span>
              </div>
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
        </div>
      </section>

      <section className={styles.group} aria-labelledby="settings-data">
        <h2 id="settings-data" className={styles.groupLabel}>
          数据
        </h2>
        <div className={styles.card}>
          <dl className={styles.stats}>
            <div className={styles.row}>
              <dt className={styles.statLabel}>
                <span className={`${styles.icon} ${styles.toneAccent}`} aria-hidden="true">
                  <BookIcon size={17} />
                </span>
                题目
              </dt>
              <dd className={styles.statValue}>{questions.length}</dd>
            </div>
            <div className={styles.row}>
              <dt className={styles.statLabel}>
                <span className={`${styles.icon} ${styles.toneSage}`} aria-hidden="true">
                  <CheckIcon size={17} />
                </span>
                在池
              </dt>
              <dd className={styles.statValue}>{inPool}</dd>
            </div>
            <div className={styles.row}>
              <dt className={styles.statLabel}>
                <span className={`${styles.icon} ${styles.toneAmber}`} aria-hidden="true">
                  <ArchiveIcon size={17} />
                </span>
                已划去
              </dt>
              <dd className={styles.statValue}>{archived}</dd>
            </div>
            <div className={styles.row}>
              <dt className={styles.statLabel}>
                <span className={`${styles.icon} ${styles.toneNeutral}`} aria-hidden="true">
                  <ShieldIcon size={17} />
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
            aria-describedby="settings-backup-hint"
          >
            <span className={`${styles.icon} ${styles.toneAccent}`} aria-hidden="true">
              <UploadIcon size={18} />
            </span>
            <span className={styles.rowText}>
              <span className={styles.rowTitle}>备份与恢复</span>
              <span id="settings-backup-hint" className={styles.rowHint}>
                导出整库 JSON，或从备份恢复
              </span>
            </span>
            <ChevronRightIcon size={17} className={styles.chevron} />
          </Link>
        </div>
      </section>

      <section className={styles.group} aria-labelledby="settings-about">
        <h2 id="settings-about" className={styles.groupLabel}>
          关于
        </h2>
        <div className={styles.card}>
          <div className={styles.row}>
            <span className={`${styles.icon} ${styles.toneAccent}`} aria-hidden="true">
              <InfoIcon size={18} />
            </span>
            <div className={styles.rowText}>
              <span className={styles.rowTitle}>版本</span>
              <span className={styles.buildTag}>构建 {formatBuildTime(APP_BUILD_TIME)}</span>
            </div>
            <span className={styles.version}>{versionLabel(APP_VERSION)}</span>
          </div>

          <a
            className={styles.linkRow}
            href={RELEASES_URL}
            target="_blank"
            rel="noreferrer noopener"
            aria-label="检查更新"
            aria-describedby="settings-update-hint"
          >
            <span className={`${styles.icon} ${styles.toneSage}`} aria-hidden="true">
              <DownloadIcon size={18} />
            </span>
            <span className={styles.rowText}>
              <span className={styles.rowTitle}>检查更新</span>
              <span id="settings-update-hint" className={styles.rowHint}>
                打开 GitHub 发布页（应用自身不联网）
              </span>
            </span>
            <ChevronRightIcon size={17} className={styles.chevron} />
          </a>

          <a
            className={styles.linkRow}
            href={CHANGELOG_URL}
            target="_blank"
            rel="noreferrer noopener"
            aria-label="更新日志"
            aria-describedby="settings-changelog-hint"
          >
            <span className={`${styles.icon} ${styles.toneAmber}`} aria-hidden="true">
              <BookIcon size={18} />
            </span>
            <span className={styles.rowText}>
              <span className={styles.rowTitle}>更新日志</span>
              <span id="settings-changelog-hint" className={styles.rowHint}>
                看每个版本改了什么
              </span>
            </span>
            <ChevronRightIcon size={17} className={styles.chevron} />
          </a>

          <a
            className={styles.linkRow}
            href={REPO_URL}
            target="_blank"
            rel="noreferrer noopener"
            aria-label="开源地址"
            aria-describedby="settings-repo-hint"
          >
            <span className={`${styles.icon} ${styles.toneNeutral}`} aria-hidden="true">
              <PenIcon size={18} />
            </span>
            <span className={styles.rowText}>
              <span className={styles.rowTitle}>开源地址</span>
              <span id="settings-repo-hint" className={styles.rowHint}>
                github.com/Velestia-star/cuojian
              </span>
            </span>
            <ChevronRightIcon size={17} className={styles.chevron} />
          </a>
        </div>
      </section>

      <div className={styles.footNote}>
        <LockIcon size={14} />
        <p>
          <strong>{APP_NAME}自身不联网</strong>
          ：点「检查更新」只是把 GitHub 发布页交给浏览器打开，应用不会在后台发任何请求。安卓版下载新 APK 覆盖安装即可，本地题库会保留。数据只在本机，无账号、无统计。
        </p>
      </div>
    </div>
  );
}
