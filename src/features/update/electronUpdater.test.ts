import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const { validateRequest } = require('../../../electron/updater.cjs') as {
  validateRequest(input: unknown): {
    url: string;
    sha256: string;
    fileName: string;
    size: number;
    version: string;
  };
};

const SHA = 'A'.repeat(64);
const BASE = {
  url: 'https://github.com/Velestia-star/cuojian/releases/download/v9.9.9/CuoJian-9.9.9-Setup.exe',
  sha256: SHA,
  fileName: 'CuoJian-9.9.9-Setup.exe',
  size: 123456,
  version: '9.9.9',
};

describe('Electron 更新请求校验', () => {
  it('只接受本站 Release 前缀与固定命名的 Setup，并把摘要归一化为小写', () => {
    expect(validateRequest(BASE)).toEqual({
      ...BASE,
      sha256: 'a'.repeat(64),
    });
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
