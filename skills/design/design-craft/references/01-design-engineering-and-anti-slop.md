# 01 · 设计工程、反 AI Slop 红线与商业排版工艺

> **适用范围**：Web / 桌面应用 / 商业落地页 / 生产力工作台与长文阅读界面的设计工程决策、反 AI Slop 审计、CJK 中西文排版与零回归重构。  
> **上游知识源与署名合规**：综合吸收自 `emilkowalski/skills`（MIT，`Copyright (c) 2026 Emil Kowalski`）、`unslop`（CC BY 4.0，Damir Sokolovsky `@heydamir`，改编保留署名）、`pbakaus/impeccable`（Apache-2.0）、`Nutlope/hallmark`（MIT）、`Leonxlnx/taste-skill`（MIT）、`nextlevelbuilder/ui-ux-pro-max-skill`（MIT）、`google-gemini/demolab`（Apache-2.0）、`ibelick/skills`（MIT）、`komako-workshop/stringers`（MIT）、`kepano/flexoki`（MIT）及 `land-book.com` / `landdding.com` / `fontinlogo.com` 实证体系。

---

## 一、全技能统一基准常数与模式边界（Reconciled Constants）

跨多个设计系统与工具栈工作时，必须先锁定以下**全技能一致的统一常数**，杜绝不同章节规则互相打架。

### 1.1 双工作模式边界（Quick Deslop vs Craft Authoring）

| 维度 | Quick Deslop Mode（快速去 Slop 维护模式 · `baseline-ui`） | Craft / Design-System Mode（高工艺系统创作模式） |
| --- | --- | --- |
| **适用场景** | 已有 Tailwind/组件库项目的快速清理、排版纠偏、修 bug，未要求重写视觉系统 | 从 0 构建高质感产品、系统性换肤（`restyle`/`full`）、编写 `DESIGN.md` 或组件库 |
| **缓动曲线** | 保留项目既有 Tailwind 默认主题（除非用户明确要求，不擅自引入自定义曲线） | 强制使用规范自定义强曲线：`--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`、`--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`、`--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)` |
| **字距（Tracking）** | 保留既有主题，不擅改 `letter-spacing`（`tracking-*`） | 展示大标题 `-0.02em`（拉丁，最高 `-0.03em`，底线 `-0.04em`）/ `-0.015em`（CJK-拉丁混排）；正文与小字固定 `0` |
| **阴影与色板** | 优先复用现有主题或 Tailwind 默认色板与阴影阶梯 | 构建专属中性色阶 + 单一主强调色 + 亮色微阴影 / 暗色明度阶梯与 `1px` 细线 |
| **绝对底线（两种模式均生效）** | **`ease-in` 永远禁止用于 UI 交互**；所有 Floor 硬门禁无条件生效 | 同左 |

### 1.2 统一时长、模糊与不可豁免 Floor 硬底线

| 类别 | 统一基准值 / 规则 | 明确豁免与说明 |
| --- | --- | --- |
| **按压反馈（`:active`）** | `100–160ms`（典型 `160ms var(--ease-out)`，移动端/Apple 可紧至 `100ms`），`transform: scale(0.97)`（范围 `0.95–0.98`） | 桌面硬朗型仪表盘可用 `translateY(1px)` 替代缩放 |
| **悬停反馈（Hover）** | `≤ 150ms`（色彩/透明度/表面微移），必须门控于 `@media (hover: hover) and (pointer: fine)` | 严禁移动外层命中盒（防边缘闪烁，见第四章） |
| **Tooltip / 小型 Popover** | `125–200ms`（Tooltip `125ms`，Popover `200ms`），`transform-origin: var(--transform-origin)` | 首个 Tooltip 打开后，相邻 Tooltip `[data-instant]` 必须 `0ms` |
| **Dropdown / Select / Menu** | `150–250ms`（典型 `180–200ms`），严禁从 `scale(0)` 进场 | 起始最小 `scale(0.95)` + `opacity: 0` |
| **日常 UI 硬上限** | **`< 300ms`**；退场永远快于进场（约进场时长的 `60–75%` 或快 ~20%）且同步退场（绝不反向 stagger） | **明文豁免**：Modal `200–250ms`（`transform-origin: center`）；全宽贴边抽屉 `340–500ms --ease-drawer`；浮动小抽屉 `200ms cubic-bezier(0.165, 0.84, 0.44, 1)`；Sonner Web Toast `400ms ease`；原生移动端 Toast `≤ 300ms`（入 `300ms` / 出 `250ms`） |
| **高频与键盘操作** | **`0ms`（绝不加动画）** | 每日使用 `100+` 次的快捷键、命令面板（如 Raycast）、Tab 切换与焦点跳转 |
| **Blur 模糊上限** | 过渡遮瑕动画 `2–5px`；任何动态 `blur()` 软上限 **`≤ 8px`**（单次、非全屏、非循环）；Safari 动画硬红线 **`< 20px`** | 静态 **Liquid Glass** `backdrop-filter: blur(20–24px) saturate(1.4)` **仅限浮动功能层（Functional Layer）**，绝不用于内容卡片/阅读画布，且必须配 `prefers-reduced-transparency` 与 `prefers-contrast: more` 纯色降级 |
| **不可豁免 Floor 门禁** | 1. **WCAG AA**（经 Alpha 混合合成后 RGB 计算）：正文 `≥ 4.5:1`，大字/UI 图形 `≥ 3.0:1`<br>2. **触控目标**：移动端 `≥ 44×44px`（间距 `≥ 8px`），桌面端 `≥ 28px`（WCAG 2.5.8 最小 `24px` 间距圆）<br>3. **水平防溢出**：`html, body { overflow-x: clip; }`（禁用 `overflow-x: hidden` 与 `100vw`）<br>4. **栅格防撑破**：含图栅格轨道用 `minmax(0, 1fr)`；大标题加 `overflow-wrap: break-word; min-width: 0`<br>5. **焦点环即时显现**：所有交互控件具备 `:focus-visible`，且焦点环**绝不加过渡动画**<br>6. **减弱动态降级**：`@media (prefers-reduced-motion: reduce)` 移除空间位移/缩放/弹跳，但**保留 `150–200ms` 透明度与色彩状态反馈**（严禁偷懒写全局 `0.01ms !important` 一刀切）<br>7. **CJK IME 安全回车**：所有自定义 Enter 提交必须守卫 `e.isComposing \|\| e.keyCode === 229`<br>8. **同心嵌套圆角**：`inner = max(4px, outer - padding)` | 零豁免；任一项失败即阻断交付 |

---

## 二、Emil Kowalski 设计工程核心教义（`emil-design-eng`）

### 2.1 三大核心哲学

1. **品位是练出来的，不是天生的（Taste is trained, not innate）**：好品位不是个人喜好，而是通过拆解顶级产品、逐帧逆向交互细节训练出的直觉。做 UI 不能止步于「能跑」，必须追问为什么某个按钮按下就是顺手。
2. **看不见的细节会复利叠加（Unseen details compound）**：用户不会有意识地赞美「这个弹窗从按钮位置长出来了」，但正如 Paul Graham 所说——*「所有看不见的细节合在一起会产生惊人的质感，像一千个几乎听不见的声音齐声和鸣。」*当一切行为都严丝合缝地吻合直觉，用户毫无阻滞地完成任务，这就是最高级的设计工程。
3. **美感是商业杠杆（Beauty is leverage）**：当核心功能趋于同质化，开箱即用的默认质感、克制的微交互与无瑕疵的细节，就是产品脱颖而出的护城河。

### 2.2 标准代码评审输出格式（Review Table）

评审 UI 代码时，统一输出一张三列 Markdown 表格（`Before | After | Why`），每行聚焦一个缺陷，横向一眼看懂改法与原因：

| Before | After | Why |
| --- | --- | --- |
| `transition: all 300ms` | `transition: transform 200ms var(--ease-out)` | 明确列出过渡属性，严禁 `all` 误触布局重排 |
| `transform: scale(0)` | `transform: scale(0.95); opacity: 0` | 物理世界中没有物体凭空从零体积爆出 |
| 下拉菜单使用 `ease-in` | 改用自定义强 `--ease-out` | `ease-in` 起手迟缓，在用户最注视的瞬间制造粘滞感 |
| 按钮缺失 `:active` 按压态 | `:active { transform: scale(0.97); }` | 按钮必须立刻响应按压，证明界面听见了操作 |
| Popover 使用 `transform-origin: center` | `transform-origin: var(--transform-origin)` | 气泡/下拉必须从触发源生长（Modal 豁免，保持居中） |

### 2.3 四步动画决策框架

写下任何一行动画代码之前，按顺序回答 4 个问题：

#### 第一步：它根本应该有动画吗？（使用频次矩阵）

| 用户每日触达频次 | 决策 | 典型示例 |
| --- | --- | --- |
| **100+ 次/天** | **永不动画（`0ms`）** | 键盘快捷键、命令面板开关（Raycast 零开关动画即最优解）、高频 Tab 切换 |
| **数十次/天** | **移除或极度克制** | 列表项悬停、高频菜单项浏览 |
| **偶尔触发** | **标准 UI 动画** | Modal、Drawer、Toast、Popover |
| **罕见 / 首次体验** | **可投入惊喜预算（Delight）** | 新手引导、提交成功反馈、阶段性庆祝 |

> **铁律**：键盘触发的操作永远不要加动画。高频重复下，哪怕 200ms 也会沦为延迟与割裂感。

#### 第二步：它的目的是什么？

合法目的仅限五种，答不上来（或只是「看起来酷」且会被高频看到）就删掉：
1. **空间一致性（Spatial consistency）**：Toast 同方向进出，让滑动关闭符合直觉。
2. **状态指示（State indication）**：按钮形变明确告知状态已切换。
3. **机制解释（Explanation）**：营销或引导动画解释功能如何运作。
4. **操作反馈（Feedback）**：按钮按下微缩 `0.97`，确认输入已被接收。
5. **防止生硬跳变（Preventing jarring changes）**：避免元素凭空闪现或凭空消失带来的「坏掉感」。

#### 第三步：选哪条缓动曲线？

```text
元素是进场或退场？
  ├─ 是 → ease-out（起手快，感觉跟手）
  └─ 否 →
       ├─ 元素已在屏上，做位移动画或形态变形（morph）？ → ease-in-out（自然加减速）
       ├─ 悬停或颜色变化？ → ease
       ├─ 匀速持续运动（跑马灯、进度条、长按填充）？ → linear
       └─ 默认兜底 → ease-out
```

原生 CSS 关键字（如默认 `ease-out`）力度偏弱、缺乏利落感。在 Craft 模式下使用强自定义曲线（拓展曲线请从 `easing.dev` 或 `easings.co` 选取，不要手拍随机数如 `cubic-bezier(0.4, 0, 0.2, 1)`）：

```css
:root {
  /* UI 进出与交互默认强 ease-out */
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);

  /* 屏内移动与形态变换强 ease-in-out */
  --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);

  /* iOS 贴边抽屉曲线（源自 Ionic Framework / Vaul），陡峭初速让 500ms 依然轻快 */
  --ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
}
```

> **绝对禁令**：UI 动画严禁使用 `ease-in`。同样 300ms，`ease-in` 会因为起手最慢、恰恰拖延在用户目光最集中的前 100ms，体感显著比 `ease-out` 笨重迟钝。

#### 第四步：应该多快？（与感知性能）

- **感知速度往往等同于真实速度**：转得更利落的 Spinner 会让完全相同的加载耗时显得更快；`180ms` 下拉菜单比 `400ms` 明显更跟手；首个 Tooltip 打开后紧邻 Tooltip `0ms` 瞬开会让整条工具栏快若闪电；同样 `200ms`，`ease-out` 体感快于 `ease-in`。
- **弹簧动画（Springs）适用时机**：带惯性的拖拽交互、需呈现「生命感」的元素（如 Dynamic Island）、随时会被中途打断的手势、以及**纯装饰性**鼠标跟随：

```jsx
import { useSpring, useTransform } from 'motion/react';

// 仅限装饰性视觉；金融图表/数据仪表盘严禁套弹簧，直接无动画更准
const rotation = useTransform(mouseX, (x) => x * 0.1);
const springRotation = useSpring(rotation, { stiffness: 100, damping: 10 });
```

