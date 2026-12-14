# 07 · 开源 UI / 动效 / 图形 / 字体生态与 53 工具商业选型矩阵

> 本文档提供 `design-craft` 的完整技术选型真相源：合并 **34 个实时核验的 GitHub 开源仓库** 与 **Emil Kowalski 20 库 `pick-ui-library` 核心栈**（唯一交集为 `motiondivision/motion`，合计 **53 个去重已核验工具**），逐一标注精确许可证、维护状态与商业合规等级；并收录高信噪比商业灵感/参考/MCP 平台目录及黑名单拦截警告。

---

## 一、选型总纲：最便宜可行工具阶梯与 `pick-ui-library` 四铁律

在引入**任何**第三方依赖前，必须先过两道纪律门：

1. **最便宜可行工具阶梯（Cheapest Tool That Works）**：
   `Plain CSS transitions` → `CSS @starting-style` → `CSS @keyframes`（仅限不可逆循环/骨架/跑马灯）→ `WAAPI element.animate()`（零依赖合成层编程控制）→ `motion` 或下方专项库。
2. **`pick-ui-library` 选型四铁律**：
   - **识别底层任务，而非盲从用户猜测的库名**；
   - **先读 `package.json`**：若已安装清单内的同职责库（如 Vaul / Base UI），直接复用；发现竞品库时客观提示，未经要求不无故折腾迁移；
   - **给出唯一明确首选**（不要抛出一份选单把决策踢回给用户）；
   - **离开本清单时显式声明**并核验许可证与维护活跃度。
3. **6 个高频反模式必抓项**：手搓或用 Modal 冒充 Toast → 改 **`Sonner`**；用 `<div>` 手写焦点陷阱下拉/弹窗 → 改 **`base-ui`**；逐帧 `setState` 刷新文字做跳动数字 → 改 **`NumberFlow`**；直接渲染 `1,000+` DOM 行 → 改 **`Virtuoso`**；多层 `useState` 透传网 → 改 **`zustand`**；三层嵌套三元字符串拼 `className` → 改 **`clsx` + `cva`**。

### 六项关键合规与维护预警（实测 LICENSE & README 踩坑拦截）

| # | 仓库 / 工具 | 核验状态与风险真相 | 强制工程应对 |
|---:|---|---|---|
| 1 | `superdesigndev/superdesign` | README 明示 **Unmaintained / Deprecated**（2025 旧 IDE 扩展），且为 **AGPL-3.0 + `@license Enterprise`** 双许可 | **禁止依赖或引入**；如需评估请转向在线版 `superdesign.dev` 或后续技能 `superdesigndev/superdesign-skill`。 |
| 2 | `HaD0Yun/CozyClay` | **`AGPL-3.0`** 强传染网络开源许可 | 仅可作为**外部独立预演创作工具**运行；严禁将源码嵌入闭源 SaaS。 |
| 3 | `bernaferrari/FigmaToCode` | **`GPL-3.0`** 强传染开源许可 | 仅可作为**本地 Figma 导出插件**运行；严禁将插件源码拷贝进专有产品。 |
| 4 | `DavidHDev/canvas-ui` | **`MIT + Commons Clause v1.0`（Source-Available）** | **允许**免费用于商业网站与终端 App；**严禁**二次包装为竞品 UI 库或 SaaS 转售。 |
| 5 | `remotion-dev/skills` | 配套 Skill 包无独立根 LICENSE；**Remotion 运行时**实行双轨商业许可（个人与 `≤3` 人小团队免费，**`≥4` 人公司须购商业授权**） | 商业团队上线前务必核对公司人数门槛。 |
| 6 | `CreateJS/TweenJS` | **Legacy / Stagnant**（最近推送 `2023-12-18`） | 仅维护历史 EaselJS/广告项目；2026+ 新项目一律改用 CSS/WAAPI、`motion`、`anime.js` v4、`shifty` 或 `ola`。 |

---

## 二、全量 53 工具实测核验总表（34 GitHub 仓库 × 20 Emil 核心库）

> 许可证均经 GitHub `LICENSE` 文件与 npm registry 实时核验。`★` 为核验期 GitHub Stars；无 Stars 列项为 Emil `pick-ui-library` 官网直连核心包。

### 分域 1：无障碍原语、动画 UI 块、AI Agent 界面与着色器混排（10 项）

