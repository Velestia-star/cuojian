import { useCallback, useRef, useState, type ChangeEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PALETTE_OPTIONS, usePalette } from '../app/palette';
import { FONT_SIZE_OPTIONS, useFontSize } from '../app/fontSize';
import { useAppStore } from '../app/useAppStore';
import { useTheme, type ThemePreference } from '../app/useTheme';
import { useUpdateStore } from '../app/updateStore';
import { parseTransferPackage } from '../db/transferTypes';
import {
  ArchiveIcon,
  ArrowLeftIcon,
  BookIcon,
  CheckIcon,
  ChevronRightIcon,
  DownloadIcon,
  ExternalLinkIcon,
  InfoIcon,
  LayersIcon,
  LockIcon,
  RestoreIcon,
  ShieldIcon,
  SparkIcon,
  TextSizeIcon,
  UploadIcon,
} from '../components/Icons';
import { Snackbar } from '../components/Snackbar';
import {
  APP_BUILD_TIME,
  APP_NAME,
  APP_VERSION,
  AUTHOR_BILIBILI_URL,
  AUTHOR_GITHUB_URL,
  REPO_URL,
  formatBuildTime,
  versionLabel,
} from '../features/about/appInfo';
import { formatDateTime } from '../features/backup/backup';
import { JSON_MIME, downloadText } from '../features/backup/download';
import styles from './SettingsPage.module.css';

const THEME_OPTIONS: { value: ThemePreference; label: string; hint: string }[] = [
  { value: 'light', label: '浅色', hint: '始终用亮色' },
  { value: 'dark', label: '深色', hint: '始终用暗色' },
  { value: 'auto', label: '跟随系统', hint: '随设备深浅色切换' },
];

