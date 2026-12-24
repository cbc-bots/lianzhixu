# 联智续

面向物联网客户经理的续约风险预警与跟进工作台。把微信截图、录音或 Excel 中的业务信息整理成待核对的监测草稿，预测资源何时用完、进度能否达标、到期事项何时需要介入。手机和电脑共享同一份客户记录。

![联智续桌面工作台](desktop.png)

## 快速开始

适用于 **Windows x64、Node.js 24、Microsoft Edge**。从仓库根目录运行以下命令。

```powershell
npm.cmd ci --ignore-scripts --omit=optional
npm.cmd start
```

打开 [电脑工作台](http://127.0.0.1:5180/)。以后也可双击 `start.cmd`。不下载模型即可使用模拟客户、手工建档、规则提取、预测、试算、跟进和手机同步。

**启用本地 AI** 时，在另一个终端运行 `npm.cmd run models`。脚本用 Windows 自带的 curl.exe 从 Hugging Face 下载约 731 MB 的模型与词表，支持按分段续传和 SHA-256 校验。下载中断后重新运行即可。截图识别需安装 Windows 简体中文 OCR 语言组件。模型文件不会上传至 GitHub。

## 三分钟演示

1. **发现风险**　打开中原智行汽车的共享池。已用 76%，按日均 800 GB 预计 3 天后耗尽。进入研判详情，试算追加 4,000 GB 的效果。
2. **创建新场景**　点「新建监测」后试用[截图](sample.png)或导入[合成录音](voice-test.wav)。星桥科技剩余 12,000 条短信，预计 3 天后耗尽。检查客户、单位、用量和剩余天数，确认后才会入库。
3. **验证进度场景**　导入 [Excel 样例](sample.xlsx)。蓝星物流的 10,000 台终端已上线 6,000 台，日均 300 台，剩余 10 天。预计缺口 1,000 台，需把日均进度提高到 400 台。
4. **手机跟进**　电脑右上角打开「手机预览」，或用同一可信 Wi-Fi 下的手机扫描「连接手机」二维码。在「客户画像」找到客户，点「跟进」保存沟通结果，回电脑「跟进记录」查看。

| 风险工作台 | 客户画像 | 新建监测 | 人工核对 |
|---|---|---|---|
| ![重点预警](mobile.png) | ![客户列表](customers.png) | ![材料导入](input.png) | ![核对草稿](check.png) |

## 能力与边界

- **输入**　支持文字、截图、录音、TXT、MD、CSV 和 XLSX。文件建议小于 15 MB，音频取前 90 秒。每次创建一项监测，表格取首行表头与首条记录，Excel 只读第一张表。手机浏览器无法调起麦克风时，可选择系统录音文件。
- **研判**　按均速和固定演示日期 2026-12-23 计算。额度类按剩余量除以日均消耗向上取整，进度类比较周期末预计完成量与目标，到期类按预留天数提醒。流失评分仅用于解释模拟信号，不代表实际流失概率。
- **同步**　同一位经理的工作区约每 2.2 秒检查更新。编辑、搜索和后台状态会暂停刷新。两端同时提交时拒绝过期版本，先复制未保存内容再重新打开。工作区保存在电脑端 `workspace-5180.json`，停止服务后可备份或移走该文件恢复模拟数据。
- **隐私**　仅限模拟资料和可信内网。点击「连接手机」才开启局域网监听，配对链接持有者可读写全部演示数据。HTTP 未加密，结束后点「断开手机」。若网络隔离或防火墙导致连接失败，可使用手机预览。尚未接入真实运营商系统、多用户授权或后台消息推送。

## 开发与测试

| 命令 | 验证内容 |
|---|---|
| `npm.cmd test` | Edge 桌面与手机布局、独立滚动、搜索、入口、未配对访问及版本冲突 |
| `npm.cmd run test:full` | 增加本地 OCR、中文录音、Excel 导入、局域网配对和双向同步。需要模型、中文 OCR 和可用的私网网卡 |

测试使用随机端口及内存数据，不改动正常工作区。前端入口为 `index.html`，预测与研判在 `app.js`，材料处理和同步在 `via.js`，本地服务在 `service.cjs`，模型与 OCR 在 `models.cjs` 和 `ocr.ps1`。

## Android 离线壳

`android/` 目录提供原生 WebView 离线壳源码：不连接电脑时在本机离线记录和跟进，需要协同时扫码连接电脑工作区。APK 与本机编译工具链不入 Git；`build.ps1` 会使用本机 JDK 17、Build-Tools 35、Platform 35 自动完成编译、签名（密钥保存在用户目录、DPAPI 保护口令）与对齐校验。

准备 `.tools/` 工具链后执行 `powershell -ExecutionPolicy Bypass -File android/build.ps1` 即可生成 `android/out/Lianzhixu-0.1.0.apk`，工具链目录结构与离线/扫码验证命令见 [android/README.md](android/README.md)。

## 第三方组件

文本模型来自 [Qwen2.5-0.5B-Instruct-GGUF](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF)，语音模型来自 [SenseVoice ONNX](https://huggingface.co/csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17)。请遵守各自的模型许可。图标采用 [Lucide](LICENSE-lucide.txt)。FFmpeg、sherpa-onnx、node-llama-cpp、ExcelJS、QRCode 等依赖见 [package.json](package.json)。
