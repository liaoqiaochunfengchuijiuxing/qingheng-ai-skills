# 03 · 动效工程、编排、手势物理、跨端 RN/Expo 与 3D/Shader 生产规范

> **定位**：面向 Web、React Native/Expo、移动微交互与 3D/WebGL 场景的零删减动效工程权威手册。  
> **上游溯源**：融合 `emilkowalski/skills`（`animate`、`choreograph`、`gestures`、`animation-vocabulary`、`animate-expo`、`ask-sonner`、`apple-design`、`emil-design-eng`，MIT）、`60fps.design`（4 轴交互分类、5 拍拆解规范与 7 大移动微交互物理）、`motionsites.ai`（7 段声明式提示架构与 2 阶段 3D 管线）、`scrolltide.co`（三格式 GPU Shader 交付与统一拓扑点云变形）、`Nutlope/hallmark`（Silent Success 与 Motion Character，MIT）及 `komako-workshop/stringers`（移动端 60fps 动效约束，MIT）。  
> **核心铁律**：动效优先服务于**反馈、空间连续性、状态指示、避免突兀跳变**；凡无法说出目的、或属于高频/键盘触发的操作，**0ms 不做动画**就是最优解。

---

## 1. 统一仲裁的动效主常量表与决策树（Canonical Master Constants）

本节常量已在整个 `design-craft` 体系中完成跨来源仲裁，所有 Web/移动/3D 动效与评审门禁必须严格以本表为唯一真理源（禁止凭感觉手搓 `cubic-bezier(0.4, 0, 0.2, 1)` 等近似曲线）。

### 1.1 标准缓动曲线（Canonical Easing Curves）

```css
:root {
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);         /* 默认强缓出：入场、退场、按压、弹窗、提示框、选项胶囊 */
  --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);     /* 强缓入缓出：屏幕内已有元素的位移/变形、Tab 滑块、滚动揭示 */
  --ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);      /* iOS 全宽贴边抽屉/底部弹窗曲线（Ionic/Vaul）：极陡初速让 500ms 依然跟手 */
  --ease-drawer-float: cubic-bezier(0.165, 0.84, 0.44, 1); /* 小型悬浮非贴边抽屉/遮罩（200ms 覆盖） */
  --ease-resize: cubic-bezier(0.25, 1, 0.5, 1);       /* 容器高度自适应缩放（useMeasure 0.27s） */
  --ease-svg-draw: cubic-bezier(0.645, 0.045, 0.355, 1); /* SVG 路径顺序描边绘制 */
}
```

| 常量 / Token | 精确曲线值 | 平台 | 适用场景与强制约束 |
| --- | --- | --- | --- |
| `--ease-out` / `EASE_OUT` | `cubic-bezier(0.23, 1, 0.32, 1)` | Web CSS / RN Reanimated | **默认首选**。所有 UI 入场、退场、按钮按压、Popover、Tooltip、选择器滑块 |
| `--ease-in-out` / `EASE_IN_OUT` | `cubic-bezier(0.77, 0, 0.175, 1)` | Web CSS / WAAPI / RN | 已在屏幕内的元素从 A 移动/变形到 B、Tab 指示器、营销页滚动揭示 |
| `--ease-drawer` / `EASE_SHEET` | `cubic-bezier(0.32, 0.72, 0, 1)` | Web CSS / RN Reanimated | 全宽贴边抽屉 / Bottom Sheet（340–500ms），模拟 iOS Sheet 物理落位 |
| Floating Drawer 覆盖 | `cubic-bezier(0.165, 0.84, 0.44, 1)` | Web CSS (`gestures`) | 非贴边小型悬浮抽屉 Popup 与 Backdrop（`0.2s`） |
| Container Resize | `[0.25, 1, 0.5, 1]` | Motion (`choreograph`) | 容器高度过渡（`0.27s`），内部切换内容配同族更轻的 `easeOut` |
| SVG Stroke Draw | `cubic-bezier(0.645, 0.045, 0.355, 1)` | Web CSS (`choreograph`) | 顺序描边（如方框 `0.6s` → 延迟 `0.5s` 衔接对勾 `0.4s`） |
| 内置 `ease` | `ease` | Web CSS | 悬停/颜色微调；**Sonner Web Toast 特例**（`400ms ease`） |
| 内置 `linear` | `linear` | Web CSS / RN | **仅限匀速运动**：Marquee 跑马灯、进度条、长按确认填充（`2s linear`） |
| **`ease-in`** | **UI 严格禁用（BANNED）** | 全平台 | 起步慢，恰好延迟在用户目光最集中的首帧；同毫秒数下体感永远比 `ease-out` 迟钝 |
| 外部曲线来源 | `easing.dev` / `easings.co` | 参考 | 超出上表需求时必须从规范库选取，严禁手写臆造贝塞尔值 |

> **跨体系调和边界（Quick Deslop vs Craft Authoring）**：在存量 Tailwind 项目中仅做快速去味维护（`baseline-ui` 模式）时，优先沿用既有主题 token；进入高精打磨/设计系统构建模式（`emil-design-eng` / `apple-design`）或 `extract-taste` 实测还原时，启用本表精确曲线。

### 1.2 标准时长与频率预算表（Duration & Frequency Budgets）

| 界面元素 / 交互类型 | Web 标准时长 | Expo / RN 标准时长 | 关键参数与例外说明 |
| --- | --- | --- | --- |
| **日常 UI 硬上限** | **`< 300ms`** | **`< 300ms`** | 例外仅限：Modal、全宽贴边 Drawer/Sheet、Sonner Web Toast、原生导航 Push（iOS 默认 ~350ms 勿覆盖） |
| **高频（100+ 次/天）与键盘触发** | **`0ms`（严禁动画）** | **`0ms`（Tab `animation: 'none'`）** | 快捷键、Command Palette（Raycast）、焦点跳转、底部 Tab 切换（同级切换绝不左右滑） |
| 工具栏连续 Tooltip（`[data-instant]`） | **`0ms`** | N/A | 首个 Tooltip 保留悬停延迟 + `125ms`；相邻 Tooltip 跳过延迟与动画瞬开 |
| 按钮按压反馈（`:active` / `onPressIn`） | `100–160ms`（常规 `160ms`，移动/Apple `100ms`） | `100–150ms`（配方 `120ms`） | `scale(0.97)`（允许区间 `0.95–0.98`），缩放携带文字与图标产生实体压感 |
| 悬停色/透明度微调 | **`≤ 150ms`** | N/A（无 hover） | 必须包裹在 `@media (hover: hover) and (pointer: fine)` 内 |
| Tooltip / 小型 Popover | Tooltip `125ms`；Popover `200ms` | Toggle/Chip `150–200ms` | `scale(0.95–0.97)` + `opacity: 0`；`transform-origin: var(--transform-origin)` |
| Dropdown / Select / Menu | `150–250ms`（典型 `180–200ms`） | `150–200ms` | 严禁 `scale(0)`；锚定触发器原点 |
| Accordion / 折叠面板 | `200ms` | N/A | 实测 `height` + `opacity`（严禁过渡到 `auto`）；因逐帧触发布局必须短促 |
| **Modal 弹窗（例外）** | `200–250ms`（上限 `500ms`，标准 `250ms`） | `presentation: 'modal'` | **唯一豁免触发器原点**：保持 `transform-origin: center`，`scale(0.96)` |
| **全宽贴边 Drawer / Sheet（例外）** | **`340–500ms`**（标准 `500ms --ease-drawer`） | Spring 感知 ~`300ms`（首选 `formSheet`） | 仅全宽贴边抽屉可用 500ms；非贴边悬浮抽屉立即降级为 `200ms` |
| **小型悬浮非贴边 Drawer（例外）** | **`200ms`** | 同上 | 曲线覆盖为 `cubic-bezier(0.165, 0.84, 0.44, 1)` |
| **Toast 通知（双端区分）** | **Sonner Web：`400ms ease`** | **Native Mobile：`≤ 300ms`（入 `300ms` / 出 `250ms` `EASE_OUT`）** | Web 端 400ms 为 Sonner 优雅质感特例；移动端原生 Toast 属“不请自来”通知，必须更快更安静 |
| **退场 vs 入场法则** | **退场快约 20% 且同步齐退** | **退场快约 20%（300ms / 250ms）** | 如入 `250ms` / 出 `200ms`；退出统一用利落 `ease-out`，**绝不反向交错（reverse-stagger）** |
| Stagger 交错（产品 UI） | 非均匀 `30–80ms`；**总时长 `≲ 300ms`** | `30–80ms`（配方 `40ms`） | 仅限低频列表前 ~5 项，后续与第 5 项同延迟；递减间隔如 `0, 50, 90, 120ms`；严禁用于虚拟列表 |
| Stagger 交错（营销 Hero） | `100–150ms` 步长（如 `0, 0, 120, 200ms`），单元素 `500–600ms` | N/A | 单次访问仅播一次 |
| Hold-to-confirm 长按确认 | 按住：`2s linear`；松手取消：`200ms --ease-out` | 同非对称原则 | 蓄力阶段如实反映线性时间流逝，放弃瞬间利落回弹 |
| Scroll Reveal 滚动揭示（仅营销页） | `600ms --ease-in-out`（`clip-path`） | N/A | `useInView({ once: true, margin: "-100px" })`，永不重复播放 |
| 高度自适应淡变 | `clamp(0.15s, Math.abs(Δheight) / 500, 0.27s)` | N/A | 防止微小高度变化引起闪烁 |
| 加载态抑制阈值 | `< 300ms` 完成时不显示 Spinner/Skeleton | 同左 | 小于 300ms 的骨架闪烁会被感知为 Bug |
| 空闲引导循环（Attention Loop） | 首次 `delay: 2.5s`，循环 `repeatDelay: 6s` | N/A | 交互即停，仅在 `await Promise.all(reset)` 后重启 |
| 减弱动态效果（Reduced Motion） | `200ms ease` 纯透明度淡变，移除位移/缩放/弹跳 | `animation: 'fade'`，移除位移与过冲 | **更柔和而非零反馈**，禁用懒惰的 `0.01ms !important` 一刀切 |
| 前庭安全禁频 | 避开 **`0.2 Hz`**（约 5 秒/周期）慢速往复晃动 | 同左 | 避免诱发前庭眩晕 |

### 1.3 物理弹簧、模糊上限、合成层例外与版本断崖（Physics & Guardrails）

| 约束维度 | 权威规则与精确参数 |
| --- | --- |
| **帧预算** | 60Hz 为 `16.7ms`，120Hz ProMotion 为 **`8ms`**——始终按 **8ms** 预算设计。 |
| **Apple 临界阻尼默认弹簧** | `dampingRatio: 1.0, response: 0.3–0.4`（Web Motion 映射：`{ type: 'spring', bounce: 0, duration: 0.4 }`）。无弹跳，默认用于绝大多数 UI。 |
| **Apple 动量/甩动/抽屉弹簧** | 旋转/甩动 `dampingRatio: 0.8, response: 0.4`；抽屉/Sheet `dampingRatio: 0.8, response: 0.3`；Web Motion 映射 `{ type: 'spring', duration: 0.5, bounce: 0.2 }`（弹跳严格限制 `0.1–0.3`，**仅限带手势动量的释放**，按钮点击关闭一律 `bounce: 0`）。 |
| **传统物理参数弹簧（仅装饰性跟随）** | `{ type: "spring", mass: 1, stiffness: 100, damping: 10 }`（例如营销页装饰性鼠标视差，严禁用于功能型图表）。 |
| **Reanimated Expo 弹簧套件** | 默认落位 `{ duration: 400, dampingRatio: 1 }`；拖拽回弹 `{ duration: 400, dampingRatio: 0.8, velocity }`；Sheet 抽屉 `{ duration: 300, dampingRatio: 0.8, velocity }`；贴硬边加 `overshootClamping: true`。 |
| **动态模糊（Blur）三级红线** | 1) Crossfade 接缝遮罩推荐 **`2–5px`**（`filter: blur(2px)` + `opacity: 0.7`）；<br>2) 动态模糊软性能上限 **`≤ 8px`**（仅单次瞬态过渡，禁止连续帧或全屏）；<br>3) Safari 动态模糊硬红线 **`< 20px`**（仅静态悬浮毛玻璃允许 `backdrop-filter: blur(20px)`）。 |
| **Motion 14.2 硬件加速版本断崖** | **`motion >= 14.2`**：HTML 元素上的独立简写 `x` / `y` / `scale` / `rotate` 自动合并为硬件加速合成层动画。<br>**`motion < 14.2`**：上述简写跑在主线程 rAF → 必须升级或改写为 `animate={{ transform: "translateX(100px)" }}`。<br>**所有版本共同限制**：`layout`、`layoutId`、`onUpdate`、`transformTemplate`、inertia 与逐帧 MotionValue 始终运行在主线程（路由切换/Hydration 高峰期改用纯 CSS）。 |
| **`AnimatePresence` 模式法则** | **默认 `mode="popLayout"`**（退场元素立刻脱离文档流，兄弟元素同步合拢且完全可打断）。<br>**`mode="wait"` 唯一例外**：容器同时在宽 + 高双向缩放且内部为高密度复杂视图（如 Dynamic Island）时才允许 `mode="wait"`，否则优先使用 `choreograph` 双副本交叉淡化法。 |
| **合成层 `transform`/`opacity` 三项特许例外** | 1) **`clip-path: inset(...)`**（滚动揭示、长按确认填充、双层 Tab 同步换色、前后对比滑块）；<br>2) **实测像素 `height`**（仅限 `200ms` 短促 Accordion，严禁过渡到 `auto`）；<br>3) **零子元素绝对定位胶囊的 `width`**（Picker 高亮条、RN Tab 指示条——因为 `scaleX` 会拉伸扭曲圆角且无子元素触发级联重排）。 |
| **动效气质缩放系数（Motion Character）** | `still`（平面印刷：仅必要状态切换，零装饰动画）· `severe`（`0.7–0.75×` 果断零弹跳）· `brisk`（`0.85–0.9×` 仪表盘精度）· `calm`（`1.0–1.3×` 温和克制 `--ease-out`）。 |

### 1.4 完整动效工程决策树

```text
[收到“加个动画 / 动效优化”需求]
   │
   ▼ Step 1: 频率与触发门禁（Should you animate?）
   ├── 100+ 次/天 或 键盘快捷键触发（⌘K / Tab 切换 / 焦点移动）──► STOP：0ms，不加动画（输出零行代码即成功）
   ├── 数十次/天（列表导航 / 悬停 / 日常点击）────────────────────► 极微弱反馈（≤150ms）或无动画
   ├── 偶发（Modal / Drawer / Sheet / Toast / Popover）──────────► 标准产品动效（<300ms 或合法例外）
   └── 罕见/首次（引导页 / 成功庆祝 / 营销 Hero）────────────────► 允许投入“愉悦感（Delight）”预算
   │
   ▼ Step 2: 命名单一意图（Purpose Gate）
   └── 必须能精确归类为：Feedback / Spatial consistency / State indication / Preventing jarring change / Explanation（仅引导与营销）/ Delight（仅罕见层）。说不出目的或会干扰功能数据阅读 ──► STOP。
   │
   ▼ Step 3: 最小成本工具阶梯（Cheapest Tool That Works）
   ├── 1. 状态/按压/悬停/属性切换 ───────────────► CSS transition
   ├── 2. 挂载即入场（无 JS 状态）───────────────► CSS @starting-style
   ├── 3. 固定轨迹且需扛住页面加载主线程卡顿 ────► CSS @keyframes（仅 transform/opacity）
   ├── 4. 需 JS 编排但零第三方包体积 ────────────► Web Animations API (element.animate)
   ├── 5. 弹簧、布局重排、退场、手势联动 ────────► Motion (motion.dev)
   └── 6. 需完整无障碍组件（Toast/Drawer/⌘K）───► 停手选用成熟原语（Sonner / Base UI Drawer / cmdk）
   │
   ▼ Step 4: 属性、曲线、时长与打断/退场
   ├── 属性：严格 transform + opacity（仅允许上述 3 项特许例外）；严禁 scale(0) 与父级 CSS 变量驱动子级 transform
   ├── 原点：Popover/Dropdown/Tooltip 锚定 var(--transform-origin)；Modal 豁免保持 center
   ├── 曲线与时长：按 §1.1–§1.2 精确取值；手势释放改用带速度传递的弹簧；严禁 ease-in
   ├── 打断与退场：高频/手势禁止 @keyframes；退场沿入场原路、快 ~20%、同步齐退
   └── 随动效同步交付：@media (prefers-reduced-motion: reduce) + @media (hover: hover) and (pointer: fine)
```