- **弹簧参数选型**：
  - **推荐（Apple 语义法，易推理）**：`{ type: "spring", duration: 0.5, bounce: 0.2 }`（大多数 UI 保持 `bounce: 0`，有惯性或俏皮交互最多 `0.1–0.3`）。
  - **传统物理法（精细控参）**：`{ type: "spring", mass: 1, stiffness: 100, damping: 10 }`。
  - **中断优势**：弹簧被打断时保留瞬时速度并顺滑折返，而 CSS `@keyframes` 会归零重启。

### 2.4 隐形细节与速查表（`ui-cheatsheet.md` & `performance-cheatsheet.md` 完整保留）

#### A. UI 细节速查表（全部 11 项）

| 常见病症 | 精准工程解药 |
| --- | --- |
| 旧时间戳写着「340 天前」 | **超过 7 天（1 周）即切换为绝对日期** |
| 实时跳动的数字左右抖动 | `font-variant-numeric: tabular-nums`（等宽数字） |
| 大号展示标题显得松散飘浮 | 收紧字距（如拉丁 `-0.02em`，CJK 混排 `-0.015em`） |
| 正文太宽难换行、读着累 | 用 `max-width: 65ch` 将单行限制在 ~65 字符（中文 32–42 字） |
| 按钮点下去像死图片没反应 | `:active { transform: scale(0.97); }` |
| 头像在 Flex 容器里被挤成椭圆 | 给头像加 `flex-shrink: 0` |
| 渐隐遮罩边界出现生硬亮/暗折痕 | 使用 **Eased Gradient**：沿缓动曲线在渐变中间多插若干透明色标 |
| 两个状态交叉淡化怎么调都别扭 | 过渡中叠加微弱 `filter: blur(2px)` 弥合重叠重影 |
| 下拉菜单显得拖泥带水 | 使用 `< 300ms` 的 `ease-out`，严禁 `ease-in` |
| Popover 从错误方位缩放弹出 | `transform-origin` 锚定触发源（Modal 豁免，保持居中） |
| 计数文案出现 `"1 members"` | 使用原生 `Intl.PluralRules` 做严谨复数化 |

#### B. 渲染性能速查表（全部 7 项）

| 性能病症 | 精准工程解药 |
| --- | --- |
| 动画卡顿掉帧 | 只动画 `transform` / `opacity`，绝不动画 `width` / `top` |
| 长列表滚动卡顿 | 虚拟化（Virtualize）——仅渲染可视区节点 |
| 模糊特效拖垮帧率 | 任何动态 `blur()` 严控在 `20px` 以下（软上限 `≤ 8px`） |
| Motion 的 `x` / `y` 掉帧 | 升级 `motion >= 14.2`，或改写为完整 `transform` 字符串 |
| 不相关的属性意外跟着过渡 | 禁止 `transition: all`，逐一明列过渡属性 |
| React 在动画期间每帧重渲染 | 动画值直接写 `ref.current.style`（或 MotionValue），不要走 `setState` |
| 动画起手元素发生 `1px` 像素抖动 | 仅在**实际观测到抖动后**才精准加 `will-change: transform` |

### 2.5 组件微工艺核心代码模式

1. **按压响应与 `blur(2px)` 过渡遮瑕**：两个不同状态直接做 opacity crossfade 时，人眼会看到两张残影叠加；叠加 `blur(2px)` + `opacity: 0.7` 能骗过视觉系统把切换感知为单一物体的平滑变形（务必 `< 20px`，防 Safari 掉帧）：

```css
.button {
  transition: transform 160ms var(--ease-out);
}
.button:active {
  transform: scale(0.97);
}
.button-content {
  transition: filter 200ms ease, opacity 200ms ease;
}
.button-content.transitioning {
  filter: blur(2px);
  opacity: 0.7;
}
```

2. **触发源感知 Popover 与 0ms 连续 Tooltip（Base UI 模式）**：

```css
.popover {
  transform-origin: var(--transform-origin); /* Modal 例外：保持 center */
}
.tooltip {
  transition: transform 125ms var(--ease-out), opacity 125ms var(--ease-out);
  transform-origin: var(--transform-origin);
}
.tooltip[data-starting-style],
.tooltip[data-ending-style] {
  opacity: 0;
  transform: scale(0.97);
}
/* 首个 Tooltip 打开后，相邻 Tooltip 零延迟瞬切 */
.tooltip[data-instant] {
  transition-duration: 0ms;
}
```

3. **现代 `@starting-style` 进场与 CSS Transition 可中断性**：动态可高频打断的元素（如堆叠 Toast、开关面板）一律用 CSS `transition` 取代 `@keyframes`，并用 `@starting-style` 替代旧式 `useEffect(() => setMounted(true), [])` + `data-mounted`：

```css
.toast {
  opacity: 1;
  transform: translateY(0);
  transition: opacity 400ms ease, transform 400ms ease;

  @starting-style {
    opacity: 0;
    transform: translateY(100%); /* 百分比相对自身高度，优于写死像素 */
  }
}
```

4. **`clip-path: inset(top right bottom left)` 四大高阶模式**：
   - **完美 Tab 文字/底色切换**：复制一份激活态样式的 Tab 列表叠在上层，仅动画裁切框 `clip-path`，彻底消除单字逐帧变色的不同步。
   - **非对称长按确认 / 删除（Hold-to-Delete）**：按下慢而郑重（`2s linear`），松手干脆利落（`200ms var(--ease-out)`）并叠加按钮 `scale(0.97)`：
     ```css
     .overlay {
       clip-path: inset(0 100% 0 0);
       transition: clip-path 200ms var(--ease-out);
     }
     .button:active .overlay {
       clip-path: inset(0 0 0 0);
       transition: clip-path 2s linear;
     }
     ```
   - **营销滚动揭幕**：`clip-path: inset(0 0 100% 0)` → `inset(0 0 0 0)`，配合 `IntersectionObserver` 或 `useInView({ once: true, margin: "-100px" })`（绝不重复触发）。
   - **前后对比滑块**：顶层图直接设 `clip-path: inset(0 50% 0 0)` 随拖拽改右侧值，零多余包裹 DOM。

5. **手势拖拽、CSS 变量继承陷阱与 Motion 14.2+ 分水岭**：
   - **动量划走**：`Math.abs(swipeAmount) / timeTaken > 0.11`（px/ms）或超出 `SWIPE_THRESHOLD` 即关闭，不必逼用户拖过半屏；配合 `setPointerCapture`、多指防跳锁（`if (isDragging) return;`）与越界递增摩擦（取代硬撞墙）。
   - **禁止更新父级 CSS 变量驱动拖拽**：CSS 变量具有继承性，在抽屉父容器高频 `setProperty('--swipe-amount', ...)` 会触发整棵子树样式重算风暴！必须直接写元素自身 `element.style.transform = \`translateY(${distance}px)\``。
   - **Motion 硬件加速分水岭**：`motion >= 14.2` 在 HTML 元素上对 `x`/`y`/`scale`/`rotate` 合并做合成层硬件加速；`< 14.2` 跑主线程 rAF，必须写 `animate={{ transform: "translateX(100px)" }}`。且**所有版本**中 `layout`、`layoutId`、`onUpdate`、`transformTemplate`、惯性拖拽与每帧 MotionValue 仍运行在主线程——Vercel 控制台标签页曾因 Shared Layout Animation 在路由加载时掉帧，改为纯 CSS 合成层动画后根治。需要无库 JS 编程控制合成层动画时，使用 WAAPI `element.animate(...)`。
   - **3D 景深**：纯 CSS `transform-style: preserve-3d` + `rotateY(0deg) translateZ(72px) rotateY(360deg)` 可免 JS 做出轨道自转。

6. **Sonner 六大组件工程原则与调试三法**：
   - **(1) 零摩擦 DX**（无需 Provider/Hook，`<Toaster />` + 任意处 `toast()`）；**(2) 卓越默认胜过海量配置**；**(3) 记忆点命名**（Sonner = 法语「响铃」）；**(4) 隐形兜底边缘情况**（切后台暂停计时、伪元素桥接堆叠 Toast 间隙防止 hover 断开、指针捕获）；**(5) 动态 UI 用 Transition 不用 Keyframes**；**(6) 可交互文档站**。
   - **质感一致（Cohesion）**：动效时长与曲线必须匹配组件气质（如 Sonner Web 刻意用 `400ms ease` 呈现从容优雅；专业仪表盘则利落克制）。`opacity` 与 `height` 联动无万能公式，必须实测微调并**隔夜换新鲜眼光复审**。
   - **非均匀错峰（Non-Uniform Stagger）**：列表进场延迟间隔递减（如 `0ms, 50ms, 90ms, 120ms`，步距 `30–80ms`，永不阻塞交互）。
   - **调试三法**：① 临时放大 `2–5×` 时长或在 DevTools 调 `10%` 慢放检查重影/原点/同步性；② Chrome DevTools Animations 面板逐帧步进；③ 真机 USB / 局域网 IP 实测手势（配合 Safari 远程调试，真机手感远胜模拟器）。

#### C. Emil 11 项代码终审清单

| 检查缺陷 | 修正目标 |
| --- | --- |
| `transition: all` | 显式列出属性：`transition: transform 200ms var(--ease-out)` |
| `scale(0)` 进场 | 改为 `scale(0.95)` + `opacity: 0` |
| UI 元素用 `ease-in` | 改为 `--ease-out` |
| Popover 用 `transform-origin: center` | 改用 `var(--transform-origin)` 锚定触发源（Modal 保持 `center`） |
| 键盘操作带动画 | 彻底移除动画（`0ms`） |
| 常规 UI 时长 `> 300ms`（非 Modal/Drawer/Sheet/Toast） | 压降至 `150–250ms` |
| 未门控的 `:hover` 动画 | 包裹 `@media (hover: hover) and (pointer: fine)` |
| 高频触发元素用 `@keyframes` | 改为可中断的 CSS `transition` |
| `motion < 14.2` 重负载下用 `x`/`y` | 升级 `14.2+` 或改用 `transform: "translateX(...)"` |
| 进场与退场速度相同 | 退场快于进场（如入 `250ms` / 出 `200ms`） |
| 成组元素同时傻傻弹出 | 加入递减错峰延迟（`30–80ms`，见 `03-motion-choreography-and-gestures.md`） |

---

## 三、`unslop` 去 Slop 红线体系、中性色阶与东方中文排版（CC BY 4.0）

> *Adapted from `unslop` by Damir Sokolovsky (`@heydamir`, `https://heydamir.design/unslop`), licensed under CC BY 4.0.*

### 3.1 核心判断与三档分诊

**「去掉 Slop 只完成了一半——如果一个界面干净却可以套在任何产品身上，它只是下一个模板。」**  
Slop 把色彩与特效胡乱涂满外壳（Chrome：背景、按钮、边框、标签）；真正的工艺让外壳彻底安静，把色彩、材质与细节集中投入到 **1–2 个属于该产品的内容高光时刻（Moments）**（如一张精心绘制的图表、一件带真实光影的实体物件、或真实的产品画布）。

动手改代码前，诚实分诊三档：
- **Heavy Slop（重度 Slop）**：色彩、字体、图标、文案多维度失控 → 执行完整 5 行方向简报 + 9 轮红线修复。
- **Light Slop（轻度 Slop）**：整体已成体系仅剩零星毛刺 → **Polish Mode**，只修审出的毛刺，保留原品牌色、字体、布局与视觉；大改动仅作为报告建议提出。
- **No Slop（无 Slop）**：如实告知，至多提 2–3 条带精确数值的微调建议，绝不为了显得「干活了」而瞎改好设计。

### 3.2 强制 5 行方向简报（动笔前锁定）

在修改任何样式前，必须基于产品自身事实写出 5 行方向简报，绝不套用流行词：

1. **`Product`**：一句话平实说明「它做什么、给谁用」。
2. **`Character`**：2–3 个具象质感词（如 `calm, exact, a little warm` 或 `fast, technical, playful`）。**明令禁用 `clean`、`modern`、`sleek`、`minimal`、`premium`**——这些词能套在任何模板上，等于没说。
3. **`World`**：产品天然归属的物理材质或空间世界（笔记软件 → 纸张与墨水；监控工具 → 仪表盘与夜班机房；旅行工具 → 地图与窗光）。它决定中性色阶的微弱色偏、主强调色与视觉风格。
4. **`Moments`**：全屏 1–2 处允许释放丰富色彩、材质与细节的具体内容区（如某张核心图表、内嵌实物卡片、或世界观主景图）。
5. **`Signature`**：**仅限 1 个**只属于该产品的小细节（监控工具的真实状态点、开发者工具的键帽、教学产品的手绘下划线、配送产品的路线折线）——只要 1 个，不要堆 5 个。