| # | 工具名称 | 仓库 / 官方主页 | 精确许可证 | 商业级别 | 核心定位与适用场景 |
|---:|---|---|---|---|---|
| 01 | **base-ui** | `@base-ui/react` · `https://base-ui.com` | `MIT` | Green | 首选无样式高无障碍 React 原语（Dialog / Popover / Menu / Select / Tabs），内置 `data-starting-style` 与 `--transform-origin`。 |
| 02 | **Base UI Drawer** | `@base-ui/react/drawer` · `https://base-ui.com/react/components/drawer` | `MIT` | Green | 首选移动端底抽屉与侧抽屉（跟手拖拽、阻尼、吸附点、焦点陷阱、Escape 关闭）。 |
| 03 | **cmdk** | `https://cmdk.paco.me` | `MIT` | Green | 零延迟 `⌘K` 命令面板原语（快捷键检索、键盘导航、分组过滤）。 |
| 04 | **Sonner** | `https://sonner.emilkowal.ski` | `MIT` | Green | 行业标杆 React Toast 通知栈（堆叠展开、Promise 加载态、无头 `toast.custom()` 扩展）。 |
| 05 | **input-otp** | `https://input-otp.rodz.dev` | `MIT` | Green | 单真输入框驱动的验证码控件（完美粘贴、退格、自动填充、无障碍）。 |
| 06 | **Leva** | `https://github.com/pmndrs/leva` | `MIT` | Green | 实时参数调优与可视化调试面板（调弹簧曲线、着色器 uniform、3D 镜头参数）。 |
| 07 | **UI Layouts** | `https://github.com/ui-layouts/uilayouts` (★3,906) | `MIT` | Green | React/Tailwind/Motion/shadcn 拷贝式营销与动画区块（抽屉、聚光灯卡、鼠标轨迹、CodeHike）。*高密工作台须剔除装饰尾迹。* |
| 08 | **SmoothUI** | `https://github.com/educlopez/smoothui` (★1,098) | `MIT` | Green | 聚焦精致弹簧手感的 SaaS 微交互组件（开关、展开卡、灵动岛、工具栏），shadcn 风格。 |
| 09 | **AffectUI** | `https://github.com/flohoeller/affectui` (★1,324) | `MIT` | Green | 专为 **AI Agent 界面**打造的单文件 shadcn/MCP 组件（执行树、工具调用时间线、推理轨迹、多 Agent 交接、人工审批）。 |
| 10 | **Canvas UI** | `https://github.com/DavidHDev/canvas-ui` (★5,905) | `MIT + Commons Clause v1.0` | Yellow | 跨框架（React/Vue/Svelte/Vanilla）真 DOM 文本 + WebGL/WebGPU（`vgpu`）流体与畸变着色器同步叠加层。*终端产品免费，禁止转售为 UI 库。* |

### 分域 2：Web 动效、物理弹簧、补间与矢量回放引擎（8 项）

| # | 工具名称 | 仓库 / 官方主页 | 精确许可证 | 商业级别 | 核心定位与适用场景 |
|---:|---|---|---|---|---|
| 11 | **Motion** *(双源重合)* | `https://github.com/motiondivision/motion` · `https://motion.dev` (★36,410) | `MIT` | Green (核心) | React/JS/Vue 旗舰动效库（WAAPI 混合加速、弹簧、`layout`/`layoutId`、`AnimatePresence`、手势）。*注意 `14.2+` 简写加速断崖。* |
| 12 | **Anime.js** | `https://github.com/juliangarnier/anime` (★75,730) | `MIT` | Green (核心) | 零框架依赖 v4 高性能时间线与交错引擎，统一驱动 CSS、SVG 变形/描边、Canvas2D、WebGL 与 WebGPU。 |
| 13 | **Shifty** | `https://github.com/jeremyckahn/shifty` (★1,698) | `MIT` | Green | 极轻低 GC 纯 TypeScript 补间内核，原生 `async`/`await` Promise 控制，适合嵌入自定义渲染循环。 |
| 14 | **Ola** | `https://github.com/franciscop/ola` (★1,983) | `MIT` | Green | 极小实时数值平滑插值器，目标高频突变时自动平滑衔接速度（平滑指针坐标、仪表盘、音频/滚动进度）。 |
| 15 | **NumberFlow** | `@number-flow/react` · `https://number-flow.barvian.me` | `MIT` | Green | 专用滚动数字组件（价格、指标、计数器流畅位滚动，杜绝 `setState` 帧抖动）。 |
| 16 | **torph** | `https://torph.lochie.me/` | `MIT` | Green | 精致文本过渡与字符切换组件（避免手写逐字触发布局重排）。 |
| 17 | **Lottie Web** | `https://github.com/airbnb/lottie-web` (★32,910) | `MIT` | Green (成熟) | 原生渲染 After Effects Bodymovin JSON 矢量动画（SVG/Canvas/HTML）。*仅用于插画/空态/品牌庆祝，禁用于可打断交互控件。* |
| 18 | **TweenJS** | `https://github.com/CreateJS/TweenJS` (★3,659) | `MIT` *(Unmaintained/Legacy)* | Yellow (遗留) | 早期 CreateJS/EaselJS 链式补间库（2023-12 停更）；新项目请改用 CSS/WAAPI、`motion`、`anime.js` 或 `shifty`。 |

