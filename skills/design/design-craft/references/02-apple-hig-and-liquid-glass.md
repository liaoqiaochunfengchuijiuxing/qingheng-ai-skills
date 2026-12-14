# 02 · Apple HIG、流体界面、Liquid Glass 双层架构与 Modern Swift 6.2–6.4

> **适用范围**：将 Apple WWDC 流体交互哲学、123 页官方 Human Interface Guidelines（含 2025/2026 Liquid Glass 双层规范与 2026 八大设计原则）、Alpha 混合 WCAG 对比度算法、跨平台 HIG 词汇映射与 Modern Swift 6.2–6.4 工程指南完整落地到 Web、桌面端（Tauri / Electron）、跨端（Flutter / React Native）与原生 Apple 平台。  
> **上游知识源与署名合规**：综合吸收自 `emilkowalski/skills`（`apple-design`、`write-swift`，MIT，`Copyright (c) 2026 Emil Kowalski`）与 `dickwu/apple-design-skill`（MIT，涵盖 123 页 Apple HIG 提取、`liquid-glass.md`、`tokens.md`、`cross-platform.md`、`code-audit.md`、`web-build.md` 与 `contrast.mjs`）。  
> **统一常数对齐**：本文与全技能基准保持严格一致——**静态 Liquid Glass 仅用于浮动功能层**（`backdrop-filter: blur(20–24px) saturate(1.4)`），必配 `prefers-reduced-transparency` 与 `prefers-contrast: more` 纯色降级；`prefers-reduced-motion: reduce` 必须移除空间位移同时**保留 `150–200ms` 透明度/色彩反馈**（严禁偷懒写全局 `0.01ms !important` 一刀切）；`ease-in` 永远禁止用于 UI；同心嵌套圆角 `inner = max(4px, outer - padding)`。

---

## 第一部分：Apple 流体界面工程学（WWDC 17 章节 Web 化全解）

本部分提炼自四场核心 WWDC 演讲——*Designing Fluid Interfaces*（WWDC 2018）、*The Details of UI Typography*（WWDC 2020）、*Designing Audio-Haptic Experiences* 与 *Principles of Great Design*（WWDC 2026），并完整转译为 Web 平台（CSS、Pointer Events、`requestAnimationFrame`、Motion 弹簧）。

- **总纲**：*「当界面顺应我们思考与移动的方式时，它不再像一台冰冷的电脑，而成为自我的自然延伸。」*界面之所以「流体（Fluid）」，是因为运动永远**从屏幕上此刻的实时呈现值出发、继承用户释放瞬间的速度、向前投射惯性落点，并且能在飞行途中的任意一毫秒被徒手抓住、反向重定向**。
- **设计服务的四大人类需求**：**安全感/可预测性（Safety / Predictability）**、**可理解性（Understanding）**、**成就感（Achievement）**、**愉悦感（Joy）**。

### §1 响应速度——消灭一切延迟（Response — Kill Latency）

延迟一旦出现，直接操控的幻觉会「断崖式崩塌」。
- **在 `pointerdown` / `:active` 上即时反馈，绝不等 `click` 松手**：按下瞬间视觉即响应；等抬手才反馈的按钮手感像死图。
- **审计并砍掉输入链路上的每一毫秒浪费**：清理无谓防抖、人为定时器、过渡等待与 ~300ms 点击延迟。
- **交互进行中持续 1:1 反馈**：拖拽、滑块、抽屉必须在滑动全程紧跟手指实时渲染，绝不只在手势结束时才播动画。

```css
/* 按下即刻响应，绝不等待松手 */
.button:active {
  transform: scale(0.97);
  transition: transform 100ms var(--ease-out);
}
```

### §2 直接操控——1:1 贴手追踪（Direct Manipulation）

> *「触摸与内容必须同步移动。」*

拖拽元素时必须牢牢黏在手指下，并且**严格尊重用户最初抓住的位置偏移（`grabOffset`）**——抓下去瞬间把元素跳对齐到中心点会立刻击穿物理真实感。
- 使用 Pointer Events 并调用 `setPointerCapture(e.pointerId)`，确保指针滑出元素边界后追踪不断裂。
- 维护最近数帧 `pointermove` 的「位置 + 时间戳」短历史，供松手瞬间计算真实速度。

```js
el.addEventListener('pointerdown', (e) => {
  el.setPointerCapture(e.pointerId);
  // 尊重抓取点偏移，绝不跳至元素中心
  const grabOffset = e.clientY - el.getBoundingClientRect().top;
  // 同时维护短窗口 { pos, time } 速度历史供松手交接
});
```

### §3 可中断性——第一核心原则（Interruptibility）

> *「思考与手势是并行发生的。」*

任何动画都必须能在飞行途中随时被打断并重定向。用户如果在弹窗关闭到一半时一把抓回它，弹窗必须顺手跟回，绝不允许「先强行播完关闭，再重新打开」。
- **绝不在过渡期间锁死用户输入**（禁 `isAnimating` 拦截锁、禁禁用按钮）。
- **永远从实时呈现值（Presentation Value）起跳，绝不从逻辑目标值起跳**：中断时读取元素屏幕当前的实时 `transform`，从此处续接新动画；从逻辑值起跳必现视觉瞬移。
- **手势驱动 UI 避免使用 CSS `transition` 与 `@keyframes`**：它们无法在飞行中途顺手抓停并平滑接管速度；弹簧天然从当前位置和速度出发。
- **手势反转时混合速度，拒绝「撞砖墙」断层**：反转方向时硬替换动画会产生生硬的速度不连续；必须选用支持重定目标时保留当前动量的弹簧库（iOS 原生 *Additive Animations* 的 Web 等价方案）。
- **将二维运动拆分为独立的 X 与 Y 弹簧**：当 X、Y 方向速度不同时，用单一 2D 距离弹簧会导致轨迹失步。

### §4 行为优于预设动画——弹簧系统（Behavior Over Animation）

> *「把动画当成你与物体之间的对话，而不是界面硬塞给你的剧本。」*

固定时长的补间动画无法响应中途变化的新输入；弹簧只需要换一个目标值，物理轨迹自然连续衔接。凡是用户能触摸拖拽的对象，优先用弹簧。

Apple 刻意用两个对设计师友好的语义参数取代了传统物理三元组（`mass / stiffness / damping`）：
- **Damping ratio（阻尼比）**：控制过冲。`1.0` = **临界阻尼（Critically damped）**，零回弹平滑落定；`< 1.0` = 欠阻尼，产生过冲回弹（数值越低越弹）。
- **Response（响应时间，单位秒）**：决定抵达目标的敏捷度。**它不是固定 `duration`**——弹簧没有写死的结束时间，自然收敛耗时由参数与初速度共同涌现。

**Apple 默认策略与实装参数表**：
- 日常 UI 一律从 **`dampingRatio: 1.0`、`response: 0.3–0.4`** 起步（优雅克制、绝不喧宾夺主）。
- 仅当**前置手势本身携带了物理动量**（快划、甩动、拖拽释放）时，才加入轻微过冲（`dampingRatio ≈ 0.8`）。凭空淡入的菜单瞎弹跳显廉价，亲手甩出去的卡片带一点回弹才合乎物理直觉。

| 交互场景（Apple 实装标杆） | Damping Ratio（阻尼比） | Response（秒） |
| --- | --- | --- |
| 移动 / 归位（如画中画 PiP） | `1.0`（无过冲） | `0.4` |
| 旋转切换（Rotation） | `0.8`（轻回弹） | `0.4` |
| 抽屉 / 底部表单（Drawer / Sheet） | `0.8`（随手势动量） | `0.3` |

**Web 平台 Motion（原 Framer Motion）精确映射**（注意：Motion 的物理属性 `damping` 是摩擦系数，**不是** Apple 的阻尼比！语义映射必须用 `bounce` + `duration`）：

```js
import { animate } from 'motion';

// 默认临界阻尼弹簧（零过冲，对应 Apple dampingRatio: 1.0, response: 0.4）
animate(el, { y: 0 }, { type: 'spring', bounce: 0, duration: 0.4 });

// 携带手势动量的归位弹簧（仅在快划/拖拽释放后使用轻度回弹）
animate(el, { y: target }, { type: 'spring', bounce: 0.2, duration: 0.4 });
```

### §5 速度交接——拖拽与动画之间的无缝焊点（Velocity Handoff）

手指离开屏幕的瞬间，弹簧必须**以手指离屏时的精确瞬时速度接棒**，让直接操控与自动归位之间毫无停顿接缝。

对于要求归一化「相对初速度」的弹簧 API（如 `UISpringTimingParameters`），使用精确换算公式：

```text
relativeVelocity = gestureVelocity / (targetValue − currentValue)
```

> **算例**：元素当前位于 `y = 50`，目标位 `y = 150`（剩余距离 `100px`），手指释放速度 `50 px/s` → 归一化弹簧初速度 `= 50 / 100 = 0.5`。  
> **Web / RN 提示**：Motion 与 Reanimated 的 `velocity` 选项直接接收绝对 `px/s` 原始值，无需手动除以距离。

### §6 动量投射——朝手势「将要去的地方」落位（Momentum Projection）

> *「用很小的输入，换取很大的输出。」*

绝不要按「松手那一刻的位置」去吸附最近停靠点——那样轻轻一甩卡片只会无力地弹回原点。必须用释放速度**投射出自然滑行停驻点**（与原生 ScrollView 惯性减速同源），选择距投射点最近的吸附位，再把释放速度交给弹簧。

**Apple 官方指数衰减投射公式**（源自 *Designing Fluid Interfaces* 官方示例代码；**明确不是**高中物理匀减速公式 `v² / (2·decel)`！）：

```js
// decelerationRate ≈ 0.998 为标准滚动惯性；0.99 更干脆利落
function project(initialVelocity /* px/s */, decelerationRate = 0.998) {
  return ((initialVelocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

const projectedEndpoint = currentPosition + project(releaseVelocity);
const target = nearestSnapPoint(projectedEndpoint);      // 按投射终点决定落位
animateSpringTo(target, { velocity: releaseVelocity });  // 按 §5 无缝交接释放速度
```

### §7 空间一致性——对称路径与触发源锚定（Spatial Consistency）

> *「如果一个物体从某个方向退场，人们会本能预期它从原路返回。」*

- **进退同路径**：从右侧滑入的面板必须向右侧退回；「右进下出」会立刻破坏心智地图。
- **锚定触发源**：菜单、Popover、气泡必须将 `transform-origin` 锚定在触发按钮处生长（如 Base UI `var(--transform-origin)`）；**Modal 居中模态框豁免**，保持 `transform-origin: center`。

### §8 顺着手指方向预告意图（Hint in the Direction of the Gesture）

