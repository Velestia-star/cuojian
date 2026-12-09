import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// 先加载新版全局样式，再加载完全作用域化的原生样式；
// 两者都只靠选择器作用域隔离，顺序稳定后原生界面才能准确复原。
import './styles/global.css';
import './classic/classic.css';
import App from './App';

const root = document.getElementById('root');
if (!root) throw new Error('缺少 #root 挂载点');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
