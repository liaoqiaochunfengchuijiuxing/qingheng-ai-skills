/**
 * agent-bridge / antigravity — 零外部依赖核心双向桥接引擎（Pure Node 18+ ESM）
 *
 * 实现协议：skills/automation/agent-bridge/protocol.md (v1)
 * 能力：
 *   - 通道 A（Hot Watcher）：NDJSON 持久化事件流 + 长轮询毫秒级唤醒同一活会话（0 空转 Token）
 *   - 通道 B（Cold Session）：直调本机 Antigravity ConversationService/CreateConversation + 自动轮询完工
 *   - 通道 C（Offline Fallback）：离线队列落盘 + 客户端剪贴板兜底提示
 *   - 下行闭环：跨刷新/跨设备持久化完工提醒（lastCompletion + SSE agent_completed + ack）
 *   - 两种集成方式：既可通过 createAntigravityBridge().handleRequest() 嵌入任意 Node/Express 服务，
 *     也可通过 bridge-server.mjs 作为独立 Sidecar 服务运行。
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { randomBytes } from 'node:crypto';

export function nowIso() {
  return new Date().toISOString();
}

export function isPrivateLanHost(hostHeader, expectedPort = 0) {
  if (!hostHeader) return false;
  const raw = String(hostHeader).trim();
  const idx = raw.lastIndexOf(':');
  const hostname = idx > -1 ? raw.slice(0, idx) : raw;
  const portPart = idx > -1 ? raw.slice(idx + 1) : '';
  if (expectedPort && portPart && String(expectedPort) !== portPart) return false;
  if (hostname === '127.0.0.1' || hostname === 'localhost' || hostname.endsWith('.local')) return true;
  // RFC1918 private LAN + CGNAT/Tailscale (100.64.0.0/10)
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true;
  const m172 = hostname.match(/^172\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/);
  if (m172 && Number(m172[1]) >= 16 && Number(m172[1]) <= 31) return true;
  const m100 = hostname.match(/^100\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/);
  if (m100 && Number(m100[1]) >= 64 && Number(m100[1]) <= 127) return true;
  return false;
}

export async function atomicWrite(filePath, content) {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
  const tmp = `${filePath}.tmp.${process.pid}.${randomBytes(3).toString('hex')}`;
  await fs.writeFile(tmp, content, 'utf8');
  try {
    await fs.rename(tmp, filePath);
  } catch (err) {
    // Windows fallback when concurrent reader momentarily holds handle
    if (err && (err.code === 'EPERM' || err.code === 'EBUSY')) {
      await fs.writeFile(filePath, content, 'utf8');
      await fs.unlink(tmp).catch(() => {});
    } else {
      await fs.unlink(tmp).catch(() => {});
      throw err;
    }
  }
}

async function readJsonSafe(filePath, fallbackFactory) {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return typeof fallbackFactory === 'function' ? fallbackFactory() : fallbackFactory;
  }
}

/* ================= 进程内串行互斥锁（保证并发 seq 严格单调） ================= */
const fileLocks = new Map();

async function withLock(lockKey, fn) {
  const prev = fileLocks.get(lockKey) || Promise.resolve();
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  fileLocks.set(lockKey, prev.then(() => gate));
  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}

/* ================= 持久化存储原语（均位于 dataDir 内） ================= */

export async function readEventsAfter(dataDir, afterSeq = 0) {
  const file = path.join(dataDir, 'events.ndjson');
  let raw = '';
  try {
    raw = await fs.readFile(file, 'utf8');
  } catch {
    return { latestSeq: 0, events: [] };
  }
  let latestSeq = 0;
  const events = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const obj = JSON.parse(trimmed);
      const s = Number(obj.seq || 0);
      if (s > latestSeq) latestSeq = s;
      if (s > afterSeq) events.push(obj);
    } catch {
      /* 忽略异常半行 */
    }
  }
  return { latestSeq, events };
}

