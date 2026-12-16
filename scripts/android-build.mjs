#!/usr/bin/env node
/**
 * 会员雷达 · Android APK 一键打包
 * ------------------------------------------------------------------
 * 流程：pnpm build（刷新 dist）→ cap sync android → 生成品牌图标/启动页
 *      → 校验 versionName/versionCode → Gradle assembleDebug（可选 assembleRelease）
 *      → 输出到 release/ → aapt2 / apksigner 校验
 *
 * 用法：
 *   node scripts/android-build.mjs                 # debug APK（会先重新构建 dist）
 *   node scripts/android-build.mjs --skip-web      # 复用现有 dist，不重新构建
 *   node scripts/android-build.mjs --release       # 额外构建并签名 release APK
 *   node scripts/android-build.mjs --skip-assets   # 不重新生成图标/启动页
 *
 * 环境：自动使用上级 .toolchains/ 中的便携 JDK 21、Android SDK 与 Gradle；
 *      也可用 HUIYUAN_TOOLCHAIN / JAVA_HOME / ANDROID_HOME 覆盖。
 */
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT, IS_WIN, resolveToolchain, buildEnv, run, formatBytes } from './android-env.mjs';

const flags = new Set(process.argv.slice(2));
const SKIP_WEB = flags.has('--skip-web');
const SKIP_ASSETS = flags.has('--skip-assets');
const WITH_RELEASE = flags.has('--release');
const SKIP_VERIFY = flags.has('--skip-verify');

const APP_ID = 'com.huiyuan.radar';
const VERSION_CODE = 1;
const RELEASE_DIR = path.join(ROOT, 'release');
const LOG_DIR = path.join(RELEASE_DIR, 'logs');
const ANDROID_DIR = path.join(ROOT, 'android');

const pkg = JSON.parse(await fs.readFile(path.join(ROOT, 'package.json'), 'utf8'));
const version = pkg.version || '0.1.0';
const debugApkName = `huiyuan-radar-${version}-debug.apk`;
const releaseApkName = `huiyuan-radar-${version}-release.apk`;

const tc = resolveToolchain();
const env = buildEnv(tc);

function stepLog(step) {
  return path.join(LOG_DIR, `${step}.log`);
}

function fail(message) {
  console.error(`\n[android-build] ✗ ${message}`);
  process.exit(1);
}

// ---------------------------------------------------------------------------
// 0. 环境检查
// ---------------------------------------------------------------------------
console.log('[android-build] 工具链：');
console.log(`  JAVA_HOME       = ${tc.javaHome ?? '未找到'}`);
console.log(`  ANDROID_HOME    = ${tc.androidHome ?? '未找到'}`);
console.log(`  GRADLE_USER_HOME= ${tc.gradleUserHome}`);
console.log(`  Gradle          = ${tc.gradleBin ?? '未找到'}${tc.gradleFromWrapper ? '（wrapper）' : ''}`);
console.log(`  build-tools     = ${tc.buildToolsVersion ?? '未找到'}`);
console.log(`  版本            = ${version} (versionCode ${VERSION_CODE})`);

if (!tc.javaHome) fail('未找到 JDK。请运行 scripts/android-setup.ps1 或设置 HUIYUAN_TOOLCHAIN / JAVA_HOME。');
if (!tc.androidHome) fail('未找到 Android SDK。请运行 scripts/android-setup.ps1 或设置 HUIYUAN_TOOLCHAIN / ANDROID_HOME。');
if (!tc.gradleBin) fail('未找到 Gradle（工具链内的 gradle 或 android/gradlew）。');
if (!tc.buildTools || !tc.aapt2 || !tc.apksigner) fail('未找到 Android build-tools（需要 aapt2、apksigner）。');

await fs.mkdir(LOG_DIR, { recursive: true });

// ---------------------------------------------------------------------------
// 1. 构建 Web 资源（保证 dist 为最新快照）
// ---------------------------------------------------------------------------
if (!SKIP_WEB) {
  console.log('\n[android-build] 1/6 构建 Web（pnpm build）…');
  const code = await run(IS_WIN ? 'pnpm.cmd' : 'pnpm', ['build'], {
    cwd: ROOT,
    env,
    logFile: stepLog('web-build'),
  });
  if (code !== 0) {
    fail(`Web 构建失败（exit ${code}），日志：${stepLog('web-build')}。可修复后重试，或用 --skip-web 复用现有 dist。`);
  }
} else {
  console.log('\n[android-build] 1/6 跳过 Web 构建（--skip-web），复用现有 dist/');
}
if (!fsSync.existsSync(path.join(ROOT, 'dist', 'index.html')) || !fsSync.existsSync(path.join(ROOT, 'dist', 'data', 'catalog.json'))) {
  fail('dist/ 缺少 index.html 或 data/catalog.json，请先执行 pnpm build。');
}