export function SettingsHeader({
  title,
  backTo,
}: {
  title: string;
  backTo: '/' | '/settings' | '/settings/about';
}) {
  const backLabel =
    backTo === '/' ? '返回题库' : backTo === '/settings/about' ? '返回关于' : '返回设置';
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
 * 设置首页（D46）：分「外观 / 功能 / 帮助与关于」三组卡片。
 * 外观组放入口与字号；功能组放数据、题目互传与学科管理；
 * 帮助与关于组放使用指南与关于。其余设置控件在各自子页。
 */
export function SettingsPage() {
  const questions = useAppStore((s) => s.questions);
  const selectedCount = useAppStore((s) => s.selectedQuestionIds.length);
  const exportSelectedTransfer = useAppStore((s) => s.exportSelectedTransfer);
  const importTransferPackage = useAppStore((s) => s.importTransferPackage);
  const { preference } = useTheme();
  const { label: paletteLabel } = usePalette();
  const { fontSize, setFontSize } = useFontSize();
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const lookSummary = `${paletteLabel} · ${themeLabel(preference)}`;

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
        `已导出 ${count} 道题。\n把 ${filename} 发到另一台设备（数据线拷到电脑再传、微信/QQ、U 盘都行），\n在那边打开「设置」，点「接收题目包」选这个文件。`,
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
      <SettingsHeader title="设置" backTo="/" />

      <section className={styles.group} aria-labelledby="settings-group-appearance">
        <h2 id="settings-group-appearance" className={styles.sectionTitle}>
          外观
        </h2>
        <div className={styles.card}>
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

          <div className={styles.row}>
            <span className={`${styles.icon} ${styles.toneAccent}`} aria-hidden="true">
              <TextSizeIcon size={18} />
            </span>
            <span className={styles.rowText}>
              <span id="settings-fontsize-title" className={styles.rowTitle}>
                字号
              </span>
              <span id="settings-fontsize-hint" className={styles.rowHint}>
                调整全应用文字大小
              </span>
            </span>
            <div
              className={styles.fontSizeControl}
              role="group"
              aria-labelledby="settings-fontsize-title"
              aria-describedby="settings-fontsize-hint"
            >
              {FONT_SIZE_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={styles.fontSizeOption}
                  aria-pressed={fontSize === option.id}
                  onClick={() => setFontSize(option.id)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className={styles.group} aria-labelledby="settings-group-features">
        <h2 id="settings-group-features" className={styles.sectionTitle}>
          功能
        </h2>
        <div className={styles.card}>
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
        </div>
      </section>

      <section className={styles.group} aria-labelledby="settings-group-help">
        <h2 id="settings-group-help" className={styles.sectionTitle}>
          帮助与关于
        </h2>
        <div className={styles.card}>
          <Link
            to="/settings/guide"
            className={styles.linkRow}
            aria-label="使用指南"
            aria-describedby="settings-guide-hint"
          >
            <span className={`${styles.icon} ${styles.toneSage}`} aria-hidden="true">
              <BookIcon size={17} />
            </span>
            <span className={styles.rowText}>
              <span className={styles.rowTitle}>使用指南</span>
              <span id="settings-guide-hint" className={styles.rowHint}>
                录入、练习、备份与更新说明
              </span>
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
        </div>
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

      <div className={styles.footNote}>
        <LockIcon size={14} />
        <p>
          <strong>{APP_NAME}的数据只在本机</strong>：除检查更新与应用内更新外不联网，无账号、无统计。
        </p>
      </div>
    </div>
  );
}

export function SettingsAppearancePage() {
  const { preference, setPreference } = useTheme();
  const { palette, setPalette } = usePalette();

  return (
    <div className={styles.wrap}>
      <SettingsHeader title="外观" backTo="/settings" />

      <section className={styles.appearanceSection} aria-labelledby="appearance-tone-title">
        <h2 id="appearance-tone-title" className={styles.sectionTitle}>
          明暗
        </h2>
        <div className={`${styles.card} ${styles.toneCard}`} role="group" aria-label="明暗">
          {THEME_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`${styles.toneOption} ${preference === option.value ? styles.toneOptionOn : ''}`}
              aria-pressed={preference === option.value}
              title={option.hint}
              onClick={() => setPreference(option.value)}
            >
              <span className={styles.tonePreview} data-tone={option.value} aria-hidden="true">
                <span className={styles.tonePreviewBar} />
                <span className={styles.tonePreviewLine} />
                <span className={styles.tonePreviewLineShort} />
                <span className={styles.tonePreviewDot} />
              </span>
              <span className={styles.toneLabel}>{option.label}</span>
            </button>
          ))}
        </div>
      </section>

      <section className={styles.appearanceSection} aria-labelledby="appearance-palette-title">
        <h2 id="appearance-palette-title" className={styles.sectionTitle}>
          配色
        </h2>
        <div className={`${styles.card} ${styles.paletteCard}`} role="group" aria-label="配色">
          {PALETTE_OPTIONS.map((option) => {
            const selected = palette === option.id;
            return (
              <button
                key={option.id}
                type="button"
                className={styles.paletteOption}
                aria-pressed={selected}
                aria-label={option.label}
                title={option.label}
                onClick={() => setPalette(option.id)}
              >
                <span
                  className={styles.paletteSwatch}
                  style={{ background: option.swatch }}
                  aria-hidden="true"
                >
                  {selected ? <CheckIcon size={15} /> : null}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className={styles.appearanceSection} aria-labelledby="appearance-style-title">
        <h2 id="appearance-style-title" className={styles.sectionTitle}>
          界面风格
        </h2>
        <div className={styles.card}>
          <div className={styles.styleRow}>
            <span className={styles.styleThumb} aria-hidden="true">
              <span className={styles.styleThumbLine} />
              <span className={styles.styleThumbLineShort} />
              <span className={styles.styleThumbDot} />
            </span>
            <span className={styles.rowText}>
              <span className={styles.rowTitle}>纸笺</span>
              <span className={styles.rowHint}>
                暖纸、墨色与玻璃质感；所有页面共用同一套版式
              </span>
            </span>
            <CheckIcon size={18} className={styles.styleCheck} />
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

    </div>
  );
}

export function SettingsAboutPage() {
  const navigate = useNavigate();
  const release = useUpdateStore((s) => s.release);
  const checking = useUpdateStore((s) => s.checking);
  const status = useUpdateStore((s) => s.status);
  const autoCheck = useUpdateStore((s) => s.autoCheck);
  const setAutoCheck = useUpdateStore((s) => s.setAutoCheck);
  const checkNow = useUpdateStore((s) => s.checkNow);
  const [notice, setNotice] = useState<{ id: number; message: string } | null>(null);
  const noticeSeq = useRef(0);
  const dismissNotice = useCallback(() => setNotice(null), []);

  const showNotice = (message: string): void => {
    noticeSeq.current += 1;
    setNotice({ id: noticeSeq.current, message });
  };

  let checkHint = '从 GitHub 查询最新版本';
  if (checking) {
    checkHint = '正在检查更新…';
  } else if (status === 'available' && release) {
    checkHint = `发现新版本 ${versionLabel(release.tagName)}，点击查看更新`;
  } else if (status === 'up-to-date') {
    checkHint = `已是最新版本 ${versionLabel(APP_VERSION)}`;
  } else if (status === 'error') {
    checkHint = '检查失败，请检查网络后重试';
  }

  const onCheck = async (): Promise<void> => {
    if (status === 'available' && release) {
      navigate('/settings/update');
      return;
    }
    const result = await checkNow({ manual: true });
    if (result.status === 'available') {
      navigate('/settings/update');
      return;
    }
    // D44：手动检查的结果同时用底部 Snackbar 提示；新版本仍直接进入更新页
    if (result.status === 'up-to-date') {
      showNotice('已是最新版本');
    } else if (result.status === 'error') {
      showNotice('检查更新失败，请检查网络后重试');
    }
  };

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

        <button
          type="button"
          className={styles.linkRow}
          disabled={checking}
          onClick={() => void onCheck()}
          aria-label="检查更新"
          aria-describedby="settings-update-hint"
        >
          <span className={`${styles.icon} ${styles.toneSage}`} aria-hidden="true">
            <DownloadIcon size={18} />
          </span>
          <span className={styles.rowText}>
            <span className={styles.rowTitle}>检查更新</span>
            <span id="settings-update-hint" className={styles.rowHint}>
              {checkHint}
            </span>
          </span>
          <ChevronRightIcon size={17} className={styles.chevron} />
        </button>

        <div className={styles.row}>
          <span className={`${styles.icon} ${styles.toneAccent}`} aria-hidden="true">
            <RestoreIcon size={18} />
          </span>
          <div className={styles.rowText}>
            <span id="settings-auto-update-title" className={styles.rowTitle}>
              自动检查更新
            </span>
            <span id="settings-auto-update-hint" className={styles.rowHint}>
              每天检查一次
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoCheck}
            aria-labelledby="settings-auto-update-title"
            aria-describedby="settings-auto-update-hint"
            className={`${styles.switch} ${autoCheck ? styles.switchOn : ''}`}
            onClick={() => setAutoCheck(!autoCheck)}
          >
            <span className={styles.switchTrack} aria-hidden="true">
              <span className={styles.switchThumb} />
            </span>
          </button>
        </div>

        <a
          className={styles.linkRow}
          href={REPO_URL}
          target="_blank"
          rel="noreferrer noopener"
          aria-label="给错笺点个 star"
          aria-describedby="settings-star-hint"
        >
          <span className={`${styles.icon} ${styles.toneAmber}`} aria-hidden="true">
            <SparkIcon size={18} />
          </span>
          <span className={styles.rowText}>
            <span className={styles.rowTitle}>给错笺点个 star</span>
            <span id="settings-star-hint" className={styles.rowHint}>
              去 GitHub 点亮 Star，支持这个小项目
            </span>
          </span>
          <ChevronRightIcon size={17} className={styles.chevron} />
        </a>

        <Link
          to="/settings/licenses"
          className={styles.linkRow}
          aria-label="开源许可"
          aria-describedby="settings-license-hint"
        >
          <span className={`${styles.icon} ${styles.toneNeutral}`} aria-hidden="true">
            <BookIcon size={18} />
          </span>
          <span className={styles.rowText}>
            <span className={styles.rowTitle}>开源许可</span>
            <span id="settings-license-hint" className={styles.rowHint}>
              查看使用的开源组件与许可证
            </span>
          </span>
          <ChevronRightIcon size={17} className={styles.chevron} />
        </Link>
      </section>

      <section className={styles.group} aria-labelledby="settings-author-title">
        <h2 id="settings-author-title" className={styles.sectionTitle}>
          错笺作者
        </h2>
        <div className={styles.card}>
          <a
            className={styles.linkRow}
            href={AUTHOR_GITHUB_URL}
            target="_blank"
            rel="noreferrer noopener"
            aria-label="GitHub 主页"
            aria-describedby="settings-author-github"
          >
            <span className={styles.rowText}>
              <span className={styles.rowTitle}>GitHub 主页</span>
              <span id="settings-author-github" className={styles.rowHint}>
                @Velestia-star
              </span>
            </span>
            <ExternalLinkIcon size={17} className={styles.chevron} />
          </a>
          <a
            className={styles.linkRow}
            href={AUTHOR_BILIBILI_URL}
            target="_blank"
            rel="noreferrer noopener"
            aria-label="B站主页"
            aria-describedby="settings-author-bilibili"
          >
            <span className={styles.rowText}>
              <span className={styles.rowTitle}>B站主页</span>
              <span id="settings-author-bilibili" className={styles.rowHint}>
                beckam-
              </span>
            </span>
            <ExternalLinkIcon size={17} className={styles.chevron} />
          </a>
        </div>
      </section>

      <div className={styles.footNote}>
        <LockIcon size={14} />
        <p>
          <strong>数据只在本机</strong>
          ：仅在「检查更新」「自动检查更新」或你确认更新时访问 GitHub（查询版本 / 下载安装包）；不登录、不上传题库、无统计。Android / Windows 可在更新页下载并安装，本地题库会保留。
        </p>
      </div>

      {notice ? (
        <Snackbar key={notice.id} message={notice.message} onDismiss={dismissNotice} />
      ) : null}
    </div>
  );
}