### 分域 3：2D 交互式画布、矢量场景图与客户端动图导出（3 项）

| # | 工具名称 | 仓库 / 官方主页 | 精确许可证 | 商业级别 | 核心定位与适用场景 |
|---:|---|---|---|---|---|
| 19 | **Konva** | `https://github.com/konvajs/konva` (★15,143) | `MIT` | Green (核心) | 保留模式 HTML5 Canvas2D 场景图（单图形命中测试、事件冒泡、拖拽、缩放旋转 Transformer、图层缓存、PNG 导出），配 `react-konva`/`vue-konva`。 |
| 20 | **Two.js** | `https://github.com/jonobr1/two.js` (★8,868) | `MIT` | Green | 渲染后端无关的 2D 矢量 API，同一套绘制代码无缝切换 **SVG / Canvas2D / WebGL**。 |
| 21 | **gifenc** | `https://github.com/mattdesl/gifenc` (★461) | `MIT` | Green | 仅 9 KB 纯 JS/Web Worker 高速 GIF 编码器（内置 PnnQuant 调色板量化，浏览器+Node 双端免 FFmpeg 导出动效录屏）。 |

### 分域 4：3D Web、空间 HTML、地球仪与 3D 预演（5 项）

| # | 工具名称 | 仓库 / 官方主页 | 精确许可证 | 商业级别 | 核心定位与适用场景 |
|---:|---|---|---|---|---|
| 22 | **Cobe** | `https://cobe.vercel.app` | `MIT` | Green | 5 KB 级超轻量 WebGL 3D 点阵地球仪（营销首屏与全球节点可视化首选）。 |
| 23 | **ThreeUI** | `https://github.com/MengTo/threeui` (★7,739) | `MIT` | Green | 免登录开源实时交互 Three.js / WebGL 着色器 UI 组件与完整源码目录。 |
| 24 | **LUME** | `https://github.com/lume/lume` (★1,662) | `MIT` | Green | 声明式 3D HTML Custom Elements（`<lume-scene>`/`<lume-box>`），融合 CSS3D 真实交互 DOM 与 Three.js WebGL，零框架绑定。 |
| 25 | **3dviz-pro-max** | `https://github.com/viettranx/3dviz-pro-max` (★1,749) | `MIT` | Green | 面向 Three.js (0.180) 与 Blender 的创意 3D 场景 Agent 技能库（223 配方、440 知识条目、22 验证套件）。 |
| 26 | **CozyClay** | `https://github.com/HaD0Yun/CozyClay` (★1,835) | `AGPL-3.0` | Red-Embed / Green-Tool | 浏览器 3D 预演棚（摆景、摆姿、运镜导出深度/白模参考驱动 AI 视频）。**严禁嵌入闭源产品，仅作外部工具使用。** |

### 分域 5：商业级开源字体（3 项）

| # | 工具名称 | 仓库 / 官方主页 | 精确许可证 | 商业级别 | 核心定位与适用场景 |
|---:|---|---|---|---|---|
| 27 | **Maple Mono** | `https://github.com/subframe7536/maple-font` (★30,251) | `OFL-1.1` | Green (商用嵌入) | 圆角可变等宽字体，支持连字、Nerd 图标与 **`CN` 精确 2:1 中英文等宽对齐**——中英混排代码/Diff/计数器首选！ |
| 28 | **Mona Sans** | `https://github.com/github/mona-sans` (★4,218) | `OFL-1.1` | Green (商用嵌入) | GitHub 工业无衬线单文件可变字体（`wght 200–900` / `wdth 75–125` / `slnt -10–0`），跳出默认 Inter 同质化，可搭 `Hubot Sans`。 |
| 29 | **Departure Mono** | `https://github.com/rektdeckard/departure-mono` (★3,719) | `MIT` | Green | 锐利 90 年代终端/科幻 HUD 像素等宽展示字体（用于标签、遥测徽章与复古标题，不用于长正文）。 |

