import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// 界面风格统一为纸笺（D41）；配色由 html[data-palette] 覆盖 accent token。
import './styles/global.css';
import App from './App';

const root = document.getElementById('root');
if (!root) throw new Error('缺少 #root 挂载点');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
