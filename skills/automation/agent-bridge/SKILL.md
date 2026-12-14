---
name: agent-bridge
description: 通用 AI Agent 双向实时消息桥接技能（零外部依赖、零空转 Token）：把任何本地 Web 工作台、手机端 PWA、IM 机器人（微信/飞书/钉钉/Telegram）或 Webhook 事件流与活跃的 Agent 会话双向打通。内置生产级 Antigravity 适配器（antigravity/），实现「通道 A 同会话毫秒级热值守唤醒 + 通道 B 跨会话 ConversationService 冷拉起与自动完成侦测 + 通道 C 离线队列兜底」以及「跨刷新/跨设备持久化完工提醒（常驻提示卡 + 状态灯 + Tab 标题前缀 + 一键直达验收）」。支持一键作为独立 Sidecar 服务运行，或零入侵嵌入现有 Node.js/Python Web 服务，并预留多 Agent 适配器扩展规范。当用户要求把网页/工作台/审稿台/手机端/IM/Webhook 与 Antigravity 或其他 Agent 打通、实现网页一键派发需求并唤醒当前会话、在 Agent 完工后向网页推送持久化提醒、或复用/推广这套双向消息桥接架构时触发。Use when building a real-time two-way bridge between external web UIs, mobile PWAs, IM bots, or webhooks and an AI Agent session (starting with the zero-dependency Antigravity bridge), enabling zero-idle-token hot-watcher wakeup, cross-session cold dispatch, and persistent web completion alerts.
---

# 通用 Agent 双向实时桥接（`agent-bridge`）

把 AI Agent 从对话框里解放出来：让任何**本地 Web 工作台、手机端 PWA、IM 机器人（微信/飞书/钉钉/Telegram）或 Webhook** 都能向活跃中的 Agent 直接派发需求与审稿意见，并在 Agent 完工后于外部界面自动呈现**跨刷新持久化的验收提醒**。

---

## 一、核心设计哲学

1. **零空转 Token（事件驱动热唤醒）**：不靠定时轮询烧上下文，而是通过阻塞式事件监听退出触发原生异步唤醒，待机期消耗为 `0`。
2. **三层渐进路由（永不丢单）**：
   - **通道 A（优先 · 同会话热值守）**：直接唤醒当前正在值守的活会话（`< 1s` 延迟，保留全部工作记忆与上下文）；
   - **通道 B（兜底 · 跨会话冷拉起）**：无热值守或用户主动选「新开独立会话」时，由服务端直调本机 Agent 会话服务拉起新会话，并自动轮询侦测完工态；
   - **通道 C（离线兜底）**：所有直连均不可用时落盘持久化队列并提示复制指令，绝不丢失用户输入。
3. **完工强闭环（跨刷新 / 跨设备持久化）**：完工通知既推实时 SSE，又落盘 `acknowledged: false` 状态——用户切走标签页、刷新页面或换手机打开依然可见，直到显式点验收或「知道了」才消退。
4. **安全隔离**：Agent 宿主凭据（如本地服务地址与 CSRF Token）**严格停留在服务端内存与 gitignored 私有目录**，永远不暴露给浏览器前端；写接口强制令牌鉴权 + Host/Origin 校验。

---

## 二、适配器目录与路由

本技能采用「统一协议 + 按 Agent 分目录实现适配器」的可扩展结构，所有适配器共享 [protocol.md](protocol.md) 定义的同一套 REST / SSE / 前端组件契约：

| 适配器目录 | 适用 Agent | 状态 | 核心能力与入口 |
| --- | --- | --- | --- |
| **`antigravity/`** | **Google Antigravity (AGY)** | **生产可用（零依赖）** | 完整 Node 18+ 桥接引擎（可嵌入式挂载 / 独立 Sidecar 运行）+ Python 3.9+ Agent CLI + 零框架前端 SDK/组件 + 演示页 + 自动化测试。详见 [antigravity/README.md](antigravity/README.md) |
| `claude-code/`（扩展位） | Claude Code | 预留规范 | 复用 [protocol.md](protocol.md) 事件流与前端组件，仅替换上行唤醒/会话适配器 |
| `codex/`（扩展位） | Codex CLI / Desktop | 预留规范 | 同上 |

> **开工第一步**：若目标宿主为 Antigravity，直接阅读 [antigravity/README.md](antigravity/README.md)；若需为其他 Agent 编写新适配器，先读 [protocol.md](protocol.md)。

---

## 三、将桥接器接入任意项目的标准流程

当用户要求“给我的某个项目 / 工作台 / 机器人接上 Antigravity 双向打通”时，按项目技术栈二选一：

