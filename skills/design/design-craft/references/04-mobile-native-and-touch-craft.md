# 04 · 移动端原生体感、触控物理引擎、布局骨架与 CJK 移动阅读人因工程

> **定位**：把“浏览器里像网页”的移动端 Web 应用打磨成“宛如原生安装”的零删减工程手册。  
> **上游溯源**：完整吸收 `emilkowalski/skills`（`mobile-native`、`gestures`、`apple-design`，MIT）、`komako-workshop/stringers`（8 大移动端布局骨架与 Mobile Craft Floor，MIT）、`dickwu/apple-design-skill`（Apple HIG 2025/2026 触控与 Liquid Glass 两层规范，MIT）、`nextlevelbuilder/ui-ux-pro-max-skill`（CJK IME 组合输入法防护，MIT）、`heydamir/unslop`（`cjk.md` 东亚排版规范，CC BY 4.0）及 `Nutlope/hallmark`（`overflow-x: clip` 与 `<dialog>`/`[popover]` 无障碍交互，MIT）。  
> **核心真相**：绝大多数“手机上感觉发卡/廉价”的反馈**并不是动画没写好**，而是 300ms 点击延迟、点击蓝灰闪烁、粘滞 `:hover`、`100vh` 顶飞底部栏、输入框强行放大页面、安全区裁切或滚动穿透等**平台层细节**露馅。

---

## 1. 移动端平台层 11 项原生修复与开箱基线（`mobile-native` 全量）

### 1.1 五条硬规则与 11 项症状速查表

**五条平台层铁律**：
1. **按“原因”精准作用，绝不盲目全局一刀切**：例如 `user-select: none` 只加在控件上，**严禁**加在 `body` 正文上。
2. **用能力媒体查询，严禁用 UA 嗅探或屏幕宽度猜触控**：用 `(hover: hover)`、`(pointer: fine)`、`env()`、`dvh`/`svh`，绝不写脆弱的 `useIsTouchDevice()`。
3. **触控与指针并存**：iPad 配触控板、触屏笔记本、手机连鼠标都会同时存在——按输入能力门禁，而非按设备二选一。
4. **严禁禁用页面缩放**：`user-scalable=no` 与 `maximum-scale=1` 是严重无障碍缺陷；修复输入框自动放大的正道是保证输入框字体 `≥ 16px`。
5. **必须在真机物理硬件上验收**：Chrome DevTools 设备模拟**完全无法复现**以下 11 项中的任何一项（粘滞 hover、点击灰框、地址栏引起的 `vh` 跳动、输入框缩放、点击延迟、橡皮筋穿透、安全区、软键盘弹出）。

| 手机端真实症状 | 一句话根治方案 |
| --- | --- |
| 1. 点完按钮 hover 态死粘着不退 | 所有 `:hover` 包进 `@media (hover: hover) and (pointer: fine)` |
| 2. 点击瞬间闪出灰/蓝色半透明色块 | 全局设 `-webkit-tap-highlight-color: transparent` + 补齐 `:active` |
| 3. 首屏高度不对、底部按钮被地址栏遮挡 | App 壳/抽屉用 `100dvh`；营销 Hero 用 `100svh` |
| 4. 点输入框页面自动放大且失焦不缩回 | 输入框 `font-size: 16px` 起步（严禁禁用缩放） |
| 5. 点击手感慢半拍、发钝 | `touch-action: manipulation` 消 300ms 延迟 + `:active`/`pointerdown` 即刻反馈 |
| 6. 下滑手势被浏览器下拉刷新/页面回弹劫持 | 根部 `overscroll-behavior: none` + 内部滚动区 `overscroll-behavior: contain` |
| 7. 内容被刘海/灵动岛/底部横条裁切或留白边 | `viewport-fit=cover` + `env(safe-area-inset-*)` 精确留白 |
| 8. 长按按钮误选文字或弹出复制菜单 | 仅在控件上加 `user-select: none` 与 `-webkit-touch-callout: none` |
| 9. 横滑轮播/标签时整个页面上下乱抖 | 在手势面精准声明 `touch-action: pan-y` / `pan-x` / `none` |
| 10. 顶部状态栏与页面顶栏色差割裂 | 按浅/深色分别声明 `theme-color` 并动态同步切换 |
| 11. Chrome 模拟完美、真机一塌糊涂 | 局域网 IP + USB 真机调试（含软键盘、横屏、老机型、PWA 独立模式） |

---

### 1.2 全部 11 项平台层修复详解（含生产代码）

#### 修复 1：消除点击后粘滞悬停（Sticky Hover After Tap）
触屏没有悬停，移动浏览器会模拟悬停：点完按钮后 `:hover` 会死粘在元素上直到点别处。必须同时校验 `(hover: hover)` 与 `(pointer: fine)`（排除部分声称支持 hover 但指针粗糙的 Android 触屏设备）：
```css
@media (hover: hover) and (pointer: fine) {
  .button:hover {
    background: var(--bg-hover);
    transform: scale(1.02);
  }
}
```
> **Tailwind 注记**：Tailwind v4 的 `hover:` 默认编译为 `@media (hover: hover)`；Tailwind v3 需在配置中开启 `future: { hoverOnlyWhenSupported: true }`。触控端的即时视觉反馈统一由 `:active`（见修复 5）承接。

#### 修复 2：清除系统点击蓝灰闪框（Tap Highlight Flash）
iOS Safari 与 Android Chrome 会在绑定了点击事件的元素上绘出半透明高亮块——这是最显眼的“网页感”暴露点：
```css
html {
  -webkit-tap-highlight-color: transparent;
}
```
**强制配套**：全局关掉原生闪框后，**每一个可点击元素都必须拥有清晰的 `:active` 视觉反馈**，否则触控用户将失去任何按压确认。

#### 修复 3：`100vh` 视口高度错位 —— `100dvh` vs `100svh` 精确分工
移动端 `100vh` 对应地址栏收起后的**最大视口高度**，页面刚加载时地址栏展开，导致底部固定栏被挤出可视区。绝不再用 `100vh` 或 `100lvh`：
```css
/* 应用工作台外壳、抽屉、底部固定栏：随地址栏与软键盘动态贴合可视高度 */
.app-shell,
.drawer-overlay {
  height: 100dvh;
}

/* 营销 Hero、首屏静景：锁死在地址栏展开时的最小稳定高度，彻底杜绝滚动中地址栏收起引发的布局跳动 */
.hero {
  min-height: 100svh;
}
```
*(仅当目标兼容矩阵要求老旧浏览器时，才在上一行写 `height: 100vh` 兜底。)*

#### 修复 4：杜绝 iOS 输入框自动放大（16px 铁律 + 语义化软键盘）
iOS Safari 在聚焦 `font-size < 16px` 的表单控件时强制放大整个页面，且失焦后不会自动缩回。**永远不要用 `maximum-scale=1` 掩盖症状**：
```css
input,
textarea,
select {
  font-size: 16px; /* 绝对下限（默认根字号下即 1rem） */
}

/* 若桌面端确实需要更小字号，仅在粗糙指针端放大到 16px */
@media (pointer: coarse) {
  input,
  textarea,
  select {
    font-size: 16px;
  }
}
```
同步配置原生键盘体验属性：`inputmode="numeric"`（验证码）、`inputmode="decimal"`（金额）、`type="email"` / `"tel"`、`autocapitalize="none"`、`autocorrect="off"`（用户名/邀请码）、`enterkeyhint="send" | "search" | "done"`（让键盘右下角回车键显示准确动作词）。