export async function readRecentEvents(dataDir, limit = 30) {
  const { latestSeq, events } = await readEventsAfter(dataDir, 0);
  const capped = Math.max(1, Math.min(200, Number(limit) || 30));
  return { latestSeq, events: events.slice(-capped).reverse() };
}

export async function appendEvent(dataDir, payload) {
  const normDir = path.resolve(dataDir);
  return withLock(`evt:${normDir}`, async () => {
    const file = path.join(normDir, 'events.ndjson');
    await fs.mkdir(normDir, { recursive: true });
    const { latestSeq } = await readEventsAfter(normDir, Number.MAX_SAFE_INTEGER);
    const seq = latestSeq + 1;
    const record = {
      seq,
      id: `evt_${Date.now()}_${randomBytes(3).toString('hex')}`,
      createdAt: nowIso(),
      ...payload,
    };
    await fs.appendFile(file, JSON.stringify(record) + '\n', 'utf8');
    return record;
  });
}

export async function loadActivity(dataDir) {
  const file = path.join(dataDir, 'activity.json');
  return readJsonSafe(file, () => ({
    state: 'idle',
    agent: 'Antigravity',
    target: '',
    message: '等待外部工作台指令',
    updatedAt: nowIso(),
    lastCompletion: null,
    history: [],
  }));
}

export async function saveActivity(dataDir, patch) {
  const normDir = path.resolve(dataDir);
  return withLock(`act:${normDir}`, async () => {
    const file = path.join(normDir, 'activity.json');
    const cur = await loadActivity(normDir);
    const next = {
      ...cur,
      ...patch,
      updatedAt: nowIso(),
    };
    const entry = {
      state: next.state || 'idle',
      agent: next.agent || 'Antigravity',
      target: next.target || '',
      message: next.message || '',
      at: next.updatedAt,
    };
    next.history = [entry, ...(Array.isArray(cur.history) ? cur.history : [])].slice(0, 30);
    await atomicWrite(file, JSON.stringify(next, null, 2) + '\n');
    return next;
  });
}

export async function loadBridgeConfig(dataDir) {
  const file = path.join(dataDir, 'agy_bridge.json');
  const saved = await readJsonSafe(file, () => ({}));
  return {
    lsAddress: process.env.ANTIGRAVITY_LS_ADDRESS || saved.lsAddress || '',
    csrfToken: process.env.ANTIGRAVITY_CSRF_TOKEN || saved.csrfToken || '',
    projectId: process.env.ANTIGRAVITY_PROJECT_ID || saved.projectId || '',
    conversationId: process.env.ANTIGRAVITY_CONVERSATION_ID || saved.conversationId || '',
    updatedAt: saved.updatedAt || '',
  };
}

export async function saveBridgeConfig(dataDir, patch = {}) {
  const normDir = path.resolve(dataDir);
  return withLock(`cfg:${normDir}`, async () => {
    const file = path.join(normDir, 'agy_bridge.json');
    const cur = await loadBridgeConfig(normDir);
    const next = {
      lsAddress: patch.lsAddress !== undefined ? String(patch.lsAddress || '').trim() : cur.lsAddress,
      csrfToken: patch.csrfToken !== undefined ? String(patch.csrfToken || '').trim() : cur.csrfToken,
      projectId: patch.projectId !== undefined ? String(patch.projectId || '').trim() : cur.projectId,
      conversationId: patch.conversationId !== undefined ? String(patch.conversationId || '').trim() : cur.conversationId,
      updatedAt: nowIso(),
    };
    await atomicWrite(file, JSON.stringify(next, null, 2) + '\n');
    return next;
  });
}

export async function writeRuntimeInfo(dataDir, info) {
  const file = path.join(dataDir, 'runtime.json');
  const payload = {
    ...info,
    pid: process.pid,
    startedAt: nowIso(),
  };
  await atomicWrite(file, JSON.stringify(payload, null, 2) + '\n');
  return payload;
}

export async function readRuntimeInfo(dataDir) {
  return readJsonSafe(path.join(dataDir, 'runtime.json'), null);
}

/* ================= HTTP 请求体解析（兼容原生 http 与 Express） ================= */