人脑会根据初段轨迹预测终态。中间过渡帧应当主动「指向」即将发生的结果（例如 iOS 控制中心模块按压时朝手指方向伸展放大），而不是机械线性插值。

### §9 橡皮筋软边界（Rubber-Banding）

触及边界时施加以平滑递增的阻尼阻力，绝不生硬卡死。硬撞停让用户误以为卡顿死机；橡皮筋阻力温柔传达「系统活着，只是到头了」。

**Apple 官方橡皮筋阻尼公式**：

```js
// 拖越边界越远，位移增量衰减越明显；默认阻尼系数 constant = 0.55
function rubberband(overshoot, dimension, constant = 0.55) {
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}
```

### §10 手势细节与迟滞手感清单（Gesture Design Details）

- **Tap（轻点）**：按下即高亮，抬手才提交；给目标留 `~10px` 迟滞/容错外延，允许手指按住拖离取消、再拖回恢复高亮。
- **Drag / Swipe（拖拽与滑动）**：在锁定滑动方向前要求 **`~10px` 迟滞阈值（Hysteresis）** 过滤抖动，过阈值后立即 1:1 贴手追踪。
- **并行手势识别**：从第一像素移动起同时监测所有合理手势，一旦意图明确立即取消落败手势；**严禁使用只在终态触发的 `swipeleft` 类离散识别器**（它会丢弃全程连续反馈）。
- **克制双击消歧延迟**：监听双击必然拖慢单击响应；非绝对必要不挂双击手势。

### §11 帧级丝滑与合成层纪律（Frame-Level Smoothness）

- 极高速位移时，极微弱的动态模糊或拉伸能增强速度可读性（遵循动态模糊 `≤ 8px` 软上限 / `< 20px` 硬上限）。
- 用 `requestAnimationFrame` 对齐屏幕刷新时钟（Apple `CADisplayLink` 的 Web 等价物）。
- 只动画合成层属性 `transform` 与 `opacity`；**仅在实际观测到起手 `1px` 抖动或掉帧后才施加 `will-change`**，动画结束即移除，切忌静止态全站常驻 `will-change`。

### §12 材质、景深与视觉对齐（Materials, Depth & Optical Craft）

- **浮动功能层半透明**：导航栏、工具栏、Sheet 悬浮于滚动内容之上，内容从下方自然透出，不再用死板实心色块切碎视口。
- **材质厚重度编码层级**：更深、更厚的材质分隔结构区（如侧边栏）；更轻亮的材质突出交互控件（按钮）；**绝不将浅色半透明层叠在另一层浅色半透明层之上**（可读性瞬间崩塌）。
- **大面配厚模糊与情境阴影**：面积越大的浮层模糊越厚、投影越沉；投影根据底层背景调整——压在密文/杂乱底图上略加重以保分离，压在素底上保持极轻。
- **聚焦用暗幕，并行用材质（Dim to focus, separate to keep flow）**：模态强聚焦任务配暗色遮罩（Scrim）并将背景微微后推缩小；并行非阻断浮层用半透明材质与轻错位分离，**不盖暗幕**，不打断心流。多层堆叠 Sheet 时逐层压暗并微缩父级图层。
- **活力（Vibrancy）可读性**：在模糊半透明底上不要放寡淡中灰字——提高对比度、字重略加一档、微增字距；彩色强调放在实底图层上，而非直接刷在半透明前景字上。
- **滚动边缘渐隐取代 `1px` 硬线**：在内容流滑入吸顶工具栏的交界处，用柔和模糊/渐变遮罩过渡（仅在真正发生重叠时生效）。
- **具象化出场（Materialize, don't just fade）**：玻璃/模糊表面进出场时同步联动模糊半径与轻微缩放，让其像真实材质凝结出现而非平庸透明度淡入。
- **视觉光学对齐与连续超椭圆（Optical Alignment & Continuous Squircle Curvature）**：
  - 三角播放键、非对称图标与带上下伸部的标题须按**视觉重心**微调偏移（通常右移 `1–2px`），绝不能只满足数学包围盒居中。
  - Apple 圆角采用曲率连续的 **Squircle（超椭圆 / `corner-shape: squircle` 或平滑 SVG/Mask 近似）**，消除标准圆弧与直线交界处的生硬曲率突变；嵌套形状严格遵循同心圆角公式 `inner = max(4px, outer - padding)`。

```css
/* Apple 浮动半透明工具栏 Web 近似（须配 §14 与第二部分无障碍实底降级！） */
.toolbar {
  background: rgba(255, 255, 255, 0.6);
  -webkit-backdrop-filter: blur(20px) saturate(140%);
  backdrop-filter: blur(20px) saturate(140%);
  border-top: 1px solid rgba(255, 255, 255, 0.4); /* 顶部高光模拟材质受光边缘 */
}
```

### §13 多模态反馈——动效、声音与触觉三法则（Audio-Haptic Experiences）

1. **因果性（Causality）**：必须一眼/一耳明确是什么触发了反馈；精确绑定到因果节点（开关拨动到位、吸附落位），且质感与物理动作匹配。
2. **同帧和谐（Harmony）**：视觉、音效、触觉（Vibration / Haptics API）必须在**同一帧**爆发；只要出现几十毫秒错位，真实感瞬间瓦解。
3. **效用克制（Utility）**：只在高价值节点投入（成功、报错、提交、吸附到位）；滥用音效与震动只会逼用户全部关掉。

### §14 减弱动态、无障碍与前庭安全（Reduced Motion & Vestibular Safety）

减弱动态绝不意味着「删除所有状态反馈」，而是切换到温和的**非前庭刺激等价反馈**。必须独立响应三大无障碍媒体查询：

```css
/* 1. 减弱动态：去掉位移/缩放/弹簧/视差，保留 150–200ms 透明度与色彩反馈（禁用 0.01ms 一刀切！） */
@media (prefers-reduced-motion: reduce) {
  .sheet,
  .popover {
    transition: opacity 200ms ease, background-color 150ms ease, color 150ms ease;
    transform: none !important;
  }
}

/* 2. 降低透明度：切换为实底/磨砂底并彻底移除 backdrop-filter */
@media (prefers-reduced-transparency: reduce) {
  .toolbar,
  .glass {
    background: var(--bg-elevated, #f2f2f7);
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
}

/* 3. 增强对比度：实底 + 清晰高对比边界与加深次要文字 */
@media (prefers-contrast: more) {
  .toolbar,
  .glass {
    background: var(--bg-cell, #ffffff);
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
    border-color: var(--label, #000000);
  }
}
```

**前庭晕动安全硬禁令**：
- 严禁全视口大幅移动的背景画面。
- **严禁接近 `0.2 Hz`（约每 5 秒一个完整周期）的缓慢循环晃动/振荡**——该频段最易诱发前庭眩晕。
- 亮色与暗色主题切换应柔和过渡，避免刺眼瞬闪跳变。
- 大面积物体移动过程中适当降低不透明度；大表面做跨屏大幅重排时先淡出、到位后再淡入。

### §15 UI 排版光学细节（WWDC 2020 Typography）

- **字号专属字距（绝不全局一刀切）**：展示大标题用负字距（拉丁 `-0.02em` / CJK 混排 `-0.015em`），正文保持 `0`，极小字号略加正字距（`+0.01em` ~ `+0.02em`）防粘连。
- **行高与字号成反比**：大展示标题紧行高（`1.05`），正文舒适行高（拉丁 `1.5`，CJK UI `1.55–1.7`，长文 `1.85–1.95`）；上下伸部长的文字放宽，高密 UI 略收紧。
- **「字重 + 字号 + 行高」成套建层级**：善用字重拉开层次，既增分量又不占额外空间。
- **Dynamic Type 自适应**：间距与字阶使用 `rem`/`em` 随用户系统字号等比伸缩，放大到最大辅助字号也不裁切重叠。
- **默认信任系统字体栈**：`system-ui` 已内置精密光学字切、字距表与屏幕渲染微调，配合 `font-optical-sizing: auto;`；只在有明确品牌/编辑理由时替换自定义字体。

```css
:root {
  font: 100%/1.5 system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
}
.display {
  font-size: clamp(2rem, 5vw, 4rem);
  line-height: 1.05;
  letter-spacing: -0.02em;
  font-optical-sizing: auto;
}
```

### §16 2026 八大设计原则与四大战术铁律（WWDC 2026）

1. **Purpose（立意）**：有意识地取舍，决定「不做什么」。每个功能都在透支用户的时间、注意力与信任。
2. **Agency（自主权）**：把掌控权留给人——提供选择而非强迫单一路径；用顺手的 **Undo（撤销）** 兜底手滑，只在真正不可逆的破坏性操作才弹确认框（滥用弹窗只会把用户训练成盲点确认）。
3. **Responsibility（责任感）**：隐私权限只在真正需要的当下透明申请；**AI 安全护栏**必须主动预判伤害（典型案例：含过敏原识别的菜谱 AI 绝不能推荐致敏食材）——增加预览、二次确认、免责提示，风险大于收益的功能果断砍掉。
4. **Familiarity（熟悉感）**：隐喻不流于死板也不至于晦涩（垃圾桶=删除），尊重其物理规律；位置与行为全局一致（macOS 关闭永远在左上）；打破惯例前必须先证明新方案更好并通过真实测试。
5. **Flexibility（灵活性）**：顺应设备（iPhone 单手快触 vs 桌面深度精准指针）、场景与无障碍能力差异；无单一通解时允许用户自定义排布与显隐。
6. **Simplicity ≠ Minimalism（简洁不是极简主义）**：把所有功能藏进汉堡菜单看起来很空，但并不简洁；删去多余、直奔核心、用清晰层级让重点一目了然；有时**增加**关键上下文反而更简洁（如视频进度条显示剩余时长）；高频路径放明面，高阶选项放深一层。
7. **Craft（极致工艺）**：每一个间距、时长、对齐、亮暗适配都经得起追问；滚动卡顿、图标偏 1px、横竖屏崩版都会瞬间毁掉信任；工艺需随硬件与功能持续演进。
8. **Delight（愉悦感）**：是前七条全部做对后**自然涌现的结果**，绝不是事后乱撒的五彩纸屑；先定准情绪基调（平静/自信/振奋），再让每个微决策同频共振。

**四大战术铁律**：
- **四类反馈各司其职**：状态（Status）、完成（Completion）、警告（Warning）、行内报错（Inline error，不在提交后才秋后算账）。
- **寻路四问（Wayfinding）**：任意页面必须清晰回答——我在哪？我能去哪？那里有什么？我怎么退出来？（绝不困住用户）。
- **邻近与自然映射**：控件紧贴它影响的对象，排布镜像其变化方向；若必须靠长标签解释控件干什么，说明空间映射太弱。
- **具象标签胜过万能空词**：按真实内容命名导航（`"Progress"` / `"Library"`），淘汰空洞的 `"Home"`。