#### 修复 5：根治点击迟钝（双因并发：300ms 延迟 + 抬手才反馈）
1. **消除 300ms 双击缩放等待**：给所有可点控件声明 `touch-action: manipulation`，告知浏览器该元素无需等待第二次点击放大，立即派发 `click`：
   ```css
   button, a, [role="button"], .tappable {
     touch-action: manipulation;
   }
   ```
2. **按下瞬间即刻反馈（`pointerdown` / `:active`，非 `click`）**：
   ```css
   .button {
     transition: transform 120ms cubic-bezier(0.23, 1, 0.32, 1), background-color 120ms ease;
   }
   .button:active {
     transform: scale(0.97);
     background-color: var(--bg-active);
   }
   ```

#### 修复 6：阻止下拉刷新劫持与滚动穿透（`overscroll-behavior`）
```css
/* 应用型界面屏蔽整页下拉刷新与橡皮筋回弹（纯文章/信息流若需浏览器下拉刷新则去掉本条） */
html,
body {
  overscroll-behavior: none;
}

/* 抽屉内容区、聊天列表、侧栏：保留内部原生橡皮筋质感，但绝不穿透传导到背后主页面 */
.sheet-content,
.scroll-pane {
  overflow-y: auto;
  overscroll-behavior: contain;
}
```
**严禁**使用非 passive 的 `touchmove` + `e.preventDefault()` 拦截滚屏穿透（会迫使合成器等待 JS 主线程，直接掉帧并破坏原生滚动）。

#### 修复 7：适配刘海屏、灵动岛与底部 Home Indicator 安全区
浏览器默认将页面信箱化在安全区内；原生感应用需满屏铺底色，再把交互内容安全内缩：
```html
<meta
  name="viewport"
  content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content"
/>
```
```css
.app-header {
  padding-top: env(safe-area-inset-top, 0px);
}
.bottom-bar {
  padding-bottom: env(safe-area-inset-bottom, 0px);
}
.sheet,
.toast-container {
  padding-bottom: calc(1rem + env(safe-area-inset-bottom, 0px));
  padding-left: max(1rem, env(safe-area-inset-left, 0px));
  padding-right: max(1rem, env(safe-area-inset-right, 0px));
}
```
**关键提醒**：没有 `viewport-fit=cover` 时，所有 `env(safe-area-inset-*)` 永远返回 **`0px`**；在 `calc()` 中务必提供 `, 0px` 回退值。

#### 修复 8：阻止长按误选控件文本与系统浮出菜单
```css
button,
[role="button"],
.tab,
.chip,
.drag-handle {
  user-select: none;
  -webkit-user-select: none;   /* Safari 仍需前缀 */
  -webkit-touch-callout: none; /* 禁用 iOS 长按链接/图片弹出的预览与拷贝菜单 */
}
```
**绝对禁令**：绝不在 `body` 或正文阅读区写 `user-select: none`——用户必须能自由选中复制正文、地址、报错信息与订单号。

#### 修复 9：消除轮播/抽屉与页面滚动的方向冲突（`touch-action`）
`touch-action` 声明的是**把哪些方向留给浏览器原生处理**：
```css
.carousel {
  touch-action: pan-y; /* 浏览器保留纵向滚动页面；横向滑动交由轮播自己接管 */
}
.vertical-sheet-handle {
  touch-action: pan-x; /* 抽屉手柄接管纵向拖拽；横向保留给浏览器 */
}
.drag-surface {
  touch-action: none;  /* 仅当该元素真正独占所有方向（如双轴画布/滑块/专用手柄）时使用 */
}
```
> 若轮播本身只需原生横滑翻页而非自定义手势物理，直接用 CSS `scroll-snap-type: x mandatory` + 子项 `scroll-snap-align: start`——浏览器原生惯性与阻尼胜过手搓弹簧，且无需配置 `touch-action`。

#### 修复 10：状态栏与浏览器顶栏色彩动态同步（`theme-color`）
```html
<meta name="color-scheme" content="light dark" />
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#F8F5EE" />
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#161513" />
```
- 取值必须严格匹配**页面最顶缘顶栏的实际背景色**（而不是品牌强调色）。
- 若应用支持用户手动切换多套主题（如宣纸 / 护眼羊皮纸 / 墨夜），切换主题时通过 JS 动态同步所有 `theme-color` meta：
  ```js
  export function syncMobileThemeColor(headerBgHex) {
    let meta = document.querySelector('meta[name="theme-color"]:not([media])');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.appendChild(meta);
    }
    meta.content = headerBgHex;
  }
  ```
- 已安装 PWA 同步维护 `manifest.webmanifest` 中的 `theme_color`、`background_color` 及 `<meta name="apple-mobile-web-app-status-bar-style" content="default" />`（可选 `default` / `black` / `black-translucent`）。

#### 修复 11：真机硬件验收协议（Real Hardware Verification）
1. 本地开发服务器监听 `0.0.0.0`（如 `vite --host 0.0.0.0` 或绑定局域网 IP），手机与电脑同 Wi-Fi 或 USB 直连访问；
2. 远程调试：iOS 走 `Safari → 开发 → 目标设备`；Android 走 `chrome://inspect`；
3. 必测四项真实场景：① 一台 **2–3 年前的旧手机**（而非桌面上最新旗舰）；② **软键盘弹出与收起状态**；③ **横屏旋转一次**（测安全区与 `-webkit-text-size-adjust`）；④ 若支持 PWA，添加到主屏幕以**独立全屏模式（standalone）**复测视口与状态栏。

---

### 1.3 补充平台层硬伤修复：iOS 惯性滚锁防跳动 & 软键盘 `visualViewport` 贴合

#### A. 零滚动条跳动的遮罩背景锁（Body Overlay Lock Without Scroll-Jump）
在 iOS Safari 中，仅给 `body` 加 `overflow: hidden` 往往无法锁住背景滚动，而直接切 `position: fixed` 若不记录偏移则会把页面瞬间弹回顶部。完整零跳动标准写法：
```css
html,
body {
  overflow-x: clip; /* 严禁 overflow-x: hidden（会破坏全站 position: sticky）！ */
}
html {
  scrollbar-gutter: stable; /* 桌面端显式滚动条下打开弹层不产生横向布局抖动 */
}
body.is-scroll-locked {
  position: fixed;
  inset-inline: 0;
  width: 100%;
  overflow: hidden;
}
```
```js
let lockedScrollY = 0;

export function lockBodyScroll() {
  if (document.body.classList.contains('is-scroll-locked')) return;
  lockedScrollY = window.scrollY;
  document.body.style.top = `-${lockedScrollY}px`;
  document.body.classList.add('is-scroll-locked');
}

export function unlockBodyScroll() {
  if (!document.body.classList.contains('is-scroll-locked')) return;
  document.body.classList.remove('is-scroll-locked');
  document.body.style.top = '';
  window.scrollTo({ top: lockedScrollY, behavior: 'instant' });
}
```