> 如果产品已有真实品牌资产（Logo、品牌色、品牌字体），保留并围绕其展开；但「紫蓝渐变 + 星星 ✨ + 外发光」即使塞在 Logo 里也属于 Slop，不算品牌（除非用户明确坚持），应重绘为纯平字标或单色极简图形。

### 3.3 严格 9 轮红线修复顺序（9-Pass Redline Sequence）

每轮扫完整个界面再进下一轮：**先调间距**（节奏对了，其它问题才显形），**文案在字体与布局之前**（标题长度决定字号与排布），**视觉与动效压轴**（确保界面没有花活时本身就立得住）。

1. **Pass 1 · Spacing（间距）**：
   - 全站严格落 **4px 栅格**（`4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96, 128`；小控件内微调允许 `2px` 步长）。清除一切随手写的奇葩值（如 `mt-[13px]`、`py-[11px]`）。
   - **同类同尺**：列表行高统一（紧凑 `32px` / 默认 `36px` / 触控 `40–44px`）、卡片内边距统一（`20–24px`）、侧边栏内边距 `16px`、页面边缘 `24–32px`。
   - **间距表达分组**：组内间距严格小于组间间距（控件内 `4–12px`、相关行 `2–8px`、组间 `12–24px`、区块间 `32–64px`、落地页大区块 `80–128px`）。
   - **侧边栏必测**：行高 `32–36px`、行距 `2–4px`、分组标签上留 `24px` 下留 `8px`、图标同列左对齐、标签同线起始、数字同列右对齐。
2. **Pass 2 · Color（色彩）**：
   - 仅从**一套微染中性色阶**（Graphite / Warm / Ink 或自定义极低饱和微染）派生背景、浮层、边框与 3 档文字（Primary / Secondary / Muted）。
   - **应用/控制台铁律**：用户要盯好几个小时的 App 与 Dashboard，表面必须保持中性灰（Graphite 或同等克制灰阶），绝不能让底色看起来像橙色、棕色、蓝色或绿色；世界观只体现在 Accent、图表与 Moments 中。
   - **单主强调色**：覆盖全屏仅几个百分点（主 CTA、选中态、关键指标）；按钮文字对比度必达 `≥ 4.5:1`；暗色主题的主按钮用色阶内米白/近白配深字，往往比彩色按钮更高级克制。
   - **边框与层级**：边框一律为「主文字色 `6–10%` 透明度」细线；暗色深度靠表面明度阶梯 + 细线 + 激活行顶部 `inset 0 1px 0 rgba(255,255,255,0.12)`，禁用大黑阴影；亮色阴影轻软中性（小元素 `0 1px 2px rgba(0,0,0,0.05)`，浮层 `0 8px 24px rgba(0,0,0,0.06)`）。
   - **彻底清零**：删除色相到色相渐变（仅允许同一中性灰内微弱明度过渡如 `#2b2b2b → #1f1f1f`）、渐变文字、彩色光晕/彩色阴影、背景色斑 blob 与霓虹边框。
3. **Pass 3 · Icons（图标）**：
   - 界面内所有充当图标或装饰的 Emoji 一律替换为**同一套线性图标**（项目已有则沿用，否则 Lucide）。
   - 全局统一 `16px` 或 `18px`、`stroke-width: 1.5`；图标颜色继承所属文字角色（Secondary / Muted），绝不各自上五颜六色；固定图标盒宽 + `8–10px` 标签间距确保文字纵线对齐；删掉毫无信息增量的装饰图标（分类色用小状态点）。
4. **Pass 4 · Copy（文案）**：
   - 标题用大白话说清「对谁做什么」，绝不照搬能套在别家产品上的空话；绝不编造页面没有的事实。
   - 界面文案**禁止感叹号**（严禁 `!!`）；删除问候式假大标题（如 `Welcome back, Damir! 👋` 改为上下文名称或周期 `October 2026`）；精简标签（`Search` 而非 `Search anything...`）。
   - 涨跌数据必带对比基准（`+12% vs last month`）；标题/副标/标签/按钮/短说明末尾**不加句号**（仅多句段落保留句号）。
   - 禁用吹牛词（`supercharge / seamless / unlock / magic / revolutionize / game-changing` 与满屏 `AI-powered`）；未经证实的 `10,000+ teams` / `10x faster` 须向用户确认或移除；假数据必须逼真（禁用 `[X]` / `123,456`）；清除 `PRO` / `New ✨` / `Beta 🚀` 垃圾徽章。
5. **Pass 5 · Type（字体）**：
   - 最多 **2 套字体族**（1 套界面主字体 + 至多 1 套等宽数据体或大标题展示体；展示衬线仅限大标题，绝不用于标签和按钮）。
   - 拉丁界面标题克制在 `400–500`（罕见强调最多 `600`），禁用 `700–900` 粗黑大喊（CJK 见 3.6 豁免）；层级靠字号与墨色拉差而非狂加粗；全局 **Sentence case**（把拉宽字距的 `ALL CAPS` 改为正常首字母大写）；小字（`< 16px`）严禁负字距；所有数字开 `tabular-nums` 且全局小数精度一致（不混用 `$48,210` 和 `$124,860.40`）；严禁斜体做强调。
6. **Pass 6 · Layout（布局）**：
   - 保留原有区块与顺序；App/仪表盘保持真实应用比例（`240–280px` 侧栏 + 流式主区上限 `1440–1600px`，顶栏 `56–64px`），绝不把软件缩成窄居中博客栏。
   - 落地页 Hero 优先采用全出血场景图（文字坐落于特意留空的平静区域，产品视图从底部探出）或非对称分栏（视觉占至少半宽，文案垂直居中对齐视觉），摒弃万金油居中堆叠；Hero 至多 1 主 CTA + 1 次 CTA，导航保持安静（Logo + 链接 + 1 按钮，登录作安静文字链）；首屏完整成画，不留死空白带；移动端按阅读顺序堆叠，精简高密预览行列而非等比缩放，最小字号不低于 `11px`。
7. **Pass 7 · Details（细节）**：
   - **同心嵌套圆角公式**：`inner = max(4px, outer - padding)`（如 `16px` 卡片内边距 `8px` → 内部控件圆角 `8px`）。标准梯度：键帽/标签/小按钮 `4–6px`、列表行/输入框/按钮 `8–10px`、卡片 `12–16px`、面板/窗口 `14–20px`。并非万物皆胶囊。
   - 计数/元信息改作安静等宽灰字而非发光药丸；快捷键用小键帽（keycap）。
   - **图表层级**：1 张主图表（占至少 2/3 内容宽、高 `280–360px`），旁配窄列表或精简表格，绝不并排两张等大图表；每图只给最核心系列 1 个强调色，其余用中性阶梯；禁彩虹柱与假噪声数据。
   - **指标卡片（Stat Cards）**：同排 3–4 张等高、纯数字+标签+同比基准，严禁塞装饰性假迷你折线图/进度条/冗余图标；网格制造大小韵律，打破清一色等宽卡片模板。
   - 明确区分表格/列表四态（表头、当前值、选中态、键盘焦点态）。
8. **Pass 8 · Visuals（视觉）**：
   - 清除一切无意义的装饰填充（炫光球、星云、悬浮立方体、全息大脑、机器人）。
   - 仪表盘与应用几乎不需要 AI 生图，高光来自真实图表、精排数字或代码打造的逼真实物组件（如金融卡）；生图提示词中**不要**要求「paper grain（纸张颗粒）」（生图模型会烘焙难看的棋盘格，应在 CSS 叠加微粒）；边缘用 `mask-image: radial-gradient(...)` 自然融入背景。
9. **Pass 9 · Motion（动效）**：
   - 删除无实义循环动画（非实时元素上的 `animate-pulse`/`animate-ping`、标题流光、呼吸光晕、漂浮、花哨视差）、删除 `transition-all`、删除弹跳弹簧与卡片 `hover:scale`。
   - 仅过渡 `color / background / border / opacity / transform`；采用统一规范曲线与时长（参见第一章统一基准）；加载入场全页至多 1 次轻柔淡入上浮（`6–12px`，错峰 `40–60ms` 至多 6 项）。
   - **最终检验（Template Check）**：*如果把页面上的产品名换成另一家公司，画面是不是依然毫无违和感？如果「是」，继续在文案、视觉与 Signature 细节上把专属感推深！*

### 3.4 中性色阶库与 Flexoki 暖纸墨水体系

#### A. `unslop` 三套微染中性色阶（Dark / Light 完整精确值）

**暗色模式（Dark）**

| 角色（Role） | Graphite（应用/控制台首选） | Warm（纸张/木器/人文） | Ink（夜色/海洋/工程） |
| --- | --- | --- | --- |
| 最深底面（侧边栏） | `#0f0f10` | `#12110f` | `#07080d` |
| 页面背景（Canvas） | `#141415` | `#161513` | `#0b0d14` |
| 卡片（Card） | `#19191b` | `#1c1a18` | `#11141c` |
| 抬升态（选中行/输入框） | `#232325` | `#262421` | `#1a1e28` |
| 细线边框（Hairline） | Primary text @ `8%` | Primary text @ `8%` | Primary text @ `8%` |
| 主文字（Primary） | `#ededed` | `#efe9de` | `#eef0f5` |
| 次文字（Secondary） | `#a1a1a6` | `#aaa398` | `#a3a9b8` |
| 弱文字与图标（Muted，~4.5:1） | `#85858b` | `#8a847a` | `#7a8296` |

**亮色模式（Light）**

| 角色（Role） | Graphite | Warm | Ink |
| --- | --- | --- | --- |
| 页面背景（Canvas） | `#fafafa` | `#f7f4ee` | `#f5f7fa` |
| 卡片（Card） | `#ffffff` | `#fdfbf7` | `#ffffff` |
| 抬升态（选中行/输入框） | `#f4f4f5` | `#efe9df` | `#eceff4` |
| 细线边框（Hairline） | Primary text @ `8%` | Primary text @ `8%` | Primary text @ `8%` |
| 主文字（Primary） | `#171717` | `#1f1b16` | `#111827` |
| 次文字（Secondary） | `#525252` | `#5e554a` | `#4b5565` |
| 弱文字与图标（Muted，~4.5:1） | `#737373` | `#7b7266` | `#6b7487` |

- **协调语义色**：正向 `#4cc38a`（暗）/ `#16a34a`（亮）；负向 `#e5484d`（暗）/ `#dc2626`（亮）。
- **无品牌色时的世界观取色**：暖色世界取琥珀/珊瑚/余烬橙；冷色世界取钴蓝/青绿/晴空蓝；自然世界取苔藓/鼠尾草绿；除非品牌本身为紫色，否则避开紫蓝家族。

#### B. Flexoki 模拟印刷墨水与暖宣纸色阶（`kepano/flexoki`，MIT）

专为长时间阅读、长文写作与批注工作台打造的低疲劳纸墨色系（由 Obsidian CEO Steph Ango 设计）：
- **纸面与墨黑基调**：暖宣纸 `#FFFCF0`（Canvas）、次级纸面 `#F2F0E5`（Subtle/Sidebar）；碳黑暖暗底 `#100F0F`（Dark Canvas）、浮层 `#1C1B1A`（Dark Surface），彻底避免冷蓝黑 `#0f172a` 带来的屏幕眩光割裂。
- **校准 50–950 印刷墨水语义色**：`Base / Red / Orange / Yellow / Green / Cyan / Blue / Purple / Magenta` 均按真实印刷油墨明度微调，在暖纸底与暖暗底上既保持高辨识批注/语法区分度，又永不刺眼荧光。零外部依赖，极适合严苛 CSP 下的纯 CSS Custom Properties 工作台。

### 3.5 CJK 中日韩排版规范（`cjk.md` 完整版）与东方编辑克制工艺

> 绝大多数 CJK 界面的 Slop 根源在于「把拉丁界面直接替换成中文词」。但凡界面使用中文、日文或韩文，**本节规则优先级高于拉丁排版规则**。

#### A. `cjk.md` 完整技术规范