---

## 2. Web 单体动效 7 步构建门禁与全部 14 个生产配方（`animate`）

### 2.1 七步强制构建门禁与 13 项“严禁上线”自检

执行原则：**严格按 1→7 顺序推进**；不提供菜单让用户盲选，直接做出工程判断并用一句话写清理由与代码；复用项目已有 token 绝不分叉平行体系；`prefers-reduced-motion` 与 hover 指针门禁必须随动效同批交付。

1. **频率门禁（Frequency Gate）**：100+ 次/天及键盘触发立即终止，改用瞬切或静态视觉提示。
2. **意图命名（Named Purpose）+ 功能数据检查**：装饰性鼠标跟随仅允许在营销页，绝不可加在银行图表/工具数据上。
3. **最轻工具梯队（Cheapest Tool Ladder）**：CSS transition → CSS `@starting-style` → CSS animation → WAAPI → Motion（复杂组件先转 `pick-ui-library`）。
4. **属性锁定（Properties）**：只动 `transform`/`opacity`（加 3 项特许例外）；永远从 `scale(0.9–0.97)` + `opacity: 0` 起手；位移优先用相对自身尺寸的百分比（如 `translateY(100%)`）；留意 `motion >= 14.2` 断崖；**严禁在父级更新 CSS 变量驱动子级 `transform`**（CSS 变量可继承，会导致全部子孙节点样式重算风暴——这正是早期 Vaul 列表超过 20 项即卡顿的根因）。
5. **曲线与时长 / 弹簧（Easing & Duration / Spring）**：严格查表 §1.1–§1.3。
6. **打断与退场（Interruption & Exit）**：快速连点元素必用 Transition 而非 Keyframes；手势必用弹簧保速度；沿入场轴对称退场；决策类长按用非对称时序（慢蓄力 + 快取消）。
7. **无障碍与指针能力门禁（Reduced Motion & Pointer Gating）**：
```css
@media (prefers-reduced-motion: reduce) {
  .element { animation-name: fade; } /* 保留节奏与透明度反馈，去掉位移动作 */
}
@keyframes fade { from { opacity: 0; } }

@media (hover: hover) and (pointer: fine) {
  .element:hover { transform: scale(1.05); } /* 隔离触控端点击触发幽灵 hover */
}
```
```jsx
const reduce = useReducedMotion();
const closedX = reduce ? 0 : '-100%';
```

**13 项“严禁上线（Never Ship）”阻断清单**：

| 严禁出现 | 必须替换为 |
| --- | --- |
| `transition: all` | 显式列出精确属性名 |
| `transform: scale(0)` 入场 | `scale(0.95)` + `opacity: 0` |
| UI 上使用 `ease-in` | `--ease-out` 或表内强自定义曲线 |
| 正式动效使用原生弱 `ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` |
| 键盘快捷键或 100+ 次/天操作加动画 | 无动画（`0ms`） |
| 无正当理由的 UI 时长 `> 300ms` | `150–250ms` |
| 触发器锚定弹窗用 `transform-origin: center` | `var(--transform-origin)`（Modal 豁免） |
| Toast/开关/高频触发元素用 `@keyframes` | CSS `transition` |
| 动画 `width`/`height`/`margin`/`padding`/`top`/`left` | `transform` / `opacity`（仅限 3 项特许例外） |
| `motion < 14.2` 高负载下用 `x`/`y`/`scale` 简写 | 升级 `14.2+` 或写完整 `transform` 字符串 |
| 未门禁的 `:hover` 动效 | `@media (hover: hover) and (pointer: fine)` |
| 缺失 `prefers-reduced-motion` | 提供更柔和的透明度过渡，非彻底零反馈 |
| 一组元素毫无层次同时蹦出 | 非均匀 `30–80ms` stagger（低频界面） |

> **体感验收（Feel-Check）四步法**：把动画放慢 **2–5×** 或在 Chrome DevTools Animations 面板降速到 **10%** 逐帧拖动检查；通过局域网 IP 在**真机物理屏幕**验证手势与 120Hz 细腻度；隔天用新鲜眼睛复看一次。

### 2.2 全部 14 个 Web 生产动效配方（Production Recipes）

> 注：上游 `animate/RECIPES.md` 共包含 13 个高频 UI 组件/特效配方 + 第 14 个零依赖 WAAPI 配方，此处全部完整保留。

#### 配方 1：按钮按压反馈（Button Press）
```css
.button {
  transition: transform 160ms var(--ease-out);
}
.button:active {
  transform: scale(0.97);
}
```
要点：`scale()` 会连同按钮内文案与图标一同微缩，产生物理下压感；`:active` 在触控端是真实按压，无需包裹 hover 媒体查询（`:hover` 单独门禁）。

#### 配方 2：下拉菜单 / 气泡浮层 / 选择器（Dropdown / Popover / Menu / Select）
```css
.popover {
  transform-origin: var(--transform-origin); /* Base UI 自动注入触发器锚点 */
  transition:
    opacity 200ms var(--ease-out),
    transform 200ms var(--ease-out);
}
.popover[data-starting-style],
.popover[data-ending-style] {
  opacity: 0;
  transform: scale(0.95);
}
```

#### 配方 3：工具提示（Tooltip + 连续零延迟 `[data-instant]`）
```css
.tooltip {
  transform-origin: var(--transform-origin);
  transition:
    transform 125ms var(--ease-out),
    opacity 125ms var(--ease-out);
}
.tooltip[data-starting-style],
.tooltip[data-ending-style] {
  opacity: 0;
  transform: scale(0.97);
}
/* 首个 tooltip 打开后，滑向相邻按钮立即跳过延迟与动画 */
.tooltip[data-instant] {
  transition-duration: 0ms;
}
```

#### 配方 4：模态框（Modal —— 居中原点豁免）
```css
.modal {
  transform-origin: center; /* 豁免触发器原点：不锚定按钮 */
  transition:
    opacity 250ms var(--ease-out),
    transform 250ms var(--ease-out);
}
.modal[data-starting-style],
.modal[data-ending-style] {
  opacity: 0;
  transform: scale(0.96);
}
.backdrop {
  transition: opacity 250ms var(--ease-out);
}
```

#### 配方 5：全宽贴边抽屉 / 底部表单（Drawer / Sheet）
```css
.drawer {
  transform: translateY(0);
  transition: transform 500ms var(--ease-drawer); /* cubic-bezier(0.32, 0.72, 0, 1) */
}
.drawer[data-closed] {
  transform: translateY(100%);
}
```
注：此为 Vaul 隐藏与滑入抽屉的标准方式；一旦支持手势拖拽即升级为第 4 节手势两阶段模型。

#### 配方 6：Web Toast 通知（Sonner 特例 + 旧浏览器降级）
```css
.toast {
  opacity: 1;
  transform: translateY(0);
  transition:
    opacity 400ms ease,
    transform 400ms ease;

  @starting-style {
    opacity: 0;
    transform: translateY(100%);
  }
}
```
不支持 `@starting-style` 时的 React 挂载标记降级：
```jsx
useEffect(() => { setMounted(true); }, []);
// <div data-mounted={mounted}>
```
要点：堆叠 Toast 重排时，透明度与高度变化需协同肉眼微调并在次日复审；`400ms ease` 是 Sonner 优雅气质的记录在案特例。

#### 配方 7：折叠面板（Accordion / Collapse —— 实测高度特例）
```css
.content {
  overflow: hidden;
  transition:
    height 200ms var(--ease-out),
    opacity 200ms var(--ease-out);
}
```
要点：必须用 JS 或无头组件实测内容像素高度（绝不动画到 `height: auto`）；因逐帧触发布局，时长死守 `200ms` 以内。

#### 配方 8：低频列表交错入场（Stagger Group Entrance）
```css
.item {
  opacity: 0;
  transform: translateY(8px);
  animation: fadeIn 300ms var(--ease-out) forwards;
}
.item:nth-child(2) { animation-delay: 50ms; }
.item:nth-child(3) { animation-delay: 90ms; }
.item:nth-child(4) { animation-delay: 120ms; }

@keyframes fadeIn {
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
```
要点：递减间距（50→40→30ms）而非等差数列；仅用于偶尔访问的面板，且播动期间绝不阻塞点击交互。

#### 配方 9：高危操作长按确认（Hold to Confirm —— 非对称时序）
```css
.overlay {
  clip-path: inset(0 100% 0 0);
  transition: clip-path 200ms var(--ease-out); /* 松手取消：干脆回弹 */
}
.button:active .overlay {
  clip-path: inset(0 0 0 0);
  transition: clip-path 2s linear;             /* 按住蓄力：线性真实反映剩余时间 */
}
.button:active {
  transform: scale(0.97);
}
```

#### 配方 10：完美同步换色的 Tab 指示器（Duplicate-List `clip-path`）
复制一份完整的激活态 Tab 列表叠放于原列表正上方，通过裁剪激活态副本仅露出当前 Tab，文字与底色实现帧级零偏差同步切换：
```css
.tabs-active-copy {
  clip-path: inset(0 60% 0 20%); /* 由当前激活 Tab 的起止百分比驱动 */
  transition: clip-path 250ms var(--ease-in-out);
}
```

#### 配方 11：营销页滚动揭示（Scroll Reveal —— 严禁用于高频工具界面）
```css
.reveal {
  clip-path: inset(0 0 100% 0);
  transition: clip-path 600ms var(--ease-in-out);
}
.reveal[data-visible] {
  clip-path: inset(0 0 0 0);
}
```
触发条件：`IntersectionObserver` 或 Motion `useInView({ once: true, margin: "-100px" })`，终身只播一次。

#### 配方 12：拖拽关闭（Drag to Dismiss 核心骨架）
```js
// 速度甩动或距离任一达标即关闭（避免快速轻扫被忽略）
const timeTaken = Date.now() - dragStartTime.current;
const velocity = Math.abs(swipeAmount) / timeTaken;

if (Math.abs(swipeAmount) >= SWIPE_THRESHOLD || velocity > 0.11) {
  dismiss();
}

// 直接写拖拽元素自身 transform，禁止写父级 CSS 变量引发子孙重算风暴
element.style.transform = `translateY(${distance}px)`;
```
四大物理支柱：① `setPointerCapture` 指针捕获；② 多指互斥锁（`if (isDragging) return`）；③ 越界阻尼衰减；④ 递增摩擦而非硬墙。回弹弹簧：`{ type: "spring", duration: 0.5, bounce: 0.2 }`。

#### 配方 13：接缝微模糊遮罩（Masking Imperfect Crossfade）
当两种状态切换存在不可消除的视觉跳 seam 时，施加极轻动态模糊让视觉系统融合成单一变形：
```css
.content {
  transition:
    filter 200ms ease,
    opacity 200ms ease;
}
.content.transitioning {
  filter: blur(2px);
  opacity: 0.7;
}
```
约束：跨态模糊用 `2–5px`，软上限 `≤ 8px`，Safari 硬上限 `< 20px`。

#### 配方 14：零依赖程序化 WAAPI（Programmatic Without a Library）
```js
element.animate(
  [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }],
  { duration: 1000, fill: 'forwards', easing: 'cubic-bezier(0.77, 0, 0.175, 1)' }
);
```
优势：原生合成线程硬件加速、可随时 `.cancel()` / `.reverse()` 打断、零第三方 bundle 成本。

---

## 3. 多元素动效编排系统与全部 9 个编排配方（`choreograph`）

### 3.1 核心理念与六条编排铁律

AI 编排最典型的坏味道是**做加法**（给每个子节点无脑套 `delay: i * 0.1`，面板先滑完再让内容排队进场）；真正高级的编排是**做减法并让幸存者并行**——呈现为一道**浪潮（Wave）**而非**队伍（Queue）**。

1. **一容器一入场（One entrance per container）**：面板滑入时，内部内容必须已就位，严禁外层容器动完再交错子元素。
2. **高频与键盘 UI 严禁交错**：下拉项、菜单行、命令面板、Tab 内容与日常列表一律齐出或零动画。
3. **禁止等差均匀交错（No uniform stagger）**：等间距延时的机械节拍器感，等价于单元素上的 `linear` 缓动。必须按重要性递减间隔并差异化位移/时长。
4. **编排绝不阻塞交互**：元素一可见即可点击，绝不因等待尾部动画而屏蔽按钮。
5. **全序列必须耐受打断**：快速重触发前必须 `.stop()` 在途动画；空闲循环仅在 `await Promise.all(reset)` 全部复位完成后恢复；`AnimatePresence` 子节点必须拥有稳定唯一 `key`。
6. **Reduced Motion 折叠编排**：不是把延迟减半，而是彻底移除延迟与位移，保留透明度让整组元素同步淡现（步骤演示型图解则直接无动画跳帧）。

### 3.2 四角色选角法（4-Role Casting）

编写任何时间戳前，先给受事件影响的所有元素分配角色：

| 角色（Role） | 定义 | 动效处理策略 |
| --- | --- | --- |
| **Lead（主角）** | 唯一焦点：主标题、新视图、当前操作对象 | **最先动、行程最长、驻留最久**。若超过 1 个元素争抢 Lead，说明视觉层级本身有缺陷，动效救不了。 |
| **Support（配角）** | 紧随主角的次级信息：副标题、CTA、其余列表项 | 更短时长、更小位移跟进 |
| **Decoration（装饰）** | 标签胶囊、徽章、背景点缀、分割线 | **仅原地淡入（无位移）**，或干脆不动 |
| **Static（静止）** | 其余一切，包含内部在做动画的父容器 | **零动效** |

### 3.3 五种时序关系（5 Temporal Relationships）与决策树

```text
两个动效元素是否属于同一视觉对象或同一时刻？
├── 是 ──► 1. TOGETHER（同步并行，默认首选）：同起点、同缓动家族（如容器高度缩放 + 内容切换；Chip 消失 + 兄弟补位）
└── 否 ──► 顺序是否承载语义（阅读流、因果关系、物理先后到达）？
           ├── 否 ──► 1. TOGETHER（无意义的顺序只是拖慢用户）
           └── 是 ──► 同时呈现是否会导致画面错乱（重叠打架、穿模、高密度双向变形）？
                      ├── 是 ──► 3. SEQUENCE（先后衔接）：后者在前者结束前约 0.1s 轻微叠入
                      └── 否 ──► 2. OVERLAP（交错叠进 Stagger）：前者未停、后者已启，形成浪潮
特殊结构关系：
├── 4. CARRY（父级携行）：当无法直接控制子元素路径（如 layoutId 飞入垃圾桶），直接动画父容器携子同行
└── 5. CUT（硬切/裁剪删减）：移除装饰、消除等待，高频/减动效场景直接瞬切（0ms）
```

