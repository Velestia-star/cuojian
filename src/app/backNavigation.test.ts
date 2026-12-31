import { describe, expect, it } from 'vitest';
import { backTargetOf } from './backNavigation';

describe('Android 系统返回的页面层级', () => {
  it('题库首页再返回就退出 App', () => {
    expect(backTargetOf('/')).toBeNull();
  });

  it.each([
    ['/new', '/'],
    ['/practice', '/'],
    ['/summary', '/'],
    ['/backup', '/'],
    ['/subjects', '/'],
    ['/settings', '/'],
    ['/settings/appearance', '/settings'],
    ['/settings/data', '/settings'],
    ['/settings/about', '/settings'],
    ['/settings/guide', '/settings'],
    ['/settings/update', '/settings/about'],
    ['/settings/licenses', '/settings/about'],
  ])('从 %s 返回 %s', (from, to) => {
    expect(backTargetOf(from)).toBe(to);
  });

  it('路径末尾多余斜杠不会影响层级', () => {
    expect(backTargetOf('/settings/')).toBe('/');
    expect(backTargetOf('/settings/appearance/')).toBe('/settings');
  });

  it('未知路径退回题库，而不是直接退出', () => {
    expect(backTargetOf('/not-a-page')).toBe('/');
  });
});
