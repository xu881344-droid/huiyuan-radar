#!/usr/bin/env node
/**
 * 会员雷达 · Android 打包环境解析（便携 JDK / Android SDK / Gradle）
 * ------------------------------------------------------------------
 * 不修改系统全局环境：所有路径在子进程内通过环境变量注入。
 * 查找顺序：
 *   1. 环境变量 HUIYUAN_TOOLCHAIN（工具链根目录）
 *   2. 项目上级的 .toolchains/（当前机器：C:\Users\mFct1\OneDrive\Projects\.toolchains）
 *   3. 项目内的 .tools/
 *   4. 已存在的 JAVA_HOME / ANDROID_HOME / GRADLE_USER_HOME
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const IS_WIN = process.platform === 'win32';

const exe = (name) => (IS_WIN ? `${name}.exe` : name);
const bat = (name) => (IS_WIN ? `${name}.bat` : name);

function listDirs(dir) {
  try {
    return fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => path.join(dir, d.name));
  } catch {
    return [];
  }
}

function sortVersionsDesc(names) {
  return [...names].sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
}

export function resolveToolchain() {
  const bases = [
    process.env.HUIYUAN_TOOLCHAIN,
    path.resolve(ROOT, '..', '.toolchains'),
    path.resolve(ROOT, '.tools'),
  ].filter(Boolean);

  const findBaseDir = (name) => {
    for (const base of bases) {
      const p = path.join(base, name);
      if (fs.existsSync(p)) return p;
    }
    return null;
  };

  // ---- JDK ----
  let javaHome = null;
  const javaOk = (dir) => dir && fs.existsSync(path.join(dir, 'bin', exe('java')));
  if (javaOk(process.env.JAVA_HOME)) {
    javaHome = process.env.JAVA_HOME;
  } else {
    const jdkBase = findBaseDir('jdk');
    if (jdkBase && javaOk(jdkBase)) javaHome = jdkBase;
    for (const dir of listDirs(jdkBase ?? '')) {
      if (javaOk(dir)) {
        javaHome = dir;
        break;
      }
    }
  }

  // ---- Android SDK ----
  let androidHome = null;
  const sdkOk = (dir) => dir && fs.existsSync(path.join(dir, 'platforms'));
  if (sdkOk(process.env.ANDROID_HOME)) androidHome = process.env.ANDROID_HOME;
  else if (sdkOk(process.env.ANDROID_SDK_ROOT)) androidHome = process.env.ANDROID_SDK_ROOT;
  else androidHome = findBaseDir('android-sdk');

  // ---- GRADLE_USER_HOME（缓存放工具链目录，不污染项目/系统）----
  const gradleUserHome =
    process.env.GRADLE_USER_HOME || findBaseDir('gradle-home') || path.join(path.dirname(javaHome ?? ROOT), 'gradle-home');

  // ---- Gradle 可执行文件：优先工具链里的发行版，否则 android/gradlew ----
  let gradleBin = null;
  const gradleBase = findBaseDir('gradle');
  for (const dir of sortVersionsDesc((gradleBase ? fs.readdirSync(gradleBase) : [])).map((n) => path.join(gradleBase, n))) {
    const cand = path.join(dir, 'bin', bat('gradle'));
    if (fs.existsSync(cand)) {
      gradleBin = cand;
      break;
    }
  }
  if (!gradleBin) {
    const wrapper = path.join(ROOT, 'android', IS_WIN ? 'gradlew.bat' : 'gradlew');
    if (fs.existsSync(wrapper)) gradleBin = wrapper;
  }

  // ---- build-tools ----
  let buildTools = null;
  let buildToolsVersion = null;
  if (androidHome) {
    const btBase = path.join(androidHome, 'build-tools');
    for (const dir of sortVersionsDesc(fs.existsSync(btBase) ? fs.readdirSync(btBase) : [])) {
      const full = path.join(btBase, dir);
      if (fs.existsSync(path.join(full, exe('aapt2')))) {
        buildTools = full;
        buildToolsVersion = dir;
        break;
      }
    }
  }

  const platformTools = androidHome ? path.join(androidHome, 'platform-tools') : null;

  return {
    javaHome,
    androidHome,
    platformTools,
    gradleUserHome,
    gradleBin,
    gradleFromWrapper: gradleBin === path.join(ROOT, 'android', IS_WIN ? 'gradlew.bat' : 'gradlew'),
    buildTools,
    buildToolsVersion,
    aapt2: buildTools ? path.join(buildTools, exe('aapt2')) : null,
    apksigner: buildTools ? path.join(buildTools, bat('apksigner')) : null,
    apksignerJar: buildTools && fs.existsSync(path.join(buildTools, 'lib', 'apksigner.jar')) ? path.join(buildTools, 'lib', 'apksigner.jar') : null,
    zipalign: buildTools ? path.join(buildTools, exe('zipalign')) : null,
    keytool: javaHome ? path.join(javaHome, 'bin', exe('keytool')) : null,
    java: javaHome ? path.join(javaHome, 'bin', exe('java')) : null,
  };
}

export function buildEnv(tc) {
  const env = { ...process.env };
  // 注意：Windows 上展开 process.env 后键名通常是 `Path`，直接赋 env.PATH 会制造两个仅大小写不同的键，
  // 子进程里可能丢失 System32，导致 tar 等系统工具找不到。这里统一写回原来的键名。
  const pathKey = Object.keys(env).find((k) => k.toLowerCase() === 'path') ?? (IS_WIN ? 'Path' : 'PATH');
  if (tc.javaHome) env.JAVA_HOME = tc.javaHome;
  if (tc.androidHome) {
    env.ANDROID_HOME = tc.androidHome;
    env.ANDROID_SDK_ROOT = tc.androidHome;
  }
  if (tc.gradleUserHome) env.GRADLE_USER_HOME = tc.gradleUserHome;
  const extra = [
    tc.javaHome ? path.join(tc.javaHome, 'bin') : null,
    tc.platformTools,
    tc.buildTools,
  ].filter(Boolean);
  env[pathKey] = [...extra, env[pathKey] ?? ''].filter(Boolean).join(';');
  if (pathKey !== 'PATH' && env.PATH) delete env.PATH;
  return env;
}

/** 运行子进程，实时透传输出并写入日志（覆盖写）。返回退出码。 */
export function run(cmd, args, { cwd = ROOT, env = process.env, logFile = null, shell = false, quiet = false } = {}) {
  return new Promise((resolve) => {
    let log = null;
    if (logFile) {
      fs.mkdirSync(path.dirname(logFile), { recursive: true });
      log = fs.createWriteStream(logFile, { encoding: 'utf8' });
      log.write(`$ ${cmd} ${args.join(' ')}\n`);
    }
    // Windows 上 .bat/.cmd 必须经 shell 启动（Node 会正确包装 cmd.exe /d /s /c）。
    // 注意：不能自行用 cmd.exe + 带引号 args 启动，Node 会按 CRT 规则转义引号，cmd 无法识别。
    const useShell = shell || (IS_WIN && /\.(bat|cmd)$/i.test(cmd));
    const child = spawn(cmd, args, { cwd, env, shell: useShell, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    const onData = (chunk) => {
      log?.write(chunk);
      if (!quiet) process.stdout.write(chunk);
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('error', (err) => {
      const msg = `[run] 无法启动 ${cmd}: ${err.message}\n`;
      log?.write(msg);
      if (!quiet) process.stderr.write(msg);
      log?.end();
      resolve(1);
    });
    child.on('close', (code) => {
      const exitCode = code ?? 1;
      if (logFile) {
        log.write(`\n[exit] ${exitCode}\n`);
        log.end();
      }
      resolve(exitCode);
    });
  });
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes)) return 'n/a';
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}