function readBodyStream(req, maxBytes = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let raw = '';
    let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(Object.assign(new Error('请求体过大（超过 2MB 上限）'), { status: 413 }));
        req.destroy();
        return;
      }
      raw += chunk.toString('utf8');
    });
    req.on('end', () => resolve(raw));
    req.on('error', reject);
  });
}

async function readJsonBody(req) {
  // 兼容 Express/Koa 已提前解析 req.body 的场景
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body;
  }
  const raw = await readBodyStream(req);
  if (!raw.trim()) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw Object.assign(new Error('请求体 JSON 格式无效'), { status: 400 });
  }
}

/* ================= 默认新会话提示词生成器（可被宿主覆写） ================= */

function defaultBuildPrompt({ event, appName, dataDir }) {
  const lines = [
    `你正在接收来自「${appName}」外部工作台的直连任务（事件 #${event.seq}，任务 ${event.taskId}）。`,
    '',
    `- **任务标题**：${event.title}`,
    `- **任务类型**：\`${event.kind}\``,
    `- **来源渠道**：\`${event.source}\``,
    event.target ? `- **目标对象/路径**：\`${event.target}\`` : '',
    `- **具体指令**：${event.instruction}`,
  ].filter(Boolean);

  if (event.metadata && Object.keys(event.metadata).length > 0) {
    lines.push('', '### 附加结构化上下文', '```json', JSON.stringify(event.metadata, null, 2), '```');
  }

  lines.push(
    '',
    '### 完工回传要求（务必执行，外部网页将据此向用户弹出持久化验收提示）：',
    `1. 开始处理前可广播活跃态：\`python agy_bridge_cli.py activity --data-dir "${dataDir}" --state working --target "${event.target || ''}" --message "正在处理：${event.title}"\``,
    `2. 完成后务必运行：\`python agy_bridge_cli.py done --data-dir "${dataDir}" --task-id "${event.taskId}" --title "${event.title}" --target "${event.target || ''}" --summary "<简明完工结论>"\``,
  );
  return lines.join('\n');
}

/* ================= 核心桥接器工厂函数 ================= */

