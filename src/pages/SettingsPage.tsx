import { useRef, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAppStore } from '../app/useAppStore';
import { useTheme, type ThemePreference } from '../app/useTheme';
import { useUiMode, type UiMode } from '../app/uiMode';
import { parseTransferPackage } from '../db/transferTypes';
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
import { JSON_MIME, downloadText } from '../features/backup/download';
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

function SettingsHeader({ title, backTo }: { title: string; backTo: '/' | '/settings' }) {
  const backLabel = backTo === '/' ? '返回题库' : '返回设置';
  return (
    <header className={styles.head}>
      <Link to={backTo} className={styles.back} aria-label={backLabel} title={backLabel}>
        <ArrowLeftIcon size={20} />
      </Link>
      <h1 className={styles.title}>{title}</h1>
      <span className={styles.headSpacer} aria-hidden="true" />
    </header>
  );
}

function themeLabel(preference: ThemePreference): string {
  return preference === 'light' ? '浅色' : preference === 'dark' ? '深色' : '跟随系统';
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * 设置首页只做导航：外观 / 数据 / 关于各是一行独立入口，右侧显示当前摘要和箭头，
 * 点进去才是对应子页；版式参考移动端分组设置列表。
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
          aria-describedby="settings-appearance-summary"
        >
          <span className={`${styles.icon} ${styles.toneAccent}`} aria-hidden="true">
            <LayersIcon size={18} />
          </span>
          <span className={styles.entryTitle}>外观</span>
          <span id="settings-appearance-summary" className={styles.entryValue}>
            {lookSummary}
          </span>
          <ChevronRightIcon size={17} className={styles.chevron} />
        </Link>

        <Link
          to="/settings/data"
          className={styles.entryRow}
          aria-label="数据"
          aria-describedby="settings-data-summary"
        >
          <span className={`${styles.icon} ${styles.toneSage}`} aria-hidden="true">
            <BookIcon size={17} />
          </span>
          <span className={styles.entryTitle}>数据</span>
          <span id="settings-data-summary" className={styles.entryValue}>
            {questions.length} 题
          </span>
          <ChevronRightIcon size={17} className={styles.chevron} />
        </Link>

        <Link
          to="/settings/about"
          className={styles.entryRow}
          aria-label="关于"
          aria-describedby="settings-about-summary"
        >
          <span className={`${styles.icon} ${styles.toneAmber}`} aria-hidden="true">
            <InfoIcon size={18} />
          </span>
          <span className={styles.entryTitle}>关于</span>
          <span id="settings-about-summary" className={styles.entryValue}>
            {versionLabel(APP_VERSION)}
          </span>
          <ChevronRightIcon size={17} className={styles.chevron} />
        </Link>
      </nav>

      <div className={styles.footNote}>
        <LockIcon size={14} />
        <p>
          <strong>{APP_NAME}自身不联网</strong>：设置与数据只在本机，无账号、无统计。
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
      </section>
    </div>
  );
}

export function SettingsDataPage() {
  const questions = useAppStore((s) => s.questions);
  const lastBackupAt = useAppStore((s) => s.lastBackupAt);
  const selectedCount = useAppStore((s) => s.selectedQuestionIds.length);
  const exportSelectedTransfer = useAppStore((s) => s.exportSelectedTransfer);
  const importTransferPackage = useAppStore((s) => s.importTransferPackage);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const archived = questions.filter((b) => b.question.archivedAt !== null).length;
  const inPool = questions.length - archived;

  const onExport = async (): Promise<void> => {
    if (selectedCount === 0) {
      window.alert('先在题库列表里勾选题目，再回这里点「导出勾选题」。');
      return;
    }
    setBusy(true);
    try {
      const { filename, json, count } = await exportSelectedTransfer();
      downloadText(filename, json, JSON_MIME);
      window.alert(
        `已导出 ${count} 道题。\n把 ${filename} 发到另一台设备（数据线拷到电脑再传、微信/QQ、U 盘都行），\n在那边打开「设置 → 数据」，点「接收题目包」选这个文件。`,
      );
    } catch (error) {
      window.alert(`导出失败：${messageOf(error)}`);
    } finally {
      setBusy(false);
    }
  };

  const onPickFile = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0];
    // 清空 value：否则再次选同一个文件不会触发 change
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const pkg = parseTransferPackage(await file.text());
      const { added, skipped } = await importTransferPackage(pkg);
      window.alert(
        skipped > 0
          ? `导入完成：新增 ${added} 道题，跳过 ${skipped} 道本机已有的题。`
          : `导入完成：新增 ${added} 道题。`,
      );
    } catch (error) {
      window.alert(`导入失败：${messageOf(error)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.wrap}>
      <SettingsHeader title="数据" backTo="/settings" />

      <section className={styles.card} aria-label="数据与备份">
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
      </section>

      <section className={styles.card} aria-label="学科分类">
        <Link
          to="/subjects"
          className={styles.linkRow}
          aria-label="学科管理"
          aria-describedby="settings-subjects-hint"
        >
          <span className={`${styles.icon} ${styles.toneSage}`} aria-hidden="true">
            <BookIcon size={17} />
          </span>
          <span className={styles.rowText}>
            <span className={styles.rowTitle}>学科管理</span>
            <span id="settings-subjects-hint" className={styles.rowHint}>
              把学科归到父级分类，只改展示不改题目原学科
            </span>
          </span>
          <ChevronRightIcon size={17} className={styles.chevron} />
        </Link>
      </section>

      <section className={styles.card} aria-label="题目互传">
        <button
          type="button"
          className={styles.linkRow}
          disabled={busy}
          onClick={() => void onExport()}
          aria-describedby="settings-export-hint"
        >
          <span className={`${styles.icon} ${styles.toneAccent}`} aria-hidden="true">
            <DownloadIcon size={18} />
          </span>
          <span className={styles.rowText}>
            <span className={styles.rowTitle}>
              {selectedCount > 0 ? `导出勾选题（${selectedCount}）` : '导出勾选题'}
            </span>
            <span id="settings-export-hint" className={styles.rowHint}>
              {selectedCount > 0
                ? '打包成 JSON 文件，传给另一台设备'
                : '先在题库列表勾选题目，再回来导出'}
            </span>
          </span>
        </button>
        <button
          type="button"
          className={styles.linkRow}
          disabled={busy}
          onClick={() => fileRef.current?.click()}
          aria-describedby="settings-import-hint"
        >
          <span className={`${styles.icon} ${styles.toneSage}`} aria-hidden="true">
            <UploadIcon size={18} />
          </span>
          <span className={styles.rowText}>
            <span className={styles.rowTitle}>接收题目包</span>
            <span id="settings-import-hint" className={styles.rowHint}>
              选文件，按题目 id 去重合并到本机题库
            </span>
          </span>
        </button>
      </section>

      {/*
        文件选择框必须一直挂在 DOM 里，不能放在弹层 / 按钮的条件分支里：
        用户选完文件后 change 事件要能送达，否则表现就是「选完文件没反应」（D22）。
      */}
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className={styles.file}
        onChange={(event) => void onPickFile(event)}
        aria-label="选择题目包文件"
      />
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
