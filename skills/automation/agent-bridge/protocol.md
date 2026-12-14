# Agent Bridge 统一双向桥接协议规范（v1）

本规范定义了外部前端 / IM 机器人 / Webhook 与后端 AI Agent 之间的通用消息协议。任何 Agent 适配器（如 `antigravity/`，或未来的 `claude-code/`、`codex/`）只要实现本协议，即可无缝复用同一套前端 SDK、完工提示卡片和外部触发器。

---

## 1. 数据落盘文件（全部置于 gitignored 的 `dataDir` 内）

| 文件名 | 格式 | 职责 | 是否允许暴露给前端 |
| --- | --- | --- | --- |
| `events.ndjson` | Append-only NDJSON | 单调递增事件流（每行一条 JSON，`seq` 从 1 严格递增） | 仅脱敏摘要 |
| `activity.json` | JSON | 当前 Agent 活跃状态、最近 30 条动态及 `lastCompletion` | 脱敏展示 |
| `runtime.json` | JSON | 运行中服务的 `url`、`port`、`token`、`pid`、`lanMode` | **禁止**（仅本机 CLI 读取） |
| `<adapter>_bridge.json` | JSON | 宿主 Agent 本地服务凭据（如 `agy_bridge.json`） | **绝对禁止** |

---

## 2. 核心数据结构

### 2.1 上行事件对象（`BridgeEvent`）

```json
{
  "seq": 1,
  "id": "evt_1797238973578_3ce89e",
  "taskId": "task_1797238973576_0be57c",
  "createdAt": "2026-12-14T09:02:53.578Z",
  "type": "bridge_dispatch",
  "kind": "custom",
  "source": "web",
  "delivery": "auto",
  "title": "精修第三章结尾冲突",
  "instruction": "把反派进门前的压迫感再提一档，保留第 8 段对白。",
  "target": "chapters/003.md",
  "metadata": {}
}
```

### 2.2 投递通道与实际路由

- 请求字段 `delivery`：
  - `"auto"`（默认）：优先通道 A（`hot_watcher`）→ 其次通道 B（`new_session`）→ 最后通道 C（`offline_inbox`）；
  - `"current"`：仅走当前热值守会话；无值守时降级为 `offline_inbox`；
  - `"new_session"`：强制调用宿主会话服务新开独立会话；无能力时降级为 `offline_inbox`。
- 响应字段 `deliveredVia`：`"hot_watcher" | "new_session" | "offline_inbox"`。

### 2.3 下行持久化完工对象（`CompletionNotice`）

```json
{
  "id": "cmp_1797239001122_a1b2c3",
  "taskId": "task_1797238973576_0be57c",
  "conversationId": "6f1044a3-33dc-42f2-b2a2-3857b2864d53",
  "title": "精修第三章结尾冲突",
  "target": "chapters/003.md",
  "summary": "已完成结尾压迫感强化，保留第 8 段原对白，并留存改前 Diff 快照。",
  "actionLabel": "查看此次 Diff",
  "actionUrl": "",
  "meta": { "revisionId": "rev_123456" },
  "completedAt": "2026-12-14T09:03:21.122Z",
  "acknowledged": false
}
```

> **持久化要求**：写入 `activity.json` 的 `lastCompletion` 字段且 `acknowledged = false`；客户端重连或刷新页面后读取 `/api/bridge/status` 仍能还原该提示，直至用户调用 `POST /api/bridge/ack` 才将 `acknowledged` 置为 `true`。

---

## 3. 标准 HTTP / SSE 接口契约

所有路径均以可配置的 `prefix`（默认 `/api/bridge`）为前缀。除 `GET` / `HEAD` 外，所有写接口**必须**校验请求头 `x-bridge-token`。

| 方法与路径 | 鉴权 | 说明 |
| --- | --- | --- |
| `GET {prefix}/status` | 无（仅脱敏信息） | 返回 `{ mode, watcherOnline, activeWatcherCount, hasSessionService, boundConversationId, activeJobs, latestSeq, activity, lastCompletion }` |
| `GET {prefix}/bootstrap` | 同源 Host 校验 | 可选引导接口（独立 Sidecar / 本地演示用），返回 `{ sessionToken, appName, status, history }`；自有鉴权体系的宿主可关闭 |
| `GET {prefix}/stream` | 无（只读 SSE） | 长连接事件流，建立时立刻推送 `event: hello`，后续推送 `bridge_status`、`activity`、`dispatch_created`、`agent_completed` |
| `GET {prefix}/history?limit=30` | 无（脱敏） | 返回最近的派发事件列表与完工记录 |
| `POST {prefix}/dispatch` | `x-bridge-token` | 统一外部派发入口：落盘 NDJSON → 按 A/B/C 路由 → 广播 SSE 并返回 `{ ok, deliveredVia, conversationId, fallbackClipboard, deliveryNote, event, bridge }` |
| `POST {prefix}/ack` | `x-bridge-token` | 人类确认/关闭当前完工提醒，将 `lastCompletion.acknowledged` 置 `true` 并广播更新 |
| `POST {prefix}/agent/sync` | `x-bridge-token` | 本机 CLI 同步宿主 Agent 服务凭据到服务端内存与私有文件（不返回敏感凭据） |
| `GET {prefix}/agent/events?after=N&waitMs=25000&watcherId=...&conversationId=...` | 带 `x-bridge-token` 注册为可信值守者 | 通道 A 反应式长轮询：若存在 `seq > after` 立即返回，否则挂起至多 `waitMs` 毫秒并在新事件写入时 `< 20ms` 唤醒返回 |
| `POST {prefix}/agent/activity` | `x-bridge-token` | Agent 广播实时状态（`idle / working / writing / auditing / planning`）与进度文案 |
| `POST {prefix}/agent/complete` | `x-bridge-token` | Agent 显式推送持久化完工提醒，自动清理对应活跃任务并广播 `agent_completed` |

---

## 4. 安全边界（全适配器强制）

1. **监听边界**：默认仅监听 `127.0.0.1`；启用 `--lan` 时 Host 仅放行 `127.0.0.1`、`localhost`、`*.local`、RFC1918 私网（`10/8`、`172.16/12`、`192.168/16`）与 Tailscale CGNAT（`100.64/10`）。
2. **跨源防护**：带 `Origin` 头的请求必须与当前 `Host` 同源，防止恶意网页通过浏览器 CSRF 调用本机桥接器。
3. **零凭据泄漏**：`GET /status`、`GET /bootstrap`、SSE `hello` 与日志中严禁出现宿主 CSRF Token、API Key 或内部鉴权密钥。
4. **并发写安全**：事件追加必须经过进程内串行互斥锁，确保高并发派发下 `seq` 严格连续递增、NDJSON 不交错损坏。