1. **强制设置根节点语言属性**：`<html lang="zh-Hans">`（简体中文）、`zh-Hant`（繁体中文）、`ja`（日文）或 `ko`（韩文）。中日韩共享汉字码位，浏览器完全依赖 `lang` 挑选正确的地域字形（Glyph Variant）与断行规则。
2. **必须配备原生 CJK 字体族并验证实际加载**：
   - 简体中文：`PingFang SC` / `Noto Sans SC` / `Source Han Sans SC`（无衬线 UI）；`Songti SC` / `Noto Serif SC` / `Source Han Serif SC`（宋体长文与人文标题）。
   - 繁体中文：`Noto Sans TC` / `PingFang TC`；日文：`Noto Sans JP` / `Zen Kaku Gothic New`；韩文：`Pretendard` / `Noto Sans KR` / `IBM Plex Sans KR`。
   - 严禁只声明 `Inter` 或 `Geist`——那会迫使浏览器逐字拼凑随机系统回退字体，导致同行字重、字宽参差不齐，是 CJK 页面显廉价的头号元凶。
3. **字重豁免（覆盖拉丁 `400–500` 规则）**：
   - CJK 黑体标题使用 **`600–700` 完全正常**（汉字笔画密集，`500` 与 `400` 正文几乎拉不开视觉层级）；全站控制在 3 档字重（如 `400 / 500 / 700`）。
   - Windows ClearType 低分屏下，正文最小字重锁定 **`400`**（禁用 `300` 细体发虚）。
   - 宋体大标题（东方编辑风）则宜选 Light / Regular / Medium（`400–500`）轻落纸面，避免粗重黑宋体砸塌画面。
4. **绝对禁止 CJK 斜体（Zero CJK Italic）**：中文字体几乎没有真正的斜体字形，浏览器强行合成的倾斜（faux oblique）会破坏汉字重心与笔画结构。需要强调时一律用**墨色层级对比**或**字重提升**。
5. **行高与字距规范**：
   - **UI 正文行高**：`1.55–1.7`（必须比拉丁 `1.45–1.5` 更宽，因为方块汉字填满几乎整个 em 框且没有上下伸部留白）。
   - **长篇中文阅读行高**：**`1.85–1.95`**，段间距 `0.85em–1.1em`，单行行宽控制在 `32–42` 个全角汉字（约 `680–740px` @ `18px`）。
   - **字距**：正文与小字固定 `letter-spacing: 0`（长文微松可至 `0.01em`）；大标题最多收紧至 `-0.01em` ~ `-0.02em`（统一基准 `-0.015em`）。
6. **断行、避头尾与标点纪律**：
   - 中/日文按字断行：必须设置 **`line-break: strict;`**（执行避头尾规则，禁止右引号、句号、逗号落到行首）与 `overflow-wrap: anywhere;`；长文编辑区开启 `hanging-punctuation: allow-end;`、标点挤压 `font-feature-settings: "palt" 1;` / `text-spacing-trim: space-all;` 及中西文自动留白 `text-autospace: normal;`。
   - 韩文按词断行：`word-break: keep-all; overflow-wrap: anywhere;`（避免单词腰斩，同时允许长 URL 换行）。
   - 短标题加 **`text-wrap: balance;`**，杜绝末行孤零零挂着一个单字。
   - **标点体系绝不混用**：简体中文使用全角弯引号与全角标点（`，。“”‘’`）；繁体中文与日文使用直角引号（`、。「」`）；韩文使用拉丁标点。同屏绝不混搭。
   - **文案句号规范**：CJK 不适用英语 Sentence case（常见变体Slop是在每个标题上挂一行小号加粗装饰标签——除非提供标题外的新信息否则一律删除）。完整的中/日/韩文句子即使在短说明里也保留句号（`。` / `요` / `다`）；而标签、按钮和标题末尾不加句号。

#### B. 东方与文学编辑克制范式（iA Writer + 观夏 To Summer）

- **iA Writer（写作圣殿范式）**：*「屏幕即纸张，纸上只留文字，此刻只唤醒一句。」*
  - 冷调柔纸底 `#F5F6F6`（绝不用纯 `#FFFFFF`——OLED 刺眼且冲淡光标存在感）；深墨主字 `#1A1A1A`（非纯黑 `#000000`）；次墨 `#6E7377`（`4.6:1`）；专注模式用 `#B8BBBE` 压暗周围上下文，而不是给当前句套彩色高亮框。
  - **光标蓝 `#15BDEC` 只表达「位置」**：仅用于插入光标、24% 选区底色与侧栏激活文件的 `2pt` 竖线——一屏一蓝，绝不拿去涂按钮、链接或标签。
  - 语法/润色标记用低饱和彩色铅笔墨色（仅文字着墨，禁用药丸背景框）；废话/陈词用淡色加 `1pt` 删除线温柔提示删改，取代刺眼红波浪线。
  - 动效仅限 `160–220ms` 透明度与颜色切换——*「像在纸上移到下一行，而不是打开新窗口。」*
- **观夏 To Summer（现代中式东方编辑范式）**：
  - **五色中国画克制体系**：宣纸画布 `#F2EEE6`、瓷白表面 `#FAF8F3`、松烟墨 `#2B2824`、烟灰次字/细线 `#8A8378`（细线取 25% 透明）、**朱砂印泥红 `#A3452F`——全屏严格至多 1 枚印章**（唯一主 CTA 或 Hero 徽记；**导航选中态只用墨色 + 12pt 墨迹下划线，绝不用红色**）；可选青瓷 `#C7CDBF` 仅作山水气韵装饰底，绝不用于文字。
  - 宋体标题用轻/常规字重、宽松行高（`≥ 1.35×`）如墨落宣纸；UI 控件用苹方/思源黑体；以 `0.5pt` 细线分隔，零投影、零渐变、零毛玻璃；把留白主动安排在页眉与正文之间的「庭院呼吸区」，绝不留在页面底部形成死空白。

---

## 四、`impeccable` 表面模式、业务门控、认知负荷与 63 规则检测

### 4.1 四大表面模式（Surface Modes）与六大业务类型门控

#### A. 按「具体表面」而非「整个项目」路由（4 Surface Modes）

一个开发者工具的官网首页是 `Persuade`，控制台是 `Operate`，帮助文档是 `Read`，品牌案例页是 `Experience`：

| 表面模式 | 典型页面 | 设计第一性原则 |
| --- | --- | --- |
| **`Persuade`** | 落地页、营销页、定价页 | 强观点、强尺度对比、高辨识视觉锚点、聚焦 10 秒转化清晰度 |
| **`Experience`** | 作品集、画廊、互动叙事 | 沉浸式视觉世界、定制动效语言与摄影/三维张力 |
| **`Operate`** | 应用主界面、控制台、设置页、数据表、审稿台 | **「赢得的熟悉感（Earned familiarity）——工具消失在任务背后」** |
| **`Read`** | 文档、指南、长文阅读、写作编辑台 | 极致的阅读舒适度、稳定版心与清晰大纲寻路，零干扰外壳 |

#### B. `Operate` & `Read` 工作台深度法则（必守清单）

1. **跳过营销 Hero**：直接打开真实内容与工作画布，绝不把核心工作区压在 `100vh` 营销横幅下方。
2. **排版纪律**：一套调校精良的无衬线体（或正文宋体+UI黑体）即可胜任，禁止把展示型大字体塞进按钮、标签或数据格；采用**固定 `rem` 阶梯**（禁用流式 `clamp()` 标题，否则在侧边栏和分屏里会缩放失调）；步进倍率收紧到 **`1.125–1.2`**；正文行宽 `65–75ch`（表格与数据区可放宽至 `120ch+`）。
3. **色彩克制**：默认 Restrained；为侧边栏/工具栏/面板建立第二中性层（略冷或略暖于内容底）；规范齐备的语义状态色（hover / focus / active / disabled / selected / loading / error / warning / success / info）；强调色仅服务主操作、当前选中与状态指示。
4. **完整 7–8 交互态矩阵**：每个交互组件交付时必须补齐 **`default / hover / focus / active / disabled / loading / error`（外加容器 `empty` 态）**——缺一半等于未完成。
5. **加载、空态与浮层逃逸**：用结构化骨架屏（Skeleton）替代内容区居中转圈；空态应教会用户怎么用并给 1 个直接行动，不写「暂无数据」；下拉菜单/浮层若落在 `overflow: hidden/auto` 祖先内必被裁切，必须借 `<dialog>`、Popover API、`position: fixed` 或 Portal 逃逸。
6. **反偷懒弹窗与零开场编排**：Modal 通常是懒惰的产物——先穷尽行内展开与渐进披露再考虑 Modal；`Operate`/`Read` 界面**绝不做页面加载开场错峰秀**，过渡控制在 `150–250ms` 内，动效只解释状态。

#### C. 六大业务类型特效门控（来自 `taste-skill`）

将项目精准划入 6 类并严格门控视觉特效，防止「面包店做成赛博朋克控制台」：
- **`software` / `gaming` / `tech`**：允许暗色默认、WebGL/Canvas Shader 背景（如 `bayer-dither`、`fluted-glass`、`grain-gradient`、`line-engraving`、`caustics`、`prism-dispersion`）、交互式卡片循环与 3D 场景。
- **`product` / `service` / `place`**（咖啡馆、酒店、烘焙、实体零售、本地服务）：优先真实摄影与克制平色，禁用炫技 Shader、霓虹暗色与无端 3D。
- **防收敛与发牌（Anti-Convergence）**：记录 `.taste-skill/history.json` 避免连续项目反复抽中同一 Hero 构图、色板与字体；跨 `1440 / 1024 / 820 / 768 / 390 / 320px` 验布、控制 WebGL 上下文 `≤ 4` 个、禁止在页面自有设计中使用无端紫/薰衣草色、图下不写冗余图注（摄影署名归于页脚单行）、禁止卡片 3D 倾斜与自动轮播。

### 4.2 Craft Floor（浏览器表面主题化与拒绝清单）

- **主题化浏览器原生表面**：从设计 Token 定制 `::selection`、`caret-color`、滚动条样式、`:focus-visible` 焦点环、`text-underline-offset` 与 `tabular-nums`，绝不裸奔浏览器默认蓝框与默认滚动条。
- **硬拒绝习惯（Refuse List）**：
  - 永久禁止标题上方的 `eyebrow` / `kicker` 眉标（无简报能豁免，直接删除或并入正文）。
  - 禁止圆角卡片单侧竖彩条（`border-left: 4px solid ...` 配 `border-radius >= 4px`；改用完整细边框、浅色底纹或前置小图标）。
  - 禁止卡片套卡片（Nested cards）、禁止渐变文字、禁止零偏移彩色光晕、禁止把等宽字体当「科技戏服」乱用、禁止 Emoji 充当图标。
  - 禁止整排卡片同时叠加 `1px` 细边框 + 宽大扩散阴影（每排只选一种层级语言：清晰边线 **或** 柔和阴影）。
  - 禁止用纯几何 CSS `clip-path` 多边形强抠有机照片轮廓（应输出带 Alpha 通道的真抠图）；禁止用 `feTurbulence` 噪点或粗糙手绘涂鸦 SVG 充当真实插画；禁止无背景画布/地图/蓝图语义的重复斜条纹或双轴装饰网格背景；禁止涉及军国主义/仇恨符号的敏感装饰纹样。

### 4.3 认知负荷审计、Cowan `≤ 4` 铁律与 Nielsen 10 启发式

#### A. 三类认知负荷与 8 项清单

- **Intrinsic Load（固有负荷）**：任务本身复杂度 → 通过分步、脚手架默认模板、渐进披露与相关决策成组来结构化。
- **Extraneous Load（外生负荷）**：烂设计制造的纯浪费（混乱导航、晦涩标签、视觉噪声、模式不一致、多余步骤）→ **无情清零**。
- **Germane Load（学习负荷）**：建立心智模型的正向投入 → 通过一致规律、即时反馈与行动式引导加以支持。

**8 项认知负荷检查清单**（失分 `0–1` 优 / `2–3` 中度需尽快修 / `4+` 严重过载）：
`[ ] 单一聚焦` · `[ ] 信息分块（≤4项/组）` · `[ ] 视觉分组` · `[ ] 清晰视觉层级` · `[ ] 一次只做一件事` · `[ ] 精简选择（单决策点≤4可见项）` · `[ ] 零跨屏记忆负担` · `[ ] 渐进披露`。

#### B. Cowan `≤ 4` 工作记忆铁律与 8 大命名违例

