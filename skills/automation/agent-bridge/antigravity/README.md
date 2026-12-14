# Antigravity 双向实时桥接器（`agent-bridge/antigravity`）

零外部依赖（仅需 **Node.js 18+** 与 **Python 3.9+** 标准库），把任何外部网页工作台、手机端 PWA、IM 机器人（微信 / 飞书 / 钉钉 / Telegram）或 Webhook 与本机 **Antigravity** 会话双向打通。

---

## 一、核心架构：为什么零空转且永不丢单？

```text
[外部网页 / 手机 / IM 机器人 / Webhook]
        │  POST /api/bridge/dispatch  (x-bridge-token)
        ▼
[bridge-core.mjs] 串行落盘 events.ndjson (seq 严格单调递增)
        │
        ├── 通道 A（优先 · 同会话毫秒级热值守）
        │      └─ 唤醒长轮询 GET /api/bridge/agent/events
        │      └─ agy_bridge_cli.py watch 500ms 合批 → 打印 JSON → exit 0
        │      └─ Antigravity 原生「异步后台任务退出即唤醒」拉起【同一个活会话】
        │         (0 空转 Token · 保留完整上下文 · 执行完用新 seq 续挂 watch)
        │
        ├── 通道 B（兜底 · 跨会话冷启动）
        │      └─ 服务端使用私有目录中的本机凭据直调 ConversationService/CreateConversation
        │      └─ 后台每 2.5s 轮询 GetConversation，侦测 RUN_STATE_RUNNING → RUN_STATE_IDLE
        │         自动触发网页完工提醒！
        │
        └── 通道 C（离线兜底）
               └─ 仅落盘持久化队列并提示复制指令，绝不丢失任务

[Agent 完工回传]
        │  agy_bridge_cli.py done（或通道 B 侦测 IDLE）
        ▼
[落盘 activity.json(lastCompletion.acknowledged=false) + SSE agent_completed]
        │
        ▼
[前端四维持久化验收提醒]
  1. 右下角/底部常驻完工卡片（跨刷新/换手机仍可见，点「知道了」才消退）
  2. 顶栏状态胶囊切翠绿高亮「Agent 已完工 · 点击验收」
  3. 浏览器标签页自动加前缀 `[已完工] `
  4. 支持一键触发自定义回调（如打开 Diff / 跳转页面 / 刷新列表）
```

---

## 二、目录结构

| 文件 | 角色 |
| --- | --- |
| `bridge-core.mjs` | 零依赖 Node 18+ 桥接核心引擎（可嵌入任何现有 Node/Express 服务） |
| `bridge-server.mjs` | 独立 Sidecar CLI 启动入口（支持 `--port`、`--lan`、`--data-dir`、内置演示台） |
| `agy_bridge_cli.py` | 零依赖 Python 3.9+ Agent 侧 CLI（`sync` / `watch` / `activity` / `done` / `dispatch` / `status`） |
| `web/bridge-client.js` | 浏览器端 ESM 客户端 SDK（SSE 断线重连 + API + Tab 标题管理） |
| `web/bridge-widget.js` | 零框架 UI 组件（顶栏状态胶囊 + 常驻完工卡片 + 直发需求弹窗） |
| `web/bridge-widget.css` | WCAG AA+ 自适应亮/暗色样式（可用 `--ab-*` 变量一键换肤） |
| `web/demo.html` & `web/demo.js` | 开箱即用的联调控制台页面 |
| `tests/bridge.test.mjs` | 全链路自动化集成测试（覆盖通道 A/B/C、安全鉴权、嵌入式挂载与 Python CLI） |

---

## 三、30 秒快速体验（独立模式）

### 1. 启动桥接服务
在终端（或在 Antigravity 会话中用 **`IsDaemon: true`**）运行：

```bash
node bridge-server.mjs --port 5280 --data-dir ./.agent-bridge --lan
```

浏览器打开 `http://127.0.0.1:5280/`（同一局域网或 Tailscale 下的手机也可直接访问控制台打印的内网 IP）。

### 2. 在 Antigravity 会话中同步凭据并挂载热值守
1. 先同步一次本机凭据，打通通道 B：
   ```bash
   python agy_bridge_cli.py sync --data-dir ./.agent-bridge
   ```
2. 启动通道 A 热值守（在 Antigravity 调用 `run_command` 时务必设 **`IsDaemon: false`、`WaitMsBeforeAsync: 500`、`NotificationTimeoutSeconds: 7200`**）：
   ```bash
   python agy_bridge_cli.py watch --data-dir ./.agent-bridge --after-seq 0 --timeout 7200
   ```
