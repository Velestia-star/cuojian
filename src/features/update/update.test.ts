import { describe, expect, it, vi } from 'vitest';
import {
  UPDATE_API_URL,
  UPDATE_INTERVAL_MS,
  fetchLatestRelease,
  isNewerVersion,
  parseReleasePayload,
  parseVersion,
  shouldAutoCheckUpdate,
} from './update';

const PAYLOAD = {
  tag_name: 'v0.4.7',
  name: '错笺 v0.4.7',
  body: '- 新增自动检查更新\n- 修复一个问题',
  published_at: '2026-12-30T00:00:00Z',
  assets: [{ name: 'irrelevant.zip', browser_download_url: 'https://evil.example/x.zip' }],
};

describe('版本号比较', () => {
  it('只接受 x.y.z（可带 v 前缀），不把预发布或脏 tag 当版本', () => {
    expect(parseVersion('v0.4.7')).toEqual([0, 4, 7]);
    expect(parseVersion(' 0.4.7 ')).toEqual([0, 4, 7]);
    expect(parseVersion('v1.2')).toBeNull();
    expect(parseVersion('v0.4.7-beta.1')).toBeNull();
    expect(parseVersion('latest')).toBeNull();
    expect(parseVersion('')).toBeNull();
  });

  it('逐段按数字比较，不按字符串比较', () => {
    expect(isNewerVersion('0.4.6', 'v0.4.7')).toBe(true);
    expect(isNewerVersion('0.4.6', 'v0.4.10')).toBe(true);
    expect(isNewerVersion('0.4.10', 'v0.4.9')).toBe(false);
    expect(isNewerVersion('0.4.6', 'v0.4.6')).toBe(false);
    expect(isNewerVersion('0.5.0', 'v0.4.9')).toBe(false);
  });

  it('任一版本无法解析都不提示更新', () => {
    expect(isNewerVersion('0.4.6', 'bad')).toBe(false);
    expect(isNewerVersion('dev', 'v0.4.7')).toBe(false);
  });
});

describe('每日自动检查节流', () => {
  const now = 1_700_000_000_000;

  it('关闭自动检查时永远不查', () => {
    expect(
      shouldAutoCheckUpdate({ autoCheck: false, now, lastCheckedAt: null }),
    ).toBe(false);
  });

  it('从没查过、记录坏了、或记录在未来（时钟回调）都会检查', () => {
    for (const lastCheckedAt of [null, Number.NaN, now + 1000]) {
      expect(
        shouldAutoCheckUpdate({ autoCheck: true, now, lastCheckedAt }),
      ).toBe(true);
    }
  });

  it('未满 24 小时不查，满 24 小时查', () => {
    expect(
      shouldAutoCheckUpdate({
        autoCheck: true,
        now,
        lastCheckedAt: now - UPDATE_INTERVAL_MS + 1,
      }),
    ).toBe(false);
    expect(
      shouldAutoCheckUpdate({
        autoCheck: true,
        now,
        lastCheckedAt: now - UPDATE_INTERVAL_MS,
      }),
    ).toBe(true);
  });
});

describe('GitHub Release 响应校验', () => {
  it('只保留需要的字段，发布页链接由 tag 拼出而不是信任响应里的 URL', () => {
    const release = parseReleasePayload(PAYLOAD);
    expect(release).toEqual({
      tagName: 'v0.4.7',
      name: '错笺 v0.4.7',
      notes: '- 新增自动检查更新\n- 修复一个问题',
      publishedAt: '2026-12-30T00:00:00Z',
      releaseUrl: 'https://github.com/Velestia-star/cuojian/releases/tag/v0.4.7',
    });
  });

  it('标题为空时退回 tag，正文为空 / 非字符串时显示空说明', () => {
    const release = parseReleasePayload({
      tag_name: 'v1.0.0',
      name: '   ',
      body: null,
      published_at: 123,
    });
    expect(release.name).toBe('v1.0.0');
    expect(release.notes).toBe('');
    expect(release.publishedAt).toBe('');
  });

  it('拒绝非对象 / 缺 tag / 无法识别的 tag', () => {
    expect(() => parseReleasePayload(null)).toThrow('更新信息格式不正确');
    expect(() => parseReleasePayload([])).toThrow('更新信息格式不正确');
    expect(() => parseReleasePayload({})).toThrow('没有可识别的版本号');
    expect(() => parseReleasePayload({ tag_name: 'latest' })).toThrow('没有可识别的版本号');
  });

  it('更新说明过长时截断，避免把巨大正文塞进页面 / localStorage 之外的状态', () => {
    const release = parseReleasePayload({ tag_name: 'v0.5.0', body: 'a'.repeat(30_000) });
    expect(release.notes).toHaveLength(20_000);
  });
});

describe('查询 GitHub 最新 Release', () => {
  it('发一个只读 GET，不带 credentials，成功后返回解析结果', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => PAYLOAD,
    }));
    const release = await fetchLatestRelease(fetchMock as unknown as typeof fetch);
    expect(release.tagName).toBe('v0.4.7');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(UPDATE_API_URL);
    expect(init).toMatchObject({
      method: 'GET',
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('GitHub 非 2xx 时抛错，由调用方显示「检查失败」', async () => {
    const fetchMock = vi.fn(async () => ({ ok: false, status: 503, json: async () => ({}) }));
    await expect(
      fetchLatestRelease(fetchMock as unknown as typeof fetch),
    ).rejects.toThrow('GitHub 返回 503');
  });

  it('响应 JSON 不合法时抛错，而不是返回半截更新信息', async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({}) }));
    await expect(
      fetchLatestRelease(fetchMock as unknown as typeof fetch),
    ).rejects.toThrow('没有可识别的版本号');
  });

  it('环境没有 fetch 时明确报错', async () => {
    vi.stubGlobal('fetch', undefined);
    try {
      await expect(fetchLatestRelease()).rejects.toThrow('当前环境不支持检查更新');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
