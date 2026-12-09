/// <reference types="vite/client" />

// 构建期由 vite.config.ts 注入：版本号来自 package.json，构建时间来自打包那一刻。
// 两个都只在「设置 → 关于」里展示，不参与业务逻辑，也不允许在别处读时间做判断。
declare const __APP_VERSION__: string;
declare const __APP_BUILD_TIME__: string;
