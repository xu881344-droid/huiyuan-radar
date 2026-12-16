#!/usr/bin/env node
/** 把安全模式构建（dist-appstore）同步进 iOS 工程。需在 macOS 上再运行 npx cap sync ios 解析 SPM 依赖。 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'dist-appstore');
if (!fs.existsSync(path.join(SRC, 'index.html'))) {
  console.error('[ios:appstore] 找不到 dist-appstore，请先运行 pnpm build:appstore');
  process.exit(1);
}
const syncMode = process.argv.includes('--sync');
const capCommand = syncMode ? ['cap', 'sync', 'ios'] : ['cap', 'copy', 'ios'];
if (syncMode && process.platform !== 'darwin') {
  console.warn('[ios:appstore] 提示：cap sync 在非 macOS 上可能因 SPM 符号链接权限失败；Windows 上建议只用 copy，到 Mac 再运行 --sync。');
}
const result = spawnSync('npx', capCommand, {
  cwd: ROOT,
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, CAP_WEB_DIR: 'dist-appstore' },
});
process.exit(result.status ?? 1);
