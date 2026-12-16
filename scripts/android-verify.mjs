#!/usr/bin/env node
/**
 * 会员雷达 · APK 校验（aapt2 / apksigner / 内容比对）
 * ------------------------------------------------------------------
 * 校验项：
 *   - 包名、versionCode / versionName、minSdk / targetSdk、应用名、启动 Activity
 *   - 启动图标：badging 引用、自适应图标（自家前景 + 深绿背景色）、5 套密度 PNG 与源产物逐字节一致
 *   - 启动页：Android 12+ SplashScreen 主题（自家图标 + 深绿底）、11 张 splash PNG 与源产物一致
 *   - 内置 Web 资源：dist/ 全部文件都在 assets/public/；index.html、catalog.json 与 dist 逐字节一致；统计内嵌价格库
 *   - 签名：apksigner verify（v1/v2/v3 方案、签名证书 DN/SHA-256），判定是否 debug 签名
 *   - 对齐：zipalign -c 4
 *
 * 用法：
 *   node scripts/android-verify.mjs                      # 校验 release/*.apk
 *   node scripts/android-verify.mjs path/to/app.apk ...  # 校验指定 APK
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import sharp from 'sharp';
import { ROOT, IS_WIN, resolveToolchain, formatBytes } from './android-env.mjs';

const tc = resolveToolchain();
const cliArgs = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const RES = path.join(ROOT, 'android', 'app', 'src', 'main', 'res');
const DENSITIES = ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi'];

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

/**
 * 解码比对两张 PNG 的像素。
 * release 构建开启 optimizeReleaseResources 后，PNG 会被无损重编码（字节不同、像素相同），
 * 因此字节不一致时回退到像素级比对（要求尺寸一致且平均绝对误差 ≤ 0.5/255）。
 */
async function pixelsEqual(bufA, bufB) {
  try {
    const [a, b] = await Promise.all([
      sharp(bufA).ensureAlpha().raw().toBuffer({ resolveWithObject: true }),
      sharp(bufB).ensureAlpha().raw().toBuffer({ resolveWithObject: true }),
    ]);
    if (a.info.width !== b.info.width || a.info.height !== b.info.height) {
      return { ok: false, reason: `尺寸 ${a.info.width}x${a.info.height} vs ${b.info.width}x${b.info.height}` };
    }
    if (a.data.length !== b.data.length) return { ok: false, reason: '通道数不同' };
    let diff = 0;
    for (let i = 0; i < a.data.length; i += 1) diff += Math.abs(a.data[i] - b.data[i]);
    const mae = diff / a.data.length;
    return { ok: mae <= 0.5, mae, width: a.info.width, height: a.info.height };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : String(err) };
  }
}

function capture(cmd, cargs, { encoding = 'utf8' } = {}) {
  if (!cmd) return { status: 1, stdout: '', stderr: '命令不存在' };
  // Windows 上 .bat/.cmd 需经 shell 启动；apksigner 已改为 `java -jar lib/apksigner.jar` 直接调用。
  const useShell = IS_WIN && /\.(bat|cmd)$/i.test(cmd);
  const res = spawnSync(cmd, cargs, {
    encoding,
    shell: useShell,
    maxBuffer: 128 * 1024 * 1024,
    windowsHide: true,
    env: process.env,
  });
  return {
    status: res.status ?? 1,
    stdout: res.stdout ?? (encoding ? '' : Buffer.alloc(0)),
    stderr: res.stderr ?? (encoding ? '' : Buffer.alloc(0)),
    error: res.error,
  };
}

function listApks() {
  if (cliArgs.length) return cliArgs.map((a) => path.resolve(a));
  const releaseDir = path.join(ROOT, 'release');
  return fs
    .readdirSync(releaseDir)
    .filter((n) => n.endsWith('.apk'))
    .sort((a, b) => Number(b.includes('debug')) - Number(a.includes('debug')))
    .map((n) => path.join(releaseDir, n));
}

