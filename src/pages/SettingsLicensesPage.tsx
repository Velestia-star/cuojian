import { BookIcon, InfoIcon } from '../components/Icons';
import {
  APP_LICENSE_ENTRY,
  APP_LICENSE_URL,
  LICENSE_GROUPS,
} from '../features/about/licenses';
import { SettingsHeader } from './SettingsPage';
import sharedStyles from './SettingsPage.module.css';
import styles from './SettingsLicensesPage.module.css';

export function SettingsLicensesPage() {
  return (
    <div className={sharedStyles.wrap}>
      <SettingsHeader title="开源许可" backTo="/settings/about" />

      <section className={sharedStyles.card} aria-label="本应用许可证">
        <div className={sharedStyles.row}>
          <span className={`${sharedStyles.icon} ${sharedStyles.toneAccent}`} aria-hidden="true">
            <InfoIcon size={18} />
          </span>
          <div className={sharedStyles.rowText}>
            <span className={sharedStyles.rowTitle}>{APP_LICENSE_ENTRY.name}</span>
            <span className={sharedStyles.rowHint}>{APP_LICENSE_ENTRY.note}</span>
          </div>
          <span className={styles.licenseTag}>{APP_LICENSE_ENTRY.license}</span>
          <a
            className={styles.licenseLink}
            href={APP_LICENSE_URL}
            target="_blank"
            rel="noreferrer noopener"
            aria-label="查看错笺的 MIT 许可证"
          >
            查看
          </a>
        </div>
      </section>

      {LICENSE_GROUPS.map((group) => (
        <section key={group.title} aria-label={group.title} className={styles.group}>
          <h2 className={styles.groupTitle}>{group.title}</h2>
          <div className={sharedStyles.card}>
            {group.entries.map((entry) => (
              <div key={entry.name} className={sharedStyles.row}>
                <span
                  className={`${sharedStyles.icon} ${sharedStyles.toneNeutral}`}
                  aria-hidden="true"
                >
                  <BookIcon size={17} />
                </span>
                <div className={sharedStyles.rowText}>
                  <span className={sharedStyles.rowTitle}>{entry.name}</span>
                  <span className={sharedStyles.rowHint}>{entry.note}</span>
                </div>
                <span className={styles.licenseTag}>{entry.license}</span>
              </div>
            ))}
          </div>
        </section>
      ))}

      <div className={sharedStyles.footNote}>
        <InfoIcon size={14} />
        <p>
          错笺以 MIT 许可证发布；第三方组件版权归各自作者所有，完整许可证文本见各项目的代码仓库。
        </p>
      </div>
    </div>
  );
}