人类工作记忆同时仅能容纳 **`≤ 4` 个独立信息块**（Cowan 2001 修正 Miller 定律）：`≤ 4` 项游刃有余；`5–7` 项逼近极限须分组；`8+` 项必然导致跳过、误点或弃用。
- **实操落点**：操作按钮「1 主 + 1–2 次，其余收进菜单」；顶级导航 `≤ 5` 项；文档侧边栏同级展开 `≤ 4` 个兄弟项；长文单阅读动线（相关链接汇总文末）；作品集目录一屏一决策（不把筛选/排序/标签全堆在眼前）。
- **8 大认知负荷违例名录**：① **The Wall of Options**（10+ 选项无层级平铺）· ② **The Memory Bridge**（迫使用户记着第 1 步信息到第 3 步填）· ③ **The Hidden Navigation**（无面包屑/高亮/进度导致迷路）· ④ **The Jargon Barrier**（行话黑话强迫人脑翻译）· ⑤ **The Visual Noise Floor**（万物等重、无主次）· ⑥ **The Inconsistent Pattern**（同类操作异形异构）· ⑦ **The Multi-Task Demand**（同时要求阅读+决策+导航）· ⑧ **The Context Switch**（为了一个决策在多屏/弹窗间来回跳）。

#### C. Nielsen 10 大可用性启发式评分量表（每项 `0–4` 分）

| # | 启发式原则 | 核心检查点 | `0 / 1 / 2 / 3 / 4` 评分锚点 |
| --- | --- | --- | --- |
| 1 | **Visibility of System Status**（系统状态可见） | 异步加载态、保存/提交/删除确认、多步进度、当前导航位置、表单行内校验 | `0`全无反馈 → `2`部分状态有缺口 → `4`每步皆有即时清晰反馈 |
| 2 | **Match Between System and Real World**（贴合真实世界） | 零未解释黑话、符合直觉的信息顺序、可辨图标隐喻、自然阅读流 | `0`纯技术术语 → `2`人话黑话混杂 → `4`全程地道用户语言 |
| 3 | **User Control and Freedom**（用户控制与自由） | 撤销/重做、表单/弹窗取消、安全退路、一键清空筛选、中途退出 | `0`卡死只能刷新 → `2`主流程可退边缘不行 → `4`处处可撤销可 Esc |
| 4 | **Consistency and Standards**（一致性与标准） | 术语统一、同操作同结果、遵守平台惯例、视觉与手势一致 | `0`像多款拼凑 → `2`主干一致细节跑偏 → `4`系统高度自洽可预测 |
| 5 | **Error Prevention**（防错优于报错） | 破坏性操作二次确认、控件约束非法输入、聪明默认值、自动保存草稿 | `0`毫无护栏 → `2`防住常见错漏掉边缘 → `4`用约束让错误几无可能 |
| 6 | **Recognition Rather Than Recall**（识别优于回忆） | 关键选项可见、上下文提示、历史记录、自动补全、图标配文字标签 | `0`全靠死记路径 → `2`主操作可见次操作藏深 → `4`一切触目可及 |
| 7 | **Flexibility and Efficiency of Use**（灵活与高效） | 快捷键、可定制面板、最近/收藏、批量操作、不干扰新手的高阶路径 | `0`单一死板路径 → `2`基础快捷键缺批处理 → `4`高低手皆得心应手 |
| 8 | **Aesthetic and Minimalist Design**（美观与精炼） | 每步只显必要信息、明确层级、克制用色、零装饰噪声 | `0`信息轰炸无主次 → `2`主区清晰外围嘈杂 → `4`每像素皆有使命 |
| 9 | **Help Users Recognize, Diagnose, Recover from Errors**（助用户识错复原） | 白话报错无冷冰错误码、精确定位问题、给出可操作修复、就近展示不清空表单 | `0`报错码或静默 → `2`指出问题不给解法 → `4`定位+解法+保全输入 |
| 10 | **Help and Documentation**（帮助与文档） | 可搜索、上下文微提示、按任务而非按功能组织、不打断当前工作流 | `0`全无帮助 → `2`仅有静态 FAQ 不贴上下文 → `4`恰逢其时的情境指引 |

#### D. 五大标准化测试用户画像（Personas）

每次 UX 评审根据产品形态选取 2–3 个核心画像逐一走查主流程（落地页选 Jordan/Riley/Casey；控制台/数据工具选 Alex/Sam；电商结账选 Casey/Riley/Jordan；引导流程选 Jordan/Casey；重表单选 Jordan/Sam/Casey）：

| 画像 | 特征与行为 | 核心测试问题 | 必报红旗（Red Flags） |
| --- | --- | --- | --- |
| **Alex**（急性子高阶用户） | 跳过所有引导、直奔快捷键、爱批量操作、容不得半点慢与说教 | 60 秒内完成核心任务？有快捷键？弹窗支持 Esc？有批处理？ | 不可跳过的强制教程、主操作无键盘流、不可跳过的慢动画、低风险操作反复确认 |
| **Jordan**（困惑新手） | 逐字读说明、不敢乱点、按字面理解标签、遇黑话即放弃 | 5 秒内看懂第一步？所有图标有文字？有上下文解释与撤销？ | 纯图标无字导航、未解释术语、无帮助入口、完成后不知下一步、无成功确认 |
| **Sam**（无障碍依赖者） | 读屏器（VoiceOver/NVDA）+ 纯键盘 Tab、看不到 hover、需 ≥4.5:1 与 200% 缩放 | 全流程纯键盘可达？焦点环清晰？图片有 alt？状态变更读屏播报？ | 仅鼠标可点、缺失焦点指示、仅靠颜色表意、未关联 label 的表单、破坏读屏流的自定义组件 |
| **Riley**（刻意压测者） | 专挑 0 条/1000 条、超长字符/Emoji/RTL、中途刷新与多标签并发 | 边界态优雅？报错后能否恢复？刷新丢数据吗？粘贴 Excel 炸版吗？ | 表面成功实则静默失败、报错泄技术栈或卡死、空白页只写「无结果」、刷新丢进度 |
| **Casey**（分心移动端用户） | 单手拇指操作、高频中断切 App、慢网环境、讨厌打字偏爱点选 | 主操作在下半屏拇指区？切走回来进度还在？3G 可用？目标 ≥44pt？ | 核心按钮挂在顶部够不到、切屏丢进度、能单选却逼着打字、未懒加载大图、按钮太小挨太紧 |

### 4.4 P0–P3 严重度、5 维度 20 分技术审计与 63 规则确定性检测器

#### A. 5 维度 20 分技术审计量表（`audit.md`）

每维度 `0–4` 分，总分 `20` 分（评级：`18–20` 优秀 / `14–17` 良好 / `10–13` 及格需改 / `6–9` 差需大修 / `0–5` 危急）：
1. **Accessibility（0–4）**：对比度 `<4.5:1`/`<3:1`、`prefers-reduced-motion`（**严斥全局 `0.01ms` 一刀切破坏反馈**）、ARIA 角色标签、键盘 Tab 顺序与陷阱、语义 HTML、Alt 文本、表单标签与报错。
2. **Performance（0–4）**：循环内布局抖动（Layout Thrashing）、昂贵布局动画/大模糊、图片缺懒加载、静止态滥用 `will-change`、冗余依赖与无谓重渲染。
3. **Theming（0–4）**：硬编码色值、暗色模式残缺或对比度塌方、Token 混用、切主题不联动。
4. **Responsive Design（0–4）**：写死固定宽、触控目标 `<44×44px` 与 **WCAG 2.5.8 最小 `24×24px` 间距圆**检查、**触摸手势审计**（防仅绑鼠标事件、拖拽区缺 `touch-action`、手势取消/失焦后状态卡死）、水平滚动溢出、文字放大崩版、断点缺失；RTL 页面额外核查物理方向属性（`margin-left` 等应换逻辑属性 `margin-inline-start`；注意 `left:50%; transform:translateX(-50%)` 居中模式勿机械替换）与方向图标翻转。
5. **Implementation Integrity（0–4）**：运行确定性检测器（支持目录、URL 与 Electron/WebView2 `--cdp 9222`），核查设计系统漂移与换名即通用的结构抄袭。

**P0–P3 严重度分级**：
- **P0 Blocking**：阻断任务完成或致命崩溃/不可访问 → 立即修。
- **P1 Major**：严重摩擦或违反 WCAG AA → 上线前必修。
- **P2 Minor**：明显别扭但有绕路 → 下一轮修。
- **P3 Polish**：纯锦上添花 → 有空再修（控制 P3 数量，勿淹没核心问题）。

#### B. 63 规则确定性检测器完整分类目录（源自 `impeccable` Registry）

检测器覆盖 4 层引擎（`regex` 源码、`static-html` 静态像素/DOM、`browser` 渲染布局、`visual` 视觉对比度），将全部内置规则划分为两大类与 **12 条编辑期立即阻断规则（`IMMEDIATE_TIER_RULES`）**：

- **`IMMEDIATE_TIER_RULES`（编辑期即修 12 项）**：`broken-image` · `text-overflow` · `body-text-viewport-edge` · `low-contrast` · `gray-on-color` · `tiny-text` · `gradient-text` · `dark-glow` · `design-system-font` · `design-system-color` · `design-system-radius` · `design-system-font-size`。
- **`slop` 类检测规则（AI 生成味指纹）**：
  - *色彩与表面*：`ai-color-palette`（紫蓝渐变/暗底双霓虹）· `cream-palette`（反射式米白底）· `gradient-text` · `dark-glow`（零偏移彩色晕/暗底彩影）· `radial-halo` · `radial-spotlight-glow` · `side-tab`（圆角单侧彩条）· `border-accent-on-rounded` · `gpt-thin-border-wide-shadow`（整排卡片细边框+宽散阴影）· `repeating-stripes-gradient` · `codex-grid-background`（纯装饰双轴网格底）。
  - *排版与布局*：`overused-font`（无思考堆 Inter/Roboto/Fraunces/Geist/Plus Jakarta Sans/Space Grotesk）· `flat-type-hierarchy`（各阶字号差 `< 1.25×`）· `nested-cards` · `monotonous-spacing` · `icon-tile-stack`（标题上堆圆角图标方块）· `italic-serif-display`（大号斜体衬线 Hero 泛滥）· `hero-eyebrow-chip` · `kicker-above-heading` · `numbered-section-labels`（`01/02/03` 假章节号）· `oversized-h1`（整句长标题硬撑展示字号）· `extreme-negative-tracking`（字距挤破字形）。
  - *动效、视觉与文案*：`bounce-easing` · `pulsing-dot`（假实时脉冲点）· `blinking-cursor`（无输入框处假闪光标）· `marquee`（强迫关注的自动跑马灯）· `shape-assembled-illustration`（基础图元拼凑的假插画 SVG）· `em-dash-overuse`（每 500 字近 1 个破折号且 `≥ 8` 个）· `marketing-buzzword`（streamline/empower/supercharge 等）· `aphoristic-cadence`（3 处以上 `"X. No Y."` 格言体套话）· `theater-slop-phrase`（滥用 `"X theater"` 句式）。
- **`quality` 类检测规则（硬性渲染与工程质量）**：
  - *运行时与可见性*：`script-error`（加载报错）· `content-hidden-at-rest`（reveal 失败致大段文字卡死在 `opacity: 0`）· `broken-image` · `buried-raster`（背景图被近不透明遮罩完全埋没）· `organic-clip-path`（多顶点 clip-path 假抠有机轮廓）· `hard-offset-shadow`（`≥ 4px` 非模糊硬影，需确认是否真新粗野主义）。
  - *布局与溢出*：`edge-flush-cards`（横向滚动卡片贴边裁圆角）· `text-occlusion`（文字被叠层遮挡）· `first-viewport-column-overflow`（首屏一列过长拖垮兄弟列）· `hover-layout-shift`（hover/focus 改变边框/内边距/字重导致邻居跳动）· `cramped-padding`（容器内边距 `< 8px`，建议 `12–16px`）· `body-text-viewport-edge`（正文距视口 `< 16px` / 窄屏 `< 12px`）· `text-overflow` · `clipped-overflow-container`（`overflow: hidden/clip` 截断绝对定位浮层）· `repeated-container-text`（单卡片内 3 处以上重复相同字面文案）。
  - *对比度与排印可读性*：`low-contrast` · `gray-on-color`（彩底放灰字显脏，须用同色系深色或白/近白）· `line-length`（行宽超 `~80ch`，应限 `65–75ch`）· `tight-leading`（行高 `< 1.3`）· `skipped-heading`（跳级如 `h1 → h3`）· `heading-rhythm`（标题上间距不大于下间距）· `justified-text`（窄栏两端对齐未断字导致“白色河流”，CJK/泰/阿文豁免）· `straggler`（段尾孤字，开 `text-wrap: pretty`）· `unbalanced-heading`（标题断行失衡，开 `text-wrap: balance`）· `tiny-text`（正文 `< 12px`）· `undersized-ui-text`（功能文字 `< 11px`，哪怕写进 `DESIGN.md` 也不豁免；仅非交互法律小字底线 `10px`）· `all-caps-body`（`≥ 80` 字符长句全大写）· `wide-tracking`（正文 `letter-spacing > 0.05em`）· 以及 4 项 `DESIGN.md` 合规校验（`design-system-font/color/radius/font-size`）。