**五大进阶微调法则**：
- **次级动效挂钩因果瞬间**：背景脉冲绑定在点击而非悬停；修饰线条/星芒集中在 Lead 行程末尾 20% 爆发（`times: [0.7, 0.9]`，主线 `0ms`，副线 `+40ms`）；**重复动作跳过铺垫**（保持内部比例、整体前移）。
- **按变化量自适应时长**：`fadeDuration = clamp(0.15s, Math.abs(Δheight) / 500, 0.27s)`；**弹跳与尺寸成反比**（越小的元素越需要稍大一点 `bounce` 才显得有生命力）；若状态组合有限（十来种），**直接手调硬编码每对状态参数**，胜过难以微调的通用公式。
- **方向感与退场**：前进向左侧推出（新页从右侧进入），后退相反；`custom={direction}` 必须**同时传给 `AnimatePresence` 与其直接子元素**；退场必须**同步齐退、更短、更简、沿原轴离开**。
- **时间轴评审输出规范**：编码前列出 3 部分——① Timeline 表（`Element | Role | Starts | Duration | Motion | Relationship`）；② 刻意删减动效的静态元素清单（最多 5 项及原因）；③ 明确指出需录屏逐帧拖动核验的具体瞬间。

### 3.4 全部 9 个编排生产配方（`choreograph/RECIPES.md`）

#### 编排配方 1：Overlap —— CSS `--delay` 递减间距交错（营销/单次入场）
```tsx
<div className="stagger">
  <h1 style={{ "--delay": "0ms" }}>Title</h1>
  <p style={{ "--delay": "0ms" }}>First paragraph, same beat as the title</p>
  <p style={{ "--delay": "120ms" }}>Supporting paragraph</p>
  <div style={{ "--delay": "200ms" }}>CTAs</div>
</div>
```
```css
.stagger > * {
  animation: enter 0.6s ease both;
  animation-delay: var(--delay, 0ms);
}
@keyframes enter {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .stagger > * {
    animation-name: fade;
    animation-delay: 0ms;
  }
  @keyframes fade {
    from { opacity: 0; }
  }
}
```
关键点：`animation-fill-mode: both` 缺一不可（`backwards` 防止延迟元素在起跑前闪现终态，`forwards` 保持终态）；省略 `to` 自动回归元素自身样式；间距 `120ms → 80ms` 递减成浪潮。

#### 编排配方 2：Overlap —— Motion Variants 非均匀缓动交错（按角色差异化）
```tsx
import { motion, stagger } from "motion/react";

const list = {
  hidden: {},
  show: {
    transition: {
      // 延迟随序数递减，避免等差节拍器感
      delayChildren: stagger(0.06, { ease: "easeOut" }),
    },
  },
};

const lead = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.23, 1, 0.32, 1] } },
};
const support = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.23, 1, 0.32, 1] } },
};
const decoration = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.3 } },
};

<motion.section variants={list} initial="hidden" animate="show">
  <motion.span variants={decoration}>New</motion.span>
  <motion.h1 variants={lead}>Title</motion.h1>
  <motion.p variants={support}>Subtitle</motion.p>
  <motion.div variants={support}>CTAs</motion.div>
</motion.section>
```
注：支持 `stagger(0.05, { from: "center" })` 或传入点击索引向外辐射；长列表第 6 项起统一封顶为第 5 项延迟，保证产品 UI 总时长 `≲ 300ms`。

#### 编排配方 3：Together —— 退场即脱流，兄弟同步补位（`mode="popLayout"`）
```tsx
<ul>
  <AnimatePresence mode="popLayout" initial={false}>
    {chips.map((chip) => (
      <motion.li
        key={chip.id}
        layout
        exit={{ opacity: 0, scale: 0.95 }}
        transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
      >
        {chip.label}
      </motion.li>
    ))}
  </AnimatePresence>
</ul>
```
零库原生等效实现：退场前读取当前 `offsetTop`/`offsetLeft`，将元素设为 `position: absolute` 锁定原地坐标（父级 `position: relative`）再播放退场，同时兄弟节点通过 FLIP 或流式重排同步合拢。

#### 编排配方 4：Together —— 自适应高度容器交叉淡化（`useMeasure` + Δ高度缩放时长）
```tsx
import useMeasure from "react-use-measure";

const [ref, bounds] = useMeasure();
const prevHeight = useRef<number>();

// 高度差越大淡化越充分，高度差极小时收短防止闪烁
const fadeDuration = useMemo(() => {
  const MIN = 0.15;
  const MAX = 0.27;
  if (!prevHeight.current) {
    prevHeight.current = bounds.height;
    return MIN;
  }
  const delta = Math.abs(bounds.height - prevHeight.current);
  prevHeight.current = bounds.height;
  return Math.min(Math.max(delta / 500, MIN), MAX);
}, [bounds.height]);

<motion.div
  animate={{ height: bounds.height }}
  transition={{ duration: 0.27, ease: [0.25, 1, 0.5, 1] }}
  style={{ overflow: "hidden" }}
>
  <div ref={ref}>
    <AnimatePresence initial={false} mode="popLayout">
      <motion.div
        key={view}
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        transition={{ duration: fadeDuration, ease: "easeOut" }}
      >
        {content}
      </motion.div>
    </AnimatePresence>
  </div>
</motion.div>
```
要点：容器用强缓出 `[0.25, 1, 0.5, 1]`，内容用同家族更轻的 `easeOut`；若嵌套在 Drawer 内，需统一整个组件的时长家族避免割裂感。

#### 编排配方 5：方向感知多步流程（Direction-Aware Steps）
```tsx
const [[step, direction], setStep] = useState([0, 0]);
const go = (d: 1 | -1) => setStep(([s]) => [s + d, d]);

const variants = {
  initial: (d: number) => ({ x: `${110 * d}%`, opacity: 0 }),
  active: { x: "0%", opacity: 1 },
  exit: (d: number) => ({ x: `${-110 * d}%`, opacity: 0 }),
};

<MotionConfig transition={{ type: "spring", duration: 0.5, bounce: 0 }}>
  <AnimatePresence mode="popLayout" initial={false} custom={direction}>
    <motion.div
      key={step}
      custom={direction}
      variants={variants}
      initial="initial"
      animate="active"
      exit="exit"
    >
      {content}
    </motion.div>
  </AnimatePresence>
  <motion.div layout>{/* 上一步/继续 按钮随高度同步跟进 */}</motion.div>
</MotionConfig>
```
要点：`custom={direction}` 必须**同时**写在 `AnimatePresence` 和 `<motion.div>` 上，否则退场子元素会读到挂载时的旧方向；小容器或相似视图可将 `±110%` 替换为 `±8px` 微移 + 极轻 `blur(2px)` 淡换。

#### 编排配方 6：Sequence —— SVG 因果接力描边（提前 0.1s 叠入）
```css
.square {
  animation: draw 0.6s cubic-bezier(0.645, 0.045, 0.355, 1) forwards;
}
.checkmark {
  animation: draw 0.4s cubic-bezier(0.645, 0.045, 0.355, 1) forwards;
  animation-delay: 0.5s; /* 在方框 0.6s 结束前 0.1s 启动，连成一笔 */
}
@keyframes draw {
  to { stroke-dashoffset: 0; }
}
```
要点：两条路径均设 `pathLength="100"` 搭配 `stroke-dasharray: 100; stroke-dashoffset: 100` 即可用整数归零，无需手动计算路径长度。

#### 编排配方 7：Sequence —— 双向缩放复杂视图的双副本交叉变形（Dynamic Island 技法）
当容器同时缩放**宽与高**且内部状态高密度复杂时，安全默认是 `mode="wait"`；若希望保留平滑交叉淡化，采用**双副本法**：
1. 将当前激活视图渲染两份：**Copy A** 仅负责**入场**动画；**Copy B** 为 `position: absolute`，常驻 `opacity: 0`，仅在**退场**瞬间通过关键帧从 `opacity: 1` 淡出。
2. 给退场 Copy B 按目标状态施加独立变换：目标更大时微放大，目标更小时微缩小，并在容器变窄时加入 `scaleX` 向中心收束，防止内容溢出裁切边缘。
3. 状态数有限时，直接将每对状态切换的缩放比与弹簧 `bounce`（越小状态越需更大 `bounce`）硬编码并通过 `custom` 传入。

#### 编排配方 8：Carry —— 借父容器牵引 `layoutId` 共享元素轨迹
```tsx
<motion.div
  animate={{ y: 73 }}
  transition={{ delay: 0.13, duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
>
  {selected.map((img) => (
    <motion.img key={img.id} layoutId={img.id} src={img.src} />
  ))}
</motion.div>
```
要点：`layoutId` 路径不可直接编程定制，但可通过动画父容器把飞入元素一并“坠入”目标盒；容器前景遮盖层用延迟在元素将要落定时才浮现，杜绝穿模。

#### 编排配方 9：命令式多事件总控编排（`useAnimate` + 防叠加 + 空闲恢复）
```tsx
const [scope, animate] = useAnimate();
const running = useRef<ReturnType<typeof animate>[]>([]);

function play(steps: ReturnType<typeof animate>[]) {
  running.current.forEach((a) => a.stop()); // 严禁动画序列叠加打架
  running.current = steps;
  return Promise.all(steps);
}

const onEnter = async () => {
  await play([
    animate("[data-animate='icon']", { y: -4 }, { duration: 0.3 }),
    ...[...scope.current.querySelectorAll("[data-animate='line']")].map((el, i) =>
      animate(
        el,
        { strokeDashoffset: [1.05, 0] },
        { duration: 0.5, times: [0.7, 0.9], delay: i === 1 ? 0 : 0.04 },
      ),
    ),
  ]);
};

const onClick = () => {
  // 重复点击跳过铺垫，保持节奏比例但直接前移触发
  play([animate("[data-animate='bg']", { scale: [1, 0.96, 1.02, 1] }, { duration: 0.4 })]);
};

const onLeave = async () => {
  await play([/* 复位全部元素 */]);
  startIdle(); // 仅在所有复位 Promise.all 完成后才恢复空闲动画
};

function startIdle() {
  // 纳入 running 追踪，确保下次 onEnter 立即打断
  running.current = [
    animate("[data-animate='icon']", { y: [0, -3, 0] }, {
      delay: 2.5,
      repeat: Infinity,
      repeatDelay: 6,
    }),
  ];
}
```

---

## 4. 直接操纵与手势物理引擎（`gestures` + `apple-design`）

### 4.1 构建 vs 选用原则与两阶段铁律

**第一原则（Build vs Buy）**：抽屉/底部表单涉及动量拖拽、遮罩同步、速度关闭、焦点陷阱与 `Escape` 退出，边缘情况耗时数周。React 生态默认选用 **Base UI Drawer**（`@base-ui/react/drawer`），若项目已用 Vaul 则沿用；仅定制卡片滑动、零依赖原生 Web 或特殊手势才手写实现。

**手势两阶段分离铁律**（混淆两阶段是手势“黏滞/跳变”的头号原因）：

```text
手指/指针当前是否按下？
├── 是 ──► TRACK 阶段（直接操纵）：位置与手指 1:1 严格绑定
│          · 零缓动、零时长、零弹簧、零逐帧 React setState、零父级 CSS 变量驱动
│          · 记录 grabOffset = e.clientY - rect.top（严禁抓取时瞬跳到元素中心）
│          · setPointerCapture(e.pointerId) + 多指锁 + 短窗口位置/时间戳速度采样
│          · 越界施加渐进橡皮筋阻尼（dragElastic ≈ 0.2 或 Apple rubberband）
└── 否 ──► RELEASE 阶段（物理接管）：携带脱手速度自然落位
           · 定制拖拽用弹簧并注入释放初速（velocity）；纯 CSS 抽屉/长按用 CSS transition
           · 严禁 @keyframes（无法中途接住反转）
```

### 4.2 Apple 流体物理核心数学公式（WWDC 2018 精确版）

1. **Apple 指数衰减动量投射公式（Momentum Projection）**：决定“甩向哪里”（**非**教科书 `v²/2a`）：
   ```js
   // velocity 单位 px/s；decelerationRate 常规滚动 0.998，更干脆用 0.99
   function project(initialVelocity, decelerationRate = 0.998) {
     return ((initialVelocity / 1000) * decelerationRate) / (1 - decelerationRate);
   }
   const projectedEndpoint = currentPosition + project(releaseVelocity);
   const target = nearestSnapPoint(projectedEndpoint);
   animateSpringTo(target, { velocity: releaseVelocity });
   ```
2. **Apple 橡皮筋越界阻尼公式（Rubber-Banding）**：
   ```js
   // overshoot 为越界像素，dimension 为容器轴向尺寸，constant 默认 0.55
   function rubberband(overshoot, dimension, constant = 0.55) {
     return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
   }
   ```
3. **归一化弹簧相对速度公式（用于 UIKit / 归一化弹簧 API）**：
   ```js
   // Motion 与 Reanimated 直接吃 px/s 绝对速度；归一化 API 需除以剩余距离
   const relativeVelocity = gestureVelocity / (targetValue - currentValue);
   ```
4. **Web 甩动关闭三重判定阈值（满足任一即关闭）**：
   - 位移/耗时法：`Math.abs(swipeAmount) / elapsedMs > 0.11`（`px/ms`，对应 110 px/s 以上持续平均速）
   - Motion 瞬时速度法：`info.velocity.y > 500`（`px/s`）
   - 距离法：拖过总行程 **`40–50%`**
   - 2D 拖拽必须拆分为独立的 X 与 Y 双弹簧；方向反转时从实时呈现值（presentation value）携速平滑混合，避免撞“砖墙”；tap/drag 意图锁死前保留 **`~10px` 迟滞阈值（hysteresis）**，并避开边缘返回手势区（`startX < 24px`）。

### 4.3 Motion 拖拽与联动值（Single Source of Truth）

遮罩透明度、背景微缩必须从主拖拽值 `useTransform` 派生，严禁写两套各自独立的动画（一打断就脱节）：

```jsx
const y = useMotionValue(0);
const overlayOpacity = useTransform(y, [0, drawerHeight], [1, 0]);

<motion.div
  drag="y"
  style={{ y }}
  dragConstraints={{ top: 0 }}
  dragElastic={0.2}
  dragMomentum={false} // 关闭内置惯性，全权交由 onDragEnd 的速度弹簧接管
  onDragEnd={(e, info) => {
    if (info.offset.y > threshold || info.velocity.y > 500) {
      dismiss();
    } else {
      animate(y, 0, { type: 'spring', duration: 0.5, bounce: 0.2, velocity: info.velocity.y });
    }
  }}
/>
```

### 4.4 Base UI Drawer / Vaul 纯 CSS 架构与滚动交接规则

```css
/* 1. 全宽贴边 Sheet：500ms 陡起步 iOS 曲线 */
.DrawerPopup {
  transition: transform 500ms cubic-bezier(0.32, 0.72, 0, 1);
}

/* 2. 小型非贴边悬浮 Drawer：覆盖为 200ms */
.DrawerPopup--floating {
  transition: transform 0.2s cubic-bezier(0.165, 0.84, 0.44, 1);
}
.DrawerBackdrop--floating {
  transition: opacity 0.2s cubic-bezier(0.165, 0.84, 0.44, 1);
}

/* 3. 拖拽跟踪期间必须关停 transition，否则拖影滞后于手指 */
.DrawerPopup[data-swiping] {
  transition: none;
}
```

- **单实体时序统一**：Drawer 开启、高度自适应、内容淡换三者必须共用同一时长家族。
- **交互子控件豁免拖拽**：按钮或交互控件标 `data-base-ui-swipe-ignore`（横向滚动胶囊条标 `data-base-ui-swipe-ignore="x"`，保留纵向关抽屉）；Vaul 使用 `data-vaul-no-drag`。
- **滚动交接（Scroll-to-Dismiss Handoff）**：仅当内部滚动容器满足 `scrollTop <= 0` 且手指向下拖拽时，才将手势从内部滚动接管给抽屉下滑关闭；同时内部滚动容器设置 `overscroll-behavior: contain` 防止穿透主页面。
- **Reduced Motion 手势降级**：1:1 跟随属于用户直接操纵，**必须保留**；去掉脱手后的甩动惯性、弹跳与装饰性伴随动效，释放时以短促位移/透明度平静落位。
- **调试秘籍**：弹簧发飘/怪异 → 先加大 `damping`；拖拽掉帧 → 先查 Track 阶段是否误触 `setState` 或父级 CSS 变量；说不清哪里怪 → 录屏逐帧拖动排查。

