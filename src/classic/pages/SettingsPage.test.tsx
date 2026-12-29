import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { UiModeProvider } from '../../app/uiMode';
import { setThemePreference } from '../../app/useTheme';
import { APP_VERSION, RELEASES_URL, versionLabel } from '../../features/about/appInfo';
import type { QuestionBundle } from '../../types';

const h = vi.hoisted(() => {
  function bundleOf(id: string, archivedAt: number | null = null): QuestionBundle {
    return {
      question: {
        id,
        kind: 'blank',
        stem: `题干 ${id}`,
        explanation: null,
        subject: null,
        difficulty: 3,
        multi: false,
        shuffleLocked: false,
        blankStrict: false,
        ignoreCase: true,
        revision: 1,
        archivedAt,
        createdAt: 1,
        updatedAt: 1,
      },
      options: [],
      blanks: [],
      card: {
        questionId: id,
        wrongCount: 0,
        stars: 0,
        lastResult: null,
        lastSeenAt: null,
        inQueue: true,
      },
    };
  }

  return {
    bundleOf,
    state: {
      questions: [] as QuestionBundle[],
      lastBackupAt: null as number | null,
    },
  };
});

vi.mock('../../app/useAppStore', () => ({
  useAppStore: (selector: (state: typeof h.state) => unknown): unknown => selector(h.state),
}));

import { SettingsPage } from './SettingsPage';

function renderSettings() {
  return render(
    <MemoryRouter initialEntries={['/settings']}>
      <UiModeProvider>
        <Routes>
          <Route path="*" element={<SettingsPage />} />
        </Routes>
      </UiModeProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  h.state.questions = [];
  h.state.lastBackupAt = null;
  window.localStorage.clear();
  // 进到原生界面说明偏好已经是 classic：先落盘，Provider 才会以 classic 初始化
  window.localStorage.setItem('cuojian:ui', 'classic');
  setThemePreference('auto');
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  setThemePreference('auto');
});

describe('原生界面 · 设置页', () => {
  it('版本与更新入口和新版一致，切到纸笺后偏好落盘', async () => {
    const user = userEvent.setup();
    h.state.questions = [h.bundleOf('q1'), h.bundleOf('q2', 1)];

    renderSettings();

    expect(screen.getByText(versionLabel(APP_VERSION))).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '检查更新' })).toHaveAttribute('href', RELEASES_URL);
    expect(screen.getByText('题目').nextSibling).toHaveTextContent('2');
    expect(screen.getByText('已划去').nextSibling).toHaveTextContent('1');

    const group = screen.getByRole('group', { name: '界面风格' });
    expect(within(group).getByRole('button', { name: '原生' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.click(within(group).getByRole('button', { name: '纸笺' }));
    expect(window.localStorage.getItem('cuojian:ui')).toBe('monet');
  });

  it('主题三选一在原生界面同样生效', async () => {
    const user = userEvent.setup();
    renderSettings();

    const group = screen.getByRole('group', { name: '主题' });
    await user.click(within(group).getByRole('button', { name: '深色' }));

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem('cuojian:theme')).toBe('dark');
  });

  it('外观 / 数据 / 关于各自成板块，顶部有返回题库入口', () => {
    renderSettings();

    const look = screen.getByRole('region', { name: '外观' });
    const data = screen.getByRole('region', { name: '数据' });
    const about = screen.getByRole('region', { name: '关于' });

    expect(within(look).getByRole('group', { name: '界面风格' })).toBeInTheDocument();
    expect(within(look).getByRole('group', { name: '主题' })).toBeInTheDocument();
    expect(within(data).getByRole('link', { name: '备份与恢复' })).toBeInTheDocument();
    expect(within(about).getByRole('link', { name: '检查更新' })).toBeInTheDocument();
    expect(within(about).getByRole('link', { name: '更新日志' })).toBeInTheDocument();
    expect(within(about).getByRole('link', { name: '开源地址' })).toBeInTheDocument();

    expect(screen.getByRole('heading', { level: 1, name: '设置' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '返回题库' })).toHaveAttribute('href', '/');
  });
});