3. 结束当前对话回合。网页顶栏会立刻变绿显示 **`已直连当前会话 · 实时值守中`**。

### 3. 测试双向闭环
- 在网页里输入一条测试指令点击 **「直接发送给 Agent」** → Antigravity 会话会在 **1 秒内** 被自动唤醒并收到完整事件 JSON；
- 处理完成后，Agent 执行：
  ```bash
  python agy_bridge_cli.py done --data-dir ./.agent-bridge --task-id "<taskId>" --title "测试联调" --summary "已处理完成，请验收！"
  ```
- 网页端立刻弹出翠绿常驻完工卡片、标签页标题加上 `[已完工]`，即使刷新页面也仍保留，直到用户点击「知道了」。
- Agent 紧接着用新游标 `--after-seq <newMaxSeq>` 续挂下一轮 `watch` 即可无限循环。

---

## 四、5 分钟接入现有项目

### 场景 A：嵌入现有 Node.js 原生 HTTP / Express 服务（零额外端口）

```js
import http from 'node:http';
import { createAntigravityBridge } from './antigravity/bridge-core.mjs';

const bridge = await createAntigravityBridge({
  dataDir: './.private/agent-bridge',   // 务必加入 .gitignore
  prefix: '/api/bridge',
  appName: '我的审稿工作台',
  lanMode: true,                        // 需手机局域网访问时开启
  // 可选：自定义通道 B 新会话提示词，注入你的业务上下文
  buildPrompt: ({ event }) => `请处理业务工单 ${event.taskId}：${event.instruction}`,
  // 可选：网页发来需求时同步写你自己的数据库
  onDispatch: async ({ event, deliveredVia }) => {
    console.log('收到派发:', event.seq, deliveredVia);
  },
  // 可选：Agent 完工时同步更新你的任务表
  onComplete: async ({ completion }) => {
    console.log('任务完工:', completion.taskId, completion.summary);
  },
});

const server = http.createServer(async (req, res) => {
  // 一行挂载全部 /api/bridge/* 接口与 SSE 流
  if (await bridge.handleRequest(req, res, { checkHost: true, expectedPort: 3000 })) {
    return;
  }
  // ... 你原有的业务路由
});

server.listen(3000, '0.0.0.0', async () => {
  // 写出 runtime.json，让本机 agy_bridge_cli.py 自动发现端口与令牌
  await bridge.writeRuntime({ url: 'http://127.0.0.1:3000', host: '0.0.0.0', port: 3000, lanMode: true });
});
```

> **Express 用户**可直接使用中间件：`app.use((req, res, next) => bridge.handleRequest(req, res).then(hit => hit || next()));`（`bridge-core.mjs` 已原生兼容被 `express.json()` 预先解析过的 `req.body`）。

### 场景 B：Python FastAPI / Go / 微信 / 飞书 / 钉钉 / Telegram / Webhook 接入

无需重写任何逻辑，直接把 `bridge-server.mjs` 当作独立 Sidecar 运行：

```bash
node bridge-server.mjs --port 5280 --data-dir ./.private/agent-bridge --token my-local-secret --no-ui
```

你的 Python/Go 服务或 IM 机器人收到外部消息后，只需发一个 HTTP POST（或调 `agy_bridge_cli.py dispatch`）：

```python
import requests

requests.post(
    "http://127.0.0.1:5280/api/bridge/dispatch",
    headers={"x-bridge-token": "my-local-secret"},
    json={
        "source": "wechat",
        "kind": "user_command",
        "title": "微信远程指令",
        "instruction": "把今天的数据报表跑一遍发给我",
        "delivery": "auto",
        "metadata": {"sender": "boss", "chatId": "wx_001"},
    },
    timeout=5,
)
```

### 场景 C：前端 10 行接入状态灯 + 跨刷新完工卡片 + 直发弹窗

把 `web/bridge-client.js`、`web/bridge-widget.js`、`web/bridge-widget.css` 提供给浏览器即可：