---

## 5. 权威动效反查词典 —— 全部 91 个规范术语（`animation-vocabulary` 零删减完整收录）

> **使用协议（6 条铁律）**：① 按用户描述的**感官意图**而非关键词匹配；② 英文官方释义保留 **verbatim 原文**，不得随意改写；③ 遇到近似词（*Clip-path* vs *Mask*、*Pop in* vs *Bounce*、*Shared element transition* vs *Layout animation*、*Morph* vs *Crossfade*）必须点明差异；④ 无精确词时用词表内词汇组合表达（如“*scale-in* 入场的 *stagger*”）；⑤ 严禁脱离词表杜撰生造词；⑥ 回答命名问题时先给精确术语再简短展开。  
> *(注：上游 `animation-vocabulary/SKILL.md` 12 大分类实计 **91** 个完整词条，以下 100% 零删减逐条收录。)*

### 5.1 Entrances & Exits（入场与退场 · 6 词）

| 规范英文术语 | Verbatim 权威释义 | 中文映射 | 感官线索与技术实现注记 |
| --- | --- | --- | --- |
| **Fade in / Fade out** | Element appears or disappears by changing opacity. | 淡入 / 淡出 | 柔和显现/隐去；纯 `opacity` 合成层动画，也是 Reduced Motion 首选降级形态 |
| **Slide in** | Element enters by sliding in from off-screen (left, right, top, or bottom). | 滑入 | 抽屉/侧栏从屏幕边缘推入；使用 `translateX/Y(±100%)` 而非 `top/left` |
| **Scale in** | Element grows from smaller to full size as it appears, often paired with a fade. | 缩放进入 | 弹窗/气泡由略小自然展开；严格 `scale(0.95–0.97) → 1`，严禁 `scale(0)` |
| **Pop in** | Element appears with a slight overshoot, like it bounces into place. | 弹出（微过冲） | 气泡/徽章轻弹落位；区别于纯 `Bounce`，指**入场瞬间**带极轻过冲的弹簧或超调曲线 |
| **Reveal** | Content is uncovered gradually, often by animating a clip-path or mask. | 揭示 / 揭幕 | 像拉开幕布逐片显露而非整块移动；`clip-path: inset(...)` 或 `mask-image` |
| **Enter / Exit** | The animation an element plays when it's added to or removed from the screen. | 入场 / 退场 | 挂载/卸载完整生命周期；Web 用 `@starting-style` 或 `AnimatePresence` |

### 5.2 Sequencing & Timing（编排与时序 · 8 词）

| 规范英文术语 | Verbatim 权威释义 | 中文映射 | 感官线索与技术实现注记 |
| --- | --- | --- | --- |
| **Keyframes** | Defined points in an animation (0%, 50%, 100%) that the browser fills the gaps between. | 关键帧 | 预设多节点轨迹；适合循环或加载期合成层播动，**禁用于可被打断的快速交互 UI** |
| **Interpolation / Tween** | Generating all the in-between frames between a start and end value, so motion is continuous. | 插值 / 补间 | 起止值之间的连续中间帧计算；Reanimated `interpolate()` 必加 `Extrapolation.CLAMP` |
| **Stagger** | Animate several items one after another with a small delay between each, creating a cascade. | 交错 / 级联 | 浪潮式依次进场；产品 UI 用递减 `30–80ms`（总 `≲ 300ms`），禁止等差与高频列表 |
| **Orchestration** | Deliberately timing multiple animations so they feel like one coordinated motion. | 编排 / 统筹 | 多元素角色分工与因果衔接；优先并行减负而非串联排队 |
| **Delay** | Time before an animation starts. | 延迟 | 起跑等待时间；`animation-delay` 必配 `fill-mode: both` 防终态闪现 |
| **Duration** | How long an animation takes. | 时长 | 持续毫秒数；常规 UI `< 300ms`，退场快于入场 ~20% |
| **Fill mode** | Whether an element keeps its first or last frame's styles before the animation starts or after it ends (e.g. forwards). | 填充模式 | 控制首尾帧驻留；交错关键帧必须用 `both`（`backwards + forwards`） |
| **Stepped animation** | An animation that is divided into discrete steps, like a countdown timer. | 逐帧/步进动画 | 离散跳跃而非平滑补间；CSS `steps(n, end)`，用于精灵图、机械倒计时、打字光标 |

### 5.3 Movement & Transforms（位移与变换 · 8 词）

| 规范英文术语 | Verbatim 权威释义 | 中文映射 | 感官线索与技术实现注记 |
| --- | --- | --- | --- |
| **Translate** | Move an element along the X or Y axis. | 平移 | 合成层零重排位移；优先 `translate3d` / `%` 相对自身尺寸 |
| **Scale** | Make an element bigger or smaller. | 缩放 | 整体等比缩放含子文案与图标；注意 `scaleX` 会压扁圆角 |
| **Rotate** | Spin an element around a point. | 旋转 | 展开箭头翻转、加载环旋转；配合 `transform-origin` 控制圆心 |
| **Skew** | Slant an element along the X or Y axis, shearing it out of its rectangular shape. | 倾斜 / 错切 | 速度感倾斜或复古动感卡片；日常工具 UI 慎用 |
| **3D tilt / Flip** | Rotate in 3D space (rotateX / rotateY) to add depth. | 3D 倾斜 / 翻转 | 卡片随指针倾斜或正反面翻转；需 `transform-style: preserve-3d` + `backface-visibility: hidden` |
| **Perspective** | How strong the 3D effect looks — a lower value exaggerates depth, like the viewer is closer. | 透视景深 | 数值越小畸变越强烈（如 `600px` 强烈、`1200px` 温和）；挂在父容器或 `transform` 首位 |
| **Transform origin** | The anchor point a scale or rotation grows or spins from. | 变换原点 | 缩放/旋转锚点，CSS 默认为 `50% 50%` 中心 |
| **Origin-aware animation** | An element animates out of its trigger, like a popover growing from the button that opened it instead of from its own center which is the default in CSS. | 原点感知动画 | 弹窗从点击的按钮“长”出来；设 `transform-origin: var(--transform-origin)`（Modal 豁免） |

### 5.4 Transitions Between States（状态间过渡 · 7 词）

| 规范英文术语 | Verbatim 权威释义 | 中文映射 | 感官线索与技术实现注记 |
| --- | --- | --- | --- |
| **Crossfade** | One element fades out as another fades in, in the same spot. | 交叉淡化 | 同位重叠淡换；区别于 `Morph`（无几何形变），可用 `blur(2px)` 柔化接缝 |
| **Continuity transition** | A change that keeps the user oriented by visually connecting before and after. For example, making the same rectangle bigger and smaller. | 连续性过渡 | 保持“同一物体”心智定位，如容器平滑调整高度而非闪换 |
| **Morph** | One shape smoothly turns into another shape, e.g. Dynamic Island. | 形态变形 | 几何轮廓与尺寸连续变形为新形态（如灵动岛、提交按钮变勾）；区别于 `Crossfade` |
| **Shared element transition** | An element travels and transforms from one position into another, like a thumbnail expanding into a card. | 共享元素过渡 | 跨容器/跨页面身份延续（如缩略图飞展为详情头图）；`layoutId` 或 View Transitions API；区别于原地 `Layout animation` |
| **Layout animation** | When an element's size or position changes, it animates to the new spot instead of snapping. | 布局动画 | 同视图内因删增/排序引起的位置或尺寸补间（FLIP / Motion `layout`）；主线程计算，慎用于高负载 |
| **Accordion / Collapse** | A section smoothly expands and collapses its height to show or hide content. | 手风琴 / 折叠展开 | 高度展开收起；Web 实测高度 `200ms` 或 `grid-template-rows: 0fr → 1fr` |
| **Direction-aware transition** | Content slides one way going forward and the opposite way going back, so navigation has a sense of direction. | 方向感知过渡 | 前进左推、后退右推；必须通过 `custom={direction}` 同步传给 `AnimatePresence` 和子元素 |

### 5.5 Scroll（滚动与导航转场 · 5 词）

| 规范英文术语 | Verbatim 权威释义 | 中文映射 | 感官线索与技术实现注记 |
| --- | --- | --- | --- |
| **Scroll reveal** | Elements fade or slide into place as they enter the viewport. | 滚动揭示 | 滚到视口触发一次入场；仅限营销页，`once: true` |
| **Scroll-driven animation** | An animation whose progress is tied directly to scroll position. | 滚动驱动动画 | 滚动条即时间轴；CSS `animation-timeline: scroll()/view()` 或 Reanimated `useAnimatedScrollHandler` |
| **Parallax** | Background and foreground move at different speeds while scrolling, creating depth. | 视差滚动 | 多景深层错速位移；Reduced Motion 下必须关闭 |
| **Page transition** | An animation that plays when navigating from one page or route to another. | 页面转场 | 路由切换动画；移动端优先原生栈默认（~350ms），勿在 JS 重造 |
| **View transition** | The browser morphs between two states or pages, connecting shared elements. | 视图过渡（原生 API） | `document.startViewTransition()` + `view-transition-name` 浏览器级快照变形 |

### 5.6 Feedback & Interaction（交互反馈与手势 · 9 词）

| 规范英文术语 | Verbatim 权威释义 | 中文映射 | 感官线索与技术实现注记 |
| --- | --- | --- | --- |
| **Hover effect** | Visual change when the cursor moves over an element. | 悬停效果 | 仅精确指针端启用 `@media (hover: hover) and (pointer: fine)`；不移动外层热区防抖动 |
| **Press / Tap feedback** | A subtle scale-down when an element is clicked, so it feels physical. | 按压 / 点击反馈 | `:active { transform: scale(0.97) }` 100–160ms，按下瞬间响应而非等 `click` |
| **Hold to confirm** | A progress effect that fills up while the user holds a button. | 长按确认 | 高危操作防误触；非对称时序 `2s linear` 蓄力 + `200ms --ease-out` 取消 |
| **Drag** | Moving an element by grabbing it, often with momentum when released. | 拖拽 | Track 阶段 1:1 跟手 + Release 阶段速度弹簧 |
| **Drag to reorder** | Dragging items in a list to rearrange them, while the others shift to make room. | 拖拽排序 | 推荐 `dnd kit`，必须配套方向键键盘重排与 `aria-live` 播报 |
| **Swipe to dismiss** | Dragging an element off-screen to close it, like a drawer or toast. | 滑动关闭 | 沿入场轴反向划出；距离（40–50%）**或**速度达标即关闭 |
| **Rubber-banding** | Resistance and snap-back when you drag past a boundary (the iOS overscroll feel). | 橡皮筋回弹 | 越界非线性阻力；`rubberband(overshoot, dim, 0.55)` |
| **Shake / Wiggle** | A quick side-to-side jitter signaling an error or rejected input. | 抖动 / 摇头报错 | 密码错误等水平阻尼 3 次衰减抖动（`±6px → ±3px → 0`，`320ms`）+ `aria-live="assertive"` |
| **Ripple** | A circle expanding from the point of a tap, confirming the press. | 水波纹 | Material 体系点击圆波；非 Material 定制 App 优先统一用 `scale(0.97)` |

### 5.7 Easing（缓动曲线 · 7 词）

| 规范英文术语 | Verbatim 权威释义 | 中文映射 | 感官线索与技术实现注记 |
| --- | --- | --- | --- |
| **Easing** | The rate at which an animation speeds up or slows down. | 缓动 | 速度随时间的变化率，决定动画物理质感的核心 |
| **Ease-out** | Starts fast, ends slow. The default for most UI and anything responding to the user. | 缓出 | 快起慢停、即刻响应；标准值 `cubic-bezier(0.23, 1, 0.32, 1)` |
| **Ease-in** | Starts slow, ends fast. Usually avoided; can feel sluggish. | 缓入 | **UI 交互严禁使用**，起步拖沓体感迟钝 |
| **Ease-in-out** | Slow, fast, slow. Good for elements already on screen moving from A to B. | 缓入缓出 | 两端慢中间快；标准值 `cubic-bezier(0.77, 0, 0.175, 1)` |
| **Linear** | Constant speed. Avoid for UI; reserve for spinners or marquees. | 线性匀速 | 仅用于旋转加载、跑马灯、长按进度条 |
| **Cubic-bezier** | A custom easing curve you define for precise control. | 三次贝塞尔曲线 | 四参数控制点定义精准加减速；从表内或 `easing.dev` 取值 |
| **Asymmetric easing** | A curve that accelerates and decelerates at different rates. Feels more alive than a symmetric one. | 非对称缓动 | 加减速比例不等（如 `--ease-drawer` 极陡加速+绵长缓停），比对称曲线更有生命力 |

### 5.8 Spring Animations（弹簧物理 · 9 词）

| 规范英文术语 | Verbatim 权威释义 | 中文映射 | 感官线索与技术实现注记 |
| --- | --- | --- | --- |
| **Spring** | Motion driven by physics (tension, mass, damping) rather than a set duration. | 弹簧动画 | 天然支持中途打断与速度继承，手势释放首选 |
| **Stiffness / Tension** | How strongly the spring pulls toward its target. Higher feels snappier. | 刚度 / 张力 | 拉力系数；越高起步越迅猛（典型移动端 `380–550`） |
| **Damping** | How quickly a spring settles. Lower damping means more bounce and oscillation. | 阻尼 | 刹车系数；弹簧“发飘怪异”时首先增大阻尼（Apple `dampingRatio: 1.0` 无弹跳） |
| **Mass** | How heavy the animated element feels. More mass makes it slower and more sluggish. | 质量 | 惯性重量，常规 UI 保持 `mass: 1` |
| **Bounce** | A spring that overshoots and settles, adding playfulness. | 弹跳 / 回弹过冲 | 区别于 `Pop in`（入场效果），指弹簧物理过冲振荡；限制 `0.1–0.3` 且仅用于动量手势 |
| **Perceptual duration** | How long a spring takes to look finished, even though it keeps micro-settling underneath. | 感知时长 | Apple `response` / Motion `duration` 对应的视觉“看似停稳”时长（尾部亚像素仍在收敛） |
| **Momentum** | Motion that carries velocity, especially after a drag or interruption. | 动量 / 惯性 | 脱手后延续趋势；配 Apple `project()` 预测落点 |
| **Velocity** | How fast and in which direction an element is moving. A spring carries it into the next animation when interrupted, so a flicked element keeps its speed. | 速度矢量 | 单位 `px/s`；无缝拼接 Track 与 Release 的核心接缝参数 |
| **Interruptible animation** | An animation that can be smoothly redirected mid-flight instead of finishing first. | 可打断动画 | 中途逆转从当前呈现值无缝转向，零跳变、零锁死输入 |

### 5.9 Looping & Ambient Motion（循环与环境氛围 · 7 词）

| 规范英文术语 | Verbatim 权威释义 | 中文映射 | 感官线索与技术实现注记 |
| --- | --- | --- | --- |
| **Marquee** | Text or content that scrolls continuously in a loop. | 跑马灯 | 无缝循环横滚（Logo 墙等）；`linear` 匀速，悬停暂停，Reduced Motion 下静止 |
| **Loop** | An animation that repeats, a set number of times or infinitely. | 循环 | 有限或无限重复；须在离屏时用 `IntersectionObserver` 暂停省电 |
| **Alternate (yoyo)** | A loop that plays forward then reverses each iteration, instead of jumping back to the start. | 往复（悠悠球） | `animation-direction: alternate` / `repeatType: 'reverse'`，避免首尾生硬跳回 |
| **Orbit** | An element circling around another in a continuous path. | 轨道环绕 | 3D 环绕可用双相反旋转保持朝向：`rotateY(0→360deg) translateZ(72px) rotateY(360→0deg)` |
| **Pulse** | A gentle repeating scale or opacity change to draw attention. | 呼吸脉冲 | 仅用于真实在线/录制实时状态灯，严禁给普通静态卡片套 `animate-pulse` |
| **Float** | A gentle, continuous up-and-down drift that makes a static element feel alive and weightless. | 悬浮漂移 | 营销主视觉/3D 物体微幅悬浮；避开 `0.2Hz` 前庭眩晕频段 |
| **Idle animation** | Subtle motion that plays while an element is just sitting there, waiting to be interacted with. | 空闲待机动画 | 首次 `delay: 2.5s`、`repeatDelay: 6s`，交互即停，复位后才重启 |

