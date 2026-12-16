<#
.SYNOPSIS
  会员雷达 · Android 打包工具链一键还原（便携 JDK 21 + Android SDK + Gradle 9.8.2）

.DESCRIPTION
  本机不安装 Java / Android Studio，全部组件放在项目上级的 .toolchains/ 目录
  （默认 C:\Users\mFct1\OneDrive\Projects\.toolchains），不修改系统全局环境变量。
  脚本可重复执行：已存在的组件会跳过下载与解压。

  之后运行 `pnpm run android:build` 即可打包；本脚本只在换机器/工具链丢失时需要。

.NOTES
  已验证版本（2026-12，Capacitor 9.2.0 / AGP 9.4.1 / compileSdk 37）：
    - Temurin JDK 21.0.13.1+2（清华 Adoptium 镜像；GitHub 直连在本机不可用）
    - Android cmdline-tools 11076708（dl.google.com）
    - platforms;android-37.0、build-tools;37.0.0、platform-tools（sdkmanager）
    - Gradle 9.8.2（腾讯云镜像；services.gradle.org 会跳转 GitHub）
#>
param(
  [string]$ToolchainRoot = (Join-Path (Split-Path $PSScriptRoot -Parent) '..\.toolchains'),
  [switch]$Force
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$JdkUrl    = 'https://mirrors.tuna.tsinghua.edu.cn/Adoptium/21/jdk/x64/windows/OpenJDK21U-jdk_x64_windows_hotspot_21.0.13.1_2.zip'
$JdkFile   = 'OpenJDK21U-jdk_x64_windows_hotspot_21.0.13.1_2.zip'
$CmdlineUrl = 'https://dl.google.com/android/repository/commandlinetools-win-11076708_latest.zip'
$GradleUrl = 'https://mirrors.cloud.tencent.com/gradle/gradle-9.8.2-bin.zip'
$GradleFile = 'gradle-9.8.2-bin.zip'
$BuildTools = '37.0.0'
$Platform   = 'platforms;android-37.0'

$ToolchainRoot = [System.IO.Path]::GetFullPath($ToolchainRoot)
$dl = Join-Path $ToolchainRoot 'dl'
$jdkBase = Join-Path $ToolchainRoot 'jdk'
$sdkBase = Join-Path $ToolchainRoot 'android-sdk'
$gradleBase = Join-Path $ToolchainRoot 'gradle'
New-Item -ItemType Directory -Force -Path $dl, $jdkBase, $sdkBase, $gradleBase | Out-Null

function Get-RemoteFile([string]$Url, [string]$OutFile) {
  if ((Test-Path $OutFile) -and -not $Force) {
    Write-Host "[setup] 已存在，跳过下载：$OutFile"
    return
  }
  Write-Host "[setup] 下载：$Url"
  & curl.exe -L --fail --retry 3 --retry-delay 2 -o $OutFile $Url
  if ($LASTEXITCODE -ne 0) { throw "下载失败：$Url（exit $LASTEXITCODE）" }
  Write-Host ("[setup] 完成：{0:N1} MB" -f ((Get-Item $OutFile).Length / 1MB))
}

# 1) Temurin JDK 21
$jdkDir = Get-ChildItem $jdkBase -Directory -ErrorAction SilentlyContinue | Where-Object { Test-Path (Join-Path $_.FullName 'bin\java.exe') } | Select-Object -First 1
if (-not $jdkDir -or $Force) {
  Get-RemoteFile $JdkUrl (Join-Path $dl $JdkFile)
  Write-Host '[setup] 解压 JDK…'
  & tar.exe -xf (Join-Path $dl $JdkFile) -C $jdkBase
  if ($LASTEXITCODE -ne 0) { throw 'JDK 解压失败' }
  $jdkDir = Get-ChildItem $jdkBase -Directory | Where-Object { Test-Path (Join-Path $_.FullName 'bin\java.exe') } | Select-Object -First 1
}
$JAVA_HOME = $jdkDir.FullName
Write-Host "[setup] JAVA_HOME = $JAVA_HOME"

# 2) Android command-line tools
$sdkmanager = Join-Path $sdkBase 'cmdline-tools\latest\bin\sdkmanager.bat'
if (-not (Test-Path $sdkmanager) -or $Force) {
  Get-RemoteFile $CmdlineUrl (Join-Path $dl 'commandlinetools-win.zip')
  Write-Host '[setup] 解压 Android cmdline-tools…'
  New-Item -ItemType Directory -Force -Path (Join-Path $sdkBase 'cmdline-tools') | Out-Null
  & tar.exe -xf (Join-Path $dl 'commandlinetools-win.zip') -C (Join-Path $sdkBase 'cmdline-tools')
  if ($LASTEXITCODE -ne 0) { throw 'cmdline-tools 解压失败' }
  $inner = Join-Path $sdkBase 'cmdline-tools\cmdline-tools'
  if (Test-Path $inner) { Move-Item $inner (Join-Path $sdkBase 'cmdline-tools\latest') -Force }
}

# 3) SDK 组件（platform-tools / platform / build-tools）
$env:JAVA_HOME = $JAVA_HOME
$env:ANDROID_HOME = $sdkBase
$env:ANDROID_SDK_ROOT = $sdkBase
$env:Path = (Join-Path $JAVA_HOME 'bin') + ';' + (Join-Path $sdkBase 'cmdline-tools\latest\bin') + ';' + $env:Path

if (-not (Test-Path (Join-Path $sdkBase "build-tools\$BuildTools\aapt2.exe")) -or -not (Test-Path (Join-Path $sdkBase 'platforms\android-37.0')) -or $Force) {
  Write-Host '[setup] 接受 SDK 许可并安装 platform-tools / platforms;android-37.0 / build-tools;37.0.0…'
  ("y`n" * 60) | & $sdkmanager --licenses 2>&1 | Out-Null
  & $sdkmanager --install 'platform-tools' $Platform "build-tools;$BuildTools" 2>&1 | Out-Host
  if ($LASTEXITCODE -ne 0) { throw "sdkmanager 安装失败（exit $LASTEXITCODE）" }
}

# 4) Gradle 9.8.2（与 Capacitor 9.2.0 模板的 gradle-wrapper 版本一致）
$gradleBin = Get-ChildItem $gradleBase -Directory -ErrorAction SilentlyContinue | Where-Object { Test-Path (Join-Path $_.FullName 'bin\gradle.bat') } | Select-Object -First 1
if (-not $gradleBin -or $Force) {
  Get-RemoteFile $GradleUrl (Join-Path $dl $GradleFile)
  Write-Host '[setup] 解压 Gradle…'
  & tar.exe -xf (Join-Path $dl $GradleFile) -C $gradleBase
  if ($LASTEXITCODE -ne 0) { throw 'Gradle 解压失败' }
}

# 5) 汇总验证
Write-Host ''
Write-Host '[setup] 工具链就绪：'
& (Join-Path $JAVA_HOME 'bin\java.exe') -version 2>&1 | Select-Object -First 1 | ForEach-Object { Write-Host "  JDK    : $_" }
Write-Host "  SDK    : $sdkBase"
Write-Host "  Gradle : $(Join-Path $gradleBase 'gradle-9.8.2\bin\gradle.bat')"
Write-Host "  build-tools: $((Get-ChildItem (Join-Path $sdkBase 'build-tools') -Directory | Select-Object -ExpandProperty Name) -join ', ')"
Write-Host ''
Write-Host '下一步：pnpm run android:build'