### 分域 6：感知色彩系统、编辑色板与零 JS CSS 纹理（3 项）

| # | 工具名称 | 仓库 / 官方主页 | 精确许可证 | 商业级别 | 核心定位与适用场景 |
|---:|---|---|---|---|---|
| 30 | **Flexoki** | `https://github.com/kepano/flexoki` (★3,918) | `MIT` | Green | Obsidian CEO 打造的纸墨色板（暖纸 `#FFFCF0` / 柔炭黑 `#100F0F` + 完整 `50–950` 墨水色阶），长文阅读与审稿工作台黄金标杆。 |
| 31 | **Spectral.js** | `https://github.com/rvanwijnen/spectral.js` (★1,300) | `MIT` | Green | 基于 Kubelka-Munk 物理颜料混色 + OKLab/OKLCH 色域映射（蓝+黄混出清透绿而非发灰泥色），适用于生成式配色与高级渐变。 |
| 32 | **Pattern Craft** | `https://github.com/megh-bari/pattern-craft` (★3,107) | `MIT` | Green | 100+ 零 JS 拷贝式 CSS/Tailwind 建筑细线网格、点阵与柔光背景纹理。*务必克制透明度，不损害正文对比度。* |

### 分域 7：微交互图标与表情资产（2 项）

| # | 工具名称 | 仓库 / 官方主页 | 精确许可证 | 商业级别 | 核心定位与适用场景 |
|---:|---|---|---|---|---|
| 33 | **Morphicons** | `https://github.com/guillermolg00/morphicons` (★3,297) | `MIT` | Green | 通用弹簧物理 SVG 图标变形库（~7 KB gzip、零依赖，通吃 Lucide/Tabler/Heroicons/Phosphor），丝滑过渡 `Menu↔X` / `Copy↔Check` / `Play↔Pause`。 |
| 34 | **Fluent Emoji** | `https://github.com/microsoft/fluentui-emoji` (★10,292) | `MIT` | Green | 微软开源跨平台统一 Emoji 资产（`3D` / `Color` / `Flat` / `High Contrast` 四套）。*仅用于消费级互动/空态，专业工具栏仍坚持 1.5px 单色 SVG。* |

### 分域 8：图表、虚拟列表、拖拽、状态、样式、OG 渲染与代码高亮（10 项）

| # | 工具名称 | 仓库 / 官方主页 | 精确许可证 | 商业级别 | 核心定位与适用场景 |
|---:|---|---|---|---|---|
| 35 | **recharts** | `https://recharts.org` | `MIT` | Green | 常规静态/交互式 React 仪表盘图表首选。 |
| 36 | **Liveline** | `https://github.com/benjitaylor/liveline` | `MIT` | Green | 高频实时流式滚动折线图（行情、监控、实时指标）。 |
| 37 | **Virtuoso** | `react-virtuoso` · `https://virtuoso.dev` | `MIT` | Green | 变高长列表与大数据表格虚拟化（突破 1,000+ DOM 行卡顿）。 |
| 38 | **dnd kit** | `@dnd-kit/core` · `https://dndkit.com` | `MIT` | Green | 现代无障碍键盘+触控拖拽排序（摒弃移动端失效的 HTML5 原生 Drag API）。 |
| 39 | **zustand** | `https://zustand.docs.pmnd.rs` | `MIT` | Green | 轻量零样板共享状态管理，根治多层 `useState` 透传。 |
| 40 | **clsx** | `https://github.com/lukeed/clsx` | `MIT` | Green | 极速条件 `className` 拼接，告别嵌套三元模板字符串。 |
| 41 | **cva** | `class-variance-authority` · `https://cva.style` | `Apache-2.0` | Green | 类型安全的 Tailwind 组件变体 API（与 `clsx`、`tailwind-merge` 组合）。 |
| 42 | **next-themes** | `https://github.com/pacocoursey/next-themes` | `MIT` | Green | 零首屏闪烁（FOUC-free）深浅色与多主题切换方案。 |
| 43 | **shiki** | `https://shiki.style` | `MIT` | Green | 基于 TextMate 语法的精确构建期/客户端代码高亮。 |
| 44 | **Satori** | `https://github.com/vercel/satori` | `MPL-2.0` | Green (文件级弱著佐权) | HTML/CSS 直接转 SVG/PNG 动态生成 OG 社交分享卡片。*商业调用自由；仅当修改 Satori 自身源码文件时须公开改动文件。* |

### 分域 9：程序化视频、滚动叙事与 AI 设计工程工具（9 项）

