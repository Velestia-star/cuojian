// 更新检查：应用唯一允许联网的地方（R14，2026-12-30 起；D43 起允许下载 Release 里的安装包）。
// 这里做「查 GitHub 最新 Release」与版本比较；下载 / 校验 / 安装交给 Android 原生桥与
// Electron 主进程，前端不直接下载、不上传任何本地数据。
// 存储持久化放在 app/updateStore，组件只读 store 的结果。

import { REPO_URL } from '../about/appInfo';

export const UPDATE_API_URL = `https://api.github.com/repos/Velestia-star/cuojian/releases/latest`;
export const UPDATE_INTERVAL_MS = 24 * 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 12_000;
const MAX_NOTES_LENGTH = 20_000;

export interface UpdateRelease {
  /** GitHub Release 的 tag，例如 v0.4.7 */
  tagName: string;
  /** Release 标题；没填时退回 tagName */
  name: string;
  /** 本次更新说明（GitHub Release body 的 Markdown 原文） */
  notes: string;
  /** ISO 发布时间；可能为空字符串 */
  publishedAt: string;
  /** 发布页地址（由 tagName 拼出，不直接信任接口返回的任意 URL） */
  releaseUrl: string;
  /** Release 里可供应用内更新的安装包；只接受固定命名 + 官方地址构造 */
  assets: UpdateAssets;
}

export interface UpdateAsset {
  name: string;
  size: number;
  /** 小写 hex；来自 GitHub API 的 digest（sha256:<hex>） */
  sha256: string;
  /** 由仓库地址 + tag + 文件名拼出，不信任 API 返回的 browser_download_url */
  url: string;
}

export interface UpdateAssets {
  android: UpdateAsset | null;
  windows: UpdateAsset | null;
}

type VersionParts = [number, number, number];

/** 只认 x.y.z（可带 v 前缀）；预发布 / 脏 tag 返回 null，宁可不提示也不乱提示。 */
export function parseVersion(value: string): VersionParts | null {
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/i.exec(value.trim());
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/** latest 是否比 current 新。任一版本无法解析都返回 false。 */
export function isNewerVersion(current: string, latest: string): boolean {
  const a = parseVersion(current);
  const b = parseVersion(latest);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return b[i] > a[i];
  }
  return false;
}

/**
 * 启动时是否该自动检查：
 * - 关闭自动检查 → 永不自动检查；
 * - 从没检查过 / 时间坏掉 / 系统时钟被调早（记录在未来）→ 该检查；
 * - 距离上次检查满 24 小时 → 该检查。
 */
export function shouldAutoCheckUpdate(input: {
  autoCheck: boolean;
  now: number;
  lastCheckedAt: number | null;
  intervalMs?: number;
}): boolean {
  if (!input.autoCheck) return false;
  const interval = input.intervalMs ?? UPDATE_INTERVAL_MS;
  const last = input.lastCheckedAt;
  if (last === null || !Number.isFinite(last) || last > input.now) return true;
  return input.now - last >= interval;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function releaseUrlOf(tagName: string): string {
  return `${REPO_URL}/releases/tag/${encodeURIComponent(tagName)}`;
}

function downloadUrlOf(tagName: string, fileName: string): string {
  return `${REPO_URL}/releases/download/${encodeURIComponent(tagName)}/${encodeURIComponent(fileName)}`;
}

function sha256OfDigest(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const match = /^sha256:([0-9a-f]{64})$/i.exec(value.trim());
  return match ? match[1].toLowerCase() : null;
}

/**
 * 只认本站发版脚本生成的固定文件名，并且必须有 digest。
 * 没有可校验的安装包时返回 null，更新页会退回「打开发布页」。
 */
export function parseUpdateAssets(raw: unknown, tagName: string): UpdateAssets {
  const assets: UpdateAssets = { android: null, windows: null };
  if (!Array.isArray(raw)) return assets;
  const version = tagName.replace(/^v/i, '');
  const expected = {
    android: `cuojian-${version}.apk`,
    windows: `CuoJian-${version}-Setup.exe`,
  };
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const name = typeof item.name === 'string' ? item.name : '';
    const kind =
      name === expected.android ? 'android' : name === expected.windows ? 'windows' : null;
    if (!kind || assets[kind]) continue;
    const sha256 = sha256OfDigest(item.digest);
    const size =
      typeof item.size === 'number' && Number.isFinite(item.size) && item.size > 0
        ? Math.round(item.size)
        : 0;
    if (!sha256 || size === 0) continue;
    assets[kind] = { name, size, sha256, url: downloadUrlOf(tagName, name) };
  }
  return assets;
}

/** 校验 GitHub Release 响应；只保留页面需要的字段与固定命名的安装包摘要。 */
export function parseReleasePayload(raw: unknown): UpdateRelease {
  if (!isRecord(raw)) throw new Error('更新信息格式不正确');
  const tagName = typeof raw.tag_name === 'string' ? raw.tag_name.trim() : '';
  if (!parseVersion(tagName)) throw new Error('更新信息里没有可识别的版本号');
  const name =
    typeof raw.name === 'string' && raw.name.trim() !== '' ? raw.name.trim() : tagName;
  const notes =
    typeof raw.body === 'string' ? raw.body.slice(0, MAX_NOTES_LENGTH).trim() : '';
  const publishedAt = typeof raw.published_at === 'string' ? raw.published_at : '';
  return {
    tagName,
    name,
    notes,
    publishedAt,
    releaseUrl: releaseUrlOf(tagName),
    assets: parseUpdateAssets(raw.assets, tagName),
  };
}

/**
 * 查询 GitHub 最新 Release。
 * 只发一个 GET；不带 credentials / 本地数据，referrer 也不外泄。
 * 超时用 AbortController 中止，避免网络挂住时按钮永远停在「正在检查」。
 */
export async function fetchLatestRelease(
  fetchImpl: typeof fetch = globalThis.fetch,
): Promise<UpdateRelease> {
  if (typeof fetchImpl !== 'function') throw new Error('当前环境不支持检查更新');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetchImpl(UPDATE_API_URL, {
      method: 'GET',
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`GitHub 返回 ${response.status}`);
    return parseReleasePayload(await response.json());
  } finally {
    clearTimeout(timeout);
  }
}
