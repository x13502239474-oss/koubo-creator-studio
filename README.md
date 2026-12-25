# 口播大师 · Creator Studio

> 一站式纯本地短视频口播创作与提词工作台 PWA —— 从选题灵感、结构化脚本、自动分镜、口播排练、专业提词器到摄像头辅助拍摄的完整闭环，离线可用、无需登录、不依赖付费 AI 接口。

---

## 核心特性

1. **创作工作台（首页）**：顶部快捷入口（突出「快速提词」）、最近编辑脚本管理、基于本地素材库的今日灵感组合（不伪造实时热点）、创作进度统计。
2. **结构化脚本编辑器**：7 段式默认结构（黄金三秒 / 痛点 / 分析 / 解决方案 / 产品介绍 / 信任背书 / 结尾引导）、段落增删排序与配色、重点词多色高亮（蓝/橙/红/绿/自定义色）、仅拍摄者可见动作标记（停顿/重读/微笑/看镜头/手势/转场）、自动保存与手动保存、撤销重做、查找替换、一键复制纯口播文本、导出 TXT/Markdown/JSON。
3. **专业全屏提词器**：
   - 基于时间增量（delta-time）的 `requestAnimationFrame` 滚动引擎，在 60Hz / 90Hz / 120Hz 屏幕上滚动速度保持一致。
   - 连续无级调速（10–260 px/s）、20–120px 字体、粗细/行距/字距/宽度/边距/对齐/配色实时调节。
   - **物理提词器玻璃镜像**：支持正常、水平镜像、垂直翻转、双轴翻转，且镜像仅作用于文本层、不翻转操作按钮。
   - **阅读辅助**：中央定位线、当前行高亮、上下渐隐遮罩、剩余字数与预计时间、段落快捷跳转、拍摄前倒计时（3/5/10 秒/自定义）。
   - **Screen Wake Lock 屏幕常亮**：进入提词后自动申请保持亮屏，不支持时给出明确提示，不伪装生效。
   - 桌面端快捷键（空格 / 方向键 / R / M / F / Esc）与手机端防误触（轻点暂停、滑动微调、长按唤出设置、自动隐藏控制栏），并自动记忆所有提词参数。
4. **本地灵感素材库（全离线）**：
   - 覆盖 **36 个行业**
   - **300+ 条**原创黄金三秒开头（15 种类型）
   - **150+ 条**行业场景痛点切入（8 大客户顾虑维度）
   - **150+ 条**合规结尾引导话术（11 种场景，无违规诱导）
   - **60 套**完整多段落脚本模板（15 大类）
   - **5 套**完整行业演示项目（门窗定制、全屋定制、外贸出口中英双语、餐饮门店、知识博主 AI 提效），均含完整脚本与配套分镜。
5. **本地模板组合脚本生成器**：不调用外部付费 AI 大模型，离线一次生成 3 套不同流派版本，支持单独重组开头/正文/结尾，一键转正式脚本并自动拆镜。
6. **分镜脚手架**：自动拆镜、可视时间轴、拖拽及手机端按钮排序、本地 SVG 绘制 7 种景别构图图鉴、8 种拍摄角度与 8 种运镜新手解释、可勾选拍摄清单。
7. **拍摄工作台 & 口播排练室**：前后摄像头预览、九宫格/中心线/人物构图线、悬浮/分屏/纯提词三种模式、MediaRecorder 本地录像与即时保存、拍摄前 8 项检查清单、排练秒表与语速统计、浏览器 Web Speech API 中英文语音试听。
8. **视频时长测算器 & 标题封面工具**：实时计算中文字数/英文单词/停顿秒数与分段占比，提供基于规则的字数结构建议；本地生成 8 种风格标题与 3 套封面文案预览。
9. **完整本地数据管理 & PWA**：IndexedDB 本地持久化、全量 JSON 备份导出、带格式校验的合并/覆盖恢复、离线缓存与版本更新提示。

---