### §17 交互优先流程与 13 行流体工程速查表

**Process 铁律**：① 一个可交互原型胜过一百万张静态设计稿；② 交互动效与视觉同步设计，绝不「画完像素再补动画」；③ 真人真境测试 + 慢放逐帧复查。

| 工程需求 | 规范技法 | 精确数值 / 公式 |
| --- | --- | --- |
| 默认 UI 弹簧 | 临界阻尼，无过冲 | `dampingRatio: 1.0`, `response: 0.3–0.4`（Motion `bounce: 0, duration: 0.4`） |
| 动量 / 快划归位弹簧 | 轻欠阻尼，微回弹 | `dampingRatio ≈ 0.8`, `response: 0.3–0.4`（Motion `bounce: 0.2, duration: 0.4`） |
| 手势 → 弹簧速度交接 | 传入释放速度 | 归一化 API：`gestureVelocity / (target − current)`；Motion 直接传 `px/s` |
| 快划惯性落点预测 | Apple 指数衰减投射 | `current + (v / 1000) * d / (1 - d)`，`d ≈ 0.998`（利落 `0.99`） |
| 无缝中途打断 | 从实时呈现值起跳 | 读取屏幕当前 live `transform` |
| 避免反转「撞砖墙」 | 重定向时混合保留动量 | 支持速度连续的弹簧库（Additive 等价） |
| 判定回弹或提交 | 吸附距投射终点最近档位 | 松手瞬间基于 `projectedEndpoint` 裁决 |
| 1:1 跟手拖拽 | Pointer Events + 捕获 | 保留 `grabOffset` + 短窗口速度历史 |
| 按压反馈 | `pointerdown` 即刻连续响应 | `:active scale(0.97)`, `100ms var(--ease-out)` |
| 越界软边界 | 橡皮筋递增阻力 | `(overshoot * dim * 0.55) / (dim + 0.55 * |overshoot|)` |
| 半透明浮动外壳 | `backdrop-filter` 功能层 | 仅限 Functional Layer，内容从下方透出 |
| 光学字距 | 随字号动态变化 | 大展示 `-0.02em`（CJK `-0.015em`），正文 `0`，小字微正 |
| 减弱动态降级 | 非前庭交叉淡变 | `prefers-reduced-motion`: 移走位移，保留 `150–200ms` 透明度/色彩反馈 |

---

## 第二部分：Apple HIG 123 页规范精粹与 Liquid Glass 2025/2026 双层体系

> 提炼自 `dickwu/apple-design-skill`（MIT，完整覆盖 123 页官方 HIG 规范、`liquid-glass.md`、`tokens.md`、`cross-platform.md`、`code-audit.md` 与 `contrast.mjs`）。

### 2.1 渐进式上下文加载与四类溯源纪律（Source-Class Provenance）

审查或构建 Apple 风格界面时，遵循「**先读再引、按需加载、数值必标出处**」铁律：
- **加载上限**：每次审查仅载入 5–6 份基础规范（Accessibility / Layout / Typography / Color / 平台总则 + 非原生栈加 Cross-Platform）+ 3–6 份当前屏幕实际出现的组件规范（总计 8–12 份，绝不一把塞全库）。
- **精准引用**：引用格式 `page.md › Heading`（如 `tab-bars.md › Best practices`），直引原文严格 `< 15` 词，其余转述；凡无官方条文依据的主观建议必须坦白标注为设计判断。
- **四类数值溯源标记（严禁把估算当官方标准！）**：

| 溯源类别（Source Class） | 含义 | 工程执行纪律 |
| --- | --- | --- |
| **`Apple text`** | Apple HIG 文本明文规定的标准值 | 当作硬规范执行，并标注出处页与小节 |
| **`Computed`** | 按标准公式对实际色值计算得出（如 Alpha 混合 WCAG 对比度） | **只要改了任何一个色值，必须重新算一遍** |
| **`Skill suggestion`** | Apple 未公布官方具体数字，由工程实践选定的合理建议值（如 4/8/12/16/20/24/32px 间距阶梯、900px 侧栏断点） | 使用时显式标注为建议值，不可伪称 Apple 官方值 |
| **`Not verifiable here`** | Apple 仅以设计资源图片形式发布、未在文本公布的具体值（如官方 System Colors 原生色号） | 交付原生 App 前请以 Xcode / Apple Design Resources 为准 |

### 2.2 八大原则初筛与五镜头优先级审计框架（5-Lens Audit）

#### A. 第一道过滤：2026 八大原则审查表

| 原则 | Apple 原话 | 审查发问 |
| --- | --- | --- |
| **Purpose** | Make something meaningful | 这块屏幕的核心使命是什么？当前设计真的服务它吗？ |
| **Agency** | Let people do things their own way | 用户能否自由探索、跳过，并轻松从失误中撤回？ |
| **Responsibility** | Act in people's best interest | 权限索取、数据流向与 AI 意图是否完全透明安全？ |
| **Familiarity** | Build on what people know | 交互模式是否顺应目标平台惯例且内部一致？ |
| **Flexibility** | Adapt to diverse contexts and needs | 不同屏宽、输入方式、系统字号与残障场景下都站得住吗？ |
| **Simplicity** | Be clear and direct | 屏幕上的每一个元素都配得上它占的像素吗？ |
| **Craft** | Care about every detail | 间距、对齐、文案、亮暗适配与动效是否打磨到收口？ |
| **Delight** | Make it human | 情绪质感对路吗？（牢记 Apple 警告：**绝不把装饰当愉悦**） |

> 若现代条文出现冲突或感觉不对劲却说不清原因，可回溯 Apple 1987 经典十原则（隐喻、直接操控、一致性、用户控制、反馈、宽容、感知稳定、审美完整、无模式性）辅助定性，但以最新 HIG 为最高裁决。

#### B. 五镜头严格优先级审计框架（按顺序逐层扫描）

| 镜头 | 典型严重度 | 核心必查红线与精确标准 |
| --- | --- | --- |
| **Lens 1 · Accessibility（无障碍）** | **`Critical`** | - **字号**：移动默认 `17pt` / 最小 `11pt`；桌面默认 `13pt` / 最小 `10pt`；小字禁用 `Ultralight / Thin / Light`。<br>- **对比度**：Apple 底线 `≤17pt` 需 `4.5:1`、`≥18pt` 或粗体 `3:1`；**本技能强制更严的全局文字 `≥4.5:1`**，暗色小字争取 `7:1`；必须用真实色值计算，绝不肉眼估 JPEG。<br>- **触控热区**：iOS/iPadOS 默认 `44×44pt`（最小 `28×28pt`）；macOS 默认 `28×28pt`（最小 `20×20pt`）；visionOS `60×60pt`（最小 `28pt`）；tvOS `66×66pt`；watchOS `44×44pt`；热区间距同等重要。<br>- **多通道表达**：绝不单靠颜色传达状态；纯图标必配读屏文本；桌面全程键盘可达；三项无障碍查询（减弱动态/降低透明/增强对比）全部有解。 |
| **Lens 2 · Platform Conventions（平台惯例）** | **`High`** | - **移动端**：顶级导航用 Tab Bar（平板转 Sidebar），**Tab 只导航不执行动作**，不隐藏/禁用 Tab，避免塞进 `More`；当前页操作放 Toolbar（主操作用 Prominent，彩底保持单色工具栏）；重要搜索给主位；Sheet 一次只开一个、带 Grabber 握柄与下滑关闭、提供中档 Detent；尊重安全区与单手拇指区；支持右滑返回与列表滑动操作；适配 iPhone Duo 侧边栏。<br>- **桌面端**：所有命令（含工具栏项）必能从菜单栏找到；尊重标准快捷键；窗口自由缩放、不用底部栏藏关键信息；侧边栏 `≤ 2` 级且可折叠、底部不放核心操作；设置归于应用菜单；所有交互态有指针 hover 与舒适热区。<br>- **双端共通**：同时做好亮/暗模式（遵循系统外观而非强加 App 内外观开关）、语义色、**Liquid Glass 严禁侵入内容层**。 |
| **Lens 3 · Visual Design & Craft（视觉与工艺）** | **`High / Medium`** | - 一色一义；字阶清晰且扛得住最大辅助字号；用对齐/分组/缩进和渐进披露代替死塞密度；图标同源且笔画匹配相邻文字。<br>- **三大 AI 模板反诊断**：点名排查 ① 毫无产品理由的「暖奶油 + 高反差衬线 + 陶土红」、②「近黑 + 酸绿/朱红」、③「零圆角细线密栏报刊风」，以及大数字压小标签渐变 Hero 和非有序内容的伪 `01/02/03`。<br>- **工作室两招**：① **把大胆花在一个地方**（1 个招牌瞬间，周围全部克制）；② **减掉一个多余饰件**（逐个追问删掉它有损失吗？）。<br>- **平衡平台感与个性**：导航和控件沿用熟悉组件与尺度，品牌个性集中在色彩、展示字体、影像、语气和 1–2 个高光时刻。 |
| **Lens 4 · Interaction（交互）** | **`Medium`** | - 加载立即响应且不锁死其余操作，尽量展示确定性进度。<br>- 反馈留在界面内，**禁用纯告知型 Alert 弹窗**（启动时不弹、可撤销常规操作不弹、非纯信息绝不默认 `OK`）。<br>- 不可逆破坏操作给警告 + `Cancel`，其余靠 Undo 兜底。<br>- 模态窗口聚焦单一短任务且退路一眼可见；数据输入优先提供选项胜过打字、动态校验、绝不预填密码。 |
| **Lens 5 · Content & Writing（文案）** | **`Medium`** | - 动词开头直指结果（`"Save changes"` 胜过 `"Submit"`）；全流程命名连贯（`"Publish"` 按钮产出 `"Published"` 状态）。<br>- 大小写遵循平台一致规范（Apple 按钮/标题用 Title Case，Material 用 Sentence Case，绝不同屏混搭）。<br>- 报错直说出了什么错以及怎么修，不空洞道歉；空屏引导下一步行动；用用户认知命名，绝不暴露系统实现黑话。 |

- **报告定级规则**：存在任一 `Critical` → **Critical issues**；存在多个 `High` → **Needs work**；无 `Critical` 且至多 1–2 个 `High` → **Good**；无 `High` 以上且具备鲜明产品观点 → **Excellent**。
- **14 种专项审查触发词**：App Icon / Accessibility Audit / Dark Mode / Liquid Glass / Apple Pay / Code Audit / Navigation Structure / iPhone Duo / Onboarding & Permissions / Forms & Data Entry / Generative AI UX / Widgets & Live Activities（含横屏灵动岛 `28pt` 圆极限）/ Retro & Heritage（经典视觉仅限品牌层，导航与无障碍底线仍须守现代规范）/ Single Component。

