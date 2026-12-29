// 「设置 → 关于 → 开源许可」的数据：只列直接依赖，许可证取自各包 package.json。
// 这里不放版本号，避免每次升级依赖都要改页面；名称为准，许可证与组件一一对应。

import { REPO_URL } from './appInfo';

export interface LicenseEntry {
  name: string;
  license: string;
  note: string;
}

export interface LicenseGroup {
  title: string;
  entries: readonly LicenseEntry[];
}

export const APP_LICENSE_ENTRY: LicenseEntry = {
  name: '错笺 CuoJian',
  license: 'MIT',
  note: '本应用',
};

export const APP_LICENSE_URL = `${REPO_URL}/blob/main/LICENSE`;

export const LICENSE_GROUPS: readonly LicenseGroup[] = [
  {
    title: '随应用分发的开源组件',
    entries: [
      { name: 'React', license: 'MIT', note: '界面渲染' },
      { name: 'React DOM', license: 'MIT', note: '界面渲染' },
      { name: 'React Router', license: 'MIT', note: '页面路由' },
      { name: 'Zustand', license: 'MIT', note: '状态管理' },
      { name: 'Dexie', license: 'Apache-2.0', note: 'IndexedDB 封装' },
      { name: 'Capacitor Core', license: 'MIT', note: 'Android 壳运行时' },
      { name: 'Capacitor Android', license: 'MIT', note: 'Android 壳' },
      { name: 'Electron', license: 'MIT', note: 'Windows 桌面运行时' },
    ],
  },
  {
    title: '构建与测试工具（不随应用分发）',
    entries: [
      { name: 'Vite', license: 'MIT', note: '构建工具' },
      { name: 'TypeScript', license: 'Apache-2.0', note: '类型系统' },
      { name: 'Vitest', license: 'MIT', note: '测试运行器' },
      { name: 'Testing Library', license: 'MIT', note: '组件测试' },
      { name: 'fast-check', license: 'MIT', note: '属性测试' },
      { name: 'jsdom', license: 'MIT', note: 'DOM 测试环境' },
      { name: 'electron-builder', license: 'MIT', note: 'Windows 安装包构建' },
    ],
  },
];