```html
<link rel="stylesheet" href="/bridge-widget.css">
<div id="agent-status-slot"></div>

<script type="module">
  import { createBridgeClient } from '/bridge-client.js';
  import { mountBridgeWidget } from '/bridge-widget.js';

  const client = createBridgeClient({ prefix: '/api/bridge' });
  const widget = mountBridgeWidget({
    client,
    statusTarget: document.getElementById('agent-status-slot'),
    onAction(completion) {
      // 用户点击完工卡片的主按钮时触发（例如打开 Diff 抽屉或跳到对应文件）
      console.log('打开验收目标:', completion.target, completion.meta);
    },
  });

  await client.connect();

  // 你也可以在业务按钮（如「发送审稿批注」）里直接调用：
  // await client.dispatch({ title: '按批注精修', target: 'doc.md', instruction: '...' });
  // 或呼出内置弹窗：widget.openDispatchDialog({ target: 'doc.md' });
</script>
```

---

## 五、`agy_bridge_cli.py` 命令速查

所有子命令均支持 `--data-dir <目录>`、`--url <地址>`、`--token <令牌>`、`--prefix <路由前缀>`（省略时自动读取 `<data-dir>/runtime.json` 或环境变量 `AGENT_BRIDGE_DATA_DIR` / `AGENT_BRIDGE_URL` / `AGENT_BRIDGE_TOKEN`）。

| 子命令 | 用途 | 常用示例 |
| --- | --- | --- |
| `sync` | 同步本机 `ANTIGRAVITY_*` 环境变量给运行中服务 | `python agy_bridge_cli.py sync --data-dir ./.agent-bridge` |
| `watch` | 通道 A 热值守（收到事件 500ms 合批后打印 JSON 并 `exit 0`） | `python agy_bridge_cli.py watch --data-dir ./.agent-bridge --after-seq 0 --timeout 7200` |
| `activity` | 广播 Agent 实时状态（`working/writing/auditing/idle`） | `python agy_bridge_cli.py activity --data-dir ./.agent-bridge --state writing --message "正在生成代码"` |
| `done` | 推送跨刷新持久化完工提醒卡 | `python agy_bridge_cli.py done --data-dir ./.agent-bridge --task-id "task_1" --summary "已修完 3 个问题" --action-label "查看 Diff"` |
| `dispatch` | 从命令行/脚本/IM 外部派发一条指令 | `python agy_bridge_cli.py dispatch --data-dir ./.agent-bridge --source feishu --instruction "运行回归测试"` |
| `status` | 查看当前通道模式、活跃任务与最新 `seq` | `python agy_bridge_cli.py status --data-dir ./.agent-bridge` |

---

## 六、Antigravity 运行时必避坑（特别是 Windows）

| 操作 | `run_command` 正确参数 | 原因 |
| --- | --- | --- |
| 启动 `bridge-server.mjs` 或宿主 Web 服务 | **`IsDaemon: true`** | Windows 上非 daemon 命令退出时 Job Object 会连带杀掉其派生的后台子进程 |
| 挂载 `agy_bridge_cli.py watch` | **`IsDaemon: false`, `WaitMsBeforeAsync: 500`, `NotificationTimeoutSeconds: 7200`** | 只有非 daemon 异步任务在 `exit 0` 时才会立刻唤醒当前 Antigravity 会话 |
| 每次处理完事件 | **立刻用 `--after-seq <newMaxSeq>` 重挂 `watch`** | 绝不复用旧 `after-seq`，防止重复消费历史事件，也不漏掉干活期间的新派发 |

---

## 七、安全模型与自动化验证

### 安全防线
1. **零凭据暴露**：`ANTIGRAVITY_LS_ADDRESS` 与 `ANTIGRAVITY_CSRF_TOKEN` 仅存在于服务端内存和 `dataDir/agy_bridge.json`，所有公开接口与 SSE 流严格脱敏。
2. **令牌鉴权 + 同源保护**：全部写接口强制校验 `x-bridge-token`；非本机/非私网 `Host` 与跨源 `Origin` 一律 `403`。
3. **私有目录隔离**：务必将你的 `--data-dir`（如 `.agent-bridge/` 或 `.private/`）加入项目 `.gitignore`。
4. **若宿主自带鉴权体系**：初始化时传 `exposeBootstrap: false`，由宿主登录态接口安全下发 `bridge.sessionToken`。

### 运行自动化集成测试
```bash
node --test tests/bridge.test.mjs
```
测试覆盖：10 并发派发 `seq` 严格连续、零凭据泄漏、鉴权/Host/Origin 防护、通道 A 毫秒级热唤醒与宽限期、通道 B Mock `ConversationService` 自动侦测 `RUN_STATE_IDLE` 完工推送、通道 C 离线降级、跨服务重启持久化完工提醒与确认、嵌入式宿主服务器挂载、以及 Python `agy_bridge_cli.py` 全链路实测。