### 2.3 Liquid Glass 2025/2026 双层铁律（`liquid-glass.md` 完整规范）

Liquid Glass 是 Apple 2025/2026 推出的动态半透明材质，专为浮在内容之上的操控与导航而生。凡设计中出现玻璃、模糊或磨砂表面，必须死守以下双层宪法：

```text
┌──────────────────────────────────────────────────────────┐
│ Functional Layer（功能层 — Liquid Glass 唯一合法落点）      │
│ Tab Bar · Toolbar · Sidebar · Nav Bar · Sheet · Popover  │
│ → backdrop-filter 模糊 + 轻饱和提亮 + 透明填充 + 高光细边    │
├──────────────────────────────────────────────────────────┤
│ Content Layer（内容层 — 严禁使用 Liquid Glass！）           │
│ 正文 · 图片 · 列表 · 卡片 · 阅读画布 · 应用背景               │
│ → 纯色表面或标准材质（Standard Materials）+ 高对比活力文字    │
└──────────────────────────────────────────────────────────┘
```

#### A. 两大铁律与两种变体
1. **内容层绝对禁玻璃**：在卡片、列表行、正文画布或背景上滥用 Liquid Glass 会制造视觉混乱与层级塌方。**全规范唯一例外**：内容层内的控件仅在用户手指按住拖拽操控的瞬间（如滑块拇指、拨动中的开关）可短暂呈现瞬态玻璃感。
2. **克制与禁止叠罗汉**：系统标准栏位会自动获得材质；自定义控件仅限最关键的少数功能入口，**严禁在玻璃之上再叠一层无容器协调的玻璃**。
3. **让内容延伸到栏位下方**：不要在半透明工具栏/侧栏下方偷偷垫一层实心底色（那会杀掉材质通透感与滚动边缘渐隐 Scroll Edge Effect）。

| 变体（Variant） | 视觉机制与跨平台参考值 | 合法使用场景 |
| --- | --- | --- |
| **`Regular`（常规）** | 模糊 `20–40px`（Web 统一基准 **`20–24px`**）、白/黑底 `60–80%` 不透明、饱和度 **`1.2–1.5×`**（Web `saturate(1.4)`）、滚动边缘二次模糊渐隐 | **绝大多数组件**：凡承载较多文字的控件（Toolbar、Sidebar、Alert、Popover、Sheet）及任何可能损害可读性的复杂底图上方 |
| **`Clear`（清透）** | 模糊 `8–16px`、底色 `20–40%` 不透明，让下方丰富视觉充分透出 | **仅限高视觉富度照片、视频等媒体画面上方**；若下方媒体偏亮，必须叠加 **`35%` 暗色压暗层（Dark Dimming Layer）**（Apple 明文数值） |

#### B. 玻璃用色预算与 7 项审查清单
- **无固有色原则**：Liquid Glass 自身无底色，吸收背后内容色相；上面的文字与图标默认**单色**，并随底层亮度动态切深浅。较大面积元素（如 Sidebar）需更高不透明度保可读性。
- **主按钮配色纪律**：每视图至多 **1–2 个醒目着色主操作**（如 `Done`），且**给按钮背景着色而非给图标/文字着色**；彩底画面上保持工具栏单色，品牌色留在内容层中随滚动透出玻璃。
- **Liquid Glass 7 项终检清单**：① 层级纪律（内容层零玻璃）；② 数量克制与零非法嵌套；③ 变体匹配（多字用 Regular，亮媒体上 Clear 加 35% 暗罩）；④ 用色预算（1–2 主色按钮，静止滚动顶部首屏必过可读性）；⑤ 三无障碍降级（Reduce Transparency → 实底，Increase Contrast → 实底+强边，Reduce Motion → 停形变/折射动画）；⑥ 滚动边缘渐隐（栏底无实心挡板）；⑦ 热区底线不缩水（移动 `44pt` / 桌面 `28pt`）。

#### C. 全技术栈 Liquid Glass 实现与降级代码

- **SwiftUI**：`glassEffect(_:in:)`（`Glass.regular` / `.clear`）、`.tint(_:)`、`.interactive()`；邻近玻璃用 `GlassEffectContainer` 融合形变；按钮用 `.buttonStyle(.glass)` / `.buttonStyle(.glassProminent)`。
- **UIKit / AppKit**：`UIGlassEffect` + `UIGlassContainerEffect`（`UIVisualEffectView`），按钮配置 `.glass()` / `.prominentGlass()`；AppKit 用 `NSGlassEffectView` / `NSGlassEffectContainerView`。（注意：Info.plist 的 `UIDesignRequiresCompatibility = YES` 只是过渡开关，iOS/iPadOS/macOS 27+ SDK 将忽略该键，审查遇之须标 `High`。）
- **Flutter**：`ClipRRect` 包裹 `BackdropFilter(filter: ImageFilter.blur(...))` + 1px 亮边 `DecoratedBox`；监听 `MediaQuery.of(context).highContrast`（因 Flutter 缺独立降透明信号，高对比触发实底降级）与 `disableAnimations`。
- **Tauri / Electron**：**优先系统原生材质**——Electron 在 macOS 用 `vibrancy`、Windows 用 `backgroundMaterial`；Tauri 用 `window-vibrancy`（macOS `NSVisualEffectView` / Windows Mica & Acrylic），自动响应系统降低透明度。若在 WebView 内用 CSS 模拟，注意 **`prefers-reduced-transparency` 目前仅 Chromium 支持**（Electron 全平台 & Tauri Windows 可用，但 Tauri macOS/Linux WebKit 不可用，须在原生侧读 `NSWorkspace.accessibilityDisplayShouldReduceTransparency` 注入页面状态类）。
- **React Native**：Expo `BlurView` 或社区 `BlurView` + 半透明叠加层；iOS 读 `AccessibilityInfo.isReduceTransparencyEnabled()` 与 `isReduceMotionEnabled()` 切回实底静态栏；**Android 上模糊昂贵且违背 Material 语言，优先实底或轻半透明栏，切勿生搬 iOS 玻璃**。
- **Web CSS 生产级规范实现**（严格遵守全技能模糊上限与非破坏性无障碍降级）：

```css
/* 仅用于 Functional Layer：吸顶导航、浮动工具栏、底部 Tab Bar、Sheet 顶栏 */
.glass-functional {
  background: var(--glass-bg, rgba(255, 255, 255, 0.68));
  -webkit-backdrop-filter: blur(22px) saturate(1.4);
  backdrop-filter: blur(22px) saturate(1.4);
  border: 0.5px solid var(--glass-border, rgba(255, 255, 255, 0.55));
  box-shadow:
    inset 0 1px 0 var(--glass-highlight, rgba(255, 255, 255, 0.7)),
    0 1px 2px rgba(0, 0, 0, 0.06);
}

/* Clear 变体：仅用于高视觉媒体上方；亮图须叠加 35% 暗遮罩 */
.glass-clear-over-media {
  background: rgba(20, 20, 22, 0.35);
  -webkit-backdrop-filter: blur(12px) saturate(1.3);
  backdrop-filter: blur(12px) saturate(1.3);
  border: 0.5px solid rgba(255, 255, 255, 0.24);
}

@media (prefers-reduced-transparency: reduce), (prefers-contrast: more) {
  .glass-functional,
  .glass-clear-over-media {
    background: var(--bg-elevated, #f2f2f7);
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
    border-color: var(--separator, rgba(60, 60, 67, 0.5));
  }
}

@media (prefers-reduced-motion: reduce) {
  .glass-functional {
    /* 去除折射/缩放形变，保留 150–200ms 语义淡入淡出，绝不用 0.01ms 一刀切 */
    transition: opacity 180ms ease, background-color 150ms ease;
    transform: none !important;
  }
}
```

> **GPU 纪律**：在持续动画内容上方跑 `backdrop-filter` 开销极高，全屏保持玻璃区域数量极少、面积克制。

### 2.4 标准语义材质、Dynamic Type 11 级字阶与同心圆角

- **内容层标准材质（Standard Materials）**：iOS / iPadOS 提供四档（`ultra-thin` / `thin` / `regular` [默认] / `thick`，越厚对比越强）+ Vibrancy 四级标签（`default / secondary / tertiary / quaternary`——**在 `thin` 与 `ultra-thin` 上禁用 `quaternary`**）+ 三级填充与单级分隔线；macOS 提供语义命名材质与两种混合模式（`behind window` 透视桌面 / `within window` 透视窗内内容）。
- **Dynamic Type 默认字阶表（`Apple text`: `typography.md`，1pt = 1 CSS px，`rem = px / 16`）**：

| 样式名（Style） | 默认字重 | 字号（pt） | 行高（pt） | 强调字重 | Web CSS（`rem`, root 16px） |
| --- | --- | ---: | ---: | --- | --- |
| Large Title | Regular | `34` | `41` | Bold | `2.125rem` (`letter-spacing: -0.02em`) |
| Title 1 | Regular | `28` | `34` | Bold | `1.75rem` (`-0.02em`) |
| Title 2 | Regular | `22` | `28` | Bold | `1.375rem` (`-0.015em`) |
| Title 3 | Regular | `20` | `25` | Semibold | `1.25rem` (`-0.01em`) |
| Headline | Semibold | `17` | `22` | Semibold | `1.0625rem` |
| Body | Regular | `17` | `22` | Semibold | `1.0625rem` |
| Callout | Regular | `16` | `21` | Semibold | `1rem` |
| Subhead | Regular | `15` | `20` | Semibold | `0.9375rem` |
| Footnote | Regular | `13` | `18` | Semibold | `0.8125rem` |
| Caption 1 | Regular | `12` | `16` | Semibold | `0.75rem` (`+0.01em`) |
| Caption 2 | Regular | `11` | `13` | Semibold | `0.6875rem` (`+0.02em`) |

- **同心圆角法则**（`live-activities.md` 延伸至全端）：`inner_radius = max(4px, outer_radius - padding)`；建议圆角阶梯 `10px / 14px / 22px / 999px`（`Skill suggestion`）。

### 2.5 Alpha 混合 WCAG 对比度精确计算与真实 Apple 修正案例

带有透明度的文字（如 `--label-2: rgba(60, 60, 67, 0.73)`）或叠加在半透明填充（`--fill-2`）上的文字，**绝不能拿裸色号算对比度**，必须自下而上逐层 Alpha 合成到实底背景后再计算 WCAG 2.1 相对亮度比！

#### 四步精确数学算法（可复用零依赖 JS 实现）