#### B. 跨 iOS / Android 软键盘自适应定位（`visualViewport` + `interactive-widget`）
Android Chrome 通过 `viewport` meta 的 `interactive-widget=resizes-content` 自动收缩布局视口（`100dvh` 随之缩放），但 **iOS Safari 不会收缩布局视口**，而是仅缩小 `window.visualViewport` 并允许视口平移。用以下零依赖监听把软键盘实际占据高度实时写入底部输入栏：
```js
export function bindVisualViewportKeyboard(targetEl) {
  const vv = window.visualViewport;
  if (!vv) return () => {};

  let rafId = 0;
  const sync = () => {
    rafId = 0;
    // 软键盘顶起高度 = 布局视口高度 - 可视视口高度 - 可视视口顶偏移
    const keyboardInset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    const isKeyboardOpen = keyboardInset > 100;
    targetEl.style.setProperty('--vv-keyboard-inset', `${keyboardInset}px`);
    targetEl.style.setProperty('--vv-height', `${vv.height}px`);
    targetEl.dataset.keyboardOpen = isKeyboardOpen ? 'true' : 'false';
  };

  const schedule = () => {
    if (!rafId) rafId = requestAnimationFrame(sync);
  };

  vv.addEventListener('resize', schedule, { passive: true });
  vv.addEventListener('scroll', schedule, { passive: true });
  sync();

  return () => {
    vv.removeEventListener('resize', schedule);
    vv.removeEventListener('scroll', schedule);
    if (rafId) cancelAnimationFrame(rafId);
  };
}
```
```css
/* iOS 底部输入条/操作条贴合软键盘顶缘，键盘关闭时自动回落至 safe-area-inset-bottom */
.mobile-composer-bar {
  position: fixed;
  inset-inline: 0;
  bottom: 0;
  padding-bottom: max(12px, env(safe-area-inset-bottom, 0px));
  transform: translate3d(0, calc(-1 * var(--vv-keyboard-inset, 0px)), 0);
}
[data-keyboard-open="true"] .mobile-composer-bar {
  padding-bottom: 10px; /* 软键盘顶起后无需再叠底部 Home Indicator 高度 */
}
```

---

### 1.4 开箱即用的移动端基线（Ship-First Baseline HTML & CSS）

新建任何面向移动端的 Web 应用，写第一个组件前先落盘本基线：
```html
<meta
  name="viewport"
  content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content"
/>
<meta name="color-scheme" content="light dark" />
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#ffffff" />
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0a0a0a" />
```
```css
html {
  -webkit-tap-highlight-color: transparent;
  -webkit-text-size-adjust: 100%; /* 禁止横屏切换时 iOS 自动膨胀正文字号 */
  overscroll-behavior: none;      /* 纯文档站允许下拉刷新时可去掉本行 */
  overflow-x: clip;               /* 绝不用 overflow-x: hidden */
}

body {
  overflow-x: clip;
}

input,
textarea,
select {
  font-size: 16px;
}

button,
a,
[role="button"] {
  touch-action: manipulation;
}

button,
[role="button"],
.tab,
.chip,
.drag-handle {
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}

@media (hover: hover) and (pointer: fine) {
  /* 全站所有 :hover 视觉变化规则必须置于此处 */
}
```

### 1.5 移动端 12 项“严禁上线”自检清单

| 严禁出现 | 必须替换为 |
| --- | --- |
| `user-scalable=no` 或 `maximum-scale=1` | 输入框 `font-size: 16px` 根治缩放诱因 |
| 未包能力查询的 `:hover` | `@media (hover: hover) and (pointer: fine)` |
| App 壳或吸底栏用 `100vh` | `100dvh` |
| 营销 Hero 用 `100dvh`（滚动中跳动） | `100svh` |
| 仅靠 `click` 才展示按压反馈 | `:active` / `pointerdown` 即刻反馈 |
| `touchmove` + `preventDefault()` 防穿透 | `overscroll-behavior: none / contain` |
| `body { user-select: none; }` | 仅作用于交互控件 |
| 用户需滚过的元素写 `touch-action: none` | 按释放轴写 `pan-x` / `pan-y` |
| 用了 `env(safe-area-inset-*)` 却漏 `viewport-fit=cover` | 补齐 `viewport-fit=cover`，否则全为 `0px` |
| 浅/深色共用单一 `theme-color` | 分 `prefers-color-scheme` 或 JS 动态同步 |
| User-Agent 嗅探判断触控设备 | `(hover)` / `(pointer)` 媒体查询 |
| 仅凭 Chrome 设备模拟宣称“移动端已修好” | 真机局域网 IP 实测验收 |

---

## 2. 零依赖 Vanilla JS + CSS 1:1 Pointer Events 底部表单与侧边抽屉物理引擎

面向零框架 / 原生 Web 工作台（如原生 ES Module 应用、阅读器、PWA）的**完整可拷即用生产引擎**，全面实现：
- Track 阶段 `.is-dragging` 关停 `transition` + `rAF` 合批直写 `translate3d(...)`（零父级 CSS 变量级联）；
- Apple `rubberband(overshoot, dim, 0.55)` 越界橡皮筋阻尼；
- 滑动时间窗速度追踪 + 三重关闭判定（`|swipe|/elapsed > 0.11 px/ms` 或 `velocity > 500 px/s` 或位移 `≥ 45%`）+ Apple `project(v, 0.998)`；
- 遮罩透明度 `1 - progress` 单源逐帧直写同步；
- 内部滚动容器 `scrollTop <= 0` 丝滑交接下拉关闭（且放行 `data-swipe-ignore` 子控件与屏幕左缘 `startX < 24px` 返回手势）；
- 中途关闭可抓停接管（读取实时 `DOMMatrix` 坐标）；
- 完整无障碍闭环：背景 `inert` + 键盘焦点陷阱（Focus Trap）+ `Escape` 关闭 + 焦点归还触发按钮；
- 同步提供原生 `<dialog>` 与 `[popover]` 的现代 CSS `@starting-style` + `transition-behavior: allow-discrete` 生产配方。

### 2.1 完整生产 CSS（支持 Bottom Sheet 与 Left Edge Drawer）