| # | 工具名称 | 仓库 / 官方主页 | 精确许可证 | 商业级别 | 核心定位与适用场景 |
|---:|---|---|---|---|---|
| 45 | **motion-skills** | `https://github.com/iart-ai/motion-skills` (★3,061) | `MIT` | Green | 56+ 动效图形 Agent 技能（19 个技能包覆盖 Remotion / GSAP / Three.js / Manim / 竖屏短片）。 |
| 46 | **scroll-craft** | `https://github.com/nateherkai/scroll-craft` (★6,364) | `MIT` | Green | 兼具高工艺与无障碍对比度/移动端换行的 Scrollytelling 网站 Agent 技能与验收基准。 |
| 47 | **animate** | `https://github.com/cth9191/animate` (★2,961) | `MIT` | Green | 单 `<canvas>` 确定性帧渲染解说/故事视频技能（7 种美术风 + 音乐节拍映射 + FFmpeg 出片）。 |
| 48 | **Remotion Skills** | `https://github.com/remotion-dev/skills` (★9,294) | `Unspecified (Remotion Dual: Company ≥4 Paid)` | Yellow | 官方 React/TS 程序化视频与字幕渲染 Agent 技能包。*注意 Remotion 商业主体 `≥4` 人授权要求。* |
| 49 | **Manim Community** | `https://github.com/ManimCommunity/manim` (★44,018) | `MIT` | Green | Python 数学推导、算法可视化与硬核技术架构解说动画引擎（3Blue1Brown 血统）。 |
| 50 | **Motion Canvas** | `https://github.com/motion-canvas/motion-canvas` (★20,963) | `MIT` | Green | TypeScript Generator 驱动的矢量/架构图动画 + Vite 实时可视化时间轴编辑器。 |
| 51 | **App Store Screenshots** | `https://github.com/ParthJadhav/app-store-screenshots` (★8,271) | `MIT` | Green | 脚手架式 Next.js 商店真机套壳截图可视化编辑器与合规尺寸批导工具。 |
| 52 | **Figma to Code** | `https://github.com/bernaferrari/FigmaToCode` (★5,299) | `GPL-3.0` | Red-Embed / Green-Plugin | 本地离线 Figma Auto Layout 转 HTML/React/Svelte/Tailwind/Flutter/SwiftUI/Compose 插件。**仅作插件使用，严禁内嵌源码。** |
| 53 | **Superdesign** | `https://github.com/superdesigndev/superdesign` (★7,679) | `AGPL-3.0 + Commercial (Unmaintained)` | **Deprecated** | 已停止维护的 2025 历史 IDE 插件仓库；**切勿作为依赖选用**。 |

---

## 三、分域工程选型速查矩阵（快速拍板）