// ---------------------------------------------------------------------------
// 2. 同步 Web 资源到 Capacitor Android 工程
// ---------------------------------------------------------------------------
console.log('\n[android-build] 2/6 同步到 Android 工程（cap sync android）…');
const capBin = path.join(ROOT, 'node_modules', '@capacitor', 'cli', 'bin', 'capacitor');
if (!fsSync.existsSync(capBin)) fail('未找到 @capacitor/cli，请先执行 pnpm install。');
const syncCode = await run(process.execPath, [capBin, 'sync', 'android'], {
  cwd: ROOT,
  env,
  logFile: stepLog('cap-sync'),
});
if (syncCode !== 0) fail(`cap sync android 失败（exit ${syncCode}），日志：${stepLog('cap-sync')}`);

// ---------------------------------------------------------------------------
// 3. 写入版本号 / 校验 appId
// ---------------------------------------------------------------------------
console.log('\n[android-build] 3/6 校验 appId 与版本号…');
const appGradlePath = path.join(ANDROID_DIR, 'app', 'build.gradle');
let appGradle = await fs.readFile(appGradlePath, 'utf8');
if (!appGradle.includes(`applicationId "${APP_ID}"`)) fail(`android/app/build.gradle 中缺少 applicationId "${APP_ID}"（是否用 cap add 重新生成过工程？）`);
appGradle = appGradle.replace(/versionCode\s+\d+/, `versionCode ${VERSION_CODE}`);
appGradle = appGradle.replace(/versionName\s+"[^"]*"/, `versionName "${version}"`);
await fs.writeFile(appGradlePath, appGradle, 'utf8');
console.log(`  applicationId=${APP_ID}, versionName=${version}, versionCode=${VERSION_CODE}`);

// ---------------------------------------------------------------------------
// 4. 品牌图标 / 启动页
// ---------------------------------------------------------------------------
if (!SKIP_ASSETS) {
  console.log('\n[android-build] 4/6 生成启动图标与启动页…');
  const assetCode = await run(process.execPath, [path.join(ROOT, 'scripts', 'android-assets.mjs')], {
    cwd: ROOT,
    env,
    logFile: stepLog('assets'),
  });
  if (assetCode !== 0) fail(`图标/启动页生成失败（exit ${assetCode}），日志：${stepLog('assets')}`);
} else {
  console.log('\n[android-build] 4/6 跳过图标/启动页生成（--skip-assets）');
}

// 构建产物输出目录
const debugOutDir = path.join(ANDROID_DIR, 'app', 'build', 'outputs', 'apk', 'debug');
const releaseOutDir = path.join(ANDROID_DIR, 'app', 'build', 'outputs', 'apk', 'release');

async function findApk(dir, hints = []) {
  const entries = (await fs.readdir(dir).catch(() => [])).filter((n) => n.endsWith('.apk'));
  for (const hint of hints) {
    const found = entries.find((n) => n.includes(hint));
    if (found) return path.join(dir, found);
  }
  return entries.length ? path.join(dir, entries[0]) : null;
}

// ---------------------------------------------------------------------------
// 5. Gradle 构建 debug APK
// ---------------------------------------------------------------------------
console.log('\n[android-build] 5/6 构建 debug APK（Gradle assembleDebug）…');
const debugCode = await run(tc.gradleBin, ['assembleDebug', '--console=plain'], {
  cwd: ANDROID_DIR,
  env,
  logFile: stepLog('build-debug'),
  quiet: false,
});
if (debugCode !== 0) {
  fail(`debug 构建失败（exit ${debugCode}），日志：${stepLog('build-debug')}`);
}
const builtDebug = await findApk(debugOutDir, ['debug']);
if (!builtDebug) fail(`未找到 debug APK，请检查 ${debugOutDir}`);
const debugDest = path.join(RELEASE_DIR, debugApkName);
await fs.mkdir(RELEASE_DIR, { recursive: true });
await fs.copyFile(builtDebug, debugDest);
const debugSize = (await fs.stat(debugDest)).size;
console.log(`\n[android-build] ✓ debug APK：${debugDest}（${formatBytes(debugSize)}）`);