```css
:root {
  --ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
  --ease-drawer-float: cubic-bezier(0.165, 0.84, 0.44, 1);
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
}

.gesture-backdrop {
  position: fixed;
  inset: 0;
  z-index: 900;
  background: rgba(22, 21, 19, 0.45);
  opacity: 0;
  pointer-events: none;
  transition: opacity 380ms var(--ease-drawer);
}
.gesture-backdrop[data-open="true"] {
  opacity: 1;
  pointer-events: auto;
}
.gesture-backdrop.is-dragging {
  transition: none !important;
}

/* 1. 全宽贴边底部表单（Bottom Sheet） */
.gesture-sheet {
  position: fixed;
  inset-inline: 0;
  bottom: 0;
  z-index: 910;
  max-height: min(88dvh, 720px);
  display: flex;
  flex-direction: column;
  background: var(--bg-surface, #ffffff);
  border-top-left-radius: 16px;
  border-top-right-radius: 16px;
  padding-bottom: env(safe-area-inset-bottom, 0px);
  box-shadow: 0 -12px 40px rgba(0, 0, 0, 0.16);
  transform: translate3d(0, 100%, 0);
  visibility: hidden;
  transition:
    transform 420ms var(--ease-drawer),
    visibility 0s linear 420ms;
}
.gesture-sheet[data-open="true"] {
  transform: translate3d(0, 0, 0);
  visibility: visible;
  transition:
    transform 420ms var(--ease-drawer),
    visibility 0s linear 0s;
}

/* 2. 左侧边抽屉（Left Edge Drawer） */
.gesture-drawer-left {
  position: fixed;
  inset-block: 0;
  left: 0;
  z-index: 910;
  width: min(84vw, 320px);
  height: 100dvh;
  display: flex;
  flex-direction: column;
  background: var(--bg-surface, #ffffff);
  padding-top: env(safe-area-inset-top, 0px);
  padding-bottom: env(safe-area-inset-bottom, 0px);
  padding-left: env(safe-area-inset-left, 0px);
  box-shadow: 12px 0 36px rgba(0, 0, 0, 0.18);
  transform: translate3d(-100%, 0, 0);
  visibility: hidden;
  transition:
    transform 380ms var(--ease-drawer),
    visibility 0s linear 380ms;
}
.gesture-drawer-left[data-open="true"] {
  transform: translate3d(0, 0, 0);
  visibility: visible;
  transition:
    transform 380ms var(--ease-drawer),
    visibility 0s linear 0s;
}

/* 拖拽跟踪期强制关停过渡，确保 1:1 粘手零拖影 */
.gesture-sheet.is-dragging,
.gesture-drawer-left.is-dragging {
  transition: none !important;
  will-change: transform;
}

/* 顶部抓手区独占纵轴拖拽；内部滚动区保留原生滚屏且防止穿透 */
.gesture-sheet__handle {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 28px;
  cursor: grab;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}
.gesture-sheet__handle::before {
  content: "";
  width: 36px;
  height: 4px;
  border-radius: 999px;
  background: rgba(120, 114, 104, 0.35);
}
.gesture-sheet__body,
.gesture-drawer-left__body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
}

/* Reduced Motion：保留 1:1 手势跟随，关闭释放后的大幅滑移改为干脆淡入淡出 */
@media (prefers-reduced-motion: reduce) {
  .gesture-sheet,
  .gesture-drawer-left,
  .gesture-backdrop {
    transition: opacity 200ms ease !important;
  }
}
```

### 2.2 完整生产 Vanilla JS 物理引擎（Bottom Sheet & Left Drawer 通用）

```js
/**
 * 零依赖 1:1 Pointer Events 底部表单 / 左侧抽屉物理引擎
 * 支持：1:1 rAF 跟手、Apple 橡皮筋阻尼、速度甩动关闭、遮罩透明度联动、
 *       scrollTop <= 0 滚动交接、关闭途中抓停打断、inert + 焦点陷阱 + 焦点归还
 */
const FOCUSABLE = [
  'a[href]', 'button:not([disabled])', 'input:not([disabled])',
  'select:not([disabled])', 'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

// Apple WWDC 2018 越界橡皮筋公式
function rubberband(overshoot, dimension, c = 0.55) {
  return (overshoot * dimension * c) / (dimension + c * Math.abs(overshoot));
}

// Apple WWDC 2018 指数衰减动量投射公式（v 单位 px/s）
function project(velocityPxPerSec, d = 0.998) {
  return ((velocityPxPerSec / 1000) * d) / (1 - d);
}

// 读取实时 GPU 合成层呈现值，保证关闭途中抓停零跳变
function readLiveTranslate(el, axis) {
  const m = new DOMMatrix(getComputedStyle(el).transform);
  return axis === 'y' ? m.m42 : m.m41;
}

export function createGestureDrawer({
  panel,
  backdrop,
  scrollContainer = null,
  inertRoot = null,         // 打开时置为 inert 的主页面根元素（如 document.querySelector('main')）
  axis = 'y',               // 'y' = 底部表单（向下划关） | 'x' = 左侧抽屉（向左划关）
  dismissRatio = 0.45,      // 距离阈值 45%
  velocityPxPerMs = 0.11,   // 平均速度阈值 > 0.11 px/ms
  flingPxPerSec = 500,      // 瞬时甩动阈值 > 500 px/s
  onOpenChange = () => {},
}) {
  let isOpen = false;
  let lastTrigger = null;

  // 拖拽状态
  let activePointerId = null;
  let tracking = false;
  let startX = 0;
  let startY = 0;
  let startTime = 0;
  let baseOffset = 0;
  let currentOffset = 0;
  let panelSize = 1;
  let rafId = 0;
  const samples = []; // 最近 100ms 轨迹采样 [{ pos, t }]

  const sign = axis === 'y' ? 1 : -1; // 底部表单向下(+1)为关；左侧抽屉向左(-1)为关

  const applyFrame = () => {
    rafId = 0;
    const tx = axis === 'x' ? currentOffset : 0;
    const ty = axis === 'y' ? currentOffset : 0;
    panel.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;

    // 单一真理源同步遮罩透明度：progress ∈ [0, 1]
    const progress = Math.min(1, Math.max(0, (currentOffset * sign) / panelSize));
    if (backdrop) {
      backdrop.style.opacity = String(1 - progress);
    }
  };

  const scheduleFrame = () => {
    if (!rafId) rafId = requestAnimationFrame(applyFrame);
  };

  const clearInlineStyles = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    panel.classList.remove('is-dragging');
    panel.style.transform = '';
    if (backdrop) {
      backdrop.classList.remove('is-dragging');
      backdrop.style.opacity = '';
    }
  };

  const setOpen = (next, triggerEl = null) => {
    if (next === isOpen && !panel.classList.contains('is-dragging')) return;
    isOpen = next;
    clearInlineStyles();

    panel.dataset.open = next ? 'true' : 'false';
    panel.setAttribute('aria-hidden', next ? 'false' : 'true');
    if (backdrop) backdrop.dataset.open = next ? 'true' : 'false';
    if (inertRoot) inertRoot.inert = next;

    if (next) {
      lastTrigger = triggerEl || document.activeElement;
      const firstFocusable = panel.querySelector(FOCUSABLE);
      (firstFocusable || panel).focus({ preventScroll: true });
    } else if (lastTrigger && typeof lastTrigger.focus === 'function') {
      lastTrigger.focus({ preventScroll: true });
      lastTrigger = null;
    }
    onOpenChange(next);
  };

  const onPointerDown = (e) => {
    if (activePointerId !== null) return; // 多指互斥锁，防止第二根手指导致坐标瞬移
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (e.target.closest('[data-swipe-ignore]')) return;
    // 放行 iOS/Android 屏幕左缘 24px 系统侧滑返回区
    if (axis === 'x' && e.clientX < 24) return;

    const livePos = readLiveTranslate(panel, axis);
    const rect = panel.getBoundingClientRect();
    panelSize = Math.max(1, axis === 'y' ? rect.height : rect.width);

    activePointerId = e.pointerId;
    tracking = false;
    startX = e.clientX;
    startY = e.clientY;
    startTime = performance.now();
    baseOffset = livePos;
    currentOffset = livePos;
    samples.length = 0;
    samples.push({ pos: livePos, t: startTime });
  };

  const onPointerMove = (e) => {
    if (e.pointerId !== activePointerId) return;

    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    // 10px 迟滞轴向判定，避免误劫持点击或正交方向滚动
    if (!tracking) {
      const primary = axis === 'y' ? dy : dx;
      const secondary = axis === 'y' ? dx : dy;
      if (Math.hypot(dx, dy) < 8) return;
      if (Math.abs(primary) <= Math.abs(secondary) * 1.15) {
        activePointerId = null;
        return;
      }

      // 滚动交接检查（Scroll-to-Dismiss Handoff）：
      // 若手势落在内部滚动区，且内容尚未滚到顶（scrollTop > 0），放手交回原生滚动
      if (axis === 'y' && scrollContainer && scrollContainer.contains(e.target)) {
        const draggingToDismiss = dy > 0;
        if (!draggingToDismiss || scrollContainer.scrollTop > 0) {
          activePointerId = null;
          return;
        }
      }

      tracking = true;
      try { panel.setPointerCapture(e.pointerId); } catch (_) {}
      panel.classList.add('is-dragging');
      if (backdrop) backdrop.classList.add('is-dragging');
      // 重置起点防止越过 8px 迟滞门槛瞬间产生跳动
      startX = e.clientX;
      startY = e.clientY;
      startTime = performance.now();
    }

    const delta = axis === 'y' ? e.clientY - startY : e.clientX - startX;
    const raw = baseOffset + delta;

    // 关闭方向 1:1 跟手；反方向越界（如把底部表单往上硬拽）施加 Apple 橡皮筋阻尼
    if (raw * sign < 0) {
      currentOffset = rubberband(raw, panelSize, 0.55);
    } else {
      currentOffset = raw;
    }

    const now = performance.now();
    samples.push({ pos: currentOffset, t: now });
    while (samples.length > 2 && now - samples[0].t > 100) samples.shift();

    scheduleFrame();
  };

  const finishDrag = (e) => {
    if (e.pointerId !== activePointerId) return;
    activePointerId = null;
    if (!tracking) return;
    tracking = false;

    const now = performance.now();
    const elapsedMs = Math.max(1, now - startTime);
    const totalSwipe = (currentOffset - baseOffset) * sign;
    const avgVelocityPxPerMs = totalSwipe / elapsedMs;

    // 计算尾段 100ms 瞬时脱手速度（px/s）
    const first = samples[0];
    const dtSec = Math.max(0.008, (now - first.t) / 1000);
    const instantVelPxPerSec = ((currentOffset - first.pos) * sign) / dtSec;

    // 动量投射 + 三重判定（距离 / 平均速 / 瞬时甩动 / 投射落点）
    const projectedDismissPos = currentOffset * sign + project(instantVelPxPerSec, 0.998);
    const shouldDismiss =
      currentOffset * sign >= panelSize * dismissRatio ||
      avgVelocityPxPerMs > velocityPxPerMs ||
      instantVelPxPerSec > flingPxPerSec ||
      (instantVelPxPerSec > 180 && projectedDismissPos > panelSize * 0.55);

    setOpen(!shouldDismiss);
  };

  // Escape 关闭 + Tab 键盘焦点陷阱
  const onKeyDown = (e) => {
    if (!isOpen) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      return;
    }
    if (e.key === 'Tab') {
      const nodes = [...panel.querySelectorAll(FOCUSABLE)];
      if (!nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  const onBackdropClick = () => setOpen(false);

  panel.addEventListener('pointerdown', onPointerDown);
  panel.addEventListener('pointermove', onPointerMove);
  panel.addEventListener('pointerup', finishDrag);
  panel.addEventListener('pointercancel', finishDrag);
  backdrop?.addEventListener('click', onBackdropClick);
  document.addEventListener('keydown', onKeyDown);

  return {
    open: (triggerEl) => setOpen(true, triggerEl),
    close: () => setOpen(false),
    isOpen: () => isOpen,
    destroy: () => {
      panel.removeEventListener('pointerdown', onPointerDown);
      panel.removeEventListener('pointermove', onPointerMove);
      panel.removeEventListener('pointerup', finishDrag);
      panel.removeEventListener('pointercancel', finishDrag);
      backdrop?.removeEventListener('click', onBackdropClick);
      document.removeEventListener('keydown', onKeyDown);
      clearInlineStyles();
      if (inertRoot) inertRoot.inert = false;
    },
  };
}
```