## 一、Windows 本地安装与启动

### 环境要求

- Node.js `>= 20`（推荐 20 LTS 或 22+）
- npm `>= 10`

### 启动步骤

```powershell
# 1. 进入项目目录
cd C:\Users\1\.gemini\antigravity\scratch\koubo-creator-studio

# 2. 安装依赖
npm install

# 3. 启动本地开发服务器
npm run dev
```

启动后在浏览器访问终端显示的地址（默认为 `http://localhost:5173`）。

### 常用命令

```powershell
npm run dev        # 启动开发服务器
npm run typecheck  # 运行 TypeScript 严格类型检查
npm run test       # 运行单元测试与验收测试
npm run build      # 生产构建（输出到 dist/）
npm run preview    # 本地预览生产构建包
```

---

## 二、如何在手机上测试（局域网真机访问）

1. 确保电脑和手机连接在**同一个 Wi-Fi 网络**。
2. 在项目目录执行带 `--host` 参数的启动命令：

```powershell
npm run dev -- --host
```

3. 终端会输出类似 `Network: http://192.168.x.x:5173/` 的局域网地址，用手机浏览器打开即可测试排版、提词、脚本编辑与分镜功能。

> **重要提示（摄像头与 PWA 安装）**：现代手机浏览器（尤其是 iOS Safari 与 Android Chrome）要求 **HTTPS 安全上下文** 才允许调用摄像头（`getUserMedia`）、屏幕常亮（Wake Lock）和 Service Worker 离线安装。若要在手机上测试摄像头预览、本地录像与离线安装，建议先部署到 GitHub Pages（自带 HTTPS）后用手机直接打开链接测试。

---

## 三、如何安装到手机主屏幕（PWA）

### iPhone / iPad（Safari）
1. 使用系统自带 **Safari** 浏览器打开部署后的 HTTPS 链接。
2. 点击底部工具栏的 **「分享」图标**（带向上箭头的方框）。
3. 向上滑动菜单，点击 **「添加到主屏幕」** → 右上角点击 **「添加」**。
4. 从桌面图标启动即可全屏独立窗口运行，并自动适配刘海屏与灵动岛 Safe Area。

### Android（Chrome / Edge）
1. 使用 Chrome 或 Edge 打开部署后的 HTTPS 链接。
2. 若顶部/菜单出现「安装到桌面 / 主屏幕」提示，直接点击即可；或点击浏览器右上角 `⋮` → 选择 **「安装应用」** 或 **「添加到主屏幕」**。

---

## 四、GitHub Pages 部署说明

本项目已内置：
- Hash 路由（`#/dashboard`、`#/editor/...`），刷新任意子页面均不会出现 404。
- 相对路径与环境变量 `VITE_BASE` 双重适配（见 `vite.config.ts`）。
- 现成的 GitHub Actions 自动部署工作流：`.github/workflows/deploy-pages.yml`。

### 自动部署步骤

1. 在 GitHub 新建一个仓库（例如 `koubo-creator-studio`）。
2. 将本项目初始化并推送至 `main` 分支：

```powershell
git init
git add .
git commit -m "feat: initial release of Koubo Creator Studio PWA"
git branch -M main
git remote add origin https://github.com/<你的用户名>/<你的仓库名>.git
git push -u origin main
```

3. 打开 GitHub 仓库的 **Settings → Pages**，将 **Source** 设置为 **GitHub Actions**。
4. 等待 Actions 中的 `Deploy to GitHub Pages` 工作流跑完变绿，即可通过 `https://<你的用户名>.github.io/<你的仓库名>/` 在电脑和手机访问。

### 本地模拟 GitHub Pages 子路径构建

```powershell
$env:VITE_BASE="/koubo-creator-studio/"
npm run build
npm run preview
```

---

## 五、浏览器兼容性限制与诚实说明