| 需求场景 | 首选商业方案（Default） | 备选 / 场景专项方案 | 严禁 / 避坑警示 |
|---|---|---|---|
| **基础无障碍原语**（Dialog/Popover/Menu/Select/Tabs） | **`base-ui`**（搭配 `ui.shadcn.com` 源码所有权模式） | 零构建/强 CSP 应用用原生 `<dialog>` + `[popover]` | 手搓缺焦点陷阱与 Escape 的 `<div onClick>` |
| **抽屉 / 移动底抽屉** | **`Base UI Drawer`** | 零依赖纯 JS：Pointer Events 1:1 跟踪 + `project()`/`rubberband()` | 缺拖动速度甩出与内部滚动移交的纯 CSS 弹层 |
| **命令菜单 / Toast / OTP** | **`cmdk`** · **`Sonner`** · **`input-otp`** | 极简站内可用固定底 `aria-live` | 阻塞式 `alert()`、6 个割裂 `<input>` 破坏粘贴 |
| **React 动画产品/营销块** | **`SmoothUI`**（产品微 UI）/ **`UI Layouts`**（营销块） | **`Canvas UI`**（真 DOM + 着色器，须合规核查） | 原样照搬带满屏星光粒子/光标尾迹的模板 |
| **AI Agent 执行界面** | **`AffectUI`**（树/调用链/审批） | 零构建工作台用 **Flexoki** 语义色板 + 精简状态卡 | 直接倒原始 JSON 或静态聊天泡塞多步 Agent 流 |
| **通用 Web/React 动效** | **`Motion`**（`motiondivision/motion`） | 简单 Hover/Press/淡入一律用原生 CSS / WAAPI | 遗留 `CreateJS/TweenJS`；常规切换用 `mode="wait"` |
| **非 React 时间线 / SVG / 数值平滑** | **`Anime.js` v4** | **`Shifty`**（极轻 TS 补间）/ **`Ola`**（实时数值防抖） | 仅为纯 Canvas/原生 JS 拖入整套 React Motion |
| **动态数字 / 文本 / 图标变形** | **`NumberFlow`** · **`torph`** · **`Morphicons`** | 原生 CSS `tabular-nums` + `Ola` / 内联 SVG 过渡 | 逐帧 `setState` 改字、生硬突兀切换开关图标 |
| **AE 矢量插画回放** | **`Lottie Web`** | `@lottiefiles/dotlottie-web`（更小体积） | 把 Lottie 用于需中途打断的按钮、Tab 或抽屉 |
| **2D 画布编辑器 / 白板 / 动图导出** | **`Konva`**（交互编辑）· **`gifenc`**（纯 JS 导出 GIF） | **`Two.js`**（SVG/Canvas/WebGL 统一矢量） | 手写裸 `<canvas>` 命中检测与旋转控制点 |
| **3D 视觉 / 空间网页 / 地球仪** | **`Cobe`** · **`ThreeUI`** · **`LUME`** | **`3dviz-pro-max`**（Three.js/Blender 场景指南） | 缺 `ACESFilmicToneMapping`、无 `DPR≤2` 与离屏暂停的裸 Three.js |
| **数据图表 / 虚拟化 / 拖拽** | **`recharts`** / **`Liveline`** · **`Virtuoso`** · **`dnd kit`** | 单轴抽屉拖拽用原生 Pointer Events | 直接挂载 1,000+ DOM 节点；移动端用 HTML5 Drag API |
| **开源商用字体** | **`Mona Sans`**（UI/展示）· **`Maple Mono`**（2:1 中英等宽） | **`Departure Mono`**（复古像素 HUD 标识） | 全站千篇一律默认 `Inter`；中英不对齐的等宽字体 |
| **色板 / 材质 / 表情** | **`Flexoki`**（长文纸墨）· **`Pattern Craft`**（CSS 纹理） | **`Spectral.js`**（物理颜料混色）· **`Fluent Emoji`**（消费级） | 暗色紫蓝粉霓虹渐变；专业工具栏塞系统原生 Emoji |
| **程序化视频 / 滚动叙事 / 商店图** | **`Remotion Skills`** *(核人数)* · **`Motion Canvas`** · **`Manim`** · **`scroll-craft`** | **`motion-skills`** · **`animate`** · **`App Store Screenshots`** | 无校验硬写裸滚动动画毁掉 2.1:1 对比度与移动端折行 |
| **状态 / 样式 / 代码高亮 / OG / 调试** | **`zustand`** · **`clsx`** · **`cva`** · **`next-themes`** · **`shiki`** · **`Satori`** · **`Leva`** | — | SSR 主题闪烁、无类型深层三元 `className` |
| **外部预演 / 设计转码工具** | **`Figma to Code`** *(仅作 GPL 插件)* · **`CozyClay`** *(仅作 AGPL 工具)* | — | 拷贝 GPL/AGPL 源码进闭源仓库；依赖已废弃 `superdesign` |

---

## 四、精选商业灵感、设计参考与 MCP 平台目录

下列站点均经 2026-12 实时 HTTP 与结构核验，按用途精准路由（可直接将高质页面送入 `05` 中的 `extract-taste` 抽成真实代码画布）：