### 2.3 原生 `<dialog>` 与 `[popover]` 现代 CSS 过渡配方（`@starting-style` + `allow-discrete`）

无需任何 JS 挂载状态标志，直接借助浏览器顶层栈（Top Layer）+ 离散属性过渡实现零泄露弹窗与浮层（`Esc` 关闭、外部轻点消隐与无障碍均由浏览器原生提供）：

```css
/* 原生 <dialog>（居中原点豁免，配合 showModal()） */
dialog.app-modal {
  opacity: 0;
  transform-origin: center;
  transform: scale(0.96);
  transition:
    opacity 200ms var(--ease-out),
    transform 200ms var(--ease-out),
    display 200ms allow-discrete,
    overlay 200ms allow-discrete;
}

dialog.app-modal[open] {
  opacity: 1;
  transform: scale(1);
  transition-duration: 250ms; /* 入场 250ms，退场自动回落至 200ms（快 20%） */
}

@starting-style {
  dialog.app-modal[open] {
    opacity: 0;
    transform: scale(0.96);
  }
}

dialog.app-modal::backdrop {
  background: rgba(22, 21, 19, 0.45);
  opacity: 0;
  transition:
    opacity 200ms var(--ease-out),
    display 200ms allow-discrete,
    overlay 200ms allow-discrete;
}

dialog.app-modal[open]::backdrop {
  opacity: 1;
  transition-duration: 250ms;
}

@starting-style {
  dialog.app-modal[open]::backdrop {
    opacity: 0;
  }
}

/* 原生 [popover] 菜单/气泡（锚定触发器原点） */
[popover].app-popover {
  opacity: 0;
  transform-origin: var(--transform-origin, top left);
  transform: scale(0.95);
  transition:
    opacity 160ms var(--ease-out),
    transform 160ms var(--ease-out),
    display 160ms allow-discrete,
    overlay 160ms allow-discrete;
}

[popover].app-popover:popover-open {
  opacity: 1;
  transform: scale(1);
  transition-duration: 200ms;
}

@starting-style {
  [popover].app-popover:popover-open {
    opacity: 0;
    transform: scale(0.95);
  }
}

@media (prefers-reduced-motion: reduce) {
  dialog.app-modal,
  dialog.app-modal[open],
  [popover].app-popover,
  [popover].app-popover:popover-open {
    transform: none;
    transition-duration: 150ms;
  }
}
```

---

## 3. WCAG 2.5.5 / Apple HIG / Android 触控目标几何规范

### 3.1 跨平台触控热区与间距基准表

