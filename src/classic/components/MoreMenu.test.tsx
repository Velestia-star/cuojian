import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { MoreMenu } from './MoreMenu';

afterEach(cleanup);

function LocationDisplay() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
}

function renderMenu(initial = '/') {
  return render(
    <MemoryRouter initialEntries={[initial]}>
      <MoreMenu />
      <Routes>
        <Route path="*" element={<LocationDisplay />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('原生界面 · ⋯ 菜单', () => {
  it('默认收起；展开后恰好 3 项，顺序为 备份与恢复 / 学科管理 / 设置', async () => {
    const user = userEvent.setup();
    renderMenu();

    const trigger = screen.getByRole('button', { name: '更多功能' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('menu')).toBeNull();

    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const menu = screen.getByRole('menu', { name: '更多功能' });
    const items = [...menu.querySelectorAll('[role="menuitem"]')].map((node) =>
      node.textContent?.replace(/\s+/g, ' ').trim(),
    );
    expect(items).toEqual(['备份与恢复', '学科管理', '设置']);
    // 原生菜单没有文件 input
    expect(document.querySelector('input[type="file"]')).toBeNull();
  });

  it('点击「学科管理」：菜单关闭并导航到 /subjects', async () => {
    const user = userEvent.setup();
    renderMenu();

    await user.click(screen.getByRole('button', { name: '更多功能' }));
    await user.click(screen.getByRole('menuitem', { name: '学科管理' }));

    expect(screen.queryByRole('menu')).toBeNull();
    expect(screen.getByRole('button', { name: '更多功能' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(screen.getByTestId('location')).toHaveTextContent('/subjects');
  });

  it('原有跳转保持：备份与恢复 → /backup，设置 → /settings', async () => {
    const user = userEvent.setup();
    renderMenu();

    await user.click(screen.getByRole('button', { name: '更多功能' }));
    await user.click(screen.getByRole('menuitem', { name: '备份与恢复' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/backup');
    expect(screen.queryByRole('menu')).toBeNull();

    await user.click(screen.getByRole('button', { name: '更多功能' }));
    await user.click(screen.getByRole('menuitem', { name: '设置' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/settings');
    expect(screen.queryByRole('menu')).toBeNull();
  });
});