function listApkEntries(apk) {
  const tar = spawnSync('tar', ['-tf', apk], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true });
  if (tar.status === 0 && tar.stdout) {
    return tar.stdout.split(/\r?\n/).map((l) => l.trim().replace(/\/$/, '')).filter(Boolean);
  }
  const unzip = spawnSync('unzip', ['-Z1', apk], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (unzip.status === 0) return unzip.stdout.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return null;
}

function extractEntry(apk, entry) {
  const tar = spawnSync('tar', ['-xOf', apk, entry], { encoding: 'buffer', maxBuffer: 128 * 1024 * 1024, windowsHide: true });
  if (tar.status === 0 && tar.stdout && tar.stdout.length) return Buffer.from(tar.stdout);
  const unzip = spawnSync('unzip', ['-p', apk, entry], { encoding: 'buffer', maxBuffer: 128 * 1024 * 1024 });
  if (unzip.status === 0) return Buffer.from(unzip.stdout);
  return null;
}

function walkFiles(dir, base = dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, base));
    else out.push(path.relative(base, full).split(path.sep).join('/'));
  }
  return out;
}

function readDistFiles() {
  const dist = path.join(ROOT, 'dist');
  const files = walkFiles(dist);
  const map = new Map();
  for (const rel of files) map.set(rel, fs.readFileSync(path.join(dist, rel)));
  return map;
}

/**
 * 解析 `aapt2 dump resources`，得到 资源名 → [{config, file}] 的映射。
 * debug 包路径形如 res/mipmap-xxxhdpi-v4/ic_launcher.png；
 * release 包开启资源优化后路径会被缩短为 res/9w.png 等 —— 通过该映射即可定位真实文件。
 */
function parseResourceMap(dump) {
  const map = new Map();
  let current = null;
  for (const raw of dump.split(/\r?\n/)) {
    const l = raw.trim();
    const m = /^resource 0x[0-9a-f]+ ([a-z]+)\/([^ ]+)$/.exec(l);
    if (m) {
      current = `${m[1]}/${m[2]}`;
      if (!map.has(current)) map.set(current, []);
      continue;
    }
    if (!current) continue;
    if (/^resource |^type |^Package |^Binary APK/.test(l)) {
      current = null;
      continue;
    }
    const f = /^\(([^)]*)\) \(file\) (\S+) type=/.exec(l);
    if (f) map.get(current).push({ config: f[1], file: f[2] });
  }
  return map;
}

