import { useEffect } from 'react';
import { useUpdateStore } from '../app/updateStore';
import {
  APP_VERSION,
  CHANGELOG_URL,
  RELEASES_URL,
  formatBuildTime,
  versionLabel,
} from '../features/about/appInfo';
import { ReleaseNotes } from '../features/update/ReleaseNotes';
import { isNewerVersion } from '../features/update/update';
import { SettingsHeader } from './SettingsPage';
import sharedStyles from './SettingsPage.module.css';
import styles from './SettingsUpdatePage.module.css';

function checkedAtLabel(value: number | null): string {
  if (value === null) return '还没有检查过';
  return formatBuildTime(new Date(value).toISOString());
}

/**
 * 更新详情页：从启动弹窗的「更新」或关于页的「检查更新」进入。
 * 只展示 GitHub 上最新版本的说明与下载入口；不下载、不安装、不自动升级。
 */
export function SettingsUpdatePage() {
  const release = useUpdateStore((s) => s.release);
  const checking = useUpdateStore((s) => s.checking);
  const status = useUpdateStore((s) => s.status);
  const lastCheckedAt = useUpdateStore((s) => s.lastCheckedAt);
  const checkNow = useUpdateStore((s) => s.checkNow);

  useEffect(() => {
    if (useUpdateStore.getState().release) return;
    void useUpdateStore.getState().checkNow({ manual: true });
  }, []);

  const updateAvailable = release ? isNewerVersion(APP_VERSION, release.tagName) : false;
  const onRetry = (): void => {
    void checkNow({ manual: true });
  };

  let content = null;
  if (release && updateAvailable) {
    const published =
      release.publishedAt.trim() === '' ? '未知' : formatBuildTime(release.publishedAt);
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
          <a
            className={`btn btnPrimary ${styles.action}`}
            href={release.releaseUrl}
            target="_blank"
            rel="noreferrer noopener"
          >
            前往 GitHub 下载
          </a>
          <a
            className={`btn ${styles.action}`}
            href={CHANGELOG_URL}
            target="_blank"
            rel="noreferrer noopener"
          >
            完整更新日志
          </a>
        </div>
        <p className={styles.tip}>
          错笺不会自动下载或安装更新；请在发布页选择对应平台的安装包（Windows Setup / Android
          APK）。下载新 APK 覆盖安装即可，本地题库会保留。
        </p>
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
