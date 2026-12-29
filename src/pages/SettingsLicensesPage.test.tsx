import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { APP_LICENSE_URL } from '../features/about/licenses';
import { SettingsLicensesPage } from './SettingsLicensesPage';

afterEach(cleanup);

function renderLicenses() {
  return render(
    <MemoryRouter initialEntries={['/settings/licenses']}>
      <Routes>
        <Route path="/settings/licenses" element={<SettingsLicensesPage />} />
        <Route path="/settings/about" element={<div>关于页占位</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('开源许可页', () => {
  it('标题与返回关于的入口正确', () => {
    renderLicenses();
    expect(screen.getByRole('heading', { level: 1, name: '开源许可' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '返回关于' })).toHaveAttribute(
      'href',
      '/settings/about',
    );
  });

  it('列出错笺 MIT 与第三方组件许可证，且许可证全文链接新窗口打开', () => {
    renderLicenses();

    const appCard = screen.getByRole('region', { name: '本应用许可证' });
    expect(within(appCard).getByText('错笺 CuoJian')).toBeInTheDocument();
    expect(within(appCard).getByText('MIT')).toBeInTheDocument();
    const licenseLink = within(appCard).getByRole('link', { name: '查看错笺的 MIT 许可证' });
    expect(licenseLink).toHaveAttribute('href', APP_LICENSE_URL);
    expect(licenseLink).toHaveAttribute('target', '_blank');
    expect(licenseLink.getAttribute('rel')).toContain('noreferrer');

    const runtime = screen.getByRole('region', { name: '随应用分发的开源组件' });
    expect(within(runtime).getByText('React')).toBeInTheDocument();
    expect(within(runtime).getByText('Dexie')).toBeInTheDocument();
    expect(within(runtime).getByText('Apache-2.0')).toBeInTheDocument();
    expect(within(runtime).getByText('Electron')).toBeInTheDocument();

    const tools = screen.getByRole('region', { name: '构建与测试工具（不随应用分发）' });
    expect(within(tools).getByText('Vite')).toBeInTheDocument();
    expect(within(tools).getByText('TypeScript')).toBeInTheDocument();
  });
});