### 4.5 Hover 防闪烁铁律（Hover Anti-Flicker）

**绝不要让承载 `:hover` 命中的外层容器自己产生位移！** 当指针恰好停在卡片下边缘，`.card:hover { transform: translateY(-2px) }` 会让卡片向上滑出指针范围 → 触发离开态掉回原位 → 再次命中 hover → 疯狂高频鬼畜闪烁。

```css
/* 错误：外层命中盒移动，边缘必闪 */
.card:hover {
  transform: translateY(-2px);
}

/* 正确：外层命中盒保持静止，仅内部视觉层承载位移；可选预览延时只挂在 :hover 上，移出零延迟 */
.card {
  position: relative;
}
.card-surface {
  transition: transform 150ms var(--ease-out), border-color 150ms var(--ease-out);
}
@media (hover: hover) and (pointer: fine) {
  .card:hover .card-surface {
    transform: translateY(-2px);
  }
  .card:hover .card-preview {
    opacity: 1;
    transition-delay: 120ms; /* 仅进入等待指针停稳，移出立即消失 */
  }
}
```

---

## 五、`hallmark` 三层门禁、静默成功、动效性格与零回归重设计契约

### 5.1 三层门禁体系（Floor / Reflex / Finish）

- **Tier 1 · The Floor（16 条不可豁免底线，任一失败即 `FAIL`）**：
  1. 所有颜色与字体均走 `:root`（或主题块）Token；Token 块之外严禁字面色值或 `font-family`。
  2. 严禁 `transition: all`；严禁动画 `width`、`height`、`top`、`left`。
  3. 严禁在正体标题里把单个词改成斜体（如 `Build <em>faster</em> today`）。
  4. `html` 与 `body` 必须设 `overflow-x: clip`（禁用 `overflow-x: hidden`——它会杀掉 `position: sticky`；禁用 `100vw`——含滚动条宽度必引横向溢出）。
  5. 含图片的 Grid 轨道用 `minmax(0, 1fr)`；大标题配 `overflow-wrap: break-word; min-width: 0`。
  6. 每个交互控件具备 `:focus-visible`，且**瞬间显现（焦点环绝不加过渡动画）**。
  7. 每个动画具备 `prefers-reduced-motion: reduce` 降级方案，且关闭 JS 时内容默认可见（不卡死在 `opacity: 0`）。
  8. 严禁凭空编造数据指标、客户评价、合作 Logo 墙或案例数量。
  9. 严禁眉标（Eyebrow）与拉宽字距的全大写/小型大写微标签（标签、表头、导航用正文同族字体降一阶、Sentence/lower case、不拉字距）。
  10. 严禁中点串联元信息串（`A · B · C`）、箭头直接黏在链接文本上、或纯装饰性状态小圆点。
  11. 严禁紫蓝渐变、卡片套卡片、Emoji 充当图标、或代码手绘假浏览器/操作系统窗口框。
  12. 营销页 Hero 主标题 + 1 句副文 + 主 CTA 必须在 `1280×800` 视口首屏完整可见、无需滚动。
  13. 任意单屏阅读负荷约 `≤ 80` 词；Hero 文案仅留主标题（≤7 词/50 字符）、1 句副文（≤12 词）与 1–2 个操作。
  14. 容器设最大宽度并居中：在 `1920px` 宽屏上让两侧留白（Gutters）伸展，正文行宽与栅格不再无限拉伸。
  15. 样式表顶部记录决策戳、自审行与豁免理由（如适用）。
  16. 交付前在多宽度下运行渲染级 Lint 与独立新鲜上下文评审，清零所有 `FAIL`，修复或正式记录豁免所有 `REFLEX`。
- **Tier 2 · Reflex Gates（模型反射默认）**：模型习惯性生成的套路（如默认米色、无序数字标号等），原则上修复；若产品真实需要，必须在记录中写明正当理由方可豁免。
- **Tier 3 · Finish Checks（工艺润色）**：微交互质感与收口打磨，需逐项回应，但不作为硬阻断。

### 5.2 Silent Success、乐观更新回滚与四大动效性格

- **Silent Success（静默成功铁律）**：当用户能在原地直接看见操作结果（勾选复选框、行内保存、按钮文案切换为 `Copied` 保持 `2.5s`），**严禁再弹 Toast 刷存在感**。Toast 仅服务两类场景：① **操作失败**（必须携带「重试」按钮且**不自动消失**）；② **界面不可见的后台副作用**（停留 `4–6s`，鼠标悬停与键盘聚焦时自动暂停倒计时）。
- **Optimistic UI with Rollback（乐观更新 + 失败回滚）**：点击即刻更新 DOM，请求在后台跑；成功保持静默；失败则按 `--dur-short` 平滑回滚并弹出常驻可重试错误 Toast：

```js
const prev = item.done;
item.done = !prev;
render();
try {
  await api.update(item);
} catch {
  item.done = prev;
  render();
  toast({
    tone: 'error',
    message: 'Could not save.',
    action: { label: 'Try again', run: retry },
  });
}
```

- **四大动效性格（Motion Characters）**（在设计系统内声明唯一性格，全站时长按倍率缩放）：

| 性格（Character） | 时长倍率 | 体感定位 |
| --- | --- | --- |
| **`still`** | `0`（无装饰动效） | 纸质印刷感。除必要功能态切换外万物静止；输入框光标至多闪烁 4–5 拍后常亮 |
| **`severe`** | `0.7–0.75×` | 干脆果断，利落卡位，全站禁用任何弹簧 |
| **`brisk`** | `0.85–0.9×` | 精密仪器面板感，技术克制 |
| **`calm`** | `1.0–1.3×` | 从容克制，使用柔和 `--ease-out` |

- **核心组件微交互配方**（与第一章统一基准对齐：基准档 `--dur-micro: 120ms`、`--dur-short: 220ms`、`--dur-long: 250–420ms`；**退场时长为进场的 `60–75%` 且保持利落 `--ease-out`，绝不对 UI 使用 `ease-in`**）：
  - **输入框聚焦与校验**：焦点环瞬时内嵌显现、边框加深一阶但绝不改边框粗细（防跳动）；标签静置输入框上方永不浮动（浮动标签本质是假 Placeholder）；校验在首次失焦（`blur`）后触发、此后随 `input` 实时更新（绝不在首次按键就报红）；报错原地替换预留高度的辅助行，挂 `aria-invalid` 与 `aria-describedby`。
  - **模态框 `<dialog>`**：原生 `showModal()` + 底层 `inert`，面板 `scale(0.96 → 1)`（`transform-origin: center`），首焦点落在首个可交互控件而非关闭按钮；减弱动态下退化为 `150ms` 透明度交叉淡变。
  - **菜单与提示**：菜单用 Popover API（原生轻点关闭/Esc/顶层栈）+ CSS Anchor Positioning 距视口 `16px` 自动翻转，项数 `≤ 8` 时可 `30ms` 错峰；Tooltip 悬停延时 `800–1000ms`、键盘聚焦延时 `0ms`、鼠标移入提示框不消失且 Esc 可关（WCAG 1.4.13）。
  - **标签页与折叠**：Tab 指示条用 `transform`（`translateX`/`scaleX`，非 `width`）；变高容器用 `grid-template-rows: 0fr → 1fr`（非 `height`）；即时搜索防抖 `250ms`、匹配高亮 `<mark>`、结果数稳定后借 `aria-live="polite"` 播报。

### 5.3 零回归重设计契约（Zero-Regression Redesign Contract）

对既有线上产品或工作台做改版时，绝不允许「脸好看了一点，功能全炸了」。严格执行三档深度与 `--before / --kept` 接线防丢门禁：

#### A. 五大不可破坏资产
1. **Content（内容）**：原页面全部真实事实、价格、日期、引述与数据必须保留，不凭空捏造新区块或新数字。
2. **Wiring（接线）**：保留全部链接 `href`、表单 `name`、输入 `id`、事件处理器、路由、脚本标签、`data-testid` 及 JS 查询的选择器——绝不偷偷挪逻辑或删钩子。
3. **Files（文件）**：未经用户批准文件级计划，绝不删文件、删路由、拆毁组件树或篡改测试让构建强行通过。
4. **Brand（真实品牌）**：项目主动选择的真 Logo、品牌色与自有字体在任何深度都保留（但框架默认灰/紫蓝渐变/无意 Inter 不算品牌）。
5. **Words（文字）**：仅当文案触发 Slop 门禁时基于原事实收紧，并在交付报告逐条列出前后对照；条款、免责声明与隐私同意文案一字不改。

#### B. 三档严格不混用的重设计深度

| 深度（Depth） | 必须保持不变（Stays） | 允许升级改造（Changes） | 触发口径 |
| --- | --- | --- | --- |
| **`polish`** | 整个设计系统 + 布局结构 | 仅修复门禁点名的 Slop 缺陷、对比度、交互态、动效与 Token 规范 | *「润色一下」「保留现有风格，只修 AI 味」* |
| **`restyle`** | 既有布局与骨架结构 | 视觉系统：色板、字体、圆角、阴影、动效与控件外观 | *「保留布局」「换肤 / Restyle」* |
| **`full`** | 全部真实内容 + 全部功能接线 | 视觉系统 + 页面构图（Hero、区块编排、外壳 Chrome） | *默认完整改版*（应用界面则在既有 App Shell 内重构信息层级与排布，不加营销 Hero） |

> 三档严禁偷渡混用：用户要求 `polish` 时即便发现布局不佳，也只能在交付报告的 `Layout` 行建议升级为 `full`，绝不私自重构布局。

#### C. `--before` 资产快照与 `--kept` 零回归校验流程
1. **改前建档（`--before`）**：枚举并落盘原页面所有链接、表单、字段、内联事件、测试钩子、`id`/`name`、脚本标签、JS 查询选择器、标题与图表，同时截存多视口改前截图。
2. **改后接线校验（`--kept`）**：比对新旧资产清单——丢失任意链接、字段、事件处理器、测试钩子或仍在被脚本查询的选择器即触发 **`FAIL kept`** 硬阻断（除非用户在变更记录中明确标注退役原因）；同步生成并排对比页 `compare.html`，并把改前截图交给新鲜上下文评审追问：**「旧版页面有哪些地方其实比新版做得更好？」**
3. **标准交付回执（Handoff）**：汇报改前/改后 Floor 与 Reflex 计数、接线保留比（如 `14/14 links · 5/5 fields · 9/9 handlers`）、改动范围、主动删除项及改写文案对照。

---

## 六、`ui-ux-pro-max`、`demolab` 与 `baseline-ui` 工程基座

### 6.1 三层 Token 架构与 Master + Overrides 持久化（`ui-ux-pro-max`）

1. **三层 Token 严格分层**：
   - **Layer 1 · Primitive（原语层）**：原始色阶与尺寸数值（如 `--stone-50: #FAF9F6`、`--space-4: 16px`），**严禁组件直接引用**。
   - **Layer 2 · Semantic（语义层）**：按用途映射原语（如 `--bg-canvas: var(--stone-50)`、`--ink-muted: ...`），是亮/暗/护眼主题一键切换的唯一枢纽。
   - **Layer 3 · Component（组件层）**：特定组件的局部覆写（如 `--topbar-height: 52px`、`--btn-primary-bg: var(--accent)`）。
   - **标准化导出与校验**：支持导出 **W3C DTCG `tokens.json`** 与 `:root` `tokens.css`，并通过自动化脚本扫描禁止在组件代码中出现裸 Hex 硬编码。
2. **Master + Overrides 分层防漂移**：多页面长周期项目在 `design-system/<slug>/` 下维护全局唯一真相源 `MASTER.md` + `tokens.json` + `tokens.css` + `preview.html`，每个子页面仅在 `pages/<page>.md` 中记录**相对 Master 的局部增量覆盖**，彻底杜绝跨会话越写越散。