| 规范标准 / 平台 | 最小触控热区 | 目标间安全净距 | 适用范围与说明 |
| --- | --- | --- | --- |
| **Apple HIG / WCAG 2.5.5 (AAA) / Web 触控端** | **`44 × 44px`（`44 × 44pt`）** | **`≥ 8px`** | 所有手机、平板及 `@media (pointer: coarse)` 交互控件的黄金标准 |
| **Android Material Design** | **`48 × 48dp`** | **`≥ 8dp`** | 原生 Android / RN Android 控件底线（通过 `hitSlop` 补齐） |
| **WCAG 2.5.8 (AA 最低合规线)** | `24 × 24px`（或外接 `24px` 间距圆互不重叠） | 相邻中心距满足 `≥ 24px` | 仅作绝对合规底线，高工艺移动端一律执行 **`44×44px + ≥8px` 间距** |
| **桌面精确指针端（Apple HIG macOS / Web）** | `28 × 28px`（极紧凑场景底线 `20 × 20px`） | `≥ 4–8px` | `@media (pointer: fine)` 工具栏按钮、关闭叉、列表行操作 |

### 3.2 不破坏视觉密度的不可见 `::after` 扩展热区配方

紧凑工具栏图标（视觉 `20×20px` 或 `28×28px`）切勿靠粗暴撑大按钮可见边框来凑 44px，而应保留克制视觉尺寸、用透明伪元素扩展真实点击热区：

```css
.icon-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  touch-action: manipulation;
}

/* 仅在触控粗糙指针端无感扩展至 44×44px，绝不破坏桌面端紧密排布 */
@media (pointer: coarse) {
  .icon-btn::after {
    content: "";
    position: absolute;
    /* 居中向外各扩 6px → 32 + 12 = 44px；若视觉尺寸不定可直接写 min-width/min-height 方案 */
    inset: 50% auto auto 50%;
    transform: translate(-50%, -50%);
    min-width: 44px;
    min-height: 44px;
    width: 100%;
    height: 100%;
  }

  /* 保证相邻紧凑按钮外边缘间距 ≥ 8px，防止相邻 ::after 热区重叠抢点 */
  .icon-toolbar {
    gap: max(8px, var(--toolbar-gap, 8px));
  }
}
```

### 3.3 单手拇指热区几何（Thumb-Zone Ergonomics）

- **自然弧区（屏幕底部 35% 区域）**：承载最高频操作——底部 Tab 栏、主 CTA、阅读器工具栏、手势抽屉呼出与翻页；
- **伸展区（屏幕中部 40%）**：主内容滚动流、卡片点击、划词批注正文；
- **困难区（屏幕顶部左/右两角）**：仅放低频次级元操作（设置、返回、次要筛选），移动端严禁把高频主操作（如“提交/派发/切换核心面板”）藏在左上角。
- **单手输入连贯性**：当用户在底部弹窗编辑内容时，确认提交键应贴近软键盘上沿或表单右上/底栏拇指位，而非漂浮在难以触达的顶部。

---

## 4. `stringers` 移动端 8 大布局骨架与 Mobile Craft Floor 硬禁令

> 吸收自 `komako-workshop/stringers`（MIT，301 套 iOS 真机渲染风格与 Mobile Craft Floor 规范）。选型按**真实信息结构骨架**而非窄行业关键词匹配（例如极简睡眠或音乐 App 骨架同样能出色承接财务或习惯工具）。

### 4.1 移动端 8 大结构化布局骨架（8 Mobile Layout Skeletons）

| # | 骨架代号 | 结构特征 | 典型适用产品形态 | 关键工艺注意事项 |
| --- | --- | --- | --- | --- |
| 1 | **`hero-metric`** | 顶部核心大数字 / 仪表环 / KPI 主视觉 + 下方精简指标卡片 | 财务总览、健康步数、储蓄进度、写作字数看板 | 仅放真实数据指标；禁用虚假装饰环与无基准线的孤立 `+12%`；数字强制 `tabular-nums` |
| 2 | **`editorial-list`** | 舒朗阅读留白、笔记、期刊、信息流或高可扫读层级列表 | 小说阅读器、审稿台、笔记/日记、播客/专栏、待办清单 | 靠字体层级、微弱 1px 细线与色阶留白分层，拒绝“满屏统一图标+卡片盒” |
| 3 | **`visual-grid`** | 2–3 列图片 / 封面 / 专辑 / 灵感双列或瀑布网格 | 书架、作品集、电商画廊、设计素材库 | 显式 `aspect-ratio` 零 CLS；网格轨道 `minmax(0, 1fr)`；图上文字必加可读性渐变遮罩 |
| 4 | **`tactile-tool`** | 物理仪器感操控面、旋钮、刻度尺、大号高回弹键位 | 计算器、番茄钟、录音机、调音器、单位换算器 | 强调 `pointerdown` 即刻反馈、刻度微触觉（`selectionAsync`）与单手大热区 |
| 5 | **`atmosphere-media`** | 全出血主视觉封面 / 沉浸播放器 / 情绪氛围背景 | 音乐/播客播放器、冥想白噪音、天气、影视详情 | 仅在悬浮控制条使用 Liquid Glass `Clear`（亮底配 35% 暗遮罩），正文与内容层保持不透明 |
| 6 | **`timeline-tracker`** | 日历条、连续打卡链、时间轴日程、每日日志 | 习惯追踪、日历排程、生理/运动日志、创作连更记录 | 顶部周历横滑配原生 `scroll-snap`；时间节点清晰对齐，不堆砌过多状态徽章 |
| 7 | **`playful-guide`** | 友好向导、游戏化激励卡片、插画陪伴式引导 | 语言学习、新手引导、宠物/健康打卡、儿童与消费级应用 | 克制使用弹性过冲与庆祝反馈（仅限罕见里程碑），绝不牺牲表单与导航清晰度 |
| 8 | **`data-console`** | 高密度多维仪表盘、行情明细、专业监控终端 | 量化/金融行情、服务器监控、开发者/作者数据后台 | 固定 `rem` 字号阶梯（禁 `clamp()` 撑爆窄列）、1 张主图 + 排序明细表、严格 1 个强调色系列 |

### 4.2 Mobile Craft Floor（移动端不可妥协的工艺底线）

> **优先级铁律**：用户显式需求与项目锁定的 `DESIGN.md` 优先于默认建议——**唯独标为「Hard Ban（硬禁令）」的 4 项永不可豁免**；模型的偷懒惯性绝不能覆盖本底线。

#### 五项机械级验收核查（Verify）
1. **产品结构优先于皮囊（Product over skin）**：布局严格忠实于产品真实信息架构（列表可快速扫读、表单清晰、仪表盘易读），绝不删减真实功能或伪造假指标凑满画面。
2. **集中化 Token 纪律（Token discipline）**：所有颜色、表面层级、圆角与字号必须出自基于 `DESIGN.md` 的单一中心主题文件，绝不散落硬编码色值；支持明暗双色时保证完整连贯。
3. **移动边界完整（Mobile boundaries）**：顶栏、底栏、底部 CTA 完整避让安全区（`env(safe-area-inset-*)` / `.safeAreaInset` / `useSafeAreaInsets`）与软键盘；滚动内容绝不被吸底栏遮死；触控目标 `≥ 44×44pt`（iOS）/ `≥ 48×48dp`（Android）；文字绝不裁切、重叠或断词错乱。
4. **对比度与矢量图标一致性（Contrast & crisp icons）**：正文与次级文字对比度 `≥ 4.5:1`，大字与有意义图标 `≥ 3:1`；全站锁定单一线性矢量图标族（SF Symbols / Lucide / 统一 `1.5px` 描边内联 SVG），**严禁用系统 Emoji 充当 UI 图标**。
5. **真实状态与文案克制（Real states & copy restraint）**：使用贴近真实的业务数据（拒绝 Lorem Ipsum 与假整百数）、无布局抖动的清晰按压态、干净的空态与加载态；副标题优先精炼为 1 行，砍掉冗长废话辅助页脚让排版呼吸。