1. **逐层 Alpha 合成**：对每一通道（R/G/B `0–255`）按 `out = a × fg + (1 − a) × bg` 向下合成至完全不透明底色（叠加多层半透明则由底向上依次合成）。
2. **sRGB 通道线性化**：`v = c / 255`；若 `v <= 0.03928` 则 `v / 12.92`，否则 `((v + 0.055) / 1.055) ** 2.4`。
3. **相对亮度**：`L = 0.2126 * R + 0.7152 * G + 0.0722 * B`。
4. **对比度比值**：`ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)`（范围 `1:1` ~ `21:1`）。

```js
function composite(fg, bg = { r: 255, g: 255, b: 255, a: 1 }) {
  const a = fg.a ?? 1;
  return {
    r: a * fg.r + (1 - a) * bg.r,
    g: a * fg.g + (1 - a) * bg.g,
    b: a * fg.b + (1 - a) * bg.b,
    a: 1,
  };
}
const lin = (c) => {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const luminance = (c) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
const contrastRatio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
```

#### 真实 Apple 配色数学排雷与经校验双模式 Token 表

> **最著名的对比度暗坑**：Apple 标志性的系统蓝 `#007aff` 上放纯白文字，真实对比度仅有 **`4.02:1`（未通过 WCAG AA `4.5:1`！）**；浅色模式传统 60% 次级灰字与 30% Placeholder 同样不达标。以下为经脚本严格校验、在亮/暗双模式下全部稳定达标（`≥ 4.5:1`）的修正 Token 表：

| Token | 亮色（Light） | 暗色（Dark） | 溯源类别 | 工程角色与对比度修正说明 |
| --- | --- | --- | --- | --- |
| `--accent` | `#007aff` | `#0a84ff` | `Skill suggestion` | **仅限焦点环与图标点缀**，严禁直接当白字按钮底或正文文字色 |
| `--accent-fill` | **`#0071ec`** | **`#0974df`** | **`Computed`** | **醒目主按钮实底**：配白字 `#ffffff` 达到 **`4.54:1`+**（修复 `#007aff` 的 `4.02:1` 缺陷） |
| `--accent-text` | **`#0062ce`** | **`#3f9eff`** | **`Computed`** | **蓝色可点文字/链接**：在卡片底与 `--fill-2` 浅底上均 `≥ 4.5:1` |
| `--label` | `#000000` | `#ffffff` | `Not verifiable here` | 主文字（Apple 语义名 `label`） |
| `--label-2` | **`rgba(60, 60, 67, 0.73)`** | `rgba(235, 235, 245, 0.6)` | **`Computed`** | 次级文字：**浅色由 60% 提至 73%**，在卡片与分组底上均 `≥ 4.5:1` |
| `--placeholder` | **`rgba(60, 60, 67, 0.76)`** | `rgba(235, 235, 245, 0.6)` | **`Computed`** | 输入提示字：**浅色由 30% 提至 76%**，在 `--fill-2` 输入底上 `≥ 4.5:1` |
| `--bg-cell` | `#ffffff` | `#1c1c1e` | `Not verifiable here` | 列表单元/卡片表面（`secondarySystemGroupedBackground`） |
| `--bg-grouped` | `#f2f2f7` | `#000000` | `Not verifiable here` | 分组页底色（`systemGroupedBackground`） |
| `--fill-2` | `rgba(120, 120, 128, 0.12)` | `rgba(120, 120, 128, 0.24)` | `Skill suggestion` | 浅染色控件与输入框底色 |
| `--separator` | `rgba(60, 60, 67, 0.29)` | `rgba(84, 84, 88, 0.6)` | `Skill suggestion` | `0.5px` 列表细分割线（`prefers-contrast: more` 提至 `0.7` / `0.5`） |
| `--glass-border` / `--glass-highlight` | `rgba(255,255,255,0.6)` / `0.7` | **`rgba(255,255,255,0.12)`** | `Skill suggestion` | 暗色模式用 **`inset 0 1px 0 rgba(255,255,255,0.12)` 顶边微高光细线**替代脏黑阴影 |

- **`prefers-contrast: more` 覆写基准**：亮色将 `--label-2` 提至 `0.8`、`--label-3` 与 `--separator` 提至 `0.7`；暗色将 `--label-2` 提至 `0.8`、`--label-3` 提至 `0.7`、`--separator` 保持 `0.5`+。

### 2.6 跨平台 HIG 词汇映射与代码级反模式审计

#### A. 全平台 HIG 词汇映射表（iOS / iPadOS / macOS / visionOS / Flutter / RN / Tauri-Electron / Web CSS）

| Apple HIG 概念 | 平台触控/尺度语境 | Flutter / React Native | Tauri / Electron / Web CSS | 设计本质 |
| --- | --- | --- | --- | --- |
| `iOS / iPadOS` | 触控优先、单手热区、`44pt` 目标 | Mobile / Tablet 布局 | 窄视口响应式（`< 900px`） | 紧凑触控优先 |
| `macOS` | 指针+键盘、多窗口、`28pt` 目标 | Desktop（若跨端） | 桌面端（`≥ 900px` + 原生菜单栏） | 精准指针与键流 |
| `visionOS` | 眼动+捏合空间、`60×60pt` 目标 | 空间端扩展 | 宽间距高容错大热区参考 | 远距零误触空间交互 |
| `System / Semantic Colors` | 随亮暗与对比度自动解析 | `ThemeData` / `PlatformColor(...)` | `:root` CSS Custom Properties + `prefers-color-scheme` | 按语义角色命名，绝不硬编码 |
| `SF Pro / New York` | 系统自带光学字切 | 平台默认字体 / Roboto / 自定义 | `system-ui, -apple-system` / `ui-serif`（Web 禁私自嵌入 SF 文件！） | 清晰易读且自带光学调校 |
| `Dynamic Type` | 跟随系统字号（含 AX1–AX5） | `MediaQuery.textScalerOf` / `allowFontScaling` | 根 `font-size: 100%` + 全站 `rem` | 字体放大布局不崩 |
| `SF Symbols` | 字重联动矢量符号 | Material Icons / Lucide | Lucide 等统一 `1.5px` 线性 SVG（Web 禁擅用 SF Symbols 文件） | 单一视觉语言、字重匹配 |
| `Tab bar` | 顶层切换，常驻不隐藏 | `BottomNavigationBar` / Tab Navigator | 窄屏固定底部导航栏（配 `env(safe-area-inset-bottom)`） | 顶层分区导航（不执行动作） |
| `Sidebar / Split View` | 双栏或三栏，可折叠 | `NavigationRail` + 详情页 | CSS Grid 侧栏（`260px`）+ 内容区 | 层级展开与浏览 |
| `Toolbar / Nav Bar` | 当前视图操作与标题 | `AppBar` / Header | `position: sticky; top: 0;` 顶部工具栏 | 当前上下文动作集 |
| `Sheet / Popover` | 临时聚焦短任务 | Bottom Sheet / Modal / Dialog | `<dialog>.showModal()` / Popover API / 拖拽底抽屉 | 可中断、有明确退路的浮层 |
| `Liquid Glass` | 浮动功能层动态半透明 | `BackdropFilter` / `BlurView` | `backdrop-filter: blur(20–24px) saturate(1.4)` / 系统 `vibrancy` | 内容透出的浮动操控层 |
| `VoiceOver` | Apple 屏幕阅读器 | TalkBack / `Semantics` / `accessibilityLabel` | 语义 HTML + ARIA + `aria-live` | 无障碍线性读屏流 |
| `Safe Area` | 避开刘海/灵动岛/底部条 | `SafeArea` / `useSafeAreaInsets` | `env(safe-area-inset-top/bottom/left/right)` + 标题栏留空 | 内容永不被系统外壳遮挡 |
| `Size Classes (compact/regular)` | 按可用空间而非机型适配 | `LayoutBuilder` / `useWindowDimensions` | CSS `@media` 与 `@container` 容器查询 | 按容器尺寸流式响应 |
| `Menu bar / Dock menu` | macOS 全命令总入口 | — | Electron `Menu` / Tauri 原生菜单与托盘菜单 | 任意命令均可通过菜单与快捷键触达 |
| `Widget / Live Activity` | 系统桌面与灵动岛速览 | 原生 WidgetKit / ActivityKit 扩展喂数 | — | 应用外一瞥即得的状态面 |

#### B. 源码级高危反模式审计清单（`code-audit.md`）

1. **Apple Pay 合规红线（App Store 审核条款 4.9 — 发现即 `Critical` 拒审阻断）**：
   - 严禁出现 `U+F8FF`（）字符、描边仿绘 Apple Logo SVG 或图标库仿制支付图标（`fa-apple-pay` / `siApplepay` 等），严禁用文字 ` Pay`、拼写错误 `"ApplePay"` 或将其翻译成非英文。
   - 严禁手绘假按钮（自定义 `<button>`/`<div>`/`Pressable` 写 `"Apple Pay"`）；严禁对官方标徽做除等比改高外的任何变形/阴影/圆角/动画；严禁在选项未选全时隐藏或置灰 Apple Pay 按钮（应在点击后提示补选）；尺寸不得小于其他支付按钮且不低于 `100×30pt`（带动作词 `140×30pt`）。
   - **唯一合法替换**：SwiftUI `PayWithApplePayButton`；UIKit/AppKit `PKPaymentButton`；Web 官方 `apple-pay-sdk.js` 的 `<apple-pay-button>` 或 `-webkit-appearance: -apple-pay-button`；Flutter `pay` 插件 `ApplePayButton`；RN `PlatformPayButton`（含所有 `WKWebView` / `SFSafariViewController` 内嵌结账页）。
2. **Liquid Glass 源码误用 9 项排查**：在列表行/卡片/背景调 `glassEffect` / `UIGlassEffect` / `NSGlassEffectView`；单屏滥用或玻璃嵌套漏包 `GlassEffectContainer`/`UIGlassContainerEffect`；纯文字/列表误用 `.clear`；单视图超 2 个 `.glassProminent` 着色按钮；工具栏底层硬画不透明 `toolbarBackground` 毁掉滚边渐隐；手写 `HStack` 假底栏取代系统 `TabView`/`.toolbar`；iOS/macOS 27+ 仍残留 `UIDesignRequiresCompatibility = YES`；自定义玻璃缺 `accessibilityReduceTransparency` / `isReduceTransparencyEnabled` 分支。
3. **折叠/可缩放窗口与 iPhone Duo 适配 11 项排查**：禁止硬编码 `390`/`393` 宽度或读 `UIScreen.main.bounds` / `Dimensions.get('screen')`（改用 Size Class、`LayoutBuilder`、`useWindowDimensions` 与容器查询）；禁止用 `userInterfaceIdiom == .phone` 锁死单栏布局；禁止强行覆写系统栏位停靠位置；工具栏项勿用手动 `Spacer()` 硬隔（用 `ToolbarItemGroup`）、须同时提供图标与标题（`Label`）、溢出归 `ToolbarOverflowMenu` 并配优先级；关注折叠折痕与摄像头 `ReservedRegion`，并用 `ArrangementView` 处理双窗格重排。