// ---------------------------------------------------------------------------
// 6. 可选：release APK（构建后用 debug keystore 签名，方便安装/升级测试）
// ---------------------------------------------------------------------------
let releaseDest = null;
let releaseError = null;
if (WITH_RELEASE) {
  console.log('\n[android-build] 6/6 构建 release APK（Gradle assembleRelease）…');
  const relCode = await run(tc.gradleBin, ['assembleRelease', '--console=plain'], {
    cwd: ANDROID_DIR,
    env,
    logFile: stepLog('build-release'),
    quiet: false,
  });
  if (relCode !== 0) {
    releaseError = `assembleRelease 失败（exit ${relCode}），日志：${stepLog('build-release')}`;
    console.error(`[android-build] ! release 构建失败（可选目标）：${releaseError}`);
  } else {
    const builtRelease = await findApk(releaseOutDir, ['release-unsigned', 'release']);
    if (!builtRelease) {
      releaseError = `未找到 release APK，请检查 ${releaseOutDir}`;
    } else {
      try {
        // 6a. 准备签名 keystore：优先使用 AGP 生成的 debug keystore（与 debug APK 同签名，便于覆盖安装）
        const keyStore = path.join(os.homedir(), '.android', 'debug.keystore');
        if (!fsSync.existsSync(keyStore)) {
          console.log('[android-build] 未找到 debug.keystore，使用 keytool 生成…');
          const kt = await run(
            tc.keytool,
            [
              '-genkeypair', '-v', '-keystore', keyStore,
              '-storepass', 'android', '-alias', 'androiddebugkey', '-keypass', 'android',
              '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000',
              '-dname', 'CN=Android Debug,O=Android,C=US',
            ],
            { cwd: ROOT, env, logFile: stepLog('keystore'), quiet: true },
          );
          if (kt !== 0) throw new Error(`keytool 生成 debug.keystore 失败（exit ${kt}）`);
        }

        // 6b. zipalign
        const aligned = path.join(RELEASE_DIR, '.tmp-release-aligned.apk');
        const alignCode = await run(tc.zipalign, ['-f', '-p', '4', builtRelease, aligned], {
          cwd: ROOT,
          env,
          logFile: stepLog('zipalign'),
          quiet: true,
        });
        if (alignCode !== 0) throw new Error(`zipalign 失败（exit ${alignCode}）`);

        // 6c. apksigner 签名（使用 debug keystore）
        releaseDest = path.join(RELEASE_DIR, releaseApkName);
        const signCode = await run(
          tc.apksigner,
          [
            'sign',
            '--ks', keyStore,
            '--ks-pass', 'pass:android',
            '--key-pass', 'pass:android',
            '--ks-key-alias', 'androiddebugkey',
            '--out', releaseDest,
            aligned,
          ],
          { cwd: ROOT, env, logFile: stepLog('sign-release'), quiet: true },
        );
        await fs.rm(aligned, { force: true });
        await fs.rm(`${releaseDest}.idsig`, { force: true }); // v4 增量安装签名文件，普通安装不需要
        if (signCode !== 0) throw new Error(`apksigner 签名失败（exit ${signCode}）`);
        const releaseSize = (await fs.stat(releaseDest)).size;
        console.log(`[android-build] ✓ release APK：${releaseDest}（${formatBytes(releaseSize)}，debug 签名）`);
      } catch (err) {
        releaseDest = null;
        releaseError = err instanceof Error ? err.message : String(err);
        console.error(`[android-build] ! release 签名失败（可选目标）：${releaseError}`);
      }
    }
    if (releaseError) console.error(`[android-build] release 产物未生成（不影响 debug APK）。`);
  }
} else {
  console.log('\n[android-build] 6/6 未指定 --release，跳过 release 构建');
}

// ---------------------------------------------------------------------------
// 7. 校验
// ---------------------------------------------------------------------------
if (!SKIP_VERIFY) {
  console.log('\n[android-build] 校验 APK（aapt2 / apksigner / 内容比对）…');
  const verifyArgs = [path.join(ROOT, 'scripts', 'android-verify.mjs'), debugDest];
  if (releaseDest) verifyArgs.push(releaseDest);
  const verifyCode = await run(process.execPath, verifyArgs, {
    cwd: ROOT,
    env,
    logFile: stepLog('verify'),
  });
  if (verifyCode !== 0) console.warn(`[android-build] ! 校验脚本报告了问题（exit ${verifyCode}），请查看 ${stepLog('verify')}`);
} else {
  console.log('\n[android-build] 跳过校验（--skip-verify）');
}

// ---------------------------------------------------------------------------
// 汇总
// ---------------------------------------------------------------------------
console.log('\n================ 打包结果 ================');
console.log(`debug APK : ${debugDest} (${formatBytes(debugSize)})`);
if (releaseDest) console.log(`release   : ${releaseDest} (${formatBytes((await fs.stat(releaseDest)).size)}, debug 签名)`);
else if (WITH_RELEASE) console.log(`release   : 未生成（${releaseError ?? '未知原因'}）`);
else console.log('release   : 未构建（加 --release）');
console.log(`日志目录  : ${LOG_DIR}`);
console.log(`重新打包  : pnpm run android:build        （只打 debug，默认先 pnpm build）`);
console.log(`            pnpm run android:release      （debug + release）`);
console.log(`            node scripts/android-build.mjs --skip-web   （复用现有 dist）`);
console.log(`校验      : pnpm run android:verify [apk...]`);
console.log('==========================================');
