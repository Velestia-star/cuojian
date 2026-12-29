// 更新检查：目前应用唯一允许联网的地方（R14，2026-12-30 起）。
// 这里只做「查 GitHub 最新 Release」与版本比较，不下载、不安装、不上传任何本地数据。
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

/** 校验 GitHub Release 响应；只保留页面需要的字段，不保留 assets / 任意链接。 */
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