---

## 第三部分：Modern Swift 6.2–6.4 工程指南（`write-swift` 完整 16 节）

> **工具链基线**：**Swift 6.3**（动工前先运行 `swift --version`）。全文代码在 6.3 编译通过，唯独标有 **`⚠`** 的条目属于主干已实现但尚未正式发布的 **Swift 6.4** 特性（可前瞻规划，勿直接向 6.3 目标产出）。并发章节基于 **Swift 6.2+** 的平易并发模型（`NonisolatedNonsendingByDefault`），**不适用于 Swift ≤ 6.1**。

### 核心主线：渐进式暴露默认层级（Progressive Disclosure Hierarchy）

**从最简单、最静态、最单线程的方案出发；只有能明确说出理由（或经 Instruments 实测证实）时，才向下一级购买动态性与复杂度：**

| 需求维度 | 默认首选（Reach for） | 仅在满足以下条件时下沉升级 |
| --- | --- | --- |
| **数据建模（Data）** | `struct` / `enum` | 需要对象身份（identity）、共享可变状态、继承或资源生命周期 → `class` |
| **抽象（Abstraction）** | 具体类型（concrete type） | 多类型之间真实出现重复代码 → `protocol` / 泛型 |
| **多态（Polymorphism）** | `some P`（不透明/泛型） | 需要异构容器存储或运行时变体 → `any P` |
| **执行（Execution）** | 主线程（MainActor）同步 | 实测出现 I/O 阻塞或卡顿 → `async` → `@concurrent` → `actor` |
| **内存（Memory）** | `Array`、`String` | 性能剖析证实热点分配开销 → `InlineArray`、`Span` |
| **安全（Safety）** | 安全标准 API | C 互操作或已量化证实的极致热点 → `Unsafe*` |

---

### §1 用值类型建模与所有权（Value Types & Ownership）

- **默认用 `struct` 和 `enum`**；只有具备真实身份（窗口、数据库连接、渲染引擎实体）、共享可变状态、继承或资源寿命管理时才用 `class`。
- **默认用 `let`**，仅在真正修改时写 `var`。
- **警惕「值包可变引用」陷阱**：一个 `struct` 若持有可变 `class` 属性，既不是纯值也不是纯引用——拷贝出的副本会暗中共享同一底层对象导致修改串味！解法：要么让被引用的类不可变，要么将类藏为 `private` 存储并在 setter 中借 **`isKnownUniquelyReferenced(&storage)`** 实现写时拷贝（Copy-on-Write，与 `Array`/`String`/`Dictionary` 同原理；仅靠计算属性转发 setter 救不了串味）。
- **用 `enum State` 消灭非法组合**：把一堆散乱可选属性（`isSharing`、`selectedRows`、`shareTarget`）收束进一个关联值枚举，让非法状态在编译期根本写不出来，并让状态切换具备原子性。
- **值组合天然得值语义**：全值属性组成的 `struct` 免费获得撤销、Diff 与状态恢复的单一代码路径。

```swift
struct Material {                       // 严守值语义
  var roughness: Double
  private var _texture: Texture         // 内部引用类型存储

  var color: Color {
    get { _texture.color }
    set {
      if !isKnownUniquelyReferenced(&_texture) { _texture = Texture(copying: _texture) }
      _texture.color = newValue
    }
  }
}
```

- **非拷贝类型（`~Copyable`）**：在编译期强制唯一所有权（文件描述符、银行转账凭证、打开的资源），把「不能执行两次」从运行时断言升级为编译报错，并让 `struct` 的 `deinit` 真正有意义；终结方法标 `consuming` 由编译器证明它是最后一次使用；`~Copyable` 参数无默认传参约定，必须显式声明 `borrowing`（只读借用）、`consuming`（转移消费）或 `inout`/`mutating`（临时写权）。

### §2 错误与可选值——让失败路径无处遁形

- **可恢复错误用 `throw`；程序员逻辑 Bug 用 `precondition` / `fatalError`**（网络断了应继续运行；数组越界代表代码写错，必须立刻停机防止酿成安全漏洞）。
- **带关联值的 `enum` 是最佳错误类型**：`case duplicateFriend(String)` 远胜光秃秃的 `case duplicateFriend`。
- **出错分支用 `guard`（强制提前退出），常规解包用 `if let`**。
- **类型化抛出（`throws(MyError)`）**：适用于内部函数、透传错误的泛型代码以及禁用 `any Error` 装箱的受限环境；**公开库 API 应保留无类型 `throws`**（即 `throws(any Error)`）以便未来演化错误类型，不抛错统一为 `throws(Never)`。
- **慎用裸 `!`**：只在能清晰陈述不变量处强解，优先用带说明信息的 `#require` 或 `precondition`。

### §3 平易并发（Approachable Concurrency，Swift 6.2+）

**这是 AI 代理最常写错的章节——Swift 6.2 彻底改写了默认行为！** 先让整个应用纯跑在主线程上，严格按以下 4 步递增，**严禁跳级**：
1. **单线程 MainActor**：无任何并发（绝大多数应用已够用）。
2. **`async` / `await`**：隐藏网络/磁盘 I/O 等待（`URLSession.data(from:)` 等 SDK 内部自动卸载，你无需自建并发）。
3. **`@concurrent`**：**仅在 Instruments 实测发现主线程卡顿（Hang）后**，把*你自己写的* CPU 密集计算卸载到并发线程池。
4. **`actor`**：**仅当大量主线程状态导致后台任务频繁来回跳切形成瓶颈时**，才将状态迁入自定义 `actor`。

**工程构建配置铁律**：
- 所有项目开启 **Approachable Concurrency**。
- **仅在 App 模块与 UI 模块**开启 **Default Actor Isolation = `MainActor`**（Xcode 26 新 App 默认开启；SPM 写法：`swiftSettings: [.defaultIsolation(MainActor.self)]`），可直接删掉满屏重复 `@MainActor`。
- **严禁对通用基础库（Library）开启 MainActor-by-default**：库应对外暴露 `nonisolated` API，由调用方决定隔离域（Swift 6.1+ 在类型上写 `nonisolated` 自动覆盖其全部成员）。

**Swift 6.2 核心行为剧变（`NonisolatedNonsendingByDefault`）**：
- 开启后，**`nonisolated async` 函数不再自动跳离调用方的 Actor！** 它留在调用者所在隔离域运行，这让最自然的代码默认无数据竞争。
- `@concurrent`：显式强制切至后台并发线程池（用于 CPU 重活）。
- `nonisolated`：跟随调用方隔离域运行（库 API 默认）。

```swift
nonisolated struct PhotoProcessor {           // 与 MainActor 解耦
  @concurrent                                 // 明确卸载至后台并发池
  func process(_ data: Data) async -> ProcessedPhoto {
    async let sticker = extractSticker(data)  // 两个独立子任务并行
    async let colors  = extractColors(data)
    return await ProcessedPhoto(sticker: sticker, colors: colors)
  }
}
```

- **先 Profile 再并发**：能单线程优化算法就绝不靠加并发掩盖；不为琐碎操作（如读 `UserDefaults`）派发 Task；有先后顺序的端到端工作放**同一个 Task**，互不依赖的才分拆 Task。
- **`await` 打破原子性**：挂起期间状态可能被改写，恢复时可能换了线程——每个 `await` 后重检前置假设；绝不跨 `await` 持锁或依赖线程局部存储（TLS）。
- **Actor 重入（Reentrancy）**：Actor 只保证**互斥执行**，**不保证跨 `await` 事务性**！把状态变更收拢在**同步 Actor 方法**里（同步代码一气呵成就是事务边界），让异步 Actor 方法保持轻薄，且每次 `await` 前确保状态自洽；警惕「查缓存 → `await` 下载 → 写缓存」双任务并发击穿覆盖，须 `await` 后复查或合并在途任务（dedupe in-flight）；**Actor 不是 FIFO 队列**（按优先级调度以防优先级反转），需要严格先后顺序请用单个 `Task` 或 `AsyncStream`。

### §4 `Sendable` 与数据竞争治理

- 内部值类型在其存储均 `Sendable` 时自动推断；**公开类型（`public`）绝不自动推断**，必须显式写 `: Sendable` 作为 API 契约承诺。
- `actor` 与 `@MainActor` 类天然隐式 `Sendable`。
- **绝大多数业务 Model 类应当故意既不标 `@MainActor` 也不标 `Sendable`**（防主线程改一半、后台改另一半）；需要离开主线程时标 `nonisolated` 而非硬凑 `Sendable`。
- **区域隔离移交（Region-based Isolation）**：即使是非 `Sendable` 对象，只要发送方在移交前完成所有修改且此后不再触碰，依然可安全跨隔离域发送。
- 仅在闭包真跨隔离域时标 `@Sendable`；`@unchecked Sendable` 与 `nonisolated(unsafe)` 只能用于内部已有真实同步原语（`Mutex`/锁）的类型，严禁拿来捂嘴消警告。
- **遇到数据竞争编译报错的 4 步根治顺序**：
  1. **停止共享**（改成每个并发任务独享局部变量——直接解决绝大多数真实报错）。
  2. 改为 **`Sendable` 值类型**（以拷贝代共享）。
  3. **隔离到 `@MainActor` 或自定义 `actor`**。
  4. 最后才用 `Synchronization` 模块的 `Mutex` / `Atomic`（存于 `let` 属性）或 `@unchecked Sendable`。
- **全局/静态变量修复优先级**：`let` → `@MainActor` → `Mutex` → `nonisolated(unsafe)`（注：Swift 全局变量天生延迟且原子初始化，不同于 C）。
- **旧回调协议桥接**：自有 delegate 直接标 `@MainActor`；外部框架 delegate 用 `nonisolated` + `MainActor.assumeIsolated { }`（断言而非跳切，出错立刻大声暴露而非静默竞争），或用 `@preconcurrency` 一致性 / `@preconcurrency import` 过渡（待上游迁移后警告自动恢复）。

### §5 结构化并发（Structured Concurrency）

