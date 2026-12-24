# Android 离线壳（WebView 本机记录 + 扫码连接电脑）

本目录是“联智续”的轻量原生 Android 包装层。`MainActivity.java` 通过本地拦截 `https://appassets.androidplatform.net/` 加载打包进 APK 的前端资源，禁止外部网页跳转，仅在本应用来源下申请相机/麦克风权限。

- 不连接电脑时：在手机本机离线使用、保存业务记录与跟进记录（刷新后保留）。
- 点击「连接电脑 ›」扫码：配对到同一可信局域网内的电脑工作区，可切回本机或切回电脑协同。

## 哪些文件不入库

`.gitignore` 已排除以下内容，推送源码时不会带上本机工具链、编译产物或签名文件：

- `.tools/`（JDK、Android 编译工具、android.jar、jsQR 包）
- `out/`（中间文件与输出的 APK）
- `*.jks` / `*.keystore` / `*.apk*`

签名文件也不放在项目目录，而是由 `build.ps1` 自动生成在 `%LOCALAPPDATA%\Lianzhixu\signing\`（口令用 Windows DPAPI 加密保存），重装或换机后首次打包会生成新密钥，覆盖安装旧包前请注意签名一致性。

## 准备本机 `.tools/` 工具链

目录结构需与脚本约定一致：

```text
android/.tools/
├── jdk-17.../                 # 任一目录名以 jdk 开头的 JDK 17（bin/java.exe、javac.exe 可用）
├── android-15/                # Android SDK Build-Tools 35 解压目录（含 aapt2.exe、d8.jar、lib/apksigner.jar、zipalign.exe、core-lambda-stubs.jar）
├── android-35/android.jar     # Android SDK Platform 35
└── package/                   # npm 包 jsqr@1.4.0 的解压内容（dist/jsQR.js 与 LICENSE）
```

可用 Android Studio / SDK Manager 安装 Platform 35 与 Build-Tools 35 后复制对应目录到上述位置，或使用官方离线 zip 解压到 `android/.tools/`。jsQR 可通过 Node 官方包管理准备（在 `android/.tools/` 内执行）：

```powershell
New-Item -ItemType Directory -Force .tools | Out-Null
Push-Location .tools
npm.cmd pack jsqr@1.4.0
# 解压生成的 jsqr-1.4.0.tgz，将其中的 package 目录放到当前 .tools/package
Pop-Location
```

## 编译与本地离线校验

在 `android/` 目录执行（或在仓库根目录指定路径）：

```powershell
powershell -ExecutionPolicy Bypass -File android/build.ps1
node android/verify-offline.cjs
node android/verify-qr.cjs
```

- 构建产物：`android/out/Lianzhixu-0.1.0.apk`（已自动签名并通过 `apksigner` 与 `zipalign` 校验）。
- `verify-offline.cjs`：在 Edge 移动视口中拦截本地资源，验证离线新建、刷新保留、客户跟进与跟进记录闭环（无需电脑在线）。
- `verify-qr.cjs`：用模拟桥接 `window.LX` 验证二维码解码、配对地址解析与「切回本机」流程，不访问真实电脑或网络地址。
