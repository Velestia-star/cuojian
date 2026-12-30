/**
 * 「设置 → 关于」用到的静态信息。
 *
 * 版本号与构建时间都在构建期注入（见 vite.config.ts），所以页面里不会出现
 * 「硬编码 0.1.0」这种一升级就忘改的字符串。
 *
 * 这里的链接只是给用户点开用的；更新检查的网络请求单独放在 features/update，
 * 只在检查更新 / 自动检查时向 GitHub 查询 Release（R14，2026-12-30 起）。
 */
export const APP_NAME = '错笺';
export const APP_SUBTITLE = '本地优先的错题本';
export const APP_VERSION = __APP_VERSION__;
export const APP_BUILD_TIME = __APP_BUILD_TIME__;

export const REPO_URL = 'https://github.com/Velestia-star/cuojian';
export const RELEASES_URL = `${REPO_URL}/releases/latest`;
export const CHANGELOG_URL = `${REPO_URL}/blob/main/CHANGELOG.md`;

/** 作者个人主页：GitHub 用仓库 owner；B 站按 UID 固定，避免同名 / 改名后指错人。 */
export const AUTHOR_GITHUB_URL = 'https://github.com/Velestia-star';
export const AUTHOR_BILIBILI_URL = 'https://space.bilibili.com/494890811';

/** `0.4.0` → `v0.4.0`；已经带 v 的不重复加，空值给个不骗人的占位。 */
export function versionLabel(version: string): string {
  const trimmed = version.trim();
  if (trimmed === '') return 'v?';
  return trimmed.startsWith('v') ? trimmed : `v${trimmed}`;
}

/** ISO 字符串 → 本地时区的 `YYYY-MM-DD HH:mm`；解析失败返回「未知」，不让设置页显示 NaN。 */
export function formatBuildTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '未知';
  const pad2 = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(
    date.getHours(),
  )}:${pad2(date.getMinutes())}`;
}
