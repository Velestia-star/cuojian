import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SettingsGuidePage } from './SettingsGuidePage';

afterEach(cleanup);

function renderGuide() {
  return render(
    <MemoryRouter initialEntries={['/settings/guide']}>
      <SettingsGuidePage />
    </MemoryRouter>,
  );
}

describe('使用指南页（D47）', () => {
  it('标题与返回设置正确；五节依次覆盖录入、练习、备份、外观字号与更新', () => {
    renderGuide();

    expect(screen.getByRole('heading', { level: 1, name: '使用指南' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '返回设置' })).toHaveAttribute('href', '/settings');
    expect(screen.getAllByRole('heading', { level: 2 }).map((h2) => h2.textContent?.trim())).toEqual([
      '录入题目',
      '练习与题库',
      '备份与迁移',
      '外观与字号',
      '检查更新',
    ]);

    const article = screen.getByRole('article', { name: '使用指南' });
    const text = article.textContent || '';
    expect(text).toContain('设置页分为「外观」「功能」「帮助与关于」三组');
    expect(text).toContain('「设置 → 功能 → 数据 → 备份与恢复」');
    expect(text).toContain('「字号」有「小」「标准」「大」三档');
    expect(text).toContain('「设置 → 帮助与关于 → 关于」');
    expect(text).toContain('达到目标后按钮变成「下一题」');
    expect(text).toContain('下一轮还会出现');
    expect(text).toContain('作答用时只算页面在前台的时间');
    expect(text).toContain('本轮掌握进度会保留');
    expect(text).toContain('下载会优先使用镜像加速，失败时自动回退 GitHub');
    expect(text).toContain('本指南会随新功能更新');
    expect(within(article).getAllByRole('list')).toHaveLength(5);
    expect(within(article).getAllByRole('listitem').length).toBeGreaterThanOrEqual(20);
  });

  it('保持用户向与简洁：不写开发决策、断言或校验细节', () => {
    renderGuide();
    const text = screen.getByRole('article', { name: '使用指南' }).textContent || '';
    expect(text).not.toMatch(/D4\d|断言|SHA-256|vitest|npm /i);
    expect(text.length).toBeLessThan(2200);
  });
});