#### 四项永不豁免的硬禁令（Hard Bans — Never Ship）
1. **严禁卡片套卡片（Nested cards inside cards）**；
2. **严禁在高饱和/亮色实底上放置小于 `17pt` 的白色文字**（极易击穿 WCAG 对比度并产生刺眼晕光）；
3. **严禁使用皇冠 👑 / 钻石 💎 / 闪星 ✨ 等陈词滥调装饰图标暗示 “Pro / Premium”**；
4. **严禁虚假紧迫倒计时、杜撰用户量/评分、或订阅付费墙隐藏真实价格**。

#### 七项懒惰 AI 模板默认值（Lazy Defaults — 无明确要求一律拒绝）
1. 泛滥的蓝→紫装饰渐变；
2. 给列表里的**每一行**都套一个彩色圆角方块图标底托；
3. 把整屏移动端界面堆满一模一样的“图标 + 标题 + 副标题”SaaS 卡片；
4. 用毫无信息量的装饰进度环、假迷你折线图或空洞的 “Hero Metric” 盒子替代真实内容；
5. 渐变色文字或纯粹为了装饰而涂在普通内容上的毛玻璃模糊；
6. 全站容器、胶囊、按钮千篇一律使用完全相同的圆角（无视同心圆角 `inner = outer - padding` 层次）；
7. 在每一个标题上面强行堆叠全大写眉标（Eyebrow / Kicker micro-label）。

> **指南针法则（Compass）**：Craft Floor 守住工程下限，`DESIGN.md` 掌管审美气质。一旦上述机械核查全部清零，**在“保守平庸”与“彻底贯彻所选 `DESIGN.md` 风格”之间犹豫时，坚决贯彻风格**。

---

## 5. CJK 中文移动端阅读与编辑人因工程

大多数以英文为核心的移动端 UI 套件在切入中文时直接崩坏（英文断词、过密行距、斜体畸变、拼音输入法误提交、纯黑/纯白 OLED 眩光）。本节提供中文移动端阅读器、创作台与内容型 App 的完整生产标准。

### 5.1 窄屏中文阅读节律与排版参数（18 字窄列法则）

中文汉字占满约 90% 的全角方格（em-square）且无词间空格、无升降部（ascender/descender）。在 **`375–390px` 典型手机视口**下：
- **窄列每行字数黄金区间**：正文 `17–18px` 配左右各 `18–20px` 呼吸边距，实际内容列宽 `335–354px`，单行稳定落在 **`18–21` 个全角汉字**（桌面端长文阅读为 `32–42` 字 / `680–740px`），既避免频繁换行打断语流，又保证单手扫视零眼球疲劳。
- **行高与段距**：移动 UI 正文 `line-height: 1.55–1.7`；**中文长文阅读/小说审校必须放宽至 `1.75–1.9`（沉浸长篇可达 `1.95`）**，段落间距 `0.85em–1.1em`，首行缩进（出版/小说场景）`text-indent: 2em`。
- **完整中文移动端排版基线 CSS**（部分参考 *unslop* `cjk.md` by Damir Sokolovsky, CC BY 4.0）：
```html
<html lang="zh-Hans"> <!-- 必须显式标注 zh-Hans / zh-Hant / ja / ko，决定汉字字形变体与避头尾规则 -->
```
```css
:root {
  /* 拉丁字体前置，确保阿拉伯数字与英文术语继承更优字偶距与等宽数字，避免落入全角西文 */
  --font-ui: "Inter", "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei UI", system-ui, sans-serif;
  --font-prose: "Songti SC", "Noto Serif SC", "Source Han Serif SC", "STSong", Georgia, serif;
  --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Consolas, monospace;
}

.cjk-mobile-prose {
  font-family: var(--font-prose);
  font-size: clamp(17px, 4.4vw, 18.5px);
  font-weight: 400;              /* Windows ClearType 最低字重地板 400，严禁用 300 细体 */
  line-height: 1.85;             /* 中文移动长文黄金区间 1.75–1.9（小说精读可至 1.95） */
  letter-spacing: 0.01em;        /* 移动小屏正文保持 0–0.02em，绝不施加负字距 */
  padding-inline: max(18px, env(safe-area-inset-left, 0px));
  line-break: strict;            /* 严格中文避头尾规则，禁止句号/右引号掉到行首 */
  overflow-wrap: anywhere;       /* 防止长 URL / 英文串撑破窄屏横向溢出 */
  hanging-punctuation: allow-end;/* 标点悬挂优化右边缘齐整度 */
  text-spacing-trim: space-all;  /* 现代引擎自动挤压连续全角标点如 “」。 之间的双倍空洞 */
  text-autospace: normal;        /* 中英/中数混排边界自动呼吸留白 */
  font-feature-settings: "palt" 1;
}

.cjk-mobile-heading {
  font-weight: 600;              /* 中文黑体标题 600–700 属正常层级（宋体大标题可用 400–600 轻盈落纸） */
  line-height: 1.35;
  letter-spacing: -0.01em;       /* 中文标题负字距封顶 -0.015em ~ -0.02em */
  text-wrap: balance;            /* 防止标题尾行孤零零落单一个汉字 */
}

/* 铁律：严禁对中文使用斜体（浏览器强制伪倾斜会破坏汉字重心结构），改用字重或墨色强调 */
[lang^="zh"] em,
[lang^="zh"] i {
  font-style: normal;
  font-weight: 600;
}

/* 简体中文统一全角弯引号（，。“”‘’），繁体/日文统一角括号（、。「」），单屏严禁混用 */
/* 动态字数/章节号/时间戳强制等宽数字 */
.cjk-metric {
  font-variant-numeric: tabular-nums;
}
```

### 5.2 安全拇指区底部导航栏（≤ 5 Tab Bottom Bar + Liquid Glass 两层纪律）