### 6.2 `demolab`（`gemini-frontend-design`）高辨识度前端纪律

1. **按格式决定首屏（拒绝万金油 `100vh` Hero）**：新闻首页、博客、仪表盘、分析台、文档、目录索引、工具软件与极简简历必须**直开真实内容与工作区**。
2. **严格 3 字号正文铁律（3-Size Body Discipline）**：
   - 全站最多 **2 套字体族**；非代码/文档/终端类产品**不要引入第 3 套等宽字体**，数字直接用正文开启 `font-variant-numeric: tabular-nums`。
   - 正文区域严格锁定 **至多 3 档字号**（如 `--text-heading / --text-body / --text-sm`；仅超高密数据看板允许第 4 档），用字重、字族与墨色区分 `<h3>`、按钮与标签，杜绝乱造 `20px / 22px / 24px` 碎片字号。
   - 首屏 Hero `<h1>` 与导航品牌字标不计入 3 档上限，允许大胆建筑感尺度；但**首屏严禁出现 `< 13px`（`0.8125rem`）的蚂蚁字**；连续段落与项目符号列表必须保持同一正文字号，不造特大 `.lead` 导语段或缩小列表字号。
3. **抛弃 50/50 割裂 Hero，释放四种建筑感构图**：拒绝左文右图加底部 3–4 列 KPI 统计条的流水线模板；Hero 文案压缩到 `≤ 25` 词 + 1 主操作，可选：① 居中巨幅标题（`clamp(3.5rem, 7.5vw, 8rem)`, `line-height: 0.9–1.0`）+ 宽幅交互舞台；② 从 `y = 0` 通顶全出血实景/实时画布；③ 超宽大字与前景立体主体的 Z 轴景深遮挡；④ 满版海报色块与对角线排版张力。
4. **跳出「暖米+陶土」与「暗灰+紫霓虹」双默认反射**，从主题真实材质探索深烘培棕、森林暗绿、建筑冷石、日光粉彩或画廊亮白；杜绝 `<br><em>` 标题斜体切片、生成文案中滥用破折号（em-dash）、装饰性非交互胶囊徽章、按钮墙（模式/筛选切换必须用 Segmented Control / Tabs / Radio / Switch 而非一排边框按钮）。
5. **双视口 + 像素级对比度 QA**：交付前必验桌面首屏 + 桌面滚屏 + 短笔记本 `1366×768` + 移动端 `390×844` + `?reducedMotion=1`；复杂背景叠加文字时，不仅看均值，更要检测最差 15% 像素、`3×2` 网格子区最小对比度、末行对比度与背景亮度方差 `bg_std`。

### 6.3 CJK IME 安全回车守卫（`ime-composition.md` 完整工程标准）

任何自定义 `Enter` 发送 / 提交 / 搜索的中文、日文、韩文输入框，若不防输入法选词确认，按下回车确认拼音候选词时会直接把半截拼音或未上屏残句误发出去！

#### 生产级 Plain DOM 规范实现

```html
<form id="message-form">
  <label for="message">批注内容</label>
  <textarea id="message" name="message" required></textarea>
  <button type="submit">发送</button>
</form>
```

```js
const textarea = document.querySelector('#message');
const form = document.querySelector('#message-form');

textarea.addEventListener('keydown', (e) => {
  // 仅拦截未带修饰键的 Enter；保留 Shift+Enter 换行，Ctrl/Meta/Alt 快捷键另行独立处理
  if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;

  // 关键顺序：先 preventDefault() 阻止默认换行或隐式提交，再判断 IME 态！
  // 遵循 Chrome 建议，确保命中 keyCode === 229 分支返回后不会遗留多余换行符
  e.preventDefault();
  if (e.isComposing || e.keyCode === 229) return;
  if (!e.repeat) form.requestSubmit();
});
```

#### 必守的 5 条底层坑点与验证清单
1. **绝不能删掉已弃用的 `e.keyCode === 229` 兜底**：Safari / WebKit 中存在长期事件序回退（WebKit Issues `165004`、`311717`、`317127`）——部分版本在 `compositionend` 触发**之后**才派发确认候选词的 `keydown`，此时 `e.isComposing` 已变 `false`，唯独 `e.keyCode === 229` 能拦住误提交！
2. **React 写法**：在 `onKeyDown` 中读取 `e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229 || e.keyCode === 229`；仅靠自定义 `compositionstart/compositionend` 布尔标记**无法**防御上述 Safari 事件序问题。
3. **严禁在 `compositionend` 中触发提交**：完成选词上屏绝不等于用户同意发送。
4. **移动端显式提交按钮**：虚拟键盘常上报 `Unidentified` 或 `Process` 而非 `Enter`；切勿把所有 `229` 都当成提交，必须保留清晰可见的 `<button type="submit">`；普通单行 `<input>` 保留浏览器原生表单提交，不要盲目全站挂自定义监听。
5. **跨输入法验证 6 步**：分别用韩文（`한글`）、日文转换、中文拼音/五笔候选按回车验证不误发；选词结束后单独按回车只发 1 次且长按不连发；验证 `Shift+Enter` 换行、粘贴与空必填校验正常；验证 Safari `isComposing=false && keyCode=229` 被正确拦截；验证手机软键盘显式按钮可用。

### 6.4 `baseline-ui` 快速去 Slop 基线清单（Quick Deslop Mode）

当对已有 React/Tailwind 应用做快速清理而非重做设计系统时，按此 7 维度清单直接过一遍：
- **Stack**：沿用 Tailwind 默认主题；JS 动画用 `motion/react`；入场微动可用 `tw-animate-css`；类名合并统一用 `cn`（`clsx` + `tailwind-merge`）。
- **Components**：键盘与焦点行为必须使用无障碍原语库（新组件首选 `Base UI`，已有项目沿用现有库，**绝不在同一交互表面混用多套原语库**）；纯图标按钮必加 `aria-label`；不要手搓焦点陷阱与键盘导航。
- **Interaction**：破坏性/不可逆操作必用 `AlertDialog`；加载优先用结构化骨架屏；**禁用 `h-screen`，改用 `h-dvh`**；固定浮层遵守 `safe-area-inset`；报错就近展示在操作旁；**严禁在 `input`/`textarea` 中禁用粘贴（Paste）**。
- **Animation**：未要求就不加动画；只动画 `transform`/`opacity`（绝不动画布局属性，少动画 `background`/`color` 除非局部文字/图标）；入场用 `ease-out` 且交互反馈 `≤ 200ms`；离屏暂停循环动画；遵守 `prefers-reduced-motion`；不动画大图或全屏面。
- **Typography & Layout**：标题 `text-balance`、正文 `text-pretty`、数据 `tabular-nums`、高密 UI 用 `truncate`/`line-clamp`；固定 `z-index` 阶梯（禁用任意 `z-[999]`）；正方形用 `size-*` 取代 `w-* h-*`。
- **Performance & Design**：不动画大面积 `blur()`/`backdrop-filter`；不在静止态残留 `will-change`；能用渲染期计算表达的逻辑禁用 `useEffect`；无请求不加渐变、禁紫/多色渐变、禁发光充当主交互暗示、每视图至多 1 个强调色、空状态必给 1 个清晰下一步行动。

---

## 七、商业页面布局、反 Slop 禁令与品牌字体工艺（`land-book` / `landdding` / `fontinlogo`）

### 7.1 2026 商业落地页五大实证转向（`landdding` 2,796 站基准）

基于 2026 年对 2,796 个顶级商业页面的实证拆解与 4 条人类编辑验收门槛：
1. **暗色精密成为科技默认**：`> 60%` 的 AI/SaaS 产品采用黑曜石近黑中性底（`#0A0B0C`–`#121317`）+ 利落细线边框（较 2023 年翻倍）；亮色商业页则以暖纸/米石（Cream / Beige `#FAF9F6`–`#F5F4F0`）替代刺眼纯白加脏灰投影。
2. **外科手术式单强调色**：用唯一高意图强调色（电光蓝、焦糖橙、祖母绿、深绯红或哑光金）承载主 CTA 与激活焦点，渐变只留给单个主视觉或极细高光线。
3. **字体承载 70% 的视觉权威**：精选字库/高辨识 Display + UI 组合彻底拉开与默认模板的距离，配以克制的等宽数字元信息即可在极简页面中立住高级感。
4. **实时交互证明胜过静态假图**：顶级 Hero 直接嵌入可点击产品切片、实时沙盒或利落录屏循环，静态装饰插画与抽象 3D 球转化率垫底。
5. **张弛有度的区块韵律**：在全出血呼吸区、细线 Bento 网格与紧凑数据条间交替铺排，并以强存在感的 `Big Footer`（含超大通栏品牌字标）压轴收口。

**4 条编辑验收门禁（Pre-Ship Editorial Gate）**：
1. **Visual Craft**：考究的间距、调校过的曲线、独特字体搭配（未改造默认组件库直接退回）。
2. **10 秒概念清晰度门禁（10-Second Clarity Gate）**：陌生访客必须在 **≤ 10 秒内**读懂产品干什么、给谁用；含糊其辞的 SaaS 车轱辘话直接否决。
3. **Technical Execution**：零裂图、全交互态真实可跑，且 **macOS Safari 与 iPhone Chrome 双端无崩塌**。
4. **Production Readiness**：全真内容上线，零占位符残渣。

### 7.2 14 种商业页面区块原型与文案矩阵（`land-book`）

避免满屏复读「三列等宽卡片」，按转化心智有节奏地编排区块：

| 序 | 区块原型 | 结构职责 | 高工艺实现模式 |
| --- | --- | --- | --- |
| 1 | **Hero** | 通过 **10 秒清晰度门禁** | 4–9 词主标题（选定 1 个文案角度）+ 1–2 行副文 + 1 主 CTA（至多 1 次 CTA）+ 1 个明确视觉锚点（实时 UI 切片/沙盒/实拍） |
| 2 | **Brands / Trust Strip** | 无噪点瞬时背书 | 单色、视觉重心对齐的 Logo 排，透明度 `40–65%`（禁五颜六色原色 Logo 乱撞） |
| 3 | **Value Proposition** | 锚定痛点 → 机制跃迁 | 非对称双栏或 `32–48px` 编辑风大字陈述，上下慷慨留白 `96–144px` |
| 4 | **Interactive Demo** | 直观自证能力 | `1px` 细线框内嵌真实可操作沙盒、多态切换预览或前后对比滑块 |
| 5 | **How It Works** | 将复杂度折叠为 3–4 步 | 编号细线步骤（仅真有序流程可用 `01/02/03`）配吸顶联动视窗或横向递进 |
| 6 | **Features（非对称 Bento）** | 拉开功能主次 | 2 栏宽锚点大格 + 1 栏紧凑小格混排，内嵌真实微缩 UI 切片取代「圆圈套图标」 |
| 7 | **Stats / Benchmarks** | 量化硬证据 | 大号 `tabular-nums` 等宽数字配克制标签，3–4 项封顶 |
| 8 | **Case Study** | 深度商业佐证 | 编辑风大引语 + 真实增减幅度 + 具体客户场景 |
| 9 | **Testimonial** | 同行共鸣 | 2–3 行具象短评 + 真实头像与头衔（拒绝满屏空洞吹捧的无限跑马灯） |
| 10 | **Pricing** | 零摩擦决策 | 至多 3 档，用边框/表面反差标出 1 档推荐（禁用霓虹发光），计费周期配滑动胶囊切换 |
| 11 | **FAQ** | 提前化解异议 | 单栏细线手风琴，`grid-template-rows: 0fr → 1fr` 平滑展开 |
| 12 | **Resources / Docs** | 评估者深挖 | 编辑列表或 3 卡等比缩略图行 |
| 13 | **Closing CTA** | 终局高反差转化 | 反色表面或聚焦框重申核心收益，给唯一明确行动 |
| 14 | **Big Footer** | 稳健收束品牌气场 | 多栏结构化导航 + 可选通栏超大品牌字标（`Big Type in Footer`） |

- **`land-book` 文案矩阵**：每个 Hero 锁定 **1 个切入角度**（`Outcome` / `Mechanism` / `Differentiation` / `Positioning` / `Problem` / `Vision` / `Invitation` / `Description`）× **1 种语气**（`Bold` / `Minimal` / `Informational` / `Friendly` / `Playful` / `Emotional`）。如 *"Talk instead of type."*（Mechanism/Playful）、*"Turn your traffic into revenue."*（Outcome）。