**永远优先结构化并发**（作用域绑定、自动 await、自动继承取消/优先级/`@TaskLocal`）：
- **`async let`**：编译期已知固定数量的子任务。
- **`withTaskGroup`**：动态数量子任务（本身符合 `AsyncSequence`）；无返回值子任务改用 **`withDiscardingTaskGroup`**（完成即释放资源，防内存暴涨）；遇首错即取消兄弟任务用 **`withThrowingDiscardingTaskGroup`**。
- **限制并发度（Bound Concurrency）**：面对无界列表，绝不能一拥而上为每项建子任务——先启 `N` 个，每完成一个再补入下一个。
- **`Task { }`**：仅用于无法落入作用域的边界（Delegate 回调、按钮点击、视图出现），继承隔离域与优先级但须手动管理取消。
- **`Task.detached`**：几乎永不使用（什么都不继承）；若真需脱离根节点，在单个根内放 Task Group 而非反复 detach。
- **协作式取消**：取消只是设标志位；在启动重活前及同步辅助函数内检查 `Task.isCancelled` / `try Task.checkCancellation()`。挂起态清理用 `withTaskCancellationHandler`——注意该回调会与主体**并发立即执行**，其触及的共享状态必须用 `Atomic` 或锁（不能用 Actor，因 Actor 不保序）。
- **`@TaskLocal`**：向下透传请求 ID / Trace Span，声明为可选值以提供安全默认。
- **回调桥接 `withChecked[Throwing]Continuation`**：**每条分支必须且只能 `resume` 恰好一次**（漏调永久挂死、重调直接崩溃）；存到属性里等 delegate 回调时，resume 后立刻置 `nil`。（未发布的 Swift 6.4 将引入编译期校验单次恢复的 `Continuation`。）
- **`AsyncSequence` 适配**：用 `AsyncStream` / `AsyncThrowingStream` 封装事件流，在闭包内创建源、handler 内 `yield`、`onTermination` 里彻底清理。

### §6 SwiftUI 并发边界

- `View` 及其 `@State` 天然 `@MainActor`-isolated；开启 MainActor-by-default 后可删去视图与 ViewModel 上冗余的 `@MainActor`。
- **SwiftUI 刻意把部分闭包卸载到后台线程保帧率**（签名里标着 `@Sendable`：`visualEffect`、`Shape.path(in:)`、`Layout` 方法、`onGeometryChange`）。遇隔离报错时，**绝不捕获 `self`，只把需要的单个值拷贝进捕获列表**：

```swift
.visualEffect { [pulse] effect, proxy in    // 只拷贝所需的 Bool，绝不捕获 self
  effect.blur(radius: pulse ? 2 : 0)
}
```

- **Action 回调刻意设计为同步**：手势/滚动触发的 `withAnimation` 必须在事件**同一帧**修改状态；后续异步耗时逻辑在同步回调内部另开 `Task`。
- **在 UI 与异步层接缝处放一片清晰状态**：视图启动任务 → 纯异步层（不 import SwiftUI、极易单测）完成后同步回写状态 → UI 响应式更新。

### §7 协议与泛型（`some` vs `any`）

**不要以 `class` 起手，也不要一上来就写 `protocol`！** 正确节奏：**先写具体类型 → 观察到跨类型重复代码 → 抽出协议 → 写泛型算法**（结构雷同的重载函数就是泛化信号）。
- **没有逐类型差异定制的协议是废协议**：若所有遵循者都用同一默认实现，直接给既有协议写约束扩展，杜绝拖慢编译与膨胀体积的「类型动物园」。
- **组合（has-a）胜过精化（is-a）**：只用某协议部分能力时，用泛型结构体包装并暴露精确 API（`GeometricVector<Storage: SIMD>` 优于 `GeometricVector: SIMD`），并优先小值组合而非庞大的类继承树；强转 `as!` 是丢失类型关系的坏味道。
- **动态派发 vs 静态遮蔽陷阱**：写在 `protocol` 内的**要求方法（Requirement）**走动态派发，遵循者实现处处生效；**仅写在 `extension` 里的方法**走静态派发，遵循者同名方法只是*遮蔽*——经 `any P` 调用时跑的仍是扩展版本！允许定制就必须列为协议要求。
- **`some P` 默认，`any P` 慎用**：
  - `some P`：作用域内单一固定底层类型，完整保留关联类型关系，编译器可内联特化。
  - `any P`：类型擦除存在箱（Existential），用于异构数组 `[any P]`、可选底层类型或隐藏抽象；代价是擦除关联类型关系并阻碍优化。
  - **消费关联类型报错解法**：无法在 `any P` 上直接调「以关联类型为入参」的方法——把 `any P` 传给接收 `some P` 的泛型辅助函数，编译器自动开箱（Unbox）即可调用。
- **主关联类型与同类型约束**：给核心元素声明主关联类型（`protocol Container<Item>`、`some Collection<Element>`，勿暴露 `Iterator` 等实现细节）；用 `where Self.CropType.FeedType == Self` 锁定跨协议类型关系。

### §8 API 设计——调用点清晰压倒一切

- 纯 Swift API 去除类型前缀（靠模块消歧）；异步与直接返回属性去掉前缀 `get`（`persistentPosts` 而非 `getPersistentPosts`）。
- 访问控制即文档：`private`（同声明及同文件扩展）、`fileprivate`、`internal`（默认）、`package`、`public`；明确边界才能迫使团队严肃对待 Sendable 与演进契约。
- **让非法状态无法拼写**：`private(set)` 配带校验的 `mutating` 方法、封闭枚举、强类型 `UUID` 取代裸 `String`。
- Property Wrapper 抽取访问策略（可配 `@dynamicMemberLookup` 键路径透传实现 `$binding.title`）；Result Builders 服务声明式 DSL；Macros 服务编译器可推导的样板代码。

### §9 性能工程——先量化测量，再精准选杠杆

底层 Swift 性能由四大开销主导：**① 函数调用**（拷贝/派发/栈帧/阻碍优化）、**② 内存布局**（内联 vs 外置/动态尺寸）、**③ 分配**（全局免费 / 栈极廉 / 堆查表加锁昂贵）、**④ 拷贝**（ARC 引用计数 + 递归结构体拷贝）。

**先修算法，再看 Instruments**：
- `Array.remove(at:)` 单次 O(n)，放循环里退化 O(n²) → 换 `removeAll(where:)` 总体 O(n)；逐字节切片 `Data` 为 O(n²) → 换 `popFirst()` O(1)（二者均常藏着 `100×+` 性能暴跌）。
- 链式 `.map().flatMap().filter()` 每阶段各分配一次中间数组；逐像素/热循环中应一次性预分配输出缓冲直接写入。
- **直接对单元测试开 Instruments**（右键测试运行钮 → Profile，用 Time Profiler 与 Allocations）：火焰图中 `platform_memmove` 占大头 = 意外大拷贝；百万瞬态分配 = 中间数组；`swift_beginAccess` = 运行时独占检查；`swift_retain`/`swift_release` = ARC 计数交通拥堵。

**按性价比排序的具体优化杠杆**：
1. 给不需继承的类标 **`final`** + 开启 WMO（全模块优化）→ 静态派发、内联与泛型特化。
2. 含多个引用字段的大 `struct`（如 3 个引用字段 = 每次拷贝 3 次 retain）若高频拷贝，改用 CoW 间接存储；`any P` 存在箱仅有 **3-word 内联缓冲**，超出的大值每次拷贝都会堆分配，同样靠 CoW 压回 3-word 内。
3. 同构数组 `[MyModel]` 远快于异构 `[any Model]`；泛型约束 `T: AnyObject` 可在无特化时给出已知表示。
4. **`InlineArray<N, T>`**（Swift 6.2）：值泛型定长内联存储，零堆分配、零 ARC、零独占检查（切忌高频拷贝或共享）。
5. **`Span` / `RawSpan` / `OutputSpan`**（Swift 6.2）：不可逃逸的连续内存安全视图，取代 `withUnsafeBufferPointer`，拥有原生指针速度且编译期绑死生命周期、消除 ARC 流量。
6. 把嵌套类里的存储属性提回父级 `struct`，直接消除 `swift_beginAccess` 运行时独占检查。
7. Swift 6.3 实测确认后可用 `@inline(always)`（配 `final`）与 `@specialized(where T == ...)`（SE-0460）为热点具体类型预特化。
8. Swift 6.4 `⚠`（未发布前瞻）：大存储值的 `borrow`/`mutate` 访问器、`UniqueArray`/`UniqueBox`、以及把循环内重复查找提至循环外的 `Ref`/`MutableRef`。
9. **并发开销**：`async` 函数在每任务 slab 分配状态并在挂起点拆成偏函数——没东西要 `await` 就别标 `async`；跨 MainActor 跳切有真实上下文切换开销，**把循环推入 `loadArticles`/`updateUI` 按数组批处理**，绝不每轮循环来回跳两次。

### §10 ARC 与对象生命周期

- **对象保证寿命止于「最后一次使用（last use）」，而非代码块右大括号 `}`**！观测寿命随优化器变化，任何依赖 `deinit` 精确触发时机的代码都是定时炸弹。
- **`weak` / `unowned` 只用于打破引用循环，绝无他用**：强引用最后一次使用后再对 `weak` 做可选绑定会静默返回 `nil`，比崩溃更危险（把明错变成悄悄算错）。
- **比 `weak` 更好的解法是不造环**：抽出第三方共享类型把环改造成树；其次重设计 API 保证仅经强引用可达；`withExtendedLifetime` 只是临时补丁，切忌扩散全库。
- **`deinit` 副作用保持局部**：勿在 `deinit` 发全局事件或指标，改用调用点 `defer`。开启 Xcode **Optimize Object Lifetimes** 编译选项，主动把隐藏的寿命 Bug 逼出来。

### §11 测试——默认全面使用 Swift Testing

所有新测试一律用 **Swift Testing**；XCTest 仅保留给三大场景：UI 自动化（`XCUIApplication`）、性能基准（`XCTMetric`）以及必须用 Objective-C 编写或捕获 OC 异常的测试。
- `@Test` 可挂在全局/静态/实例函数，原生支持 `async`、`throws` 与全局 Actor 隔离。
- `#expect(expr)` 吃任意普通 Swift 表达式并自动捕获展示失败子表达式（彻底告别背诵 `XCTAssert*` 全家桶）；`try #require(...)` 实现逐断言中止与安全解包，取代 `continueAfterFailure = false`。
- **测试套件用 `struct`**（每个测试独立全新实例，零状态串味；`init` 做初始化，仅在需要 `deinit` 清理时用 `class`/`actor`）。
- **参数化测试**：`@Test(arguments: [...])` 并行独立运行并精确指认失败入参；双集合参数默认跑笛卡尔积，**成对输入必须包一层 `zip(a, b)`**。
- **Traits 表达意图**：`.enabled(if:)` / `.disabled("reason")`（绝不注释掉测试，禁用仍参与编译）、`.bug(url)`、`.tags(...)`、`.timeLimit`、`.serialized`（尽量重构并行依赖，少用串行）；系统版本限制用 `@available` 而非运行时 `#available`。
- **`withKnownIssue { }`** 标记外部原因导致的暂时失败——持续编译运行并在问题修复时主动提醒你；回调计数用 `confirmation`；默认**并行随机顺序执行**暴露隐性耦合。
- **Exit Tests**（macOS / Linux / FreeBSD / Windows）：`#expect(processExitsWith: .failure) { ... }` 在隔离进程内实测 `precondition`/`fatalError`。
- **渐进迁移**：两套框架同 Target 共存；ST-0021 互操作模式设为 **`complete` 或 `strict`**（绝不设 `limited`/`none`），促使跨框架断言迁移到 `Issue.record`。

