import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Capacitor 的壳配置。
 * appId 一旦发布就不能改（等于换了个应用），这里固定为 com.cuojian.app。
 * webDir 指向上一步构建出来的 dist；Android 端不联网，只加载本地资源。
 */
const config: CapacitorConfig = {
  appId: 'com.cuojian.app',
  appName: '错笺',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