### 7.3 六大结构视觉工艺支柱与 Anti-AI-Slop 硬禁令表

#### 六大结构支柱
1. **3–4 档灰度与多维层级**：综合字号 + 字重 + 字距 + 亮度（亮色主字 `#111113` / 次字 `#52525B` / 弱字仍 `≥4.5:1`；暗色主字 `#F4F4F6` / 次字 `#A1A1AA`），绝不单靠换色区分层级。
2. **4px 节奏、邻近法则与同心圆角**：微距 `4/8/12/16`、组件 `20/24/32`、布局 `48/64/96/128`；严格遵守 `padding-in < gap-out` 与 `outerRadius = innerRadius + padding`。
3. **3–4 层表面与细线纪律**：Canvas `L0` → 侧栏 `L1` → 卡片/输入 `L2` → 浮层/弹窗 `L3`。暗色靠每层 `+3%–5%` 明度步进 + `1px solid rgba(255,255,255,0.08)` + 顶部微高光；亮色用 `0 0 0 1px rgba(0,0,0,0.06)` + 双层轻软阴影；`Visible Borders` 显式 `1px` 建筑网格可彻底告别飘忽悬浮卡片。
4. **主动留白 vs 生产力微节奏**：商业展示页留足 `35–50%` 主动留白突出唯一锚点；高密生产力工作台则靠统一控件高度（`28/32/36px`）与严丝合缝的对齐参考线营造秩序感。
5. **单视觉锚点与 OKLCH 感知色阶**：每屏仅 1 个毋庸置疑的焦点；用 OKLCH 做 hover/active 色阶推演，确保不变脏不发灰。
6. **直击价值的反套话文案**：彻底清剿 `"Unleash the power of"` / `"Revolutionize your workflow"` / `"Next-generation AI-powered"`。

#### Anti-AI-Slop 硬性禁令替换表

| AI Slop 反模式 | 廉价感根源 | 商业级替代方案 |
| --- | --- | --- |
| 紫-靛-粉渐变汤（`from-purple-600 to-pink-500` 配 `#0f172a`） | 无指导 LLM 默认输出的头号胎记 | 落回黑曜石中性底（`#0A0B0C`–`#141416`）或暖纸底（`#FAF9F6`）+ 唯一贴合领域的强调色 |
| 对称三列「圆圈套图标」卡片阵 | 零层级、任意 SaaS 都能互换 | 非对称 Bento 网格、细线列表或异形网格内嵌真实微缩 UI |
| 全屏滥用假毛玻璃（卡片乱加 `backdrop-blur-xl bg-white/10`） | 毁对比度、拖垮移动端 GPU、糊正文 | 仅限浮动功能层（导航/工具栏/底栏/浮层），必带实底降级与 `≥4.5:1` 对比 |
| 标题上方乱挂 `✨` Emoji 与发光胶囊徽章 | 廉价 AI 营销拐杖 | 删去冗余眉标，让主标题独立发声（必要时用克制纯字元信息） |
| 暗底厚重黑阴影或 `2px` 荧光彩边 | 浑浊发脏、违背空间光学 | `1px` 低透明细线（`rgba(255,255,255,0.08–0.12)`）+ 表面明度台阶 |
| 默认 Inter/Roboto 均一字重配松散大标题 | 毫无辨识度的白板模板 | 高辨识 Display/Serif 或紧字距新无衬线标题（`-0.025em` 至 `-0.04em`）+ 精准 UI 体 + 等宽数据体 |
| 卡片套卡片套卡片（盒中盒中盒） | 浪费空间、割裂注意力 | 用 `1px` 细线、留白与极微背景明度差扁平化层级 |
| 仅顾桌面端、`375px` 手机直接崩版 | 商业审核一票否决 | 实测 `375px` & `390px`：`env(safe-area-inset-*)`、`100dvh`、`≥44×44px` 触控目标、零横向溢出 |

### 7.4 品牌字体原型、搭配配方与 CJK-拉丁混排光学对齐（`fontinlogo`）

#### A. 五大验证品牌-字体原型矩阵（`fontinlogo.com` 实证）

| 品牌原型与行业 | 真实品牌标杆（Verified） | 底层字形家族 | 视觉人格信号 | 商业 / 开源 Web 替代字体 |
| --- | --- | --- | --- | --- |
| **几何精密（奢品、汽车、标志性科技）** | Louis Vuitton (`Futura`)、Nike (`Futura Bold` 改)、Spotify (`Gotham`)、Airbnb (`Cereal`)、Google (`Product Sans`)、FontInLogo (`Circular Std`)、Quantix (`Gilroy`) | Geometric Sans（正圆 `O`、均等笔画、低反差） | 现代权威、明朗自信、历久弥新 | `Plus Jakarta Sans`、`DM Sans`、`Outfit`、`Montserrat`、`Manrope`、`Jost` |
| **新无衬线与编辑系统（SaaS、设计工具、企业）** | Dropbox (`Sharp Grotesk`)、Sketch (`Eina`)、Slack (`Hellix`)、Apple (`San Francisco`)、Uber (`Uber Move`)、Shopify (`Myriad`)、Mashable (`Proxima Nova`) | Neo-Grotesque / Humanist Sans（中性、高 x 高度、极致可读） | 工程严谨、工具级可靠、零视觉抢戏 | `Inter`、`Geist Sans`、`IBM Plex Sans`、`Instrument Sans`、`Switzer`、`Satoshi`（商用：`PP Neue Montreal` / `Söhne` / `Aeonik`） |
| **窄体爆发与电影感（流媒体、体育、娱乐）** | Netflix (`Netflix Sans`/`Bebas Neue`)、Thunderbolts (`Anton`)、Bundesliga (`DFL Sans`) | Condensed Display Sans（高 x 高度、窄字宽） | 紧凑水平空间内爆发海报级张力与紧迫感 | `Bebas Neue`、`Anton`、`Oswald`、`Barlow Condensed`、`Syne` |
| **编辑权威与文学工艺（出版、奢品、文化、写作工具）** | The New York Times、Chanel (`Didot`/`Bodoni`/`Caslon`)、Game of Thrones (`Cinzel`)、I ♥ NY (`ITC American Typewriter`) | High-Contrast / Transitional / Old-Style Serif | 人文底蕴、文学温润、作者品位 | `Instrument Serif`、`Newsreader`、`Playfair Display`、`Fraunces`、`Cormorant Garamond`、`Source Serif 4`（商用：`GT Super` / `Migra`） |
| **技术精密与等宽展示（AI、开发工具、金融、规格表）** | 2026 Landdding AI/Dev 优胜站（`JetBrains Mono` 兼作展示/元信息）、Tesla (`Michroma` 近似) | Technical Monospace / Wide Techno Sans | 精密透明、数据诚实、机器效率 | `JetBrains Mono`、`Geist Mono`、`IBM Plex Mono`、`Fira Code`、`Space Grotesk` |

> **核心原则**：顶级品牌几乎绝不用「Logo/展示字体」去排高密正文或 `12px` 小控件；即便是单一超级字体族（Apple SF、Airbnb Cereal），内部也严格切分 **Display 光学字切**（`≥24px`，紧字距、锐利细节）与 **Text 光学字切**（`11–18px`，宽字怀、松字距、高 x 高度）。

#### B. 四套高工艺 `Display + UI + Mono` 搭配配方

1. **编辑 SaaS / 中文文学创作工作台**（如长篇写作与审稿台）：
   - *展示/章节标题*：`Newsreader` / `Instrument Serif`（拉丁）+ `Songti SC` / `Noto Serif SC` / `Source Han Serif SC`（思源宋体）。
   - *UI 外壳与控件*：`Inter` / `Geist Sans` + `PingFang SC` / `Noto Sans SC`（思源黑体）。
   - *字数/Diff/时间戳*：`JetBrains Mono` / `Geist Mono` + `font-variant-numeric: tabular-nums`。
2. **Linear / 现代 AI 开发者工具**：
   - *展示与 UI*：`Geist Sans` / `Inter` / `PP Neue Montreal`（标题收紧字距，字重止步 `500–600`，绝不滥用 `800` 粗黑）。
   - *技术元数据*：`JetBrains Mono` `11–12px`、大字距 `+0.06em`。
3. **高定品牌叙事 / DTC 消费品**：
   - *展示*：`Fraunces` / `Cormorant Garamond`；*正文/UI*：温润人文无衬线 `Plus Jakarta Sans` / `DM Sans` 配宽松行高。
4. **先锋创意机构 / 动效作品集**：
   - *展示*：`Helvetica Now Display` / `Syne` / `Space Grotesk`（`clamp(40px, 7vw, 96px)`）；*正文*：中性无衬线 `15–16px` 高黑白反差。

#### C. 量化光学字阶表与 CJK-拉丁混排 6 大生产法则

| 文本角色 | 字号范围 | 推荐字重 | 行高（Leading） | 字距（Tracking） | 关键说明 |
| --- | --- | --- | --- | --- | --- |
| **Hero 展示（`H1`）** | `40–84px` (`clamp(...)`) | `500–700`（拉丁可 `400–500`，避浑浊 `900`） | `0.98–1.10` | `-0.02em` ~ `-0.04em`（拉丁）；`-0.015em`（CJK 混排） | 必加 `text-wrap: balance` 防末行孤词 |
| **区块标题（`H2`）** | `24–36px` | `600`（拉丁可 `500`） | `1.15–1.25` | `-0.02em` ~ `-0.03em`（CJK `-0.01em`） | 上间距严格大于下间距 |
| **卡片/面板标题（`H3`）** | `16–20px` | `600` | `1.25–1.35` | `-0.01em` ~ `-0.015em`（CJK `0`） | 紧密成块 |
| **UI 正文 / 长文阅读** | `14–16px`（UI）/ `17–19px`（长文） | `400` | `1.45–1.55`（拉丁）；`1.55–1.7`（CJK UI）；**`1.85–1.95`（中文长文）** | `0`（拉丁）；`0` ~ `0.01em`（CJK 阅读） | 行宽 `55–72ch`（拉丁）/ `32–42` 汉字（CJK）；`text-wrap: pretty` |
| **UI 控件 / 导航 / 标签** | `13–14px` | `500` | `1.2–1.35` | `0`（不设负字距） | 字重 `500` 防止暗色模式下抗锯齿发细发虚 |
| **元信息 / 微标签（谨慎）** | `11–12px`（底线 `≥11px`） | `500–600` | `1.2` | 仅真大写短码 `+0.05em` ~ `+0.08em`；Sentence case 为 `0` | 禁止作标题眉标 |
| **数字 / 计数 / 表格** | 任意 | `400–600` | `1.1–1.3` | `0` | 全局强制 `font-variant-numeric: tabular-nums` |

**CJK + 拉丁混排 6 大光学对齐法则**：
1. **拉丁优先字体栈顺序**：始终把拉丁字体写在 CJK 字体之前（如 `font-family: "Inter", "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei UI", sans-serif;`），让英文字母、半角标点与阿拉伯数字吃拉丁字体精致的比例字偶距与等宽数字，而非 CJK 字库里生硬的附赠拉丁字形。
2. **光学字高与墨色校准**：汉字占满约 `90%` em 方框，而拉丁小写 x 高度仅占 `65–70%`。混排时可给拉丁/中文配对通过 `@font-face` 设置 `size-adjust: 95%–97%`，或让中文权重略轻于相邻拉丁字，保证整行视觉灰度（「墨色密度」）均匀一致。
3. **慷慨中文行高与段落呼吸**：中文缺上下伸部与词间空格，长文行高必须拉至 `1.85–1.95`、段距 `0.85em–1.1em`、版心 `32–40` 字（`680–740px` @ `18px`）。
4. **标点挤压与行首避头尾**：开启 `font-feature-settings: "palt" 1;` / `text-spacing-trim: space-all;` 消除连续全角标点（如 `」`。`）间的硕大空洞；搭配 `line-break: strict; overflow-wrap: anywhere; hanging-punctuation: allow-end;`。
5. **中西文边界呼吸**：现代浏览器直接启用 `text-autospace: normal;` 在汉字与行内英文/数字之间自动插入微距留白，彻底消除手打空格的脏数据与拥挤粘连。
6. **跨系统渲染锐度**：macOS Retina 暗色模式加 `-webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale;` 防汉字笔画发胖发糊；Windows 标准 DPI ClearType 屏幕上正文与 UI 绝不使用低于 `400` 的字重，防止细笔画断裂发虚。