| 功能 | 兼容性与实际限制 | 降级方案 |
| --- | --- | --- |
| **摄像头预览与悬浮提词** | 需要 HTTPS 或 `localhost`，且用户需授予摄像头权限；微信内置浏览器可能限制摄像头或录像 | 拒绝权限或不支持时，可一键切换为「纯提词模式」配合系统原生相机拍摄 |
| **网页本地录像（MediaRecorder）** | 桌面 Chrome/Edge、Android Chrome 支持良好；部分旧版 iOS Safari 仅支持特定 MP4/WebM 编码，且长视频受内存限制 | 录像仅保存在本地内存不上传，完成后请立即点击「保存录像」下载；长视频录制建议采用系统相机 + 本应用独立提词器 |
| **全屏 API（requestFullscreen）** | 桌面浏览器与 Android Chrome 支持原生全屏；iPhone Safari 不支持普通网页调用 `requestFullscreen` | iPhone 端自动降级为全视口沉浸式模式；添加到主屏幕后可获得完整全屏体验 |
| **屏幕常亮（Screen Wake Lock API）** | Chrome 84+、Edge 84+、iOS Safari 16.4+ 支持；部分国产内置浏览器不支持 | 页面顶部会明确提示当前是否已开启常亮，不支持时提醒用户手动延长系统锁屏时间 |
| **语音朗读（Speech Synthesis）** | 可用音色完全取决于操作系统已安装的语音包，不同手机/电脑声音质量存在差异 | 仅用于排练试听节奏，不依赖外网接口 |
| **本地数据持久化（IndexedDB）** | 若用户清除浏览器网站数据、卸载浏览器或在无痕模式下使用，本地脚本会被清空 | 在「设置与备份」定期点击「导出全量 JSON 备份」妥善留存 |

---

## 六、需由用户在 iPhone 真机验证的项目

以下项目因受限于当前 Windows 开发与构建环境，未在真实 iPhone 硬件上直接测试，请部署至 HTTPS（如 GitHub Pages）后在 iPhone 真机核验：

- [ ] Safari 点击「添加到主屏幕」后，主屏幕图标、启动画面与独立窗口运行表现
- [ ] 刘海屏 / 灵动岛竖屏与横屏切换时的 Safe Area 边距与底部导航触控体验
- [ ] iOS Safari 虚拟键盘弹起编辑长脚本时，输入框是否自动滚动可见无遮挡
- [ ] iPhone 真机「拍摄工作台」前置/后置摄像头切换与 `MediaRecorder` 录像保存兼容性
- [ ] iOS 16.4+ 下提词器 `Screen Wake Lock` 保持亮屏实际表现
- [ ] 离线断网（开启飞行模式）后从主屏幕启动 PWA、编辑脚本与全屏提词表现

---

## 七、如何扩展自己的行业素材与脚本模板

所有内置素材均以纯 TypeScript 数组存放在 `src/data/` 目录下，零后端、零数据库配置，直接编辑保存后重新构建即可生效：

1. **新增行业**：编辑 `src/data/industries.ts`，向 `INDUSTRIES` 数组追加一项 `{ id, name, group, defaultAudience, sampleProduct }`。
2. **新增黄金三秒开头**：编辑 `src/data/hooks.ts`，按 `HookItem` 结构追加条目。
3. **新增行业痛点**：编辑 `src/data/painPoints.ts`，按 `PainPointItem` 结构追加条目。
4. **新增结尾引导话术**：编辑 `src/data/closings.ts`，按 `ClosingItem` 结构追加条目。
5. **新增完整脚本模板**：编辑 `src/data/templates.ts`，按 `ScriptTemplateItem` 结构追加多段落模板。
6. **新增行业演示案例**：编辑 `src/data/cases.ts`，在 `DEMO_CASES` 追加完整脚本与分镜数组；用户可在「设置与备份」中点击「重新导入行业演示案例」加载。

---

## 本地质量验证

本项目配备确定性自动验收脚本（类型检查 + 单元测试 + 生产子路径构建 + PWA/产物验收）：

```bash
bash scripts/check.sh
```