export async function createAntigravityBridge({
  dataDir,
  prefix = '/api/bridge',
  token = '',
  lanMode = false,
  pollMs = 2500,
  graceMs = 20000,
  appName = 'Agent Bridge',
  exposeBootstrap = true,
  bridgeConfigOverride = null,
  buildPrompt = null,
  onDispatch = null,
  onComplete = null,
  onAck = null,
  conversationServiceFetcher = null,
} = {}) {
  const resolvedDataDir = path.resolve(dataDir || path.join(process.cwd(), '.agent-bridge'));
  await fs.mkdir(resolvedDataDir, { recursive: true });

  const normPrefix = `/${String(prefix || '/api/bridge').replace(/^\/+|\/+$/g, '')}`;
  const sessionToken = String(token || '').trim() || randomBytes(24).toString('hex');

  const sseClients = new Set();
  const activeWatchers = new Map();       // watcherId -> { conversationId, connectedAt }
  const eventWaiters = new Set();         // () => void
  const activeConversations = new Map();  // conversationId -> job meta

  let watcherGraceUntil = 0;
  let lastWatcherConvId = '';
  let lastBroadcastSig = '';
  let closed = false;

  let bridgeConfig = bridgeConfigOverride
    ? { lsAddress: '', csrfToken: '', projectId: '', conversationId: '', ...bridgeConfigOverride }
    : await loadBridgeConfig(resolvedDataDir);

  function broadcast(eventName, payload) {
    const msg = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const res of sseClients) {
      if (res.writableLength > 1024 * 1024) {
        try { res.destroy(); } catch { /* ignore */ }
        sseClients.delete(res);
        continue;
      }
      try {
        res.write(msg);
      } catch {
        sseClients.delete(res);
      }
    }
  }

  function getPublicStatus() {
    const now = Date.now();
    const watcherOnline = activeWatchers.size > 0 || now < watcherGraceUntil;
    const hasSessionService = Boolean(bridgeConfig.lsAddress && bridgeConfig.csrfToken);
    const mode = watcherOnline ? 'hot_watcher' : (hasSessionService ? 'new_session' : 'offline');

    let boundConversationId = '';
    for (const w of activeWatchers.values()) {
      if (w.conversationId) {
        boundConversationId = w.conversationId;
        break;
      }
    }
    if (!boundConversationId) {
      boundConversationId = lastWatcherConvId || bridgeConfig.conversationId || '';
    }

    return {
      adapter: 'antigravity',
      appName,
      mode,
      watcherOnline,
      activeWatcherCount: activeWatchers.size,
      hasSessionService,
      hasConversationService: hasSessionService, // 兼容别称
      boundConversationId,
      activeJobs: [...activeConversations.values()].map(j => ({
        conversationId: j.conversationId,
        taskId: j.taskId,
        title: j.title,
        target: j.target,
        runState: j.runState,
        startedAt: j.startedAt,
      })),
    };
  }

  function emitStatusIfChanged(force = false) {
    const st = getPublicStatus();
    const sig = `${st.mode}|${st.activeWatcherCount}|${st.hasSessionService}|${st.activeJobs.length}|${st.boundConversationId}`;
    if (force || sig !== lastBroadcastSig) {
      lastBroadcastSig = sig;
      broadcast('bridge_status', st);
    }
    return st;
  }

  function wakeEventWaiters() {
    for (const wake of [...eventWaiters]) {
      eventWaiters.delete(wake);
      try { wake(); } catch { /* ignore */ }
    }
  }

  async function callConversationService(rpcMethod, payload) {
    if (!bridgeConfig.lsAddress || !bridgeConfig.csrfToken) {
      throw Object.assign(new Error('未配置 Antigravity ConversationService 地址或令牌'), { status: 503 });
    }
    const url = `http://${bridgeConfig.lsAddress}/product.v1.ConversationService/${rpcMethod}`;
    const headers = {
      'Content-Type': 'application/json',
      'Connect-Protocol-Version': '1',
      'x-antigravity-csrf-token': bridgeConfig.csrfToken,
    };
    const fetchImpl = conversationServiceFetcher || fetch;
    const ctrl = new AbortController();
    const timeout = setTimeout(() => ctrl.abort(), 8000);
    try {
      const resp = await fetchImpl(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload || {}),
        signal: ctrl.signal,
      });
      const text = await resp.text();
      let data = {};
      try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }
      if (!resp.ok) {
        throw Object.assign(
          new Error(data.message || data.error || `ConversationService ${rpcMethod} 失败 (${resp.status})`),
          { status: 502 },
        );
      }
      return data;
    } finally {
      clearTimeout(timeout);
    }
  }

  async function syncCredentials(patch = {}) {
    bridgeConfig = await saveBridgeConfig(resolvedDataDir, {
      lsAddress: patch.lsAddress,
      csrfToken: patch.csrfToken,
      projectId: patch.projectId,
      conversationId: patch.conversationId,
    });
    return emitStatusIfChanged(true);
  }

  async function updateActivity(patch = {}) {
    const act = await saveActivity(resolvedDataDir, {
      state: patch.state || 'working',
      agent: patch.agent || 'Antigravity',
      target: patch.target || '',
      message: String(patch.message || '').trim(),
    });
    broadcast('activity', act);
    return act;
  }

  async function recordCompletion({
    taskId = '',
    conversationId = '',
    title = '',
    target = '',
    summary = 'Agent 已完成任务，请验收。',
    actionLabel = '',
    actionUrl = '',
    meta = {},
  } = {}) {
    const cleanSummary = String(summary || 'Agent 已完成任务，请验收。').trim();
    const completion = {
      id: `cmp_${Date.now()}_${randomBytes(3).toString('hex')}`,
      taskId: String(taskId || '').trim(),
      conversationId: String(conversationId || '').trim(),
      title: String(title || '').trim(),
      target: String(target || '').trim(),
      summary: cleanSummary,
      actionLabel: String(actionLabel || '').trim(),
      actionUrl: String(actionUrl || '').trim(),
      meta: meta && typeof meta === 'object' ? meta : {},
      completedAt: nowIso(),
      acknowledged: false,
    };

    if (completion.conversationId) {
      activeConversations.delete(completion.conversationId);
    }
    if (completion.taskId) {
      for (const [cid, job] of activeConversations.entries()) {
        if (job.taskId === completion.taskId) activeConversations.delete(cid);
      }
    }

    const act = await saveActivity(resolvedDataDir, {
      state: 'idle',
      target: completion.target,
      message: `已完成：${cleanSummary}`,
      lastCompletion: completion,
    });

    broadcast('agent_completed', completion);
    broadcast('activity', act);
    emitStatusIfChanged(true);

    if (typeof onComplete === 'function') {
      try { await onComplete({ completion, activity: act }); } catch { /* host hook error isolated */ }
    }
    return { completion, activity: act };
  }

  async function ackCompletion() {
    const cur = await loadActivity(resolvedDataDir);
    if (!cur.lastCompletion) {
      return { ok: true, activity: cur };
    }
    const next = await saveActivity(resolvedDataDir, {
      lastCompletion: { ...cur.lastCompletion, acknowledged: true },
    });
    broadcast('activity', next);
    if (typeof onAck === 'function') {
      try { await onAck({ activity: next }); } catch { /* ignore */ }
    }
    return { ok: true, activity: next };
  }

  async function dispatch(body = {}) {
    const kind = String(body.kind || 'custom').trim() || 'custom';
    const source = String(body.source || 'web').trim() || 'web';
    const deliveryReq = ['auto', 'current', 'new_session'].includes(body.delivery) ? body.delivery : 'auto';
    const modelTier = String(body.model || 'pro').trim() || 'pro';
    const target = String(body.target || '').trim();
    const instruction = String(body.instruction || '').trim();
    const title = String(body.title || '').trim() || instruction.slice(0, 36) || '外部直连指令';
    if (!instruction && !title) {
      throw Object.assign(new Error('instruction 或 title 至少填写一项'), { status: 400 });
    }
    const taskId = String(body.taskId || '').trim() || `task_${Date.now()}_${randomBytes(3).toString('hex')}`;
    const metadata = body.metadata && typeof body.metadata === 'object' ? body.metadata : {};

    // 1. 持久化落盘（严格单调递增 seq）
    const event = await appendEvent(resolvedDataDir, {
      type: 'bridge_dispatch',
      taskId,
      kind,
      source,
      delivery: deliveryReq,
      title,
      instruction: instruction || title,
      target,
      metadata,
    });

    // 2. 三层渐进路由：Channel A -> Channel B -> Channel C
    const stNow = getPublicStatus();
    const wantHot = deliveryReq === 'current' || (deliveryReq === 'auto' && stNow.watcherOnline);
    const wantNew = deliveryReq === 'new_session'
      || (deliveryReq === 'auto' && !stNow.watcherOnline && stNow.hasSessionService);

    let deliveredVia = 'offline_inbox';
    let conversationId = '';
    let fallbackClipboard = false;
    let deliveryNote = '';

    if (wantHot && stNow.watcherOnline) {
      deliveredVia = 'hot_watcher';
      conversationId = stNow.boundConversationId;
      wakeEventWaiters();
      await updateActivity({
        state: 'working',
        target,
        message: `已直达当前热值守会话 · 正在处理：${title}`,
      });
      deliveryNote = '已直达当前值守中的 Antigravity 会话，正在处理；完工后网页端将自动弹出验收提示。';
    } else if (wantNew && stNow.hasSessionService) {
      try {
        const promptText = typeof buildPrompt === 'function'
          ? await buildPrompt({ event, config: bridgeConfig, appName, dataDir: resolvedDataDir })
          : defaultBuildPrompt({ event, appName, dataDir: resolvedDataDir });
        const createPayload = {
          title: `${appName} · ${title}`.slice(0, 64),
          model: modelTier,
          tags: ['agent-bridge'],
          prompt: [{ text: String(promptText) }],
        };
        if (bridgeConfig.projectId) createPayload.projectId = bridgeConfig.projectId;
        const created = await callConversationService('CreateConversation', createPayload);
        conversationId = created?.conversation?.id || '';
        deliveredVia = 'new_session';
        if (conversationId) {
          activeConversations.set(conversationId, {
            conversationId,
            taskId,
            title,
            target,
            runState: created?.conversation?.state?.runState || 'RUN_STATE_RUNNING',
            seenRunning: true,
            startedAt: nowIso(),
          });
        }
        await updateActivity({
          state: 'working',
          target,
          message: `已自动拉起新 Antigravity 会话处理：${title}`,
        });
        deliveryNote = '已自动拉起新的 Antigravity 独立会话执行，完工后网页端将自动弹出验收提示。';
      } catch (err) {
        deliveredVia = 'offline_inbox';
        fallbackClipboard = true;
        wakeEventWaiters();
        deliveryNote = `自动拉起新会话失败（${err.message}），事件已持久化入队，可复制指令手动发给会话。`;
      }
    } else {
      deliveredVia = 'offline_inbox';
      fallbackClipboard = true;
      wakeEventWaiters();
      deliveryNote = deliveryReq === 'current'
        ? '当前暂无热值守中的 Antigravity 会话，指令已入队等待接管；也可复制指令手动粘贴。'
        : '当前未直连 Antigravity，指令已持久化写入队列，请复制指令粘贴给 Agent 或先启动 watch。';
    }

    const bridgeAfter = emitStatusIfChanged(true);
    broadcast('dispatch_created', { event, deliveredVia, conversationId });

    if (typeof onDispatch === 'function') {
      try { await onDispatch({ event, deliveredVia, conversationId }); } catch { /* host hook isolated */ }
    }

    return {
      ok: true,
      deliveredVia,
      conversationId,
      fallbackClipboard,
      deliveryNote,
      event,
      bridge: bridgeAfter,
    };
  }

  /* ================= 后台定时器：状态刷新 + Channel B 完工自动侦测 ================= */
  const statusTimer = setInterval(() => {
    if (closed) return;
    emitStatusIfChanged(false);
  }, Math.max(500, Math.min(2000, pollMs)));
  statusTimer.unref();

  const convPollTimer = setInterval(async () => {
    if (closed || activeConversations.size === 0 || !bridgeConfig.lsAddress || !bridgeConfig.csrfToken) return;
    for (const [cid, job] of [...activeConversations.entries()]) {
      try {
        const res = await callConversationService('GetConversation', { conversationId: cid });
        const conv = res?.conversation || res;
        const rs = conv?.state?.runState || '';
        job.runState = rs || job.runState;
        if (rs === 'RUN_STATE_RUNNING') {
          job.seenRunning = true;
        } else if (rs === 'RUN_STATE_IDLE' && job.seenRunning) {
          const convSummary = conv?.state?.summary ? `（${conv.state.summary}）` : '';
          await recordCompletion({
            taskId: job.taskId,
            conversationId: cid,
            title: job.title,
            target: job.target,
            summary: `Antigravity 独立会话已完成：${job.title}${convSummary}`,
          });
        }
      } catch {
        /* 忽略瞬态轮询抖动，下一周期继续侦测 */
      }
    }
  }, Math.max(300, pollMs));
  convPollTimer.unref();

  /* ================= 统一 HTTP 路由处理器（可零入侵挂载进任意 Node 服务） ================= */
  async function handleRequest(req, res, { checkHost = false, expectedPort = 0 } = {}) {
    const rawHost = req.headers.host || '127.0.0.1';
    const url = new URL(req.url || '/', `http://${rawHost}`);
    const pathname = decodeURIComponent(url.pathname);
    if (pathname !== normPrefix && !pathname.startsWith(`${normPrefix}/`)) {
      return false;
    }

    const method = (req.method || 'GET').toUpperCase();
    const subPath = pathname.slice(normPrefix.length) || '/';

    const sendJson = (status, data) => {
      if (res.writableEnded) return;
      res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(JSON.stringify(data));
    };

    if (checkHost) {
      const allowedLoopback = expectedPort
        ? new Set([`127.0.0.1:${expectedPort}`, `localhost:${expectedPort}`])
        : new Set(['127.0.0.1', 'localhost']);
      const hostOk = allowedLoopback.has(rawHost)
        || (!expectedPort && /^((127\.0\.0\.1)|localhost)(:\d+)?$/.test(rawHost))
        || (lanMode && isPrivateLanHost(rawHost, expectedPort));
      if (!hostOk) {
        sendJson(403, { error: lanMode ? '仅允许本机或局域网私有地址访问' : '仅允许本机回环地址访问（如需局域网访问请开启 lanMode）' });
        return true;
      }
    }

    if (req.headers.origin) {
      const validOrigins = new Set([`http://${rawHost}`, `https://${rawHost}`]);
      if (!validOrigins.has(req.headers.origin)) {
        sendJson(403, { error: '禁止跨源请求' });
        return true;
      }
    }

    const reqToken = String(req.headers['x-bridge-token'] || req.headers['x-studio-token'] || '');
    if (!['GET', 'HEAD'].includes(method) && reqToken !== sessionToken) {
      sendJson(403, { error: '写操作需要有效的请求头令牌 x-bridge-token' });
      return true;
    }

    try {
      // 1. GET /status — 公共安全状态（绝不泄露凭据）
      if (subPath === '/status' && method === 'GET') {
        const [{ latestSeq }, activity] = await Promise.all([
          readEventsAfter(resolvedDataDir, Number.MAX_SAFE_INTEGER),
          loadActivity(resolvedDataDir),
        ]);
        sendJson(200, {
          ...getPublicStatus(),
          latestSeq,
          activity,
          lastCompletion: activity.lastCompletion || null,
        });
        return true;
      }

      // 2. GET /bootstrap — 同源前端引导（返回令牌 + 状态 + 历史）
      if (subPath === '/bootstrap' && method === 'GET') {
        if (!exposeBootstrap) {
          sendJson(404, { error: 'bootstrap 接口已由宿主服务禁用' });
          return true;
        }
        const [{ latestSeq, events }, activity] = await Promise.all([
          readRecentEvents(resolvedDataDir, 30),
          loadActivity(resolvedDataDir),
        ]);
        sendJson(200, {
          appName,
          prefix: normPrefix,
          sessionToken,
          status: {
            ...getPublicStatus(),
            latestSeq,
            lastCompletion: activity.lastCompletion || null,
          },
          activity,
          history: events,
        });
        return true;
      }

      // 3. GET /history — 最近事件记录
      if (subPath === '/history' && method === 'GET') {
        const limit = Number(url.searchParams.get('limit') || 30);
        const data = await readRecentEvents(resolvedDataDir, limit);
        sendJson(200, data);
        return true;
      }

      // 4. GET /stream — 实时 SSE 事件流
      if (subPath === '/stream' && method === 'GET') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-store',
          'Connection': 'keep-alive',
          'X-Accel-Buffering': 'no',
        });
        const [{ latestSeq }, activity] = await Promise.all([
          readEventsAfter(resolvedDataDir, Number.MAX_SAFE_INTEGER),
          loadActivity(resolvedDataDir),
        ]);
        res.write(
          `event: hello\ndata: ${JSON.stringify({
            bridge: { ...getPublicStatus(), latestSeq },
            activity,
            lastCompletion: activity.lastCompletion || null,
          })}\n\n`,
        );
        sseClients.add(res);
        req.on('close', () => sseClients.delete(res));
        return true;
      }

      // 5. POST /dispatch — 外部下发指令/需求/审稿意见
      if (subPath === '/dispatch' && method === 'POST') {
        const body = await readJsonBody(req);
        const result = await dispatch(body);
        sendJson(200, result);
        return true;
      }

      // 6. POST /ack — 人类确认/关闭完工提醒
      if (subPath === '/ack' && method === 'POST') {
        const result = await ackCompletion();
        sendJson(200, result);
        return true;
      }

      // 7. POST /agent/sync — 本机 CLI 同步 Antigravity LS 凭据（仅落盘私有目录）
      if (subPath === '/agent/sync' && method === 'POST') {
        const body = await readJsonBody(req);
        const bridge = await syncCredentials(body);
        sendJson(200, { ok: true, bridge });
        return true;
      }

      // 8. GET /agent/events — 通道 A 热值守反应式长轮询
      if (subPath === '/agent/events' && method === 'GET') {
        const afterSeq = Math.max(0, Number(url.searchParams.get('after') || 0) || 0);
        const waitMs = Math.min(25000, Math.max(0, Number(url.searchParams.get('waitMs') || 0) || 0));
        const watcherId = String(url.searchParams.get('watcherId') || '').trim();
        const convId = String(url.searchParams.get('conversationId') || '').trim();
        const isTrustedWatcher = Boolean(watcherId) && reqToken === sessionToken;

        if (isTrustedWatcher) {
          activeWatchers.set(watcherId, { conversationId: convId, connectedAt: Date.now() });
          if (convId) lastWatcherConvId = convId;
          watcherGraceUntil = Date.now() + Math.max(graceMs, 25000);
          emitStatusIfChanged(false);
        }

        const cleanupWatcher = () => {
          if (isTrustedWatcher) {
            activeWatchers.delete(watcherId);
            watcherGraceUntil = Date.now() + graceMs;
            emitStatusIfChanged(false);
          }
        };

        let snap = await readEventsAfter(resolvedDataDir, afterSeq);
        if (snap.events.length > 0 || waitMs === 0) {
          cleanupWatcher();
          sendJson(200, { ...snap, watcherOnline: getPublicStatus().watcherOnline });
          return true;
        }

        await new Promise(resolve => {
          let done = false;
          const finish = () => {
            if (done) return;
            done = true;
            clearTimeout(timer);
            eventWaiters.delete(finish);
            req.off('close', finish);
            resolve();
          };
          const timer = setTimeout(finish, waitMs);
          eventWaiters.add(finish);
          req.on('close', finish);
        });

        cleanupWatcher();
        if (res.writableEnded || req.destroyed) return true;
        snap = await readEventsAfter(resolvedDataDir, afterSeq);
        sendJson(200, { ...snap, watcherOnline: getPublicStatus().watcherOnline });
        return true;
      }

      // 9. POST /agent/activity — Agent 广播实时活跃进度
      if (subPath === '/agent/activity' && method === 'POST') {
        const body = await readJsonBody(req);
        const act = await updateActivity(body);
        sendJson(200, { ok: true, activity: act });
        return true;
      }

      // 10. POST /agent/complete — Agent 推送持久化完工验收提醒
      if (subPath === '/agent/complete' && method === 'POST') {
        const body = await readJsonBody(req);
        const result = await recordCompletion(body);
        sendJson(200, { ok: true, ...result });
        return true;
      }

      sendJson(404, { error: `未知桥接接口：${method} ${pathname}` });
      return true;
    } catch (err) {
      const status = err.status || (err.code === 'ENOENT' ? 404 : 500);
      sendJson(status, { error: err.message || '桥接服务异常' });
      return true;
    }
  }

  async function writeRuntime(meta) {
    return writeRuntimeInfo(resolvedDataDir, {
      ...meta,
      prefix: normPrefix,
      token: sessionToken,
      dataDir: resolvedDataDir,
    });
  }

  async function close() {
    closed = true;
    clearInterval(statusTimer);
    clearInterval(convPollTimer);
    wakeEventWaiters();
    for (const c of sseClients) {
      try { c.end(); } catch { /* ignore */ }
    }
    sseClients.clear();
  }

  return {
    dataDir: resolvedDataDir,
    prefix: normPrefix,
    sessionToken,
    handleRequest,
    dispatch,
    recordCompletion,
    ackCompletion,
    updateActivity,
    syncCredentials,
    getPublicStatus,
    broadcast,
    writeRuntime,
    close,
  };
}