### 模式 1：嵌入现有 Node.js Web 服务（推荐，零额外端口）
1. 将本技能 `antigravity/bridge-core.mjs` 复制或引入到目标项目；
2. 将 `dataDir` 指到项目内已加入 `.gitignore` 的私有目录（如 `./.private/agent-bridge`）；
3. 用 `createAntigravityBridge({ dataDir, prefix: '/api/bridge', buildPrompt, onDispatch, onComplete })` 初始化，在现有 HTTP/Express 服务里挂载 `if (await bridge.handleRequest(req, res)) return;`；
4. 在前端引入 `antigravity/web/bridge-client.js`、`bridge-widget.js`、`bridge-widget.css`，挂载状态胶囊、派发按钮与常驻完工卡片；
5. 复制 `antigravity/agy_bridge_cli.py` 到项目工具目录供 Agent 调用。

### 模式 2：独立 Sidecar 边车服务（适用于 Python FastAPI / Go / 静态前端 / IM 机器人 / Webhook）
1. 启动独立桥接服务（支持 `--lan` 供同局域网或 Tailscale 手机访问）：
   ```bash
   node antigravity/bridge-server.mjs --port 5280 --data-dir ./.private/agent-bridge --lan
   ```
2. 任何外部系统（微信/飞书/钉钉/Telegram 转发脚本、Python 后端、Webhook、iPhone 快捷指令）只需 `POST http://127.0.0.1:5280/api/bridge/dispatch`（带 `x-bridge-token`）即可触发唤醒；
3. 前端连接 `GET /api/bridge/stream`（SSE）即可实时获得连接态、进度与持久化完工卡片。

---

## 四、Agent 热值守运行协议（Antigravity 必守铁律）

当本会话作为「通道 A 热值守 Agent」运行在 Antigravity 中时，严格遵守以下 5 条纪律：

1. **启动服务与挂监听必须区分模式（Windows 关键防坑）**：
   - 启动 `bridge-server.mjs` 或宿主 Web 服务端：`run_command` 必须传 **`IsDaemon: true`**（常驻后台，切勿用子进程 detach，Windows Job Object 会在非 daemon 命令结束时杀掉子进程）。
   - 挂载 `agy_bridge_cli.py watch`：**必须传 `IsDaemon: false`、`WaitMsBeforeAsync: 500`、`NotificationTimeoutSeconds: 7200`**！这样它进入异步后台任务并在收到事件退出（`exit 0`）时，Antigravity 会原生唤醒当前活会话。
2. **先同步一次本机凭据**：启动服务后先执行一次 `python agy_bridge_cli.py sync --data-dir <dir>`，打通通道 B（即使后续热值守下线，网页端也能自动拉起新会话）。
3. **挂起热值守**：
   ```bash
   python agy_bridge_cli.py watch --data-dir <dir> --after-seq <上次最大seq> --timeout 7200
   ```
   然后**停止调用工具并结束当前回合**，会话以 0 Token 休眠待命。
4. **收到唤醒事件的标准闭环**：
   - `watch` 退出输出 JSON：若 `event == "studio_dispatch"` 或 `"bridge_dispatch"`：
     1. 立刻广播活跃态：`python agy_bridge_cli.py activity --data-dir <dir> --state working --message "正在处理：<任务标题>"`；
     2. 读取 `events` 中每一条指令与附带上下文，完整执行任务；
     3. 完工后**必须调用 `done`** 向网页端推送持久化验收提示（附带跳转锚点或 Diff ID）：
        ```bash
        python agy_bridge_cli.py done --data-dir <dir> --task-id "<taskId>" --title "<任务标题>" --target "<目标文件或对象>" --summary "<简明结论>"
        ```
     4. **立刻用新游标 `--after-seq <newMaxSeq>` 重新挂载下一轮 `watch`**，再向用户简短汇报并结束回合。
   - 若 `event == "timeout"`（2 小时内无新消息）：静默按最新 `newMaxSeq` 续挂 `watch` 即可。
5. **严禁越权与数据泄露**：
   - 绝不将 `agy_bridge.json`、`runtime.json` 或 `events.ndjson` 提交到 Git；
   - 绝不在任何前端接口、日志或回复中打印 `ANTIGRAVITY_CSRF_TOKEN` 明文。

---

## 五、交付验收清单

将 `agent-bridge` 接入目标项目后，至少验证以下 5 项再交付：
- [ ] `GET /api/bridge/status` 正常返回，且响应 JSON 中**不含** `csrfToken` 或 `lsAddress`；
- [ ] 未携带 `x-bridge-token` 调用写接口返回 `403`；
- [ ] 通道 A：启动 `watch` 后前端状态灯切绿，网页端点击发送后 `< 2s` 内 `watch` 退出并输出对应 `seq` 事件；
- [ ] 完工闭环：调用 `done` 后，网页端立刻弹出完工卡片 + 标签页 `[已完工]` 前缀，**刷新页面后仍保持可见**，点击「知道了」后干净消失；
- [ ] `dataDir` 目录已加入目标仓库的 `.gitignore`。
