import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EventEmitter } from 'node:events';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const { validateRequest, downloadUrlsFor, downloadUpdate, MIRROR_PREFIX } = require(
  '../../../electron/updater.cjs',
) as {
  validateRequest(input: unknown): {
    url: string;
    sha256: string;
    fileName: string;
    size: number;
    version: string;
  };
  downloadUrlsFor(url: string): string[];
  downloadUpdate(
    request: unknown,
    destDir: string,
    onProgress?: (state: Record<string, unknown>) => void,
    registerRequest?: (request: unknown) => void,
    httpsImpl?: unknown,
  ): Promise<{ path: string }>;
  MIRROR_PREFIX: string;
};

const SHA = 'A'.repeat(64);
const BASE = {
  url: 'https://github.com/Velestia-star/cuojian/releases/download/v9.9.9/CuoJian-9.9.9-Setup.exe',
  sha256: SHA,
  fileName: 'CuoJian-9.9.9-Setup.exe',
  size: 123456,
  version: '9.9.9',
};

interface FakeSpec {
  status?: number;
  body?: Buffer;
  headers?: Record<string, string>;
}

function fakeHttps(responder: (url: string) => FakeSpec) {
  const requests: string[] = [];
  const impl = {
    get(
      url: URL,
      _options: unknown,
      onResponse: (res: EventEmitter & Record<string, unknown>) => void,
    ) {
      const urlString = url.toString();
      requests.push(urlString);
      const req = new EventEmitter() as EventEmitter & { destroy: (error?: Error) => void };
      req.destroy = (error?: Error) => {
        if (error) queueMicrotask(() => req.emit('error', error));
      };
      queueMicrotask(() => {
        const spec = responder(urlString);
        const res = new EventEmitter() as EventEmitter & Record<string, unknown>;
        res.statusCode = spec.status ?? 200;
        res.headers = spec.headers ?? {};
        res.resume = () => {};
        res.pause = () => {};
        res.destroy = () => {};
        onResponse(res);
        if (spec.body) {
          res.emit('data', spec.body);
          res.emit('end');
        }
      });
      return req;
    },
  };
  return { impl, requests };
}

function sha256Hex(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}

describe('Electron 更新请求校验', () => {
  it('只接受本站 Release 前缀与固定命名的 Setup，并把摘要归一化为小写', () => {
    expect(validateRequest(BASE)).toEqual({
      ...BASE,
      sha256: 'a'.repeat(64),
    });
  });

  it('镜像由原生侧按固定前缀拼接，渲染层仍只传本站 GitHub Release 地址', () => {
    expect(MIRROR_PREFIX).toBe('https://gh-proxy.com/');
    expect(downloadUrlsFor(BASE.url)).toEqual([
      `https://gh-proxy.com/${BASE.url}`,
      BASE.url,
    ]);
    expect(() => validateRequest({ ...BASE, url: `${MIRROR_PREFIX}${BASE.url}` })).toThrow(
      '更新地址不受信任',
    );
  });

  it('拒绝外部地址 / 任意文件名 / 版本不匹配 / 摘要或大小不合法', () => {
    expect(() => validateRequest(null)).toThrow('更新请求格式不正确');
    expect(() =>
      validateRequest({ ...BASE, url: 'https://evil.example/CuoJian-9.9.9-Setup.exe' }),
    ).toThrow('更新地址不受信任');
    expect(() => validateRequest({ ...BASE, fileName: 'evil.exe' })).toThrow(
      '安装包文件名不合法',
    );
    expect(() => validateRequest({ ...BASE, fileName: 'CuoJian-9.9.8-Setup.exe' })).toThrow(
      '安装包与版本不匹配',
    );
    expect(() => validateRequest({ ...BASE, sha256: 'md5:abc' })).toThrow(
      '安装包摘要不合法',
    );
    expect(() => validateRequest({ ...BASE, size: 0 })).toThrow('安装包大小不合法');
    expect(() => validateRequest({ ...BASE, version: 'latest' })).toThrow(
      '版本号不合法',
    );
  });
});

describe('Electron 更新镜像优先与回退（D50）', () => {
  function tempDir(): string {
    return mkdtempSync(join(tmpdir(), 'cuojian-updater-'));
  }

  it('镜像 HTTP 失败时自动回退 GitHub 并完成 SHA-256 校验', async () => {
    const body = Buffer.from('fake setup bytes');
    const request = { ...BASE, sha256: sha256Hex(body), size: body.length };
    const dir = tempDir();
    try {
      const fake = fakeHttps((url) =>
        url.startsWith(MIRROR_PREFIX) ? { status: 503 } : { status: 200, body },
      );
      const progress: Array<Record<string, unknown>> = [];
      const result = await downloadUpdate(
        request,
        dir,
        (state) => progress.push(state),
        undefined,
        fake.impl,
      );
      expect(fake.requests).toEqual([`${MIRROR_PREFIX}${BASE.url}`, BASE.url]);
      expect(result.path).toBe(join(dir, BASE.fileName));
      expect(readFileSync(result.path).equals(body)).toBe(true);
      expect(progress.at(-1)).toMatchObject({
        state: 'ready',
        downloaded: body.length,
        total: body.length,
      });
      expect(existsSync(`${result.path}.part`)).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('镜像内容校验失败时也回退 GitHub，最终保存的文件是正确内容', async () => {
    const body = Buffer.from('correct setup bytes');
    const wrong = Buffer.alloc(body.length, 1);
    const request = { ...BASE, sha256: sha256Hex(body), size: body.length };
    const dir = tempDir();
    try {
      const fake = fakeHttps((url) =>
        url.startsWith(MIRROR_PREFIX) ? { status: 200, body: wrong } : { status: 200, body },
      );
      const result = await downloadUpdate(request, dir, () => {}, undefined, fake.impl);
      expect(fake.requests).toEqual([`${MIRROR_PREFIX}${BASE.url}`, BASE.url]);
      expect(readFileSync(result.path).equals(body)).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('镜像与 GitHub 都失败时报错且不留下安装包或 .part', async () => {
    const body = Buffer.from('unused');
    const request = { ...BASE, sha256: sha256Hex(body), size: body.length };
    const dir = tempDir();
    try {
      const fake = fakeHttps(() => ({ status: 503 }));
      await expect(
        downloadUpdate(request, dir, undefined, undefined, fake.impl),
      ).rejects.toThrow('下载更新失败（HTTP 503）');
      expect(fake.requests).toEqual([`${MIRROR_PREFIX}${BASE.url}`, BASE.url]);
      expect(existsSync(join(dir, BASE.fileName))).toBe(false);
      expect(existsSync(join(dir, `${BASE.fileName}.part`))).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