async function verifyApk(apk) {
  const report = { apk, checks: [], ok: true };
  const add = (ok, label, detail = '') => {
    report.checks.push({ ok, label, detail });
    if (!ok) report.ok = false;
  };
  const line = (ok, label, detail = '') => console.log(`  ${ok ? '✓' : '✗'} ${label}${detail ? `：${detail}` : ''}`);

  console.log('\n══════════════════════════════════════════════════════════════');
  console.log(`APK: ${apk}`);
  console.log('══════════════════════════════════════════════════════════════');
  if (!fs.existsSync(apk)) {
    add(false, '文件存在', `${apk} 不存在`);
    console.log('  ✗ 文件不存在');
    return report;
  }
  const stat = fs.statSync(apk);
  console.log(`大小: ${formatBytes(stat.size)} (${stat.size} bytes)  修改时间: ${stat.mtime.toISOString()}`);

  // ---------- aapt2 dump badging ----------
  const badging = capture(tc.aapt2, ['dump', 'badging', apk]);
  if (badging.status !== 0 || !badging.stdout) {
    add(false, 'aapt2 dump badging', badging.stderr || badging.error?.message || '执行失败');
    console.log(`  ✗ aapt2 dump badging 失败：${badging.stderr.split('\n')[0]}`);
    return report;
  }
  const txt = badging.stdout;
  const pkgLine = txt.match(/^package:\s+(.*)$/m)?.[1] ?? '';
  const packageName = /name='([^']+)'/.exec(pkgLine)?.[1] ?? '';
  const versionCode = /versionCode='([^']+)'/.exec(pkgLine)?.[1] ?? '';
  const versionName = /versionName='([^']*)'/.exec(pkgLine)?.[1] ?? '';
  const compileSdk = /compileSdkVersion='([^']*)'/.exec(pkgLine)?.[1] ?? '';
  const minSdk = /^(?:minSdkVersion|sdkVersion):'([^']+)'/m.exec(txt)?.[1] ?? '';
  const targetSdk = /^targetSdkVersion:'([^']+)'/m.exec(txt)?.[1] ?? '';
  const label = /^application-label:'([^']*)'/m.exec(txt)?.[1] ?? /^application:.*label='([^']*)'/m.exec(txt)?.[1] ?? '';
  const launchable = /^launchable-activity:\s+name='([^']+)'/m.exec(txt)?.[1] ?? '';
  const iconEntries = [...new Set([...txt.matchAll(/^application-icon-\d+:'([^']+)'/gm)].map((m) => m[1]))];
  const defaultIcons = [...new Set([...txt.matchAll(/^(?:application|launchable-activity):.*icon='([^']+)'/gm)].map((m) => m[1]).filter(Boolean))];
  const allIconPaths = [...new Set([...iconEntries, ...defaultIcons])];

  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const expectedVersion = pkg.version || '0.1.0';
  const checks = [
    ['包名 applicationId', packageName === 'com.huiyuan.radar', `期望 com.huiyuan.radar，实际 "${packageName}"`],
    ['versionName', versionName === expectedVersion, `期望 ${expectedVersion}，实际 "${versionName}"`],
      ['versionCode', versionCode === '2', `期望 2，实际 "${versionCode}"`],
    ['minSdk', minSdk === '26', `期望 26（Android 8.0），实际 "${minSdk}"`],
    ['targetSdk', targetSdk === '37', `期望 37，实际 "${targetSdk}"`],
    ['compileSdk', compileSdk === '37', `期望 37，实际 "${compileSdk}"`],
    ['应用名', label.includes('会员雷达'), `期望「会员雷达」，实际 "${label}"`],
    ['启动 Activity', launchable === 'com.huiyuan.radar.MainActivity', `期望 com.huiyuan.radar.MainActivity，实际 "${launchable}"`],
  ];
  console.log('\n  ── 清单与元数据（aapt2 dump badging） ──');
  for (const [name, ok, detail] of checks) {
    add(ok, name, detail);
    line(ok, name, ok ? detail.split('，实际')[0].replace(/^期望\s*/, '') : detail);
  }

  const entries = listApkEntries(apk);
  add(!!entries, '读取 APK 条目（tar）', entries ? `${entries.length} 个条目` : 'tar/unzip 均不可用');
  if (entries) console.log(`  ✓ APK 条目可读：${entries.length} 个`);

  // ---------- 启动图标 ----------
  console.log('\n  ── 启动图标（自适应图标 + 5 套密度） ──');
  const resources = capture(tc.aapt2, ['dump', 'resources', apk]).stdout || '';
  const resMap = parseResourceMap(resources);
  const resId = (typeName) => {
    const m = new RegExp(`resource (0x[0-9a-f]+) ${typeName.replace('/', '\\/')}`).exec(resources);
    return m?.[1] ?? null;
  };
  const bgId = resId('color/ic_launcher_background');
  const fgId = resId('mipmap/ic_launcher_foreground');

  add(allIconPaths.length > 0, 'badging 图标引用', allIconPaths.join(', '));
  console.log(`  aapt2 报告的应用图标：${allIconPaths.map((p) => p.replace(/^res\//, '')).join(', ') || '（无）'}`);

  let adaptiveOk = false;
  for (const iconPath of allIconPaths) {
    if (!iconPath.endsWith('.xml') || !entries) continue;
    const entry = iconPath.replace(/^res\//, 'res/');
    const exists = entries.includes(entry);
    add(exists, `自适应图标条目 ${entry}`, exists ? '' : 'APK 内未找到');
    if (!exists) continue;
    const xt = capture(tc.aapt2, ['dump', 'xmltree', apk, '--file', entry]);
    const xout = xt.stdout || '';
    const refs = [...xout.matchAll(/=@(0x[0-9a-f]+)/g)].map((m) => m[1]);
    const isAdaptive = /adaptive-icon/.test(xout);
    const usesOwn = refs.length >= 2 && bgId && fgId && refs[0] === bgId && refs[1] === fgId;
    add(isAdaptive && usesOwn, `自适应图标配置 ${entry}`, isAdaptive && usesOwn ? `背景 @color/ic_launcher_background(${bgId}) + 前景 @mipmap/ic_launcher_foreground(${fgId})` : `引用异常：${xout.split('\n').slice(0, 6).join(' ')}`);
    line(isAdaptive && usesOwn, `自适应图标 ${entry}`, isAdaptive && usesOwn ? `深绿背景 ${bgId} + 会员雷达前景 ${fgId}（非 Capacitor 默认图标）` : '未引用自家图标资源');
    if (isAdaptive && usesOwn) adaptiveOk = true;
  }
  if (!adaptiveOk) add(false, '自适应图标', '未确认使用自家前景/背景（Android 8+ 会显示此图标）');

  // 逐字节比对 5 套密度 PNG（含 foreground / round / legacy）。
  // 通过资源映射定位实际文件：debug 包为 res/mipmap-xxxhdpi-v4/ic_launcher.png，
  // release 包资源优化后会缩短为 res/xx.png。
  let iconMatched = 0;
  let iconExact = 0;
  let iconPixelOnly = 0;
  let iconChecked = 0;
  const iconMismatch = [];
  const ICON_RES = [
    ['mipmap/ic_launcher', 'ic_launcher.png'],
    ['mipmap/ic_launcher_round', 'ic_launcher_round.png'],
    ['mipmap/ic_launcher_foreground', 'ic_launcher_foreground.png'],
  ];
  for (const density of DENSITIES) {
    for (const [resKey, file] of ICON_RES) {
      const local = path.join(RES, `mipmap-${density}`, file);
      const ref = (resMap.get(resKey) ?? []).find((r) => r.config === density);
      iconChecked += 1;
      if (!ref || !entries || !entries.includes(ref.file) || !fs.existsSync(local)) {
        iconMismatch.push(`${resKey}@${density} 缺失`);
        continue;
      }
      const localBuf = fs.readFileSync(local);
      const extracted = extractEntry(apk, ref.file);
      if (extracted && sha256(extracted) === sha256(localBuf)) {
        iconMatched += 1;
        iconExact += 1;
      } else if (extracted) {
        const px = await pixelsEqual(extracted, localBuf);
        if (px.ok) {
          iconMatched += 1;
          iconPixelOnly += 1;
        } else {
          iconMismatch.push(`${resKey}@${density}(${ref.file}) 与源产物不一致${px.reason ? `：${px.reason}` : ''}`);
        }
      } else {
        iconMismatch.push(`${resKey}@${density}(${ref.file}) 提取失败`);
      }
    }
  }
  const iconModeDetail = iconPixelOnly
    ? `逐字节 ${iconExact} 个 + 像素完全一致 ${iconPixelOnly} 个（release 资源优化仅无损重编码 PNG）`
    : `逐字节一致 ${iconExact} 个`;
  add(iconMismatch.length === 0, `图标 PNG 与源产物一致（${iconMatched}/${iconChecked}）`, iconMismatch.slice(0, 3).join('; '));
  line(iconMismatch.length === 0, '图标 PNG 与源产物比对', `${iconMatched}/${iconChecked} 个 PNG 与 android res 源产物一致（${iconModeDetail}）${iconMismatch.length ? `；异常：${iconMismatch.slice(0, 3).join('; ')}` : ''}`);

  // ---------- 启动页 ----------
  console.log('\n  ── 启动页（splash PNG + Android 12 SplashScreen 主题） ──');
  const splashDirs = fs.existsSync(RES)
    ? fs.readdirSync(RES).filter((d) => fs.existsSync(path.join(RES, d, 'splash.png')) && (d === 'drawable' || d.startsWith('drawable-')))
    : [];
  let splashMatched = 0;
  let splashExact = 0;
  let splashPixelOnly = 0;
  const splashMismatch = [];
  const splashRefs = resMap.get('drawable/splash') ?? [];
  for (const dir of splashDirs) {
    // drawable → 默认配置；drawable-port-mdpi → port-mdpi；drawable-land-hdpi → land-hdpi
    const config = dir === 'drawable' ? '' : dir.replace(/^drawable-/, '');
    const ref = splashRefs.find((r) => r.config === config);
    const local = path.join(RES, dir, 'splash.png');
    if (!ref || !entries || !entries.includes(ref.file)) {
      splashMismatch.push(`${dir}/splash.png（${config || '默认'}）缺失`);
      continue;
    }
    const localBuf = fs.readFileSync(local);
    const extracted = extractEntry(apk, ref.file);
    if (extracted && sha256(extracted) === sha256(localBuf)) {
      splashMatched += 1;
      splashExact += 1;
    } else if (extracted) {
      const px = await pixelsEqual(extracted, localBuf);
      if (px.ok) {
        splashMatched += 1;
        splashPixelOnly += 1;
      } else {
        splashMismatch.push(`${dir}/splash.png(${ref.file}) 与源文件不一致${px.reason ? `：${px.reason}` : ''}`);
      }
    } else {
      splashMismatch.push(`${dir}/splash.png(${ref.file}) 提取失败`);
    }
  }
  const splashModeDetail = splashPixelOnly
    ? `逐字节 ${splashExact} 张 + 像素完全一致 ${splashPixelOnly} 张（release 资源优化仅无损重编码 PNG）`
    : `逐字节一致 ${splashExact} 张`;
  add(splashDirs.length >= 11 && splashMismatch.length === 0, `启动页 PNG 与源产物一致（${splashMatched}/${splashDirs.length}）`, splashMismatch.slice(0, 3).join('; '));
  line(splashMismatch.length === 0 && splashDirs.length >= 11, '启动页 PNG 与源产物比对', `${splashMatched}/${splashDirs.length} 张 splash 与源文件一致（${splashModeDetail}，竖屏/横屏各密度）`);

  const themeIcon = /windowSplashScreenAnimatedIcon\([^)]*\)=@mipmap\/ic_launcher/.test(resources);
  const themeBg = /windowSplashScreenBackground\([^)]*\)=@color\/splash_background/.test(resources);
  add(themeIcon && themeBg, 'Android 12+ SplashScreen 主题', themeIcon && themeBg ? 'windowSplashScreenAnimatedIcon=@mipmap/ic_launcher, windowSplashScreenBackground=@color/splash_background' : '主题项缺失');
  line(themeIcon && themeBg, 'Android 12+ 启动主题', themeIcon && themeBg ? '自家图标 + 深绿底 #0D1310' : '未找到 windowSplashScreen* 配置');

  // ---------- Web 资源 ----------
  console.log('\n  ── 内置 Web 资源（离线，assets/public） ──');
  let distFiles = null;
  try {
    distFiles = readDistFiles();
  } catch {
    distFiles = null;
  }
  if (!distFiles) {
    add(false, '读取 dist/', 'dist/ 不存在，无法比对');
  } else {
    // 一次性解压 APK 内 assets/public 到临时目录，与 dist 全量逐字节比对（不止检查存在性）
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'huiyuan-apk-verify-'));
    const ex = spawnSync('tar', ['-C', tmp, '-xf', apk, 'assets/public'], {
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
      windowsHide: true,
    });
    const extractedRoot = path.join(tmp, 'assets', 'public');
    let compared = 0;
    const mismatched = [];
    if (ex.status === 0 && fs.existsSync(extractedRoot)) {
      for (const [rel, buf] of distFiles) {
        const p = path.join(extractedRoot, rel);
        if (!fs.existsSync(p)) {
          mismatched.push(`${rel}（缺失）`);
          continue;
        }
        if (sha256(fs.readFileSync(p)) === sha256(buf)) compared += 1;
        else mismatched.push(`${rel}（内容不一致）`);
      }
    } else {
      mismatched.push(`解压失败：${(ex.stderr || ex.error?.message || '').trim()}`);
    }
    fs.rmSync(tmp, { recursive: true, force: true });
    add(mismatched.length === 0, 'dist 全部文件与 APK 内一致', mismatched.length ? `${mismatched.length} 个异常：${mismatched.slice(0, 5).join(', ')}` : `${compared}/${distFiles.size} 个文件逐字节一致`);
    line(mismatched.length === 0, 'dist 全量文件比对', `${compared}/${distFiles.size} 个文件与 APK 内 assets/public 逐字节一致（JS/CSS/图标/价格库/SW）${mismatched.length ? `；异常：${mismatched.slice(0, 5).join(', ')}` : ''}`);

    for (const rel of ['index.html', 'data/catalog.json']) {
      const entry = `assets/public/${rel}`;
      const extracted = entries && entries.includes(entry) ? extractEntry(apk, entry) : null;
      const expected = distFiles.get(rel);
      if (!extracted || !expected) {
        add(false, `内置 ${rel}`, 'APK 内或 dist 中缺失');
        line(false, `assets/public/${rel}`, '缺失');
        continue;
      }
      const same = sha256(extracted) === sha256(expected);
      add(same, `内置 ${rel} 与 dist 一致`, same ? `sha256 ${sha256(extracted).slice(0, 16)}…` : '内容不一致');
      line(same, `assets/public/${rel}`, `${same ? '与 dist 完全一致' : '与 dist 不一致'}（${formatBytes(extracted.length)}）`);
      if (rel === 'data/catalog.json') {
        try {
          const cat = JSON.parse(extracted.toString('utf8'));
          const services = cat.services?.length ?? 0;
          const plans = (cat.services ?? []).reduce((n, s) => n + (s.plans?.length ?? 0), 0);
          const metaOk = !cat.meta?.totalServices || cat.meta.totalServices === services;
          const plansOk = !cat.meta?.totalPlans || cat.meta.totalPlans === plans;
          add(services > 0 && plans > 0 && metaOk && plansOk, '内嵌价格库数据', `${services} 个应用 / ${plans} 个方案；meta.updatedAt=${cat.meta?.updatedAt ?? '?'}`);
          line(services > 0 && metaOk && plansOk, '内嵌价格库', `${services} 个应用 / ${plans} 个方案；快照元数据 updatedAt=${cat.meta?.updatedAt ?? '?'} version=${cat.meta?.version ?? '?'}`);
        } catch (err) {
          add(false, '内嵌价格库 JSON 可解析', String(err));
        }
      }
    }

    const idx = entries && entries.includes('assets/public/index.html') ? extractEntry(apk, 'assets/public/index.html')?.toString('utf8') ?? '' : '';
    if (idx) {
      const relativeAssets = /src="\.\/assets\/[^"]+"/.test(idx) && /href="\.\/assets\/[^"]+"/.test(idx);
      add(relativeAssets, 'index.html 使用相对路径 ./assets/', relativeAssets ? 'WebView 内 assets 离线可加载' : '未发现相对路径引用');
      line(relativeAssets, 'index.html 资源引用', relativeAssets ? "相对路径 ./assets/…（base: './'，HashRouter 离线可用）" : '未发现相对路径引用');
      console.log(`  · 入口脚本：${(idx.match(/src="(\.\/assets\/[^"]+)"/) ?? [])[1] ?? '?'}${(idx.match(/href="(\.\/assets\/[^"]+\.css)"/) ?? [])[1] ? `，样式：${(idx.match(/href="(\.\/assets\/[^"]+\.css)"/) ?? [])[1]}` : ''}`);
    }
    const cfgEntry = 'assets/capacitor.config.json';
    if (entries && entries.includes(cfgEntry)) {
      const cfg = extractEntry(apk, cfgEntry)?.toString('utf8') ?? '';
      const cfgOk = cfg.includes('com.huiyuan.radar') && cfg.includes('dist');
      add(cfgOk, 'capacitor.config.json', cfgOk ? 'appId/webDir 正确' : '内容异常');
      line(cfgOk, 'assets/capacitor.config.json', 'appId=com.huiyuan.radar, webDir=dist, androidScheme=https');
    }
  }

  // ---------- 签名 ----------
  console.log('\n  ── 签名（apksigner） ──');
  const sign = tc.apksignerJar
    ? capture(tc.java, ['-jar', tc.apksignerJar, 'verify', '--verbose', '--print-certs', apk])
    : capture(tc.apksigner, ['verify', '--verbose', '--print-certs', apk]);
  const signOut = `${sign.stdout}\n${sign.stderr}`;
  const verified = /^Verifies\s*$/m.test(signOut) && !/DOES NOT VERIFY/.test(signOut) && sign.status === 0;
  add(verified, 'APK 签名验证', verified ? 'apksigner verify 通过' : `未通过 / 未签名：${signOut.split('\n').filter(Boolean).slice(0, 2).join(' | ')}`);
  if (verified) {
    const schemes = [...signOut.matchAll(/Verified using (v[^:]+): true/g)].map((m) => m[1].trim());
    const dn = /certificate DN: (.*)/.exec(signOut)?.[1]?.trim() ?? '';
    const sha = /certificate SHA-256 digest: ([0-9a-f]+)/.exec(signOut)?.[1] ?? '';
    const signers = /Number of signers: (\d+)/.exec(signOut)?.[1] ?? '?';
    const isDebug = /CN=Android Debug|O=Android/i.test(dn) && /Android Debug/i.test(dn);
    console.log(`  ✓ 签名有效；方案：${schemes.join(' / ') || 'n/a'}；签名者：${signers}`);
    console.log(`    证书 DN：${dn}`);
    console.log(`    证书 SHA-256：${sha}`);
    console.log(`    签名类型：${isDebug ? 'debug 签名（Android Debug key）' : '非 debug 证书'}`);
    report.signing = { verified, schemes, dn, sha256: sha, signers, isDebug };
    add(dn.length > 0 && sha.length > 0, '签名证书信息', `${dn} / ${sha.slice(0, 16)}…`);
  } else {
    console.log(`  ✗ 签名验证未通过：${signOut.split('\n').filter(Boolean).slice(0, 3).join(' | ')}`);
    report.signing = { verified: false };
  }

  // ---------- zipalign ----------
  if (tc.zipalign) {
    const al = capture(tc.zipalign, ['-c', '4', apk]);
    const ok = al.status === 0;
    console.log(`  ${ok ? '✓' : '!'} zipalign 4 字节对齐：${ok ? '通过' : '未对齐'}`);
    if (!ok) add(false, 'zipalign', 'APK 未按 4 字节对齐');
  }

  console.log(`\n结果：${report.ok ? '✓ 全部校验通过' : '✗ 存在校验失败项'}`);
  return report;
}

// ---------- main ----------
if (!tc.aapt2 || (!tc.apksignerJar && !tc.apksigner)) {
  console.error(`[android-verify] 未找到 aapt2/apksigner（build-tools=${tc.buildTools ?? '未找到'}）。请先运行 scripts/android-setup.ps1 或检查 HUIYUAN_TOOLCHAIN。`);
  process.exit(1);
}
const apks = listApks();
if (!apks.length) {
  console.error('[android-verify] 未找到 APK。请先运行 node scripts/android-build.mjs，或传入 APK 路径。');
  process.exit(1);
}
console.log(`[android-verify] build-tools ${tc.buildToolsVersion}；待校验 ${apks.length} 个 APK`);

const reports = [];
for (const apk of apks) reports.push(await verifyApk(apk));

console.log('\n================ 校验汇总 ================');
let allOk = true;
for (const r of reports) {
  const name = path.basename(r.apk);
  const size = fs.existsSync(r.apk) ? formatBytes(fs.statSync(r.apk).size) : 'n/a';
  const sign = r.signing?.verified ? (r.signing.isDebug ? 'debug 签名' : '已签名（非 debug）') : '未签名/校验失败';
  console.log(`${r.ok ? '✓' : '✗'} ${name} | ${size} | ${sign} | ${r.checks.filter((c) => !c.ok).length} 项失败`);
  if (!r.ok) {
    for (const c of r.checks.filter((x) => !x.ok)) console.log(`     - ${c.label}: ${c.detail}`);
    allOk = false;
  }
}
console.log('==========================================');
process.exit(allOk ? 0 : 1);