### 5.10 Polish & Effects（精致细节与视觉特效 · 10 词）

| 规范英文术语 | Verbatim 权威释义 | 中文映射 | 感官线索与技术实现注记 |
| --- | --- | --- | --- |
| **Blur** | A blur filter used to soften an element or mask tiny imperfections. | 模糊 | 淡换遮 seam 用 `2–5px`，动画软上限 `≤8px`，Safari 硬上限 `<20px` |
| **Clip-path** | Clipping an element to a shape, used for reveals, masks, and before/after sliders. | 裁剪路径 | 硬边矢量裁切（合成层友好）；区别于 `Mask`（无法羽化软边） |
| **Mask** | Hiding or revealing parts of an element using a shape or gradient — like clip-path, but with soft, fadeable edges. | 遮罩（支持软边） | `mask-image: linear-gradient(...)`，适合滚动边缘羽化渐隐而非生硬 1px 线 |
| **Before / after slider** | A draggable divider that wipes between two overlaid images to compare them. | 前后对比滑块 | 两图重叠 + 动态 `clip-path: inset(0 X% 0 0)`，零多余 DOM |
| **Line drawing** | An SVG path that draws itself in, like an invisible pen tracing it. | 线条描边绘制 | `pathLength="100"` + `stroke-dashoffset: 100 → 0` |
| **Text morph** | Text that animates character by character when it changes, drawing attention to the new value. | 字符级文本变形 | 状态文案逐字重组过渡；React 推荐 `torph` |
| **Skeleton / Shimmer** | A placeholder with a moving sheen shown while content loads. | 骨架屏 / 流光扫光 | 骨架行高必须对齐真实 `line-height` 防 CLS，`<300ms` 响应不显示 |
| **Number ticker** | Digits rolling or counting up to a value. | 数字滚动器 | 价格/计数平滑翻滚；React 首选 `NumberFlow`，必配等宽数字 |
| **Tabular numbers** | Fixed-width digits so numbers don't shift around as they change. Essential for tickers, timers, and counters. | 等宽数字 | `font-variant-numeric: tabular-nums`，消灭动态计数/时间戳水平抖动 |
| **Typewriter** | Text appearing one character at a time, as if being typed. | 打字机效果 | 仅适合极短口号或真实流式 AI 输出；MotionSites 实测节奏 `~38ms/char` |

### 5.11 Performance（性能与渲染机制 · 6 词）

| 规范英文术语 | Verbatim 权威释义 | 中文映射 | 感官线索与技术实现注记 |
| --- | --- | --- | --- |
| **Frame rate (FPS)** | Frames drawn per second. 60fps is the baseline for smooth motion; 120fps on newer displays. | 帧率 | 60fps 预算 `16.7ms`，120fps ProMotion 预算 **`8ms`** |
| **Jank** | Visible stutter when the browser drops frames because it can't keep up with the animation. | 卡顿 / 掉帧抖动 | 肉眼可见顿挫；最常源于动画布局属性或拖拽期触发 React 重渲染 |
| **Dropped frame** | A frame the browser missed its deadline to draw, causing a tiny hitch in motion. | 丢帧 | 错过 VSync 提交截止线；需在中低端真机 DevTools 抓轨定位 |
| **Compositing** | Letting the GPU move or fade an element on its own layer without redoing layout or paint. | 合成层渲染 | 跳过 Layout 与 Paint 直接由 GPU 合成 `transform`/`opacity` |
| **will-change** | A CSS hint that an element is about to animate, so the browser can promote it to its own layer ahead of time. | 提前升层提示 | **仅在实测 1px 偏移或掉帧后局部添加**，严禁挂在 `*` 或全屏容器防爆显存 |
| **Layout thrashing** | Reading layout (`offsetHeight`, `getBoundingClientRect`) right after writing styles, repeatedly, forcing the browser to recalculate layout synchronously each time. | 布局抖动 / 强制同步重排 | 必须遵循“先批量读 DOM、再批量写样式”分离周期 |

### 5.12 Principles to Know（动效底层原则 · 9 词）

| 规范英文术语 | Verbatim 权威释义 | 中文映射 | 感官线索与技术实现注记 |
| --- | --- | --- | --- |
| **Purposeful animation** | Motion should serve a function — orient, give feedback, show relationships — not just decorate. | 有目的的动效 | 每段动效必须能说出功能归属，否则删除 |
| **Anticipation** | A small wind-up in the opposite direction before a move, hinting at what's about to happen. | 预备动作 / 蓄力 | 起跳前轻微下压或反向蓄势；日常工具 UI 慎用以免拖慢响应 |
| **Follow-through** | Parts of an element keep moving and settle slightly after the main motion stops, adding weight. | 跟随与缓冲 | 主体停住后附属部件略晚几帧落稳，增加质感 |
| **Squash & stretch** | Deforming an element as it moves to convey weight, speed, and flexibility. | 挤压与拉伸 | 仅用于游乐/吉祥物/灵动微动效，专业工具保持克制 |
| **Perceived performance** | The right animation makes an interface feel faster, even when it isn't. | 感知性能 | 180ms 下拉比 400ms 显快；`ease-out` 比同毫秒 `ease-in` 显快；连续零延迟 Tooltip 显快 |
| **Frequency of use** | The more often a user sees an animation, the shorter and subtler it should be. | 使用频率决定克制度 | 100+/天=0ms → 数十/天=极微弱 → 偶发=标准 → 罕见=愉悦预算 |
| **Spatial consistency** | Animating so an element keeps its identity and position across states, so users never lose track of where things went. | 空间一致性 | 原路来原路回、弹窗从触发器展开，维护空间心智模型 |
| **Hardware acceleration** | Animating transform and opacity lets the GPU keep motion smooth. | 硬件加速 | 主线程忙于脚本/加载时，GPU 合成层动画依旧稳 60/120fps |
| **Reduced motion** | Respecting the user's prefers-reduced-motion setting by toning down or removing motion. | 减弱动态效果 | 保留状态淡变理解线索，剔除空间位移动作、视差与过冲 |

**高频易混术语快速辨析**：
- **`Clip-path` vs `Mask`**：前者是锐利矢量裁切（适合对比滑块、Tab 换色）；后者支持渐变羽化软边（适合滚动边缘柔和渐隐）。
- **`Pop in` vs `Bounce`**：前者特指带微过冲的入场方式；后者泛指任意弹簧物理过冲振荡。
- **`Morph` vs `Crossfade` vs `Shared element transition`**：原地改变轮廓形状 = `Morph`；原地淡出淡入无形变 = `Crossfade`；跨位置飞移并变换尺寸 = `Shared element transition`。
- **`Shared element transition` vs `Layout animation`**：前者强调跨视图/跨角色身份延续（缩略图变详情卡片）；后者强调同容器重排补位（删除项后兄弟合拢）。

---

## 6. 60fps 移动微交互分类、五拍工程规范与七大核心模式（`60fps.design`）

提炼自 `60fps.design`（2,193 个真机高帧率交互录像、67 份 UX 心理学 Storyboards、99 份可编译 SwiftUI 代码片段与 MCP 规范）及 `stringers.io/motion/`（100 个真机 60fps 动效实现）。

### 6.1 60fps 四轴交互分类法（111+ 生产标签）

当检索交互灵感或编写动效需求单时，按 4 个正交轴精准定位，杜绝模糊词汇：

- **轴 1 · 15 种手势（Gestures）**：`Drag`、`Flick`、`Flip`、`Gyroscope`、`Hold`、`Long Press`、`Pan`、`Pinch`、`Pull`、`Scroll`、`Scrub`、`Slide`、`Swipe`、`Tap`、`Typing`
- **轴 2 · 39 种交互模式（Patterns）**：`3D`、`AI`、`Assistant`、`Card Stack`、`Carousel`、`Chat`、`Delete`、`Empty State`、`Error State`、`Featured`、`Gallery`、`Gamification`、`Get Started`、`Goal`、`Idle Animation`、`Intro`、`Invite`、`Loading`、`Logo`、`Mascot`、`New`、`Onboarding`、`Pricing`、`Quick Actions`、`Reaction`、`Recap`、`Reward`、`Setup`、`Shared Element`、`Showcase`、`Splash`、`Stats`、`Streak`、`Success State`、`Theme`、`Timer`、`Voice`、`Weather`、`Workout`
- **轴 3 · 26 种视觉效果（Effects）**：`Blur`、`Bounce`、`Color`、`Confetti`、`Draw`、`Fade`、`Glow`、`Grow`、`Morph`、`Orbit`、`Parallax`、`Particles`、`Pulse`、`Reveal`、`Sequence`、`Shimmer`、`Show/Hide`、`Shrink`、`Skeuomorphic`、`Sound`、`Spin`、`Spring Physics`、`Stagger`、`Ticker`、`Wiggle`、`Zoom`
- **轴 4 · 31 类界面元素（Elements）**：`Avatar`、`Badge`、`Bottom Sheet`、`Button`、`Calendar`、`Card`、`Checkmark`、`Counter`、`Easter Egg`、`Graph`、`Icon`、`Illustration`、`Input`、`Liquid Glass`、`Map`、`Menu`、`Modal`、`Permissions`、`Picker`、`Player`、`Progress`、`Search`、`Segmented Control`、`Slider`、`Story`、`Tabs`、`Text`、`Toast`、`Tooltip`、`Video`、`Widget`

> **60fps MCP 工程工作流参考**：6 个原子工具（`search_shots`、`list_filters`、`get_shot`、`get_motion_breakdown`、`get_motion_code`、`get_related_shots`）服务 5 类任务——定位高杠杆动效点、建立统一动效系统 Token、补全 Loading/Success/Error 状态三联、输出可交付 Motion Spec、识别不应动效的克制参考。  
> **配套 `stringers.io/motion/` 13 大原生移动 60fps 分类**：`card_3d_physics`、`kinetic_typography`、`shader_material`、`fluid_matrix_micro`、`gesture_drawer_nav`、`feedback_celebration`、`ai_orb_living`、`narrative_onboarding`、`menus_sheets`、`numbers_pricing`、`card_layout`、`action_buttons`、`controls_nav`——接入真实项目时务必剥离独立 Demo 包装壳、继承项目 `DESIGN.md` Token、锁定 UI 线程与 Reduced Motion 降级。

### 6.2 五拍动效工程拆解规范（The 5-Beat Motion Breakdown Spec）

**严禁写出“加一个丝滑动画”这类空话**。任何写入文档或代码的交互必须按以下 5 拍明确定义：

1. **Trigger（触发源）**：精确的用户或系统事件（`pointerdown`、拖动越过 10px 迟滞阈值、滚动偏移跨线、异步状态返回）。
2. **Start（第 0 帧起始响应）**：`≤ 16ms`（单帧内）即刻视觉/触觉确认（如 `scale(0.97)` 下压、高亮底色、抓取锁点），绝不让用户感到界面“失聪”。
3. **Move（逐拍编排与物理轨迹）**：写明严格合成层属性（`transform`、`opacity`、`clip-path`）、精确缓动曲线或弹簧参数、非均匀交错步长（总时长 `≲ 300ms`）与次级元素联动。
4. **Settle（落位与状态清理）**：目标吸附档位（Detent）、焦点与 ARIA 状态移交、背景滚动锁释放、临时 `will-change` 清理。
5. **Why It Feels Right（UX 心理学依据）**：绑定具体心理学原理——**Spatial Continuity（空间连续性）**、**Signifier & Affordance（边界阻尼提示可操作性）**、**Feedback Loop（勾画确认闭环）**、**Progressive Disclosure（渐进引导视线扫读顺序）**。**写不出“Why”，就删除该动画。**

### 6.3 七大核心移动端微交互模式与统一物理参数

> 下表曲线与退场策略已与第 1 节 Canonical Constants 严格对齐：**退场禁用 `ease-in`**，统一采用更利落的 `--ease-out`（快约 20%）或动量弹簧。

| 模式 | 60fps 核心机制 | 精确物理 / 时序参数 | Web 与原生工程硬规则 |
| --- | --- | --- | --- |
| **1. 底部表单与弹簧档位（Bottom Sheets & Spring Detents）** | 手柄 1:1 跟随手指（`y = deltaY`）；超顶橡皮筋阻尼（`rubberband(over, dim, 0.55)`）；甩动速度或投射落点决定吸附档位（peek / half / full / dismiss）；遮罩透明度按进度实时联动 `clamp(1 - progress, 0, 1)` | **弹簧**：`stiffness: 420–500, damping: 36–42, mass: 1`（或 Apple `dampingRatio: 0.8, response: 0.3`）；<br>**纯 CSS 贴边**：`340–500ms var(--ease-drawer)`；<br>**悬浮小抽屉**：`200ms cubic-bezier(0.165, 0.84, 0.44, 1)` | · 仅在拖拽手柄/顶栏设 `touch-action: none`（保留内容区纵向滚动）<br>· 滚动交接：仅当内容 `scrollTop <= 0` 且下拉时接管抽屉关闭<br>· 适配 `env(safe-area-inset-bottom)` 与 `visualViewport` 软键盘高度<br>· 中途关闭必须可随时抓停反转 |
| **2. 触感按压反馈（Haptic-Feeling Tap Feedback）** | 在 `pointerdown` / `onPressIn` 即刻触发下压，不等 `click` 松手；松手或 `pointercancel` 快速复位，移动端按需配同帧 Haptics | **按压**：`scale(0.97)`（大卡片上限 `0.985`，小图标下限 `0.95`），`100–160ms var(--ease-out)`；<br>**释放**：`160ms var(--ease-out)` 或 `stiffness: 550, damping: 30` | · 设 `-webkit-tap-highlight-color: transparent` 替换原生灰蓝闪框<br>· 强制 `≥ 44×44px` 触控热区（小图标用不可见 `::after` 扩展热区） |
| **3. 滚动联动顶栏与阅读栏（Scroll-Linked Headers & Reading Chrome）** | 大标题随 `0–64px` 滚动平滑收拢为居中紧凑玻璃栏；沉浸阅读器下滚 `deltaY > 12px` 隐藏顶底栏，上滚 `deltaY < -6px` 或轻触正文立即呼出 | **滚动联动**：`0–64px` 区间连续插值 `translate3d`、`opacity`、`scale(1 → 0.85)`；<br>**自动显隐**：`200ms var(--ease-out)` | · 严禁滚动时动画 `height`/`padding-top`，只动 `translate3d(0, -100%, 0)` 与 `opacity`<br>· 优先 CSS `animation-timeline: scroll()`，降级用 passive `rAF` 节流<br>· 忽略 iOS 顶部负回弹 `scrollY < 0` 防顶栏鬼畜闪烁 |
| **4. 分段控件与 Tab 切换（Segmented Controls & Tab Switching）** | 激活胶囊在标签下平滑滑移（FLIP / `clip-path` 双层副本），内容区轻度方向交叉淡入（`±8–12px`） | **滑块**：`220–250ms var(--ease-in-out)` 或弹簧 `stiffness: 500, damping: 38`；<br>**内容切换**：`160–200ms var(--ease-out)` 透明度 + 轻位移（**高频底栏 Tab 内容切换为 `0ms` 瞬切**） | · 用 `transform: translateX()`（或零子元素绝对定位胶囊的 `width` / `clip-path`），严禁 `left` 触发布局<br>· 快速连点必须中途转向，严禁队列堆积旧过渡 |
| **5. 下拉刷新与行滑动操作（Pull-to-Refresh & Swipe Actions）** | 下拉遵循橡皮筋曲线，进度环随比例描边 `0→1`，跨过 `64–80px` 锁入 Spinner 并触发一次 Light 触感；行左滑露操作键（停靠 `72px`）或深滑 `> 55%` 直接提交 | **阈值吸附**：`stiffness: 450, damping: 34`；<br>**图标确认弹跳**：跨阈值瞬间 `scale(0.7 → 1.08 → 1.0)` 制造视觉触感卡点 | · 移动 `8–10px` 尽早锁轴：`|dx| > |dy| * 1.2` 才接管横滑，否则放行纵向滚动<br>· 严禁劫持屏幕左边缘系统返回手势（`startX < 24px` 放行） |
| **6. 状态原地变形（State Morphing: Loading → Success / Error）** | 按钮/徽章原地平滑切换形态：`Save` → 紧凑 Spinner → SVG 对勾描边 → 复位；错误态水平阻尼摇头 + 红底提示 | **形态切换**：`200–250ms var(--ease-out)`，`scale(0.95 → 1)` + `blur(2px → 0)`；<br>**错误抖动**：3 次阻尼衰减 `±6px → ±3px → 0`（`280–300ms`）；<br>**对勾描边**：`240ms var(--ease-svg-draw)` | · 用 `min-width` 或 `inline-grid` 叠层占位锁定按钮宽度，杜绝相邻工具栏跳动<br>· 错误抖动必须配套 `aria-live="assertive"` 与可见文案（不能只靠颜色/晃动） |
| **7. 卡片展开与共享元素转场（Card Expansion / Shared Element）** | 点击列表卡片无缝放大进入详情，或气泡从触发按钮处生长而出 | **展开**：`260–300ms var(--ease-out)` 或临界弹簧 `stiffness: 380, damping: 34`；<br>**收起**：快约 20%（`200–240ms var(--ease-out)`） | · 选用 View Transitions API 或 FLIP GPU 变换<br>· 气泡/菜单动态锚定 `transform-origin` 指向触发器 |

