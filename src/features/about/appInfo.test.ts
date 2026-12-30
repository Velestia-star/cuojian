import { describe, expect, it } from 'vitest';
import {
  APP_VERSION,
  AUTHOR_BILIBILI_URL,
  AUTHOR_GITHUB_URL,
  CHANGELOG_URL,
  RELEASES_URL,
  REPO_URL,
  formatBuildTime,
  versionLabel,
} from './appInfo';

describe('版本号展示', () => {
  it('补上 v 前缀，已经带了就不重复加', () => {
    expect(versionLabel('0.4.0')).toBe('v0.4.0');
    expect(versionLabel('v0.4.0')).toBe('v0.4.0');
    expect(versionLabel(' 1.2.3 ')).toBe('v1.2.3');
  });

  it('空值给占位而不是崩或显示空白', () => {
    expect(versionLabel('')).toBe('v?');
    expect(versionLabel('   ')).toBe('v?');
  });

  it('构建期注入的版本号来自 package.json，是个非空字符串', () => {
    expect(typeof APP_VERSION).toBe('string');
    expect(APP_VERSION.trim()).not.toBe('');
  });
});

describe('构建时间展示', () => {
  it('按本地时区格式化成 YYYY-MM-DD HH:mm', () => {
    const local = new Date(2026, 11, 9, 13, 41, 0);
    expect(formatBuildTime(local.toISOString())).toBe('2026-12-09 13:41');
    expect(formatBuildTime(new Date(2026, 0, 2, 3, 4).toISOString())).toBe('2026-01-02 03:04');
  });

  it('解析不了就给「未知」，不把 Invalid Date 显示到界面上', () => {
    expect(formatBuildTime('不是时间')).toBe('未知');
    expect(formatBuildTime('')).toBe('未知');
  });
});

describe('只读外部链接', () => {
  it('发布页指到「最新 release」，仓库与更新日志同源，不出现拼错的主机名', () => {
    expect(REPO_URL).toBe('https://github.com/Velestia-star/cuojian');
    expect(RELEASES_URL).toBe(`${REPO_URL}/releases/latest`);
    expect(CHANGELOG_URL).toBe(`${REPO_URL}/blob/main/CHANGELOG.md`);
  });

  it('作者主页指向 Velestia-star 的 GitHub 与 beckam- 的 B站空间（UID 固定）', () => {
    expect(AUTHOR_GITHUB_URL).toBe('https://github.com/Velestia-star');
    expect(AUTHOR_BILIBILI_URL).toBe('https://space.bilibili.com/494890811');
  });
});
