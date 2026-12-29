import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('../app/MainRoutes', () => ({
  MainRoutes: () => <div data-testid="shared-routes">共用页面树</div>,
}));

import { ClassicApp } from './App';

describe('原生界面容器', () => {
  it('只包一层 classicRoot 色板，页面树复用纸笺 MainRoutes', () => {
    render(<ClassicApp />);

    const sharedRoutes = screen.getByTestId('shared-routes');
    expect(sharedRoutes).toHaveTextContent('共用页面树');
    expect(sharedRoutes.parentElement).toHaveClass('classicRoot');
    expect(sharedRoutes.parentElement?.children).toHaveLength(1);
  });
});
