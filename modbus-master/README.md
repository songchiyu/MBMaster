# MBMaster — 比 ModScan32 更强的桌面 Modbus 主站调试助手

> 作者：**雷神汤汤饭**
> 定位：油气井口仪表工现场调试 / 快速扫描工具（桌面版，Windows 10/11）

MBMaster 是一个从零重写、对标并超越 ModScan32 的 **Modbus 主站（Master）调试软件**。
支持 **TCP** 与 **串口 RTU** 两种链路，原生支持浮点 / 长整型 / 各种字节序（Swapped）解码，
带实时趋势图、数据记录导出、工程单位换算与报警监视。

---

## 功能特性

- **多链路并发轮询**：每条连接一个独立异步循环，链路内严格串行，跨链路并行。
- **原生解码**：int16/uint16/int32/uint32/float32/int64/uint64/float64，所有字节序
  （ABCD / CDAB / BADC / DCBA 等）**点一下即时切换、就地重算**，无需重发轮询。
- **实时趋势图 + 数据记录**：uPlot 轻量趋势图；轮询数据可流式落盘 CSV（BOM + UTF-8）。
- **工程单位换算**：none / 线性 / 4-20mA 换算；报警监视（LL/L/H/HH + 死区）。
- **从站模拟器 / 手动发帧 / 报文抓包 / 历史 CSV 回放**（规划中，部分已实现）。
- **品牌预设**：腾控 T9 / 西门子 200SMART / 西门子 300 / 中控 G3 一键套用默认参数。

## 默认设备

出厂默认工程已指向作者现场设备：

- 西门子 200SMART：**192.168.10.10 : 502**（Modbus TCP）
- 默认从站地址：1（请在连接设置里改成你 MBUS_SERVER 里的 `Addr`）
- 默认生成 100 个保持寄存器（FC03）点位 + 1 个 float32 液位点位

> 注意：200SMART 需先在 STEP 7 Micro/WIN SMART 里调用 **MBUS_SERVER** 指令开启 Modbus
> 从站，并把本软件的"从站地址"填成 MBUS_SERVER 的 `Addr` 参数，否则读不到数据。

---

## 开发 / 构建（Windows 10/11）

```bash
# 1. 安装依赖（含 electron / vite / electron-builder）
npm install

# 2. 编译 serialport 原生模块（必须！否则串口 RTU 用不了。TCP 主站不依赖它）
npm run rebuild

# 3. 开发模式（热重载窗口）
npm run dev

# 4. 打包成 exe：在 dist/ 下生成
#    - MBMaster-Setup-x.x.x-x64.exe        (NSIS 安装版)
#    - MBMaster-Portable-x.x.x-x64.exe     (绿色便携版)
npm run dist
```

> 当前 Node 要求：>= 18。本工程使用原生 ES Module（无 TypeScript 编译步骤），
> 解码/解码单测见 `test/`，运行 `npm test`。

## 目录结构

```
modbus-master/
├─ src/
│  ├─ shared/        # 主进程/渲染进程共用：解码、字节序、地址、量程、报警、数据模型
│  ├─ main/          # Electron 主进程：Modbus 引擎（TCP/RTU/手写TCP）、连接管理、IPC
│  ├─ preload/       # 安全桥接（contextBridge 暴露 window.mb）
│  └─ renderer/      # 前端：数据网格、趋势图、设备树、日志、报文、对话框
├─ test/             # 解码层 + 核心引擎单测（68 项全过）
├─ scripts/          # verify-native.js 原生模块自检
├─ electron.vite.config.mjs
├─ electron-builder.yml
└─ package.json
```

---

## ⚠️ 安全红线（务必遵守）

1. **不要把 GitHub Token / 任何凭证写进本仓库**，也不要提交 `*.mbproj`（含现场点位地址）。
   仓库已用 `.gitignore` 排除 `node_modules/`、`out/`、`dist/`、`*.mbproj`。
2. 若你之前在任何地方暴露过 GitHub Token，**立即去 GitHub 删掉并重生成**。
3. 日志与工程文件只存本地，不外传。

## License

MIT © 2026 雷神汤汤饭