---

## 7. React Native & Expo 原生动效工程全指南与全部 10 个配方（`animate-expo`）

### 7.1 移动端三大范式转移与五条铁律

从 Web 转战 React Native / Expo，底层物理环境发生三项根本变化：
1. **彻底没有 Hover**：Web 端放进 `:hover` 的所有可交互暗示，在移动端必须重新设计到按压态、空间位置或静态造型中。
2. **双运行时隔离（RN Runtime vs UI Worklet Runtime）**：Reanimated 4 与 `react-native-worklets` 显式区分 React Native 逻辑线程与逐帧执行的 UI Worklet 线程。任何在手势/滚动中触碰 RN 线程的动画，只要 App 稍有业务负载就会在三年老 Android 机上掉到 20fps。
3. **手指直接贴在元素上**：手势是第一输入源，中途打断与释放速度传递不是锦上添花，而是及格底线。

**五条硬规则**：
1. 严格按以下 9 步顺序执行；
2. 必须使用 **Reanimated 4（要求 New Architecture）**，严禁对任何触控交互使用核心 `Animated` 或 `PanResponder`；
3. 严禁近似值，曲线与弹簧严格查表；
4. Reduced Motion 与字体缩放适应随动效同批交付；
5. **手感仅在“最低端支持机型 + Release 生产包”上验收**——Expo Go 与模拟器均不算验证通过（Dev 包 JS 线程过慢反而会掩盖真实手感问题）。

### 7.2 移动端九步构建序列

1. **频率门禁**：100+ 次/天（**Tab 切换 `animation: 'none'`——同级 Tab 严禁左右滑动！**、软键盘开关、列表滚动、设置页开关）→ 0ms/系统原生；数十次/天（按压、行选）→ `<150ms`；偶发（Sheet/Modal/Toast）→ 标准动效；罕见/首次 → 愉悦预算。
2. **命名意图**：同 6 大合法目的，说不出即停手。
3. **13 级原生优先工具梯队（从轻到重，命中即停）**：
   1) 无手势状态切换（按压/开关/变色）→ **Reanimated CSS Transition**（`transitionProperty`）
   2) 循环/多段/挂载自播 → **Reanimated CSS Animation**（`animationName`）
   3) 挂载/卸载/列表补位 → **Layout Animations**（`entering` / `exiting` / `itemLayoutAnimation`）
   4) 任何手指接触或滚动联动 → **`useSharedValue` + `Gesture` + `useAnimatedStyle`**
   5) 页面跳转 → **Expo Router Native Stack**（绝不用 JS 手搓页面转场）
   6) 独立页面型底部表单 → **`presentation: 'formSheet'`**（真 `UISheetPresentationController`）
   7) 底部标签栏 → **`NativeTabs`**（`expo-router/unstable-native-tabs`）
   8) 长按菜单与预览（iOS）→ **`Link.Menu` / `Link.Preview`**
   9) 滚动折叠大标题（iOS）→ **`headerLargeTitleEnabled`**（`headerLargeTitle` 已弃用）
   10) 下拉刷新 → **`RefreshControl`**（仅招牌定制交互才自建）
   11) 贴合键盘 UI → **`react-native-keyboard-controller`**（`KeyboardProvider`）
   12) 矢量插画/庆祝动图 → **`lottie-react-native`**（仅限插画，严禁用于 UI 状态）
   13) 超大画布/自由绘制瓶颈 → **`@shopify/react-native-skia`**
4. **属性纪律**：`transform` 与 `opacity` 零重排；其余（`width`/`height`/`margin`/`padding`/`flex`/`top`/`left`/`gap`）逐帧重跑 Yoga 布局。**唯一例外**：绝对定位且零子元素的胶囊/进度填充条可动画 `width` 保圆角。`transform` 数组顺序敏感：`[{ translateY }, { scale }]` 先平移后缩放，反序会连位移一起缩放。**严禁动画 Android `elevation` 或 `BlurView` 模糊强度**（改为跨淡静态预渲染层的 `opacity`）。严禁 `scale(0)`；`translate` 支持百分比。
5. **弹簧 vs 时序曲线**：手指拖拽/甩动/释放 → **弹簧**（使用 Apple 双参 `duration` + `dampingRatio`，**仅当带手势动量时才给 `dampingRatio < 1` 弹跳**）；按压与非手势 UI → **时序曲线**（`EASE_OUT`/`EASE_IN_OUT`/`EASE_SHEET`），压感 `100–150ms`，切换 `150–200ms`，系统 Push 默认 ~`350ms` 勿覆写。
6. **彻底离开 JS 线程**：
   - 严禁在手势/滚动中调用 `setState`；
   - 严禁在 `onUpdate` / 滚动回调里每帧调用 `scheduleOnRN`（Reanimated 4 已用 `react-native-worklets` 的 `scheduleOnRN(fn, ...args)` 取代废弃的 `runOnJS(fn)(...args)`），只能在 `onEnd` 或跨阈值的 `useAnimatedReaction` 里触发；
   - 严禁在渲染阶段（JSX 中）读取或写入 SharedValue；
   - **一律使用 `.get()` / `.set()` 而非 `.value`**（兼容 React Compiler；支持函数式更新 `sv.set((v) => v + 1)`）；
   - 所有供 Worklet 调用的辅助函数首行必须声明 `'worklet'`。
7. **按压取代悬停**：`onPressIn` 即刻反馈、`onPressOut` 提交；`scale: 0.97`（`100–150ms`）；触控最小 `44×44pt`（iOS）/ `48dp`（Android），用 `hitSlop` 扩区不撑大视觉，加 `pressRetentionOffset` 容忍手指微漂；非 Material 定制 App 双端统一用缩放而非仅 Android 单独冒水波纹。
8. **触觉反馈（`expo-haptics`）**：
   - 刻度步进（选择器、滑块档位、分段控件）→ `Haptics.selectionAsync()`
   - 吸附归位、Sheet 卡点、拖拽提交 → `Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)`
   - 重物落地、破坏性动作触发 → `Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)`
   - 任务成功/失败 → `Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success / Error)`
   - **三铁律**：① 与因果视觉**严格同帧**触发（卡点到达瞬间，而非动画结束后）；② 每语义事件一次（禁滚动/逐帧/被动入场震动）；③ 绝不作为唯一反馈（Android 硬件常静音，视觉必须独立成立）。Worklet 中调用：`scheduleOnRN(Haptics.selectionAsync)`。
9. **Reduced Motion、字体缩放与 120fps ProMotion**：
   ```jsx
   import { useReducedMotion, ReduceMotion, withSpring } from 'react-native-reanimated';
   const reduced = useReducedMotion();
   const y = useSharedValue(reduced ? 0 : SHEET_HEIGHT);
   withSpring(0, { duration: 300, dampingRatio: 0.8, reduceMotion: ReduceMotion.System });
   ```
   - `allowFontScaling` 默认开启，200% 字体下硬编码高度必然截断——改用 `onLayout` 测量或 `transform` 动画；
   - **开启 iOS 120fps ProMotion**（帧预算降至 **8ms**），确认 `app.json` 含：
     ```json
     { "expo": { "ios": { "infoPlist": { "CADisableMinimumFrameDurationOnPhone": true } } } }
     ```
   - **静默失效排查**：必须用 `npx expo install` 安装匹配 SDK 的包（`babel-preset-expo` 自动配好 worklets 插件；裸 RN 需手动放在 `babel.config.js` 末尾否则报 `Failed to create a worklet`）；根组件必须包裹 `<GestureHandlerRootView style={{ flex: 1 }}>`。

### 7.3 移动端 17 项“严禁上线”阻断清单

| 严禁出现 | 必须替换为 |
| --- | --- |
| `PanResponder` | `Gesture.Pan()`（`react-native-gesture-handler`） |
| 手势/滚动中调用 `setState` | `useSharedValue` + `useAnimatedStyle` |
| 废弃的 `runOnJS` | `scheduleOnRN`（`react-native-worklets`） |
| 每帧调用 `scheduleOnRN` | 仅在 `onEnd` 或阈值 `useAnimatedReaction` 中调用 |
| Render 期间读写 SharedValue | 仅在 worklet、事件处理器、effect 中用 `.get()`/`.set()` |
| 触控交互用核心 `Animated` | Reanimated 4 |
| 动画 `height`/`width`/`margin`/`flex`/`top` | `transform` + `opacity`（零子元素绝对定位胶囊豁免） |
| 动画 `BlurView` 强度或 Android `elevation` | 跨淡预渲染静态层的 `opacity` |
| 虚拟列表（`FlatList`/`FlashList`）行上加 `entering` | 动画容器一次，或仅用 `itemLayoutAnimation` 补位 |
| JS 手写页面转场 | Expo Router Native Stack `animation` |
| Tab 之间左右滑动 | `animation: 'none'` |
| UI 上使用 `Easing.in(...)` | `Easing.bezier(0.23, 1, 0.32, 1)` |
| `scale(0)` 入场 | `scale(0.95)` + `opacity: 0` |
| 仅按距离判断是否关闭 | 速度投射**或**距离双判定 |
| 边界硬撞停死 | `rubberband()` 渐进阻力 |
| 每帧震动或纯震动无视觉 | 每语义提交一次，且必配独立视觉反馈 |
| 仅在 Expo Go 或模拟器验收手感 | 最低端支持真机 + Release 构建实测 |

### 7.4 通用前置配置、GH v3 迁移与两个必备 Worklet

```bash
npx expo install react-native-reanimated react-native-worklets react-native-gesture-handler expo-haptics
# 仅第 6 个键盘联动配方需要：
npx expo install react-native-keyboard-controller
```

```jsx
// app/_layout.tsx：根部仅包裹一次
import { GestureHandlerRootView } from 'react-native-gesture-handler';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Stack />
    </GestureHandlerRootView>
  );
}
```

```js
// 全部 10 个配方共用导入与曲线常量
import { useState, useEffect, useMemo } from 'react';
import Animated, {
  useSharedValue, useAnimatedStyle, useAnimatedScrollHandler, useAnimatedReaction,
  withSpring, withTiming, cancelAnimation, interpolate, Extrapolation, Easing,
  FadeInDown, FadeOutDown, LinearTransition,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import * as Haptics from 'expo-haptics';

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);      // UI 强缓出
const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);  // 屏幕内位移
const EASE_SHEET = Easing.bezier(0.32, 0.72, 0, 1);    // iOS Sheet 曲线
```

> **Gesture Handler v2 vs v3 迁移注记**：Expo 默认装 v2，需用 `useMemo` 包裹 `Gesture.Pan()` 避免重渲染打断中途拖拽；若项目已升级 **v3**，改用 Hook 风格（自动维持引用无需 `useMemo`），且 `onStart` → `onActivate`、`onEnd` → `onDeactivate`、`success` → 取反的 `event.canceled`：
> ```jsx
> const pan = usePanGesture({
>   activeOffsetY: [-10, 10],
>   onActivate: () => { context.set(translateY.get()); },
>   onUpdate: (e) => { translateY.set(context.get() + e.translationY); },
>   onDeactivate: (e) => { /* 同下方 withSpring 落位 */ },
> });
> ```

**两大核心物理 Worklet（所有手势通用）**：
```js
// Apple 指数衰减动量落点预测（非 v²/2a）
function project(velocity, decelerationRate = 0.998) {
  'worklet';
  return ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

// 越界渐进橡皮筋阻尼
function rubberband(overshoot, dimension, constant = 0.55) {
  'worklet';
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}
```

### 7.5 全部 10 个 Expo / React Native 生产配方（`animate-expo/RECIPES.md` 零删减）

#### RN 配方 1：按压反馈（Press Feedback —— 纯 Reanimated CSS 过渡）
```jsx
import Animated from 'react-native-reanimated';
import { Pressable, StyleSheet } from 'react-native';

function PressableScale({ onPress, children }) {
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      hitSlop={12}
      pressRetentionOffset={16}
    >
      <Animated.View style={[styles.box, pressed && styles.pressed]}>{children}</Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    transform: [{ scale: 1 }],
    transitionProperty: 'transform',
    transitionDuration: '120ms',
    transitionTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
  },
  pressed: { transform: [{ scale: 0.97 }] },
});
```
要点：仅按压起落触发 2 次 `setState`（非逐帧），无需手势或 SharedValue；`hitSlop={12}` 补齐 44pt 热区，`pressRetentionOffset={16}` 防止手指微滑误取消。

#### RN 配方 2：可拖拽关闭的底部表单（Drag-to-Dismiss Bottom Sheet + 同步遮罩）
*(独立页面级表单优先用配方 8 的 `presentation: 'formSheet'`，仅页内浮层才手写本配方)*
```jsx
const translateY = useSharedValue(0);
const context = useSharedValue(0);

const pan = useMemo(() => Gesture.Pan()
  .activeOffsetY([-10, 10]) // 放行横滑，10px 迟滞确认纵向意图
  .onStart(() => {
    cancelAnimation(translateY);     // 立刻截停在途弹簧，防止抓取跳变
    context.set(translateY.get());   // 从屏幕实时位置续接，而非从 0 起算
  })
  .onUpdate((e) => {
    const next = context.get() + e.translationY;
    // 下滑自由跟手；上拉越顶触发橡皮筋阻尼
    translateY.set(next >= 0 ? next : rubberband(next, HEIGHT));
  })
  .onEnd((e) => {
    const projected = translateY.get() + project(e.velocityY);
    if (projected > HEIGHT * 0.4) {
      translateY.set(withSpring(HEIGHT, {
        duration: 300, dampingRatio: 1, velocity: e.velocityY, overshootClamping: true,
      }, (finished) => { if (finished) scheduleOnRN(onClose); }));
    } else {
      translateY.set(withSpring(0, { duration: 300, dampingRatio: 0.8, velocity: e.velocityY }));
      scheduleOnRN(Haptics.impactAsync, Haptics.ImpactFeedbackStyle.Light); // 吸附归位轻触感
    }
  }), [onClose]);

const sheetStyle = useAnimatedStyle(() => ({
  transform: [{ translateY: translateY.get() }],
}));

const backdropStyle = useAnimatedStyle(() => ({
  opacity: interpolate(translateY.get(), [0, HEIGHT], [1, 0], Extrapolation.CLAMP),
}));
```
要点：关闭加 `overshootClamping: true` 防止弹簧弹过底边露出白缝；遮罩与表单共享同一个 `translateY` 单一真理源。