### §12 宏（Macros）

仅用于「编译器本可推导的重复样板代码」。
- 宏在**展开前即完成类型检查**，参数误用直接在调用点清晰报错。
- **Freestanding（`#foo`）** 产出表达式或声明；**Attached（`@Foo`）** 通过 6 种可组合角色增强声明：`member`、`peer`、`accessor`、`member-attribute`、`extension`、`body`（例如 `@Observable` = `member + member-attribute + extension`）。
- 用 `assertMacroExpansion` 将宏当作纯语法树变换做极速单测（在 `expansion` 下断点 `po` 查看语法节点结构）；遇到不适用场景必须抛错或用 `context.addDiagnostic` 发清晰警告/Fix-it，绝不静默生成编不过的坏代码。展开产物是普通 Swift，随时可 Expand Macro 单步调试。

### §13 日志与调试（`os.Logger` & LLDB）

- 一律用 `os.Logger`（按 `subsystem` + `category` 划分），淘汰 `print`——日志以紧凑结构存盘，仅展示时渲染，开销极低可安全留在线上。
- 非数字插值**默认自动隐私脱敏**；仅对确认无 PII 的字段显式写 `privacy: .public`，需脱敏关联时用 `.private(mask: .hash)`。
- 五级持久化梯度：`debug`（不落盘、非流式时直接优化消除）→ `info` → `notice`（默认）→ `error` → `fault`（最持久、适合故障回溯）。
- 每条请求/任务打上关联 UUID，线上靠 `log collect --device --start ...` 在 Console 按 subsystem 秒级拉出完整失败链路；免费善用 `format:` 与 `align:` 列对齐。
- LLDB 原生懂 Swift 任务：可跨线程单步穿过 `await`、`swift task info` 查优先级与子任务；给任务命名可在 LLDB 与 Instruments Swift Concurrency 模板中直接定位。

### §14 Unsafe 代码与跨语言互操作

- **「Unsafe」的真意是前置条件违例导致未定义行为（UB）**，而非「会崩溃」——安全 API 主动 Trap 反而是安全结果。
- Swift 6.2+ 优先用 **`Span`** 取代 `Unsafe*Pointer`；仅在 C 互操作避无可避时用裸指针，且须严控极小作用域、用带长度边界的 Buffer Pointer、绝不逃逸出供应闭包，并开启 **Address Sanitizer**。
- 安全敏感模块开启 **Strict Memory Safety**（强制源码显式确认每处 unsafe 以便审计；6.4 `⚠` 支持函数级 `@diagnose`）。
- C / Obj-C / C++ 双向渐进互操作（C++ 值类型与容器直接映射，move-only 类型自动映射为 `~Copyable`）；Swift 6.3 `@c`（配已有头文件时的 `@implementation`）把 Swift 函数反向暴露给 C，按文件渐进采用绝不整库推倒重写。

### §15 现代 Swift 语法迁移对照表（完整 17 项：Swift 5.7 → 6.4 ⚠）

> 标 **`⚠`** 项为尚未发布的 **Swift 6.4** 特性（已在 `main` 实现）：规划时需知晓，面向 6.3 及以下工具链时仍写左侧/旧版兼容形式。

| 淘汰的旧写法（Instead of） | 现代规范写法（Write） | 引入版本 |
| --- | --- | --- |
| 嵌套三元运算；立即执行闭包初始化 `let` | `if` / `switch` **表达式（expressions）** | `5.9` |
| 为 1, 2, 3… 个参数复制粘贴海量重载 | **参数包（parameter packs `each T`）** 与 `for` 遍历包 | `5.9` 包；`6.0` 遍历 |
| `ObservableObject` + 每个属性挂 `@Published` | **`@Observable`** | `5.9` |
| 轮询对象检测属性变动 | **`Observations { ... }`**（事务性更新 `AsyncSequence`） | `6.2` |
| `NotificationCenter` 配字符串键 `userInfo` | 强类型通知（`MainActorMessage` / `AsyncMessage`） | `6.2` |
| 用 `Process` + 管道写脚本 | **Subprocess** 包（`AsyncBufferSequence.strings()` 逐行读取；1.0 随 6.4 发布） | `6.2+` |
| 手算字符串索引切分解析 | **Swift Regex**（短模式用字面量，结构化用 `RegexBuilder`） | `5.7` |
| 热点路径里的固定长度 `[String]` | **`InlineArray<N, T>`** | `6.2` |
| `withUnsafeBufferPointer` | **`.span`** / **`.bytes`**（`RawSpan`）/ `OutputSpan` | `6.2` |
| 手动搓 `Task.isCancelled` 保护关键写盘 | `Task` **cancellation shield**（SE-0504） | `6.4 ⚠` |
| 手写循环重建字典只为拿到 key | **`mapKeyedValues`** | `6.4 ⚠` |
| 冗长的 `@available(iOS ..., macOS ..., tvOS ..., watchOS ..., visionOS ...)` | **`@available(anyAppleOS ...)`** | `6.4 ⚠` |
| 类型与模块同名遮蔽时的 `Rocket.SaturnV` | **模块选择器（module selector）** `Rocket::SaturnV` | `6.3` |
| 一刀切全局「所有警告当错误」 | 按声明/警告组精确控制的 **`@diagnose`** | `6.4 ⚠` |
| 仅仅为了 `weak var` 被迫写 `@unchecked Sendable` | **`weak let`**；或用 **`~Sendable`** 显式声明不可跨线程发送 | `6.4 ⚠` |
| 用裸指针手解析二进制协议格式 | **Swift Binary Parsing**（`ParserSpan` + 溢出校验构造器） | `6.2` |
| 拗口驼峰测试函数名 | **原始标识符（raw identifiers）**：`` @Test func `fruits have a tropical climate`() `` | `6.2` |

> **Swift Regex 补充要点**：可直接在正则中组合 Foundation 真实解析器（`.date(...)`、`.currency(...)`），绝不手写日期/货币正则；显式指定 `locale` 不暗吃系统地区；善用 `NegativeLookahead` 或 `Local`（原子组）防止灾难性回溯。

### §16 既有代码库迁移 Swift 6 六步剧本

**顺序决定成败，混步骤是迁移烂尾的根源：**
1. **先用新编译器在 Swift 5 模式下编译通过**（利用源码兼容性保绿）。
2. **动手前先开启 Approachable Concurrency**（App/UI 模块同时开 MainActor-by-default），再**按 Target 逐个开启 Complete Concurrency Checking**——**从 UI / App 顶层模块开始**（而非底层基础库），因为 UI 层大量接口已被 SDK 标好 `@MainActor`，修复吞吐最高。
3. **从最便宜、杠杆最高的根因警告开始清**：几百条警告往往只源于几个根因（该 `let` 的全局 `var`、该归 `@MainActor` 的自由函数、缺 `: Sendable` 的公开结构体），改一行可清几十条。
4. **将该 Target 切换至 Swift 6 语言模式**锁死战果。
5. **推进至下一个 Target 重复步骤 2–4**（即使暂时回退严格检查发版，已做的每一处修复依然真实有效且保留）。
6. **大重构务必另开分支事后单独做**：绝不要把架构重构与开启数据竞争安全混在同一个 PR 里（否则一旦回滚两头皆失）。可配合 Xcode 官方迁移工具（`swift.org/migration`）。

### 附录：Modern Swift 25 行工程速查表（`Need | Reach for | Not`）

| 工程需求（Need） | 规范首选（Reach for） | 务必避免（Not） |
| --- | --- | --- |
| 普通数据模型 | `struct` / `enum` | 无身份或无共享需求却用 `class` |
| 共享可变状态 | `actor` 或 `@MainActor` class | `class` 配一把靠人肉记着加的锁 |
| 把 CPU 重活移出主线程 | `@concurrent func … async` | `Task.detached`、`DispatchQueue.global()` |
| 通用库 API 的隔离默认 | `nonisolated` | `@MainActor`、`@concurrent` |
| 固定数量的并行任务 | `async let` | 创建 N 个非结构化 `Task` |
| 动态数量的并行任务 | 带并发上限的 `withTaskGroup` | 无界每元素派发一个 Task |
| 无返回值的子任务组 | `withDiscardingTaskGroup` | 从不消费结果的 `withTaskGroup` |
| UI 事件触发异步工作 | 同步回调内启 `Task { }` | 把 UI 动作回调直接改成 `async` |
| 根治数据竞争报错 | 先停止共享（局部实例） | 随手贴 `@unchecked Sendable` |
| 共享业务 Model 类 | 非 `Sendable` 或 `@MainActor` | 硬标 `Sendable` 配手动加锁 |
| 跨 `await` 使用阻塞原语 | 绝不使用——重构逻辑 | `DispatchSemaphore`、`NSCondition` |
| 常规多态 | `some P` | 不需存储却滥用 `any P` |
| 异构元素集合 | `[any P]` | 硬拉庞大的类继承层次 |
| 无逐类型定制的共享行为 | 约束扩展（constrained `extension`） | 新建无意义的空壳协议 |
| 可供遵循者覆写的定制点 | 协议要求（protocol **requirement**） | 只写在扩展里导致静态遮蔽的方法 |
| 打破引用循环 | 抽共享节点改成树结构 | `weak` 配满地 `withExtendedLifetime` |
| 按条件批量删除元素 | `removeAll(where:)` — O(n) | 循环调 `remove(at:)` — O(n²) |
| 直访连续内存块 | `.span` | `withUnsafeBufferPointer` |
| 热点路径定长缓冲区 | `InlineArray<N, T>` | `Array` |
| 编写新单元测试 | `@Test` + `#expect` | `XCTestCase` + `XCTAssertEqual` |
| 同逻辑覆盖多组入参 | `@Test(arguments:)` | `for` 循环或复制粘贴用例 |
| 断言失败立即中止该用例 | `try #require` | `continueAfterFailure = false` |
| 外部原因暂时失败的用例 | `withKnownIssue` | `.disabled` 或整段注释掉 |
| 线上可回溯诊断日志 | `os.Logger` + 关联 UUID | `print` |
| 决定是否及如何优化 | 对单测跑 Instruments 剖析 | 凭直觉瞎猜 |
