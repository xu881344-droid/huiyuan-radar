import type { CapacitorConfig } from '@capacitor/cli';

/**
 * 会员雷达原生打包配置（Android + iOS）。
 * - webDir 默认指向 Vite 普通构建 dist（base: './'，HashRouter），全部资源离线内嵌。
 * - 上架安全模式构建在 dist-appstore；同步 iOS 时使用：
 *   $env:CAP_WEB_DIR='dist-appstore'; npx cap copy ios
 * - appId / appName 与 Android/iOS 工程、启动图标资源保持一致。
 * - 背景色使用应用主题色 #F4F4F0。
 */
const config: CapacitorConfig = {
  appId: 'com.huiyuan.radar',
  appName: '会员雷达',
  webDir: process.env.CAP_WEB_DIR || 'dist',
  backgroundColor: '#F4F4F0',
  android: {
    backgroundColor: '#F4F4F0',
    allowMixedContent: false,
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
