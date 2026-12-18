param(
  [string]$ApkPath = ''
)

$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent $PSScriptRoot
$desktop = [Environment]::GetFolderPath('Desktop')
$wscript = Join-Path $env:WINDIR 'System32\wscript.exe'
$vbs = Join-Path $project 'scripts\launch-member-radar.vbs'
$ico = Join-Path $project 'public\icons\app-icon.ico'
$shortcutPath = Join-Path $desktop '会员雷达.lnk'

if (-not (Test-Path $vbs)) { throw "找不到启动脚本：$vbs" }
if (-not (Test-Path $ico)) { throw "找不到图标：$ico（请先运行 scripts/build-ico.py）" }

# 1) 桌面快捷方式
$ws = New-Object -ComObject WScript.Shell
$sc = $ws.CreateShortcut($shortcutPath)
$sc.TargetPath = $wscript
$sc.Arguments = '"' + $vbs + '"'
$sc.WorkingDirectory = $project
$sc.IconLocation = $ico + ',0'
$sc.Description = '会员雷达 · 国产应用会员价格与关注清单'
$sc.WindowStyle = 1
$sc.Save()
Write-Output "快捷方式已创建：$shortcutPath"

# 2) 手机安装包目录
$bundleDir = Join-Path $desktop '会员雷达-手机安装'
New-Item -ItemType Directory -Force -Path $bundleDir | Out-Null

Get-ChildItem $bundleDir -Filter '会员雷达-v*-Android*.apk' -ErrorAction SilentlyContinue | Remove-Item -Force
$debugApk = Join-Path $project 'release\huiyuan-radar-0.3.0-debug.apk'
$releaseApk = Join-Path $project 'release\huiyuan-radar-0.3.0-release.apk'
$copied = @()
if (Test-Path $debugApk) {
  $dest = Join-Path $bundleDir '会员雷达-v0.3.0-Android测试版.apk'
  Copy-Item $debugApk $dest -Force
  $copied += $dest
  Write-Output "APK 已复制：$dest ($([math]::Round((Get-Item $dest).Length / 1MB, 2)) MB)"
}
if (Test-Path $releaseApk) {
  $dest = Join-Path $bundleDir '会员雷达-v0.3.0-Android精简版.apk'
  Copy-Item $releaseApk $dest -Force
  $copied += $dest
  Write-Output "APK 已复制：$dest ($([math]::Round((Get-Item $dest).Length / 1MB, 2)) MB)"
}
if ($copied.Count -eq 0) {
  Write-Warning '尚未找到 APK，仅创建快捷方式与说明文件。'
}

# 3) 使用说明
$lanUrls = @()
try {
  $lanUrls = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } |
    ForEach-Object { "http://$($_.IPAddress):4173/" }
} catch { }

$lanLine = if ($lanUrls.Count -gt 0) { ($lanUrls -join ' 或 ') } else { '（未检测到局域网地址）' }
$apkLine = if ($copied.Count -gt 0) {
@'
Android 手机：把本文件夹里的 APK 传到手机安装（需允许“安装未知应用”）。
- 推荐先装「会员雷达-v0.3.0-Android测试版.apk」（debug，未开 R8，更稳）。
- 想省空间可试「会员雷达-v0.3.0-Android精简版.apk」（R8 优化，体积更小）；如遇运行问题换回测试版。
- 两者同包名、同 debug 签名，同一手机只装一个，可互相覆盖；均为测试签名，不是商店发布包。
- 当前 APK 内置构建时价格库；手机端要自动实时更新，需要部署公网 HTTPS 实时服务并在构建时设置 VITE_CATALOG_URL（见项目 README / docs/LIVE_UPDATE.md）。
'@
} else {
  'Android 安装包尚在生成，稍后可重新运行 scripts/package-desktop.ps1。'
}

$content = @"
会员雷达 · 使用说明（V0.3）
========================================

一、电脑上直接打开
双击桌面上的「会员雷达」快捷方式。
- 它会在后台启动本地实时服务（http://127.0.0.1:4173/），并用 Chrome / Edge 的 App 模式打开一个独立窗口。
- 实时服务会在后台自动核验 App Store 渠道价格（默认每 30 分钟），页面会自动更新；无需手动刷新。
- 首次启动可能需要几秒；如果窗口没弹出，可稍等后重新双击。
- 关闭窗口不会自动停止后台服务，它只占用很小的内存。

二、装到手机
$apkLine

iPhone：当前可先用手机浏览器打开局域网地址，再通过 Safari「分享 → 添加到主屏幕」作为 PWA 使用。
- 局域网地址：$lanLine
- 需要手机与电脑在同一 Wi-Fi；如果 IP 变化，以 scripts/live-server.mjs 启动时输出的地址为准。
- 要正式上架国区 App Store，还需要 Apple Developer 账号、Mac/Xcode 构建、APP 备案、隐私政策与审核合规等，详见项目 docs/APP_STORE_CN_ACTION_PLAN.md。
- iOS 工程、安全模式包、App Store 截图与法务页面模板已准备好；当前等待主体/域名/备案信息与 Mac 构建。

三、目前的数据口径
- 价格库现为 266 个国产应用、1,286 个订阅方案、16 大品类、7 类订阅形态（个人 / 学生 / 家庭 / TV / 联合 / 新人 / 其他）。
- 覆盖 AI、视频、体育、音乐、阅读、网盘办公、设计剪辑、学习考试、健康医疗、生活美食、电商购物、出行旅行、社交婚恋、游戏加速、母婴亲子、金融理财。
- 价格来自官网/官方 App Store 内购/公开活动页，详情页附来源与核验日期；部分活动价来自公开报道，最终以官方结算页为准。
- 当前采用「自动核验 + 人工复核」：App Store 渠道方案由实时服务自动核验（默认 30 分钟）；官网活动价/学生/联合/首月优惠等仍由人工复核，可能略有滞后。
- 系统级推送尚未接入：到价提醒仅在应用内生效，应用关闭时不会弹出系统通知。

四、数据更新（给维护者）
- 修改 research/*.json 后：pnpm merge:data → pnpm build → 重新打包/刷新。
- 手动刷新 App Store 渠道价格：pnpm refresh:prices（写入 live-data/，不改人工基线）。
- 部署时通过 VITE_CATALOG_URL 指定远程 catalog.json；实时服务：pnpm live。
- 详细说明见项目 README.md。

五、免责声明
应用名称、图标与商标来自公开 App Store 信息，版权归各自开发者所有；本应用仅用于价格信息展示，不构成购买建议。会员价格、权益与活动规则以官方结算页为准。
"@
$notePath = Join-Path $bundleDir '使用说明.txt'
Set-Content -Path $notePath -Value $content -Encoding UTF8
Write-Output "使用说明已写入：$notePath"