| 平台 | 核验 URL & MCP 接入 | 定位与核心结构 | 最佳实践与使用提醒 |
|---|---|---|---|
| **Recent** *(原 Godly 并入)* | `https://recent.design/`<br>(`https://godly.website/` 已 `HTTP 301` 永久跳转至 `recent.design/?ref=godly`；网页展厅在 `/websites`) | 跨学科每日工艺流（`Design` / `Launch Videos` / `Websites` 22 垂类 / `OG Images` / `App Screenshots` / `App Icons`）+ `/skills` 精选 AI 设计技能索引。 | 找顶级网页动效节奏、原子级微交互（OTP、纹理进度条、拖拽轮播）与全触点品牌一致性标杆。 |
| **Land-book** | `https://land-book.com/` | 商业转化级网站与分区蓝图库：14 页型 × 14 分区原型（`/sections`）× 25 风格（`Apple Style`/`Stripe Style`/`Visible Borders`/`Big Type in Footer`）× `/motion` × `/headlines`（8 诉求角度 × 6 语气）。 | 拆解 Pricing/Sign Up/Case Study 转化骨架、审视移动端适配（`/?view=mobile`）与高转化极简标题写法。 |
| **Landdding** | `https://landdding.com/`<br>*(注意是 **3 个 `d`**！坊间常误写为 4 个 `d` 的 `landddding.com` 会报 `502`)* | 人工审核落地页库 + 年度 **`State of Landing Pages 2026`**（实测 2,796 站）：40 行业、689 标签、**27 个细腻色系**（Charcoal/Cream/Sage/Gold 等）与 **4 条编辑录用标准**（含 10 秒看懂定位规则与跨设备一致性）。 | 对标当年一线 SaaS/AI 落地页实盘水准，挑选脱离纯黑白紫的克制高级色系。 |
| **60fps.design** | `https://60fps.design/`<br>MCP：`/mcp`（付费）；技能插件：`npx skills add 60fps-Design/plugin` | 移动端 60fps 生产级微交互库：2,193 Shots、505 Apps、175 动效 Bento、99 可编译 SwiftUI 代码段、67 心理+交互 Storyboards；4 轴标签（15 手势 × 39 模式 × 26 效果 × 31 元素）；6 个 MCP 原子工具（`search_shots` / `get_motion_breakdown` / `get_motion_code` 等）。 | 拆解移动端 5 拍动效解剖（`Trigger → Start → Move → Settle → Why`）、手势弹簧与加载/成功/报错三态闭环。 |
| **Font In Logo** | `https://www.fontinlogo.com/` | 30,000+ 用户的品牌字标-字体数据库：26 行业、`/verified` 来源核实（区分真商业字体与定制字标）、`/famous-fonts` 影视游戏字体映射免费 Web 字体。 | 立项定调阶段明确行业字体气质，完成商业字标字体到开源/免费 Web 字体的精准映射，严格区分字标体与正文字体。 |
| **MotionSites & Studio** | `https://motionsites.ai/`<br>`https://studio.motionsites.ai/`<br>MCP：`https://studio.motionsites.ai/api/mcp` | 1,000+ 动效网页提示词、100+ 3D 站点（`/3d-websites`）、循环视频背景（`/backgrounds`）与 7 类标准 Agent 工作流（`Remix` / `Landing Page` / `Hero` / `Generate video` / `Generate image` / `Edit a page` / `Restyle site`）。 | 借鉴其 7 段声明式布局规格、`onSeeked` 防洪峰视频刮擦、两阶段 UI→Three.js 管线及“换肤不破坏交互与结构”的手术级修改契约。 |
| **Inspora** | `https://www.inspora.design/` | 免费高质量视觉与动效归档（3 频道：`Design`/`Websites`/`Logos`；7 筛选项：`Web`/`Branding`/`Product`/`Motion`/`Illustration`/`3D`/`Print`），汇集大量前沿 AI 原生交互录屏（Agent 阅读笔记、回滚时间线、收据动画、Agent 工具条）。 | **最适合直接喂给 `extract-taste` 提取现代 AI 产品微交互品味**的免费高质源。 |
| **CTA Gallery** | `https://www.cta.gallery/` | 免费专项转化尾段（Call-to-Action）图库，按行业与 Light/Dark 模式筛选，展示 `1208×556` 独立转化区块实拍。 | 设计页底转化区时规避千篇一律的“Ready to get started?”通用方框 Slop。 |
| **shadcn/ui** | `https://ui.shadcn.com/` (`MIT`) | 源码完全归属的 React + Base UI/Radix + Tailwind 组件基座，含 2026 新增的 **`Trace`**、**`Code Block`**、**`AI Elements`**。 | 与 `base-ui`、`Sonner`、`cmdk`、`input-otp`、`recharts` 组成零黑盒锁定的商业 React 黄金底座。 |
| **Scrolltide** | `https://www.scrolltide.co/`<br>MCP：`claude mcp add --transport http scrolltide https://www.scrolltide.co/api/mcp`（付费 OAuth，40 次/24h） | 154 动画 React 组件、177 GPU 着色器背景（Gradient/Aurora/Metal/Halftone/Voronoi/Glass/Dither 等）与 27 套完整业务屏。 | **可直接吸收的三大工程模式**：(1) **三格式 GPU 着色器交付**（MP4 降级 + 静态 OG 图 + **离屏自动暂停**的零依赖单文件 React WebGL）；(2) **同点索引连续形变 AI 状态云**；(3) 真数据全态业务屏（含空态/加载态）。 |
| **Recordmee** *(慎用提示)* | `https://recordmee.com/`<br>(`3d.site.recordmee.com` 重定向至主站) | 付费 3D 网站提示词与 MP4 预览画廊（$24/$49，12 行业分类）。 | **Caveat**：仅适合当作 3D 滚动叙事的视觉情绪板参考；站内存在制造紧迫感的假倒计时且付费墙后提示词工程质量未经独立验证。 |
| **Fluri** *(小众场景提示)* | `https://fluri.xyz/` | $12.99 一次性插入 `<script>` 的 125 个趣味微挂件/氛围主题（锦鲤、雾效、阅读时长、脚注等）。 | **Caveat**：仅限追求玩味的小众独立站或消费内容站；**严重违背高频 SaaS / 生产力工具的克制铁律**，严禁引入日常工作台。 |