#### RN 配方 3：左滑删除列表行（Swipe-to-Delete Row + 列表补位）
*(若只是滑出操作按钮，直接选用 `ReanimatedSwipeable`；本配方用于动量直达提交删除)*
```jsx
const x = useSharedValue(0);
const context = useSharedValue(0);

const pan = useMemo(() => Gesture.Pan()
  .activeOffsetX([-10, 10]) // 必须声明横轴激活，否则劫持纵向列表滚动！
  .onStart(() => { cancelAnimation(x); context.set(x.get()); })
  .onUpdate((e) => { x.set(Math.min(0, context.get() + e.translationX)); })
  .onEnd((e) => {
    const projected = x.get() + project(e.velocityX);
    if (projected < -SWIPE_THRESHOLD) {
      x.set(withTiming(-WIDTH, { duration: 200, easing: EASE_OUT }, (f) => {
        if (f) scheduleOnRN(onDelete, id);
      }));
    } else {
      x.set(withSpring(0, { duration: 300, dampingRatio: 1, velocity: e.velocityX }));
    }
  }), [onDelete, id]);

// 列表空位闭合由列表容器负责，构建器声明在模块顶层避免重渲染重建
const ROW_CLOSE = LinearTransition.duration(200);
// <Animated.FlatList data={items} itemLayoutAnimation={ROW_CLOSE} ... />
```

#### RN 配方 4：滚动折叠顶栏（Collapsing Header on Scroll）
```jsx
const scrollY = useSharedValue(0);
const onScroll = useAnimatedScrollHandler((e) => { scrollY.set(e.contentOffset.y); });

const titleStyle = useAnimatedStyle(() => ({
  opacity: interpolate(scrollY.get(), [0, 60], [1, 0], Extrapolation.CLAMP),
  transform: [{ translateY: interpolate(scrollY.get(), [0, 60], [0, -12], Extrapolation.CLAMP) }],
}));

// <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16}>
```
要点：**严禁动画顶栏 `height`**（每帧重跑全屏 Yoga 布局必卡顿）；固定外层容器高度配 `overflow: 'hidden'`，只平移内部标题；`Extrapolation.CLAMP` 强制锁界防滑飞。

#### RN 配方 5：非虚拟短列表交错入场（List Entrances）
```jsx
// per-index 延迟无法提至模块顶层，必须用 useMemo 缓存构建器
function Row({ item, index }) {
  const entering = useMemo(() => FadeInDown.duration(250).delay(index * 40), [index]);
  return <Animated.View entering={entering}>{/* ... */}</Animated.View>;
}

// {items.map((item, i) => <Row key={item.id} item={item} index={i} />)}
```
要点：**严禁给 `FlatList` / `FlashList` 等虚拟列表行挂 `entering`**（复用回收导致每次滑回都闪烁重播）。

#### RN 配方 6：帧级贴合软键盘 UI（Keyboard-Synced UI）
```jsx
import { KeyboardProvider, useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';

// 1. 根 _layout.tsx（与 GestureHandlerRootView 并列）
<KeyboardProvider>
  <Stack />
</KeyboardProvider>

// 2. 底部输入框/操作栏（0 → -keyboardHeight，纯 UI 线程逐帧同步）
const { height } = useReanimatedKeyboardAnimation();
const footerStyle = useAnimatedStyle(() => ({
  transform: [{ translateY: height.get() }],
}));
```
要点：绝不用 `Keyboard.addListener` + `withTiming`（系统键盘使用私有曲线且 JS 事件滞后，必定错拍脱节）。

#### RN 配方 7：分段控制器 / Tab 指示胶囊（Tab / Segmented Indicator）
```jsx
const [layouts, setLayouts] = useState({}); // onLayout 测量一次，非逐帧
const x = useSharedValue(0);
const w = useSharedValue(0);

useEffect(() => {
  const l = layouts[active];
  if (!l) return;
  x.set(withTiming(l.x, { duration: 250, easing: EASE_IN_OUT }));
  w.set(withTiming(l.width, { duration: 250, easing: EASE_IN_OUT }));
}, [active, layouts]);

const pillStyle = useAnimatedStyle(() => ({
  transform: [{ translateX: x.get() }],
  width: w.get(), // 特许例外：绝对定位零子元素，保圆角不因 scaleX 畸变
}));
```
要点：指示器在屏幕内移动选用 `EASE_IN_OUT`；`Haptics.selectionAsync()` 在**按下 Tab 瞬间**触发，而非等滑块停稳。

#### RN 配方 8：Expo Router 原生页面转场与 Form Sheet（Screen Transitions）
```jsx
<Stack screenOptions={{ animation: reduced ? 'fade' : 'default' }}>
  <Stack.Screen
    name="settings"
    options={{
      animation: reduced ? 'fade' : 'slide_from_right',
      animationMatchesGesture: true, // 让 iOS 侧滑返回按自定义转场逆向跟手
    }}
  />
  <Stack.Screen name="compose" options={{ presentation: 'modal' }} />
  <Stack.Screen
    name="filter"
    options={{
      presentation: 'formSheet',
      sheetAllowedDetents: 'fitToContents',
      sheetGrabberVisible: true,
    }}
  />
</Stack>
```
**场景路由映射**：层级深入 → `'default'`；独立可放弃任务 → `presentation: 'modal'`；轻量打断（筛选/分享）→ `presentation: 'formSheet'`；同级 Tab 切换 → `'none'`；Reduced Motion → `'fade'`。  
**Android `formSheet` 四大真实坑点（必须规避）**：
1. **最多 3 个 Detent**：超过 3 项 iOS 正常、Android 静默截断——按最多 3 档设计；
2. **`sheetGrabberVisible` 仅 iOS 有效**：Android 不显示顶杠，勿依赖顶杠作为唯一可拖拽提示；
3. **Android Form Sheet 不可承载原生 Header 或嵌套导航栈**：保持单屏，需内部路由时改用 `presentation: 'modal'`；
4. **`fitToContents` 需显式内容尺寸**：根节点若写 `flex: 1` 无固有高度会导致档位错乱。

#### RN 配方 9：原生移动端 Toast（≤ 300ms + 安全区）
```jsx
// 布局动画构建器必须提至模块顶层
const TOAST_ENTER = FadeInDown.duration(300).easing(EASE_OUT);
const TOAST_EXIT = FadeOutDown.duration(250).easing(EASE_OUT); // 退场快约 20%

<Animated.View
  entering={TOAST_ENTER}
  exiting={TOAST_EXIT}
  style={{ position: 'absolute', bottom: insets.bottom + 16, left: 16, right: 16 }}
/>
```
要点：严守 `≤ 300ms` 上限（原生 Toast 属非主动请求通知，须比 Web Sonner 400ms 更轻快）；同边进同边出；永远叠加 `insets.bottom` 避让全面屏底条。

#### RN 配方 10：跨阈值单次触发（Threshold Trigger + UI 线程去重）
```jsx
const armed = useSharedValue(false);

useAnimatedReaction(
  () => pullDistance.get() > REFRESH_THRESHOLD,
  (isArmed, wasArmed) => {
    if (isArmed !== wasArmed) {
      armed.set(isArmed);
      scheduleOnRN(Haptics.impactAsync, Haptics.ImpactFeedbackStyle.Light);
    }
  }
);
```
要点：比较逻辑每帧在 UI 线程零成本运行，跨过布尔边界时单次下拉仅向 JS 线程派发 2 次（激活/取消），完美实现下拉刷新卡点与档位震动。

---

## 8. Sonner Toast 架构、六大设计原则与完整 API 参考（`ask-sonner`）

### 8.1 Sonner 六大工程设计原则与“静默成功”克制规则

1. **零摩擦 DX（Frictionless DX）**：无需 Hook 或 Context Provider，根部挂载一次 `<Toaster />`，客户端任意处直接调 `toast()`。
2. **卓越默认值胜过海量配置项**：开箱即具备堆叠缩放、悬停展开、滑动关闭、键盘快捷键。
3. **有记忆点的命名**：“Sonner”源自法语“响铃（to ring）”。
4. **把边缘情况隐形处理干净**：切后台自动暂停倒计时、用透明伪元素桥接堆叠 Toast 间的缝隙防悬停闪断、拖拽开启 `setPointerCapture`。
5. **Transition 取代 Keyframes**：确保连续触发新 Toast 重排时全部丝滑中途转向，绝不从第 0 帧跳回。
6. **交互式文档与气质统一**：Web 端 `400ms ease` 匹配优雅气质；堆叠时透明度与高度联动靠实机微调并在次日复审；入退场非对称节奏。

> **与 Hallmark「静默成功（Silent Success）」规则协同**：当用户能直接看到操作结果（勾选框变化、行内保存、复制按钮文案原地切为“已复制” 2.5s）时，**不要弹 Toast 打扰**；Toast 优先留给**失败报错（必带重试按钮且不自动消失）**与**视口外/后台异步生效结果**。

### 8.2 接入、7 种调用形态与核心配方

- **两步接入**：① 全局最外层（如 Next.js 根 `layout.tsx`，兼容 Server Component）**仅挂载一个 `<Toaster />`**（多挂无 `id` 的 Toaster 会让每条 Toast 重复弹出）；② `toast()` 仅限客户端调用（Server Action 返回结果后再在客户端触发）。
- **7 种调用形态**：
  1. 普通消息：`toast('Title', { description: '...' })`
  2. 语义图标：`toast.success(...)` / `toast.error(...)` / `toast.info(...)` / `toast.warning(...)`
  3. 手控加载态：`const id = toast.loading('Uploading…'); toast.success('Uploaded', { id });`（传相同 `id` 就地更新）
  4. Promise 联动：`toast.promise(promise, { loading, success: (data) => ..., error: (err) => ... })`
  5. 带操作按钮：`toast('Deleted', { action: { label: 'Undo', onClick: (e) => { /* e.preventDefault() 可阻止点击后自动关闭 */ } }, cancel: { label: 'Cancel', onClick: () => {} } })`
  6. 默认外壳自定义内容：`toast(<MyJSX />)`（含链接/组件推荐传函数 `toast(() => <a href="...">View</a>)`）
  7. 无头完全自定义：`toast.custom((t) => <MyToast onClose={() => toast.dismiss(t)} />)`（保留 Sonner 定位、堆叠与滑关行为）
- **高频控制**：常驻 `{ duration: Infinity }`；关闭 `toast.dismiss(id)` / 全部 `toast.dismiss()`；读取活跃列表用 `useSonner()`（React 内）或 `toast.getToasts()` / `toast.getHistory()`（React 外）；多 Toaster 分流用 `<Toaster id="canvas" />` + `toast('...', { toasterId: 'canvas' })`（带 `id` 只收对应目标，不带 `id` 只收未指定目标）；关闭回调拆分为 `onDismiss`（手动关闭/滑走/`dismiss()`）与 `onAutoClose`（超时关闭）。

### 8.3 四级样式升级阶梯（Styling Escalation Ladder）

按需逐级攀升，**切忌滥用 `!important`**：
1. **默认 + 预设**：`<Toaster richColors />`（给成功/错误上语义色）或 `invert`（反色）；
2. **局部行内微调**：`<Toaster toastOptions={{ style: { ... } }} />` 或单条 `style`；
3. **分部件类名**：`toastOptions={{ classNames: { toast, title, description, actionButton, cancelButton, closeButton } }}`（因 Sonner 注入样式优先级高，Tailwind 需加 `!` 如 `!text-red-900`；一旦超过几个 `!important`，**立刻跳第 4 级**）；
4. **Headless 终极方案**：封装自有设计系统 `toast()` 函数，内部调用 `toast.custom((t) => ...)`（比半吊子 `unstyled: true` 掌控力更强）。

- **图标与主题**：`<Toaster icons={{ success, info, warning, error, loading }} />` 或单条 `icon`（传 `null` 隐藏图标）；`theme` 默认 `'light'`（**不会**自动跟随系统！需显式传 `theme="system"` 或 `theme={resolvedTheme}` 对接 `next-themes`）。

### 8.4 完整 API 属性表（17 个 `<Toaster />` Props + 19 个 `toast()` Options + 8 个函数）

#### `<Toaster />` 全部 17 个 Props
| Prop | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `theme` | `string` | `'light'` | `'light'` / `'dark'` / `'system'` |
| `richColors` | `boolean` | `false` | 启用更鲜明的 success / error / info / warning 语义配色 |
| `expand` | `boolean` | `false` | 默认展开堆叠列表（否则悬停时展开） |
| `visibleToasts` | `number` | `3` | 同时可见 Toast 条数 |
| `id` | `string` | – | Toaster 标识，供 `toast()` 的 `toasterId` 精准投递 |
| `position` | `string` | `'bottom-right'` | `top-left` / `top-center` / `top-right` / `bottom-left` / `bottom-center` / `bottom-right` |
| `closeButton` | `boolean` | `false` | 为全部 Toast 添加关闭按钮 |
| `offset` | `string \| number \| object` | `'24px'` | 桌面端距边缘偏移，对象可分边指定 `{ bottom: '24px', right: '16px' }` |
| `mobileOffset` | `string \| number \| object` | `'16px'` | 视口 `< 600px` 时的边缘偏移 |
| `swipeDirections` | `array` | 按 `position` 自动推导 | 允许滑动关闭的方向数组 |
| `dir` | `'ltr' \| 'rtl' \| 'auto'` | 跟随文档方向 | 文字排版方向 |
| `hotkey` | `string[]` | `['altKey', 'KeyT']` | 聚焦通知容器的键盘快捷键 |
| `invert` | `boolean` | `false` | 浅色模式显示深色 Toast，反之亦然 |
| `toastOptions` | `object` | – | 所有 Toast 的默认配置项（可被单条 `toast()` 覆写） |
| `gap` | `number` | `14` | 展开状态下相邻 Toast 间距（px） |
| `icons` | `object` | – | 替换默认图标 `{ success, info, warning, error, loading }`；`null` 移除 |
| `containerAriaLabel` | `string` | `'Notifications'` | 通知容器的无障碍 ARIA 标签 |

#### `toast(message, options)` 全部 19 个 Options
| Option | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `description` | `ReactNode` | – | 标题下方副文案，支持返回 JSX 的函数 |
| `closeButton` | `boolean` | `false` | 单条显示关闭按钮 |
| `invert` | `boolean` | `false` | 单条反色 |
| `duration` | `number` | `4000` | 自动关闭毫秒数；`Infinity` 常驻不关闭 |
| `position` | `string` | `'bottom-right'` | 单条位置覆盖 |
| `dismissible` | `boolean` | `true` | 设为 `false` 禁止用户手动关闭 |
| `icon` | `ReactNode` | – | 文本前置图标；`null` 移除默认图标 |
| `action` | `ReactNode \| { label, onClick }` | – | 主操作按钮；点击默认关闭，调 `event.preventDefault()` 保持打开 |
| `cancel` | `ReactNode \| { label, onClick }` | – | 次级取消按钮；点击关闭 |
| `actionButtonStyle` | `object` | `{}` | 主按钮行内样式 |
| `cancelButtonStyle` | `object` | `{}` | 取消按钮行内样式 |
| `id` | `string \| number` | – | 自定义 ID；重复传入同 ID 执行就地更新 |
| `testId` | `string` | – | 渲染为 `data-testid` 供 E2E 测试定位 |
| `toasterId` | `string` | – | 指定投递到哪个具名 `<Toaster id="..." />` |
| `style` | `object` | – | 单条行内样式 |
| `classNames` | `object` | – | 分部件类名 `{ toast, title, description, actionButton, cancelButton, closeButton }`（除非 `unstyled` 否则需 `!important`） |
| `unstyled` | `boolean` | `false` | 移除全部默认样式 |
| `onDismiss` | `(toast) => void` | – | 点关闭键、滑走或调 `toast.dismiss()` 时触发 |
| `onAutoClose` | `(toast) => void` | – | 到期自动关闭时触发 |