- **数量上限（Cowan 工作记忆法则）**：底栏严格 **`≤ 5` 个 Tab**（理想 3–5 个）；**Tab 仅用于视图导航，绝不混放一次性动作按钮**（动作放悬浮工具栏或主 CTA），且 Tab 切换永远 **`0ms` 瞬切**（无左右滑屏）。
- **几何与安全区**：内容高度 `56–60px` + `padding-bottom: env(safe-area-inset-bottom, 0px)`；每个 Tab 项最小 `44×44px` 热区；主滚动区末尾加 `padding-bottom: calc(76px + env(safe-area-inset-bottom, 0px))` 保证最后一段正文永不被底栏遮死。
- **Liquid Glass 两层纪律（Apple 2025/2026 HIG）**：
  - 仅**功能悬浮层**（顶部粘性栏、划词批注条、底部导航栏）允许毛玻璃；**内容层（正文纸面、章节卡片、列表行）绝对禁止毛玻璃**。
  - `Regular`（`blur(20–24px) saturate(1.4)` + `75–82%` 半透底 + `1px` 顶高光线）用于文字工具栏；`Clear`（`blur(12px)` + `35%` 暗遮罩）仅用于摄影/视频全出血底图之上。
  - **强制降级**：必须配套 `@media (prefers-reduced-transparency: reduce)` 与 `@media (prefers-contrast: more)` 切回纯不透明实底。

```css
.mobile-bottom-bar {
  position: fixed;
  inset-inline: 0;
  bottom: 0;
  z-index: 500;
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  min-height: 56px;
  padding: 6px 8px calc(6px + env(safe-area-inset-bottom, 0px));
  background: color-mix(in srgb, var(--bg-surface, #ffffff) 82%, transparent);
  backdrop-filter: blur(20px) saturate(1.4);
  -webkit-backdrop-filter: blur(20px) saturate(1.4);
  border-top: 1px solid var(--border-hairline, rgba(0, 0, 0, 0.08));
}

.mobile-bottom-bar__tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-height: 44px;
  font-size: 11px;
  font-weight: 500;
  touch-action: manipulation;
  user-select: none;
  -webkit-user-select: none;
  transition: transform 120ms cubic-bezier(0.23, 1, 0.32, 1), color 150ms ease;
}
.mobile-bottom-bar__tab:active {
  transform: scale(0.95);
}

@media (prefers-reduced-transparency: reduce), (prefers-contrast: more) {
  .mobile-bottom-bar {
    background: var(--bg-surface, #ffffff);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }
}
```

### 5.3 中文 IME 软键盘开合稳定性与防误提交协议

中文拼音/五笔/手写输入法在移动端有两个经典深坑，必须同时解决：

1. **拼音候选词回车防误提交（Safari/WebKit `keyCode === 229` 铁律）**：
   在 iOS/macOS Safari 中，按回车确认拼音候选词时 `keydown` 可能在 `compositionend` **之后**才触发，仅判断 `e.isComposing` 仍会漏网！所有 `Enter` / `Ctrl+Enter` / `Cmd+Enter` 快捷提交必须按以下写法：
   ```js
   composerEl.addEventListener('keydown', (e) => {
     // 1. 严防中文/日文/韩文 IME 选词回车误提交（必须同时检查 isComposing 与 keyCode === 229）
     if (e.isComposing || e.keyCode === 229) return;
     if (e.repeat) return;

     // 2. 桌面 Enter 提交 + Shift+Enter 换行（移动端额外务必提供显式“发送/提交”按钮，
     //    因为部分移动输入法上报 e.key 为 'Unidentified' 或 'Process'）
     if (e.key === 'Enter' && !e.shiftKey) {
       e.preventDefault();
       submitMessage();
     }
   });
   ```
   - 切勿在 `compositionend` 内自动提交表单；
   - 移动端编辑器/批注框永远保留清晰可见的**显式主提交按钮**（≥ 44×44px），不把回车作为唯一提交入口。

2. **拼音候选条（`+40–48px`）引发的视口高度突变防护**：
   - 中文输入法比纯英文键盘多出一行 `40–48px` 候选词条，且在打字与清屏之间高度会动态增减；
   - Android 端靠 `interactive-widget=resizes-content` + `height: 100dvh` 实时重算高度；iOS 端靠 §1.3B 的 `visualViewport` 监听将 `--vv-keyboard-inset` 写入底部输入栏 `translate3d`；
   - 键盘展开期避免把顶栏设成依赖 `position: fixed` 的浮动覆盖层（iOS 视口平移会把它推出视野），优先采用 Flex 纵向壳体（`height: var(--vv-height, 100dvh)`，顶栏 `flex: 0 0 auto` + 中间滚动区 `flex: 1 1 auto; min-height: 0; overflow-y: auto` + 底部输入栏 `flex: 0 0 auto`），键盘开关瞬间全页稳如磐石、零弹跳。

### 5.4 深色 OLED 屏 vs 暖墨抗眩光阅读纸面设计

汉字笔画密度远高于拉丁字母，在手机高亮 OLED 屏幕上：**纯白 `#FFFFFF` 底 + 纯黑 `#000000` 字**会造成强烈眩光疲劳；反过来，**纯黑 `#000000` 底 + 纯白 `#FFFFFF` 字**在 OLED 上会产生严重光晕扩散（Halation / Bloom）以及滚动拖影（OLED Black Smearing），同时冷蓝灰暗底（如 `#131519`）与中文文学阅读的纸墨氛围格格不入。

**经 WCAG 2.1 数学核验的三态抗眩光中文纸墨表面体系**：

| 主题模式 | 画布底色（Canvas） | 纸面/卡片（Surface） | 主墨色（Primary Ink） | 次级/弱墨色（Muted Ink，全通 AA ≥ 4.5:1） | 工程与光学渲染注记 |
| --- | --- | --- | --- | --- | --- |
| **暖宣纸（Light · 日间首选）** | `#F8F5EE` | `#FFFFFF`（或纸面 `#FAF8F3`） | `#1F1D19`（松烟墨，非 `#000`） | `#686055`（与画布对比 `5.68:1`） | 低蓝光纸感，久读不刺眼；保留纸张呼吸感，禁用重阴影 |
| **护眼羊皮纸（Sepia · 久读）** | `#EFE5CE` | `#F7F0DF` | `#2B2217`（暖褐墨） | `#63533F`（对比 `5.91:1`） | 适合夜间暖光灯下长时间中文小说/长文审校 |
| **暖松烟炭黑（Dark · 夜间首选）** | `#161513`（暖炭，非 `#000` / 非冷蓝 `#131519`） | `#1E1C19`（抬升阶 `#26231F` + `#302C27` 1px 细线） | `#EDE8DF`（暖象牙白，非刺眼 `#FFF`） | `#958E83`（与表面对比 `5.24:1`；正文主字 `14.95:1` AAA） | 彻底消除 OLED 滚动黑抹拖影与汉字光晕，且保持极低 OLED 功耗；**正文主墨仍可追求 `≥ 7:1` 易读区** |

**暗色高分屏字体防发粗补丁（关键）**：
```css
/* Retina / OLED 暗色模式下，白字黑底因光晕效应视觉上比黑字白底粗半档，
   开启灰度抗锯齿可防止中文黑体/宋体笔画粘连发糊；浅色低 DPI Windows 屏切忌滥用 */
[data-theme="dark"] {
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
```
> **OLED 极省电真黑模式（True-Black OLED Opt-in）边界**：仅当用户明确开启“纯黑省电模式”时才提供 `#000000` 画布选项；且即便在纯黑画布下，主正文墨色仍锁定柔白 `#D8D4CC`（而非 `#FFFFFF`），卡片抬升改用 `#121110` + `1px solid rgba(255, 255, 255, 0.08)` 细线分层，绝不出现刺眼高亮白边。