> **[EXCLUDED / DO NOT USE — 低信誉垃圾站点拦截警告]**
> **`lounchpad.com`**（含跳转入口 `skill.lounchpad.com`）：**严禁推荐或纳入任何选型清单！** 实测命中多项高危红旗——拼写错字域名（`lounchpad`）、明显虚构的营销数字（声称上线首月 “$7.6M MRR”、两周 “78.6k+ installs”）、满页 AI 拼凑的无源码/无 GitHub/无文档空壳卡片列表。

---

## 五、商业许可证与合规快速门禁（License Quick Gate）

上线任何商业 Web/App 或打包发布商业 Skill 前，按本表做最终法务清查：

| 风险等级 | 许可证类别 | 本矩阵已核验代表工具 | 商业产品与 Skill 合规执行规则 |
|---|---|---|---|
| **Green — 自由商用** | **`MIT`** / **`Apache-2.0`** / **`ISC`** | `base-ui`, `Base UI Drawer`, `cmdk`, `Sonner`, `input-otp`, `Leva`, `uilayouts`, `smoothui`, `affectui`, `motion`, `anime`, `shifty`, `ola`, `NumberFlow`, `torph`, `lottie-web`, `konva`, `two.js`, `gifenc`, `Cobe`, `threeui`, `lume`, `3dviz-pro-max`, `departure-mono`, `flexoki`, `spectral.js`, `pattern-craft`, `morphicons`, `fluentui-emoji`, `recharts`, `Liveline`, `Virtuoso`, `dnd kit`, `zustand`, `clsx`, `cva` (`Apache-2.0`), `next-themes`, `shiki`, `motion-skills`, `scroll-craft`, `animate`, `manim`, `motion-canvas`, `app-store-screenshots`, `ui.shadcn.com` | **可安全嵌入、修改并发布于闭源商业软件**；保留原始版权与许可声明（`Apache-2.0` 另须保留 NOTICE 如有）。 |
| **Green — 字体嵌入** | **`SIL OFL-1.1`** | `subframe7536/maple-font` (Maple Mono), `github/mona-sans` (Mona Sans) | **免费用于商业 Web（`woff2` 自托管）、桌面与移动 App 打包**；禁止将未修改的字体文件作为独立字体商品转售。 |
| **Green — 文件级弱著佐权** | **`MPL-2.0`** | `vercel/satori` | 商业闭源项目可安全以依赖库形式调用与分发；仅当你**修改了库自身源码文件**时，须公开这些被修改文件的源码。 |
| **Yellow — 条件商用 / 遗留** | **`MIT + Commons Clause v1.0`** / **双轨商业运行时** / **停更遗留** | `DavidHDev/canvas-ui` (Commons Clause), `remotion-dev/skills` (Remotion ≥4 人付费), `CreateJS/TweenJS` (Legacy) | `canvas-ui`：终端商业网站/App 可用，**禁止转售为竞品 UI 库/SaaS**；Remotion：核对团队规模购商业证；`TweenJS`：新项目禁用。 |
| **Red — 仅作外部工具 / 禁止嵌入** | **`AGPL-3.0`** / **`GPL-3.0`** / **专有条款** / **Unmaintained** | `HaD0Yun/CozyClay` (`AGPL-3.0`), `bernaferrari/FigmaToCode` (`GPL-3.0`), `superdesigndev/superdesign` (`AGPL-3.0 + Commercial`, Unmaintained), `VoltAgent/awesome-design-md` 内 50 份 `Pro` 文件 (`getdesign.md License`) | **严禁拷贝、内嵌或转打包源码/文件进闭源产品或 MIT Skill 仓库**；`CozyClay` 与 `FigmaToCode` 仅限作为外部独立创作/插件工具使用；彻底弃用 `superdesign` 旧库。 |
