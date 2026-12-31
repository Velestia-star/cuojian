import { useEffect, useState } from 'react';
import { useUpdateStore } from '../app/updateStore';
import {
  APP_VERSION,
  CHANGELOG_URL,
  RELEASES_URL,
  formatBuildTime,
  versionLabel,
} from '../features/about/appInfo';
import { ReleaseNotes } from '../features/update/ReleaseNotes';
import { detectUpdatePlatform } from '../features/update/nativeUpdate';
import { isNewerVersion } from '../features/update/update';
import { useNativeUpdate } from '../features/update/useNativeUpdate';
import { SettingsHeader } from './SettingsPage';
import sharedStyles from './SettingsPage.module.css';
import styles from './SettingsUpdatePage.module.css';

function checkedAtLabel(value: number | null): string {
  if (value === null) return '还没有检查过';
  return formatBuildTime(new Date(value).toISOString());
}

function megabytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function percentOf(downloaded: number, total: number): number {
  if (!Number.isFinite(total) || total <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((downloaded / total) * 100)));
}

/**
 * 更新详情页：展示版本说明；Android / Windows 走应用内下载 + 校验 + 安装，
 * 浏览器里退回 GitHub 发布页。下载与安装由原生 / 主进程完成，前端只读状态。
 */
export function SettingsUpdatePage() {
  const release = useUpdateStore((s) => s.release);
  const checking = useUpdateStore((s) => s.checking);
  const status = useUpdateStore((s) => s.status);
  const lastCheckedAt = useUpdateStore((s) => s.lastCheckedAt);
  const checkNow = useUpdateStore((s) => s.checkNow);
  const [platform] = useState(() => detectUpdatePlatform());

  useEffect(() => {
    if (useUpdateStore.getState().release) return;
    void useUpdateStore.getState().checkNow({ manual: true });
  }, []);

  const updateAvailable = release ? isNewerVersion(APP_VERSION, release.tagName) : false;
  const asset = updateAvailable && release
    ? platform === 'android'
      ? release.assets.android
      : platform === 'windows'
        ? release.assets.windows
        : null
    : null;
  const version = release ? release.tagName.replace(/^v/i, '') : '';
  const updater = useNativeUpdate(platform, asset, version);
  const view = updater.view;
  const canInstall = platform !== 'web' && asset !== null;

  const onRetry = (): void => {
    void checkNow({ manual: true });
  };

  let content = null;
  if (release && updateAvailable) {
    const published =
      release.publishedAt.trim() === '' ? '未知' : formatBuildTime(release.publishedAt);
    const percent = percentOf(view.downloaded, view.total || asset?.size || 0);

    let primaryAction = null;
    if (canInstall) {
      let label = '下载更新';
      let onClick = updater.start;
      let disabled = false;
      if (view.phase === 'downloading') {
        label = '正在下载…';
        disabled = true;
      } else if (view.phase === 'verifying') {
        label = '正在校验…';
        disabled = true;
      } else if (view.phase === 'needs-permission') {
        label = '去允许安装';
        onClick = updater.openPermissionSettings;
      } else if (view.phase === 'ready') {
        label = platform === 'windows' ? '退出并安装更新' : '打开安装界面';
        onClick = updater.install;
      } else if (view.phase === 'installing') {
        label = '正在安装…';
        disabled = true;
      } else if (view.phase === 'error') {
        label = '重试下载';
        onClick = updater.start;
      }
      primaryAction = (
        <button
          type="button"
          className={`btn btnPrimary ${styles.action}`}
          onClick={onClick}
          disabled={disabled}
        >
          {label}
        </button>
      );
    } else {
      primaryAction = (
        <a
          className={`btn btnPrimary ${styles.action}`}
          href={release.releaseUrl}
          target="_blank"
          rel="noreferrer noopener"
        >
          前往 GitHub 下载
        </a>
      );
    }

    content = (
      <section className={styles.card} aria-label="更新详情">
        <div className={styles.hero}>
          <span className="eyebrow">Update Available</span>
          <h2 className={styles.releaseTitle}>{release.name}</h2>
          <div className={styles.meta}>
            <span className={styles.badge}>新版本 {versionLabel(release.tagName)}</span>
            <span>当前版本 {versionLabel(APP_VERSION)}</span>
            <span>发布于 {published}</span>
          </div>
        </div>

        <div className={styles.notes}>
          <h3 className={styles.notesTitle}>本次更新</h3>
          {release.notes ? (
            <ReleaseNotes text={release.notes} className={styles.releaseNotes} />
          ) : (
            <p className={styles.empty}>
              这个版本没有填写更新说明，可以到 GitHub 发布页查看。
            </p>
          )}
        </div>

        <div className={styles.actions}>
          {primaryAction}
          <a
            className={`btn ${styles.action}`}
            href={CHANGELOG_URL}
            target="_blank"
            rel="noreferrer noopener"
          >
            完整更新日志
          </a>
        </div>

        {canInstall ? (
          <div className={styles.installPanel} aria-live="polite">
            {view.phase === 'needs-permission' ? (
              <>
                <p className={styles.installText}>
                  需要允许错笺安装应用。点击「去允许安装」打开系统设置，授权后返回此页会自动继续安装。
                </p>
                <button type="button" className={`btn ${styles.smallBtn}`} onClick={updater.install}>
                  已授权，继续安装
                </button>
              </>
            ) : null}
            {view.phase === 'downloading' || view.phase === 'verifying' ? (
              <>
                <div className={styles.progressHead}>
                  <span>{view.phase === 'downloading' ? '正在下载更新…' : '正在校验安装包…'}</span>
                  <span>{percent}%</span>
                </div>
                <div
                  className={styles.progressTrack}
                  role="progressbar"
                  aria-label="更新下载进度"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percent}
                >
                  <span className={styles.progressFill} style={{ width: `${percent}%` }} />
                </div>
                <p className={styles.progressMeta}>
                  {megabytes(view.downloaded)} / {megabytes(view.total || asset.size)}
                </p>
                {view.phase === 'downloading' ? (
                  <button type="button" className={`btn ${styles.smallBtn}`} onClick={updater.cancel}>
                    取消下载
                  </button>
                ) : null}
              </>
            ) : null}
            {view.phase === 'ready' ? (
              <p className={styles.installText}>
                {platform === 'windows'
                  ? '更新已下载并通过校验。点击「退出并安装更新」后会关闭错笺并运行安装程序，完成后自动重新打开；本地题库不受影响。'
                  : '安装包已下载并通过校验，正在打开系统安装界面。如果没有弹出，请点击「打开安装界面」；确认安装后错笺会重启，本地题库不受影响。'}
              </p>
            ) : null}
            {view.phase === 'installing' ? (
              <p className={styles.installText}>
                正在关闭错笺并安装更新，完成后会自动重新打开…
              </p>
            ) : null}
            {view.phase === 'error' ? (
              <p className={styles.installError} role="alert">
                {view.error || '更新下载失败，请检查网络后重试。'}
              </p>
            ) : null}
            <p className={styles.tip}>
              安装包由 GitHub 发布页提供，下载时会优先使用镜像加速（gh-proxy.com），失败自动回退 GitHub；下载后会校验安装包完整性，不会上传题库或任何本地数据。
              <a href={release.releaseUrl} target="_blank" rel="noreferrer noopener">
                打开发布页
              </a>
            </p>
          </div>
        ) : (
          <p className={styles.tip}>
            {platform === 'web'
              ? '网页版无法直接安装应用更新；手机请使用 Android 版、Windows 请使用桌面版，在应用内下载并安装。'
              : '这个版本没有提供可校验的安装包，请到发布页下载对应平台的安装包；下载新 APK 或 Setup 覆盖安装即可，本地题库会保留。'}
          </p>
        )}
      </section>
    );
  } else if (!checking && status === 'error') {
    content = (
      <section className={`${styles.card} ${styles.stateCard}`} aria-label="更新详情">
        <span className="eyebrow">Update Check Failed</span>
        <h2 className={styles.stateTitle}>检查更新失败</h2>
        <p className={styles.stateText} role="alert">
          没有获取到最新版本信息，请检查网络后重试。
        </p>
        <div className={styles.actions}>
          <button type="button" className="btn btnPrimary" onClick={onRetry}>
            重新检查
          </button>
          <a
            className="btn"
            href={RELEASES_URL}
            target="_blank"
            rel="noreferrer noopener"
          >
            打开 GitHub 发布页
          </a>
        </div>
      </section>
    );
  } else if (!checking && release) {
    content = (
      <section className={`${styles.card} ${styles.stateCard}`} aria-label="更新详情">
        <span className="eyebrow">Up to Date</span>
        <h2 className={styles.stateTitle}>已是最新版本</h2>
        <p className={styles.stateText}>
          当前版本 {versionLabel(APP_VERSION)}。上次检查：{checkedAtLabel(lastCheckedAt)}。
        </p>
        <div className={styles.actions}>
          <button type="button" className="btn" onClick={onRetry}>
            重新检查
          </button>
        </div>
      </section>
    );
  } else {
    content = (
      <section
        className={`${styles.card} ${styles.stateCard}`}
        aria-label="更新详情"
        aria-busy="true"
      >
        <span className="eyebrow">Checking</span>
        <h2 className={styles.stateTitle}>正在获取更新详情…</h2>
        <p className={styles.stateText}>正在向 GitHub 查询最新版本，请稍候。</p>
      </section>
    );
  }

  return (
    <div className={sharedStyles.wrap}>
      <SettingsHeader title="更新" backTo="/settings/about" />
      {content}
    </div>
  );
}
