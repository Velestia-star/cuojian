import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { version } from './package.json';

// 版本号只维护 package.json 一处：构建时注入成常量，设置页直接读，
// 避免「关于页写的版本」和「实际发版的版本」两处对不上。
// 构建时间同理——它只代表这次产物是什么时候打的，不参与任何业务逻辑。
const BUILD_TIME = new Date().toISOString();

// 只做 Web 构建；PWA / Capacitor 属于 M4，不在 v1 范围。
// base 用 './' + HashRouter，保证丢到 GitHub Pages 子路径下也能直接用。
export default defineConfig({
  plugins: [react()],
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __APP_BUILD_TIME__: JSON.stringify(BUILD_TIME),
  },
  server: {
    watch: {
      // 宿主工具的原子写入会短暂生成 .xxx.tmpdir/ 目录；
      // 不忽略的话 Windows 上的文件监听会因 EBUSY 直接把 dev server 打停。
      ignored: ['**/*.tmpdir/**', '**/.*.tmpdir/**', '**/*.tmp'],
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    css: false,
  },
});