#### 全部 8 个导出函数
| 函数 | 用途 |
| --- | --- |
| `toast(message, opts?)` | 渲染一条 Toast 并返回其 `id` |
| `toast.success / .error / .info / .warning(message, opts?)` | 带对应语义图标的类型化 Toast |
| `toast.loading(message, opts?)` | 带加载动画的 Toast，后续通过同一 `id` 更新 |
| `toast.promise(promise, { loading, success, error })` | 绑定 Promise 生命周期；`success`/`error` 支持字符串、JSX、结果函数或选项对象 |
| `toast.custom((t) => jsx, opts?)` | 无头自定义 JSX，复用 Sonner 定位、堆叠与手势行为 |
| `toast.dismiss(id?)` | 关闭指定 Toast；不传 `id` 则关闭全部 |
| `toast.getToasts()` | 在 React 外部获取全部活跃 Toast（`toast.getHistory()` 含已关闭记录） |
| `useSonner()` | React Hook，返回 `{ toasts }` |

### 8.5 13 项高频故障速查矩阵（Troubleshooting）

| 症状 | 根因 → 修复方案 |
| --- | --- |
| Toast 根本不显示 | 未挂载 `<Toaster />` 或放在条件渲染/子页被卸载 → 挂到根布局；若在 Server Action 中调用 → 返回结果后在客户端调 `toast()` |
| 同一条 Toast 弹出两次 | 布局与页面重复挂了两个 Toaster → 只留一个；或 React StrictMode 开发双执行 `useEffect` → 改在事件处理器调用或传固定 `id` 幂等更新 |
| Tailwind / CSS 类名不生效 | Sonner 默认样式优先级压过 → 类名加 `!important`（如 `!bg-zinc-900`）或升级到 `toast.custom()` 无头模式 |
| 完全无样式（Astro / View Transitions 常见） | 动态注入样式表在切换时丢失 → 在根布局显式 `import 'sonner/dist/styles.css'` |
| Shadow DOM 内无样式 | 样式表注入在 `document.head` 而非 Shadow Root → 复制含 `[data-sonner-toaster]` 的 `<style>` 节点到 Shadow Root |
| 被 Modal 遮挡或裁切 | 祖先节点存在 `transform`/`filter` 新建了层叠上下文，或 `overflow` 裁切 → 把 `<Toaster />` 移到文档根节点、脱离 Dialog/Portal 容器 |
| 深色模式无效 | `theme` 默认 `'light'` → 传 `theme="system"` 或接入 `next-themes` 的 `resolvedTheme` |
| 成功/错误仍是灰白色 | 默认即为中性灰 → 给 `<Toaster richColors />` |
| Toast 永不关闭 | 传了 `duration: Infinity`，或 `toast.promise` 的 Promise 永远未 settle |
| `toast.promise` 卡死在 loading | 首参必须是 Promise（或返回 Promise 的函数），且必须真正 resolve 或 reject |
| 滑动关闭方向不对 / 滑不动 | 默认方向随 `position` 推导 → 显式传 `swipeDirections` 覆盖 |
| 多 Toaster 串台全弹 | 给每个 `<Toaster id="..." />` 命名并在调用时传 `toasterId` |
| 移动端贴死屏幕边缘 | 调整 `offset`（桌面默认 `24px`）与 `mobileOffset`（`<600px` 默认 `16px`），支持分边对象避开安全区 |

---

## 9. 3D / WebGL / GPU Shader 生产规范与提示词模板（`motionsites.ai` + `scrolltide.co`）

> **领域门槛（源自 `taste-skill`）**：实时 WebGL 3D 与全屏 GPU Shader 属于 **`tech` / `gaming` / `software` / 旗舰 `Experience` 品牌站** 的高杠杆表达；工具型工作台、阅读软件、本地服务或实体商品页应克制回归实拍图与平面色彩，切忌为了炫技堆砌 GPU 负担。

### 9.1 MotionSites 七段声明式架构契约（消除 AI 生成歧义）

AI 写出的动效页面沦为“廉价模板”，根源在于指令模糊。高水准动效区块必须用 7 个无歧义契约块锁定架构：

1. **技术栈与依赖锁死（Stack & Dependency Pinning）**：精确声明框架与动效库（如 `React, TypeScript, Vite, Tailwind CSS, Motion / GSAP / Three.js`）。
2. **显式字体契约（Typography Contract）**：指名标题/正文/等宽字体与 CSS 变量（`--font-heading`、`--font-body`），明确各元素归属与光学字距。
3. **交互式背景/主视觉力学（Hero Motion Mechanics）**：写清 DOM 分层、媒体属性（`muted`、`playsInline`、`preload="auto"`）及精确输入→运动公式——例如鼠标擦洗视频（cursor-scrubbed `<video>`）：按 `deltaX / innerWidth * SENSITIVITY * duration` 计算目标帧，并用 **`onSeeked` 单队列防洪机制** 防止 `mousemove` 高频赋值拖垮解码器。
4. **确定性 Z-Index 层叠图（Explicit Z-Index Architecture）**：`z-0` 环境 Canvas/视频 → `z-1` 主视觉文案与可读性压暗遮罩 → `z-9` 移动端抽屉遮罩 → `z-10` 固定导航栏。
5. **响应式断点几何（Responsive Breakpoint Geometry）**：显式规定移动端与桌面端锚点差异（例如移动端 Hero 底部锚定 `justify-end pb-12` 贴合拇指区并避让主体画面，桌面端 `md:justify-center pb-0`；字号用 `clamp(...)` 连续缩放）。
6. **微交互常量（Micro-Interaction Specs）**：写死精确时长、字符节奏（如 `38ms/char`, `startDelay: 600ms`）、悬停变化量与汉堡图标几何旋转位移（`rotate-45 translate-y-[7px]`）。
7. **不变性护栏（Invariance Guardrails，源自 `studio.motionsites.ai`）**：在二创、改版、换肤时显式声明锁定条款——*“保持原有布局、滚动节奏、路由、事件绑定与所有按钮交互 100% 不变，仅升级指定视觉层”*。

### 9.2 两阶段 3D / 交互场景生产管线（MotionSites Academy 实证）

单轮提示词同时生成复杂页面 UI + 实时 Three.js 场景极易导致排版崩坏与 3D 灯光发黑发脏。**强制拆为两阶段交付**：

- **Stage 1 · 先锁排版、视觉层级与动效骨架**：用循环 16:9 视频或高清静帧作为 `z-0` 背景层，先完整锁定 HTML/CSS 布局、字体比例、文字对比度（≥ 4.5:1）、CTA 层级与 375px 移动端适配。
- **Stage 2 · 替换实时 3D / Shader 并校准 PBR 光照**：
  - 替换 `z-0` 层为 Three.js / WebGL / GLSL Canvas，理顺 `pointer-events` 防止遮挡按钮点击。
  - **GLB 资产卫生**：贴图严格封顶 **1K–2K**，使用 Draco / Meshopt 压缩，总包体控制在 **`< 3–5MB`** 保首屏速度。
  - **修复 AI 生成 Three.js 发黑发脏的头号铁律（Tone Mapping + IBL 环境光）**：
    ```js
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    ```
    同步配置 HDRI 或 `RoomEnvironment`（PMREM 反射贴图）+ 柔和主光与轮廓 Rim Light 分离主体。
  - **交互编排**：绑定阻尼平滑指针/拖拽视差（每帧 `lerp` 系数 `0.06–0.1`）或钉住滚动时间轴（归一化进度 `0..1` 驱动相机弧线与物体微漂），无输入时保留极克制的连续呼吸感避免画面死寂。

### 9.3 Scrolltide 三格式 GPU 交付与统一拓扑点云变形

吸收 `scrolltide.co`（154 个动效 React 组件、177 个 GPU Shader 背景、27 套全屏领域 UI）的三项商业级架构模式：

1. **三格式 GPU Shader 交付协议（Triple-Format GPU Delivery）**：每个生产级 Shader 背景同时交付三份资产——
   - ① **单文件零依赖 React WebGL 组件**（内置 `IntersectionObserver` + `document.hidden` 自动离屏暂停，零第三方运行时锁定）；
   - ② **压缩循环 MP4/WebM 降级视频**（供低端机/不支持 WebGL 环境）；
   - ③ **静态高清 OG 静帧海报**（供 `prefers-reduced-motion: reduce`、Save-Data 及社交卡片分享）。
   *(涵盖 14 类高频视觉母题：`Gradient`、`Aurora`、`Metal`、`Halftone`、`Swirl`、`Voronoi`、`Flame`、`Grain`、`Light`、`Glass`、`3D`、`ASCII`、`Lines`、`Dither`。)*
2. **统一拓扑点云状态变形（Unified Point-Cloud State Morphing，如 *Mull* AI 状态体）**：让 AI 助手的多个思维状态（如 reading / recalling / weighing / searching / planning / dreaming 等 9 种状态）共享**完全一致的顶点索引数与点云拓扑**，切态时在着色器内直接按索引插值坐标与色温，零 DOM 销毁重建、绝对丝滑且可中途无损打断。
3. **真实数据屏幕完整度**：不展示空壳组件，完整交付真实空态/加载态、自定义数据可视化、液态滑轨激活 Tab 与指针响应物理材质。

### 9.4 环境光、景深与 GPU 性能硬护栏（锁稳 60fps）

| 维度 | 商业级生产护栏 |
| --- | --- |
| **像素比封顶（DPR Cap）** | 强制 `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))`——严禁在 3× Retina 屏按 9 倍片元着色成本渲染 WebGL，且单页 WebGL 上下文总数 `≤ 4`。 |
| **离屏与后台休眠** | 通过 `IntersectionObserver`（`!entry.isIntersecting`）与 `visibilitychange`（`document.hidden === true`）立即挂起 `requestAnimationFrame` 与背景 `<video>`，彻底消除离屏空转耗电发烫。 |
| **视频擦洗防洪队列** | 严禁在每次 `mousemove` 直接写 `video.currentTime`；维护 `pendingTime` 与 `isSeeking` 标志，仅在 `<video>` 的 `seeked` 事件回调中推进下一帧；片源按高 GOP 关键帧密度（H.264 Baseline）编码。 |
| **文字可读性压暗渐变（Scrim）** | 在 `z-0` 动态画布/视频与 `z-1` 文案之间必加定向可读性渐变（如 `linear-gradient(to top, rgba(10,11,12,0.72), rgba(10,11,12,0.18) 55%, transparent)`），确保动态高光扫过文字时对比度始终 `≥ 4.5:1`。 |
| **显存回收与 Safari 避坑** | 组件卸载时完整释放 `geometry.dispose()`、`material.dispose()`、`texture.dispose()`、`renderer.dispose()`；避免在移动端 Safari 上将 `backdrop-filter: blur()` 直接叠在高频重绘的 WebGL Canvas 之上。 |
| **三级渐进降级阶梯** | **Tier 1（高能桌面端）**：实时 WebGL/Three.js Shader 或 `onSeeked` 鼠标擦洗视频（60fps）；<br>**Tier 2（移动触控/受限 GPU）**：轻量压缩循环 MP4/WebM 或纯 CSS 合成层视差（触控拖拽替代 hover 擦洗）；<br>**Tier 3（`prefers-reduced-motion: reduce` / 无 WebGL / 省流量模式）**：高清静态海报 + 150–200ms 纯透明度淡入 + 100% CTA 交互对等。 |

### 9.5 可直接复用的商业级提示词模板

#### 模板 A：电影级动效 Hero / 交互 3D 区块（两阶段蓝图）
```markdown
Build a production-grade hero section for [BRAND_NAME] ([ONE_LINE_POSITIONING]) using [STACK].

1. DESIGN TOKENS & TYPOGRAPHY
- Ground: [e.g., #0A0B0C obsidian / #FAF9F6 warm paper]; Surface hairline: [1px rgba(...)]; Single accent: [HEX].
- Fonts: Heading `[DISPLAY_FONT]` (tight tracking -0.03em, leading 1.05, text-wrap: balance); UI/Body `[UI_FONT]`; Metadata `[MONO_FONT]` (tabular-nums).
- Strictly zero generic purple-gradient card soup, zero sparkle emojis, zero decorative clutter.

2. Z-INDEX & RESPONSIVE GEOMETRY
- z-0: Fixed/full-bleed interactive canvas/video layer with directional readability scrim (contrast >= 4.5:1).
- z-1: Hero content container (max-w-xl; mobile bottom-aligned for thumb reach, desktop vertically centered; 100svh for stable hero height + safe-area insets).
- z-10: Minimal fixed navbar (wordmark left, max 4 links center, single high-contrast CTA right; crisp mobile drawer at z-9).

3. HERO MOTION & INTERACTIVITY
- [Specify exact mechanism: Three.js scene with ACESFilmicToneMapping + RoomEnvironment IBL + damped pointer parallax (lerp 0.08), OR onSeeked-throttled scrub video, OR zero-dep offscreen-pausing WebGL shader].
- Staggered entrance (non-uniform shrinking gaps): Eyebrow/Headline (0ms) -> Subcopy (80ms) -> CTA (140ms), compositor-only (`transform`, `opacity`), `cubic-bezier(0.23, 1, 0.32, 1)`.

4. PERFORMANCE & PROGRESSIVE FALLBACKS
- Cap DPR at 2 (`Math.min(devicePixelRatio, 2)`); pause rAF/video via IntersectionObserver & `document.hidden`; dispose WebGL resources on unmount.
- On `prefers-reduced-motion: reduce` or WebGL failure, render crisp static hero frame with 200ms opacity fade.
- Verify zero horizontal overflow and >=44x44px touch targets at 375px mobile and 1440px desktop.
```

#### 模板 B：零回归外科手术式换肤升级契约（MotionSites Studio Contract）
```markdown
Restyle [TARGET_APP_OR_PAGE] into a [AESTHETIC_DIRECTION, e.g., warm editorial paper / dark Linear precision] design system.

INVARIANCE CONTRACT (MUST NOT BREAK):
- Keep every existing feature, route, DOM hook/id, state hook, keyboard shortcut, and interactive workflow 100% functional.
- Preserve responsive breakpoints and all existing click/drag/form/IME handlers.

UPGRADE TARGETS:
1. Tokens: Unify surfaces into 3–4 clear elevation tiers with 1px hairlines and concentric radii (`inner = outer - padding`).
2. Typography: Apply optical sizing (tight display tracking, Latin-first CJK stack order, tabular-nums on counters, 1.8–1.95 line-height on CJK prose).
3. Micro-Interactions: Add compositor-only press feedback (`scale(0.97)` on `:active`, 120–160ms `cubic-bezier(0.23, 1, 0.32, 1)`), interruptible spring/ease-out sheet & panel transitions (`--ease-drawer` 340–500ms edge / 200ms floating), sliding tab indicators, and `prefers-reduced-motion` parity (zero `ease-in`, zero `transition: all`).
4. Verification: Audit desktop (1440x900) + mobile (390x844 & 375px) for zero clipping, zero layout thrashing, and >=4.5:1 WCAG AA contrast.
```
