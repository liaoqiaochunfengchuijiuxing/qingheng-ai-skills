/**
 * agent-bridge / antigravity — 自动化集成测试套件（Pure Node node:test）
 * 运行：node --test tests/bridge.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import {
  appendEvent,
  createAntigravityBridge,
  readEventsAfter,
} from '../bridge-core.mjs';
import { startBridgeServer } from '../bridge-server.mjs';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const AGY_DIR = path.dirname(TESTS_DIR);
const CLI_PATH = path.join(AGY_DIR, 'agy_bridge_cli.py');

async function makeTempDir(prefix = 'agy-bridge-test-') {
  return fs.mkdtemp(path.join(os.tmpdir(), prefix));
}

async function apiJson(url, { method = 'GET', token = '', headers = {}, body = undefined } = {}) {
  const h = { Accept: 'application/json', ...headers };
  if (token) h['x-bridge-token'] = token;
  if (body !== undefined) h['Content-Type'] = 'application/json';
  const resp = await fetch(url, {
    method,
    headers: h,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await resp.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: resp.status, data, headers: resp.headers };
}

function collectSseEvents(url, { stopOnEvent = '', timeoutMs = 6000 } = {}) {
  return new Promise((resolve, reject) => {
    const events = [];
    const req = http.get(url, res => {
      let buf = '';
      res.setEncoding('utf8');
      const timer = setTimeout(() => {
        req.destroy();
        resolve(events);
      }, timeoutMs);
      res.on('data', chunk => {
        buf += chunk;
        let idx;
        while ((idx = buf.indexOf('\n\n')) !== -1) {
          const block = buf.slice(0, idx);
          buf = buf.slice(idx + 2);
          let evName = 'message';
          const dataLines = [];
          for (const line of block.split('\n')) {
            if (line.startsWith('event:')) evName = line.slice(6).trim();
            else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
          }
          let parsed = dataLines.join('\n');
          try { parsed = JSON.parse(parsed); } catch { /* raw */ }
          events.push({ event: evName, data: parsed });
          if (stopOnEvent && evName === stopOnEvent) {
            clearTimeout(timer);
            req.destroy();
            resolve(events);
            return;
          }
        }
      });
      res.on('error', () => {
        clearTimeout(timer);
        resolve(events);
      });
    });
    req.on('error', err => {
      if (events.length > 0) resolve(events);
      else reject(err);
    });
  });
}

test('1. 并发 appendEvent 严格单调递增且不丢不乱序', async () => {
  const dir = await makeTempDir();
  try {
    const results = await Promise.all(
      Array.from({ length: 10 }, (_, i) => appendEvent(dir, { type: 'bridge_dispatch', title: `任务 ${i + 1}` })),
    );
    const seqs = results.map(r => r.seq).sort((a, b) => a - b);
    assert.deepEqual(seqs, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const snap = await readEventsAfter(dir, 7);
    assert.equal(snap.latestSeq, 10);
    assert.deepEqual(snap.events.map(e => e.seq), [8, 9, 10]);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('2. 安全防线：无令牌 403、跨源 403、公开状态绝不泄露 CSRF 与 LS 地址', async () => {
  const dir = await makeTempDir();
  const inst = await startBridgeServer({
    port: 0,
    dataDir: dir,
    bridgeConfigOverride: {
      lsAddress: '127.0.0.1:49999',
      csrfToken: 'super-secret-csrf-do-not-leak',
      projectId: 'proj_1',
      conversationId: 'conv_abc',
    },
  });
  try {
    const st = await apiJson(`${inst.url}/api/bridge/status`);
    assert.equal(st.status, 200);
    const serialized = JSON.stringify(st.data);
    assert.equal(serialized.includes('super-secret-csrf-do-not-leak'), false);
    assert.equal(serialized.includes('127.0.0.1:49999'), false);
    assert.equal(st.data.hasSessionService, true);
    assert.equal(st.data.mode, 'new_session');

    // 无 token 写操作必须 403
    const noTok = await apiJson(`${inst.url}/api/bridge/dispatch`, {
      method: 'POST',
      body: { instruction: '非法调用' },
    });
    assert.equal(noTok.status, 403);

    // 跨源 Origin 必须 403
    const crossOrigin = await apiJson(`${inst.url}/api/bridge/dispatch`, {
      method: 'POST',
      token: inst.sessionToken,
      headers: { Origin: 'https://evil.example.com' },
      body: { instruction: '跨源攻击' },
    });
    assert.equal(crossOrigin.status, 403);
  } finally {
    await inst.close();
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('3. 通道 A 热值守长轮询毫秒级唤醒 + 宽限期防闪烁 + 完工提醒跨刷新持久化与 ack', async () => {
  const dir = await makeTempDir();
  const inst = await startBridgeServer({
    port: 0,
    dataDir: dir,
    graceMs: 800,
    bridgeConfigOverride: { lsAddress: '', csrfToken: '', projectId: '', conversationId: '' },
  });
  try {
    // 1. 建立通道 A 长轮询
    const t0 = Date.now();
    const pollPromise = apiJson(
      `${inst.url}/api/bridge/agent/events?after=0&waitMs=5000&watcherId=w_test_1&conversationId=conv_hot_1`,
      { token: inst.sessionToken },
    );

    // 等待长轮询注册上线
    await new Promise(r => setTimeout(r, 80));
    const stOnline = await apiJson(`${inst.url}/api/bridge/status`);
    assert.equal(stOnline.data.mode, 'hot_watcher');
    assert.equal(stOnline.data.watcherOnline, true);
    assert.equal(stOnline.data.boundConversationId, 'conv_hot_1');

    // 2. 网页端发起派发 → 应立即走 hot_watcher 并在 <500ms 内唤醒长轮询
    const disp = await apiJson(`${inst.url}/api/bridge/dispatch`, {
      method: 'POST',
      token: inst.sessionToken,
      body: {
        title: '精修首页文案',
        target: 'README.md',
        instruction: '把第一段改得更简洁',
        delivery: 'auto',
      },
    });
    assert.equal(disp.status, 200);
    assert.equal(disp.data.deliveredVia, 'hot_watcher');
    assert.equal(disp.data.fallbackClipboard, false);

    const pollRes = await pollPromise;
    const elapsed = Date.now() - t0;
    assert.equal(pollRes.status, 200);
    assert.equal(pollRes.data.events.length, 1);
    assert.equal(pollRes.data.events[0].seq, 1);
    assert.equal(pollRes.data.events[0].title, '精修首页文案');
    assert.ok(elapsed < 1500, `热唤醒耗时过长：${elapsed}ms`);

    // 3. 刚返回后仍在宽限期内，状态灯不应闪断
    const stGrace = await apiJson(`${inst.url}/api/bridge/status`);
    assert.equal(stGrace.data.watcherOnline, true);

    // 4. Agent 推送完工提醒并订阅验证 SSE
    const ssePromise = collectSseEvents(`${inst.url}/api/bridge/stream`, { stopOnEvent: 'agent_completed', timeoutMs: 3000 });
    await new Promise(r => setTimeout(r, 60));
    const comp = await apiJson(`${inst.url}/api/bridge/agent/complete`, {
      method: 'POST',
      token: inst.sessionToken,
      body: {
        taskId: disp.data.event.taskId,
        title: '精修首页文案',
        target: 'README.md',
        summary: '已完成首段精修，字数压缩 35%。',
        actionLabel: '查看 Diff',
      },
    });
    assert.equal(comp.status, 200);
    assert.equal(comp.data.completion.acknowledged, false);

    const sseEvs = await ssePromise;
    assert.ok(sseEvs.some(e => e.event === 'agent_completed' && e.data.summary.includes('首段精修')));
  } finally {
    await inst.close();
  }

  // 5. 模拟服务重启 / 页面刷新：lastCompletion 仍持久化保持未确认态，直到 ack
  const inst2 = await startBridgeServer({
    port: 0,
    dataDir: dir,
    bridgeConfigOverride: { lsAddress: '', csrfToken: '', projectId: '', conversationId: '' },
  });
  try {
    const stAfterRestart = await apiJson(`${inst2.url}/api/bridge/status`);
    assert.equal(stAfterRestart.data.lastCompletion.acknowledged, false);
    assert.ok(stAfterRestart.data.lastCompletion.summary.includes('首段精修'));

    const ack = await apiJson(`${inst2.url}/api/bridge/ack`, {
      method: 'POST',
      token: inst2.sessionToken,
      body: {},
    });
    assert.equal(ack.status, 200);
    assert.equal(ack.data.activity.lastCompletion.acknowledged, true);
  } finally {
    await inst2.close();
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('4. 通道 B Mock ConversationService 拉起新会话并自动轮询侦测 RUN_STATE_IDLE 推送完工 SSE', async () => {
  const dir = await makeTempDir();
  let pollCount = 0;
  const mockRpcCalls = [];

  // Mock 本机 Antigravity ConversationService
  const mockLs = http.createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const body = raw ? JSON.parse(raw) : {};
    mockRpcCalls.push({ url: req.url, csrf: req.headers['x-antigravity-csrf-token'], body });

    res.writeHead(200, { 'Content-Type': 'application/json' });
    if (req.url.endsWith('/CreateConversation')) {
      res.end(JSON.stringify({
        conversation: { id: 'conv_spawned_999', state: { runState: 'RUN_STATE_RUNNING' } },
      }));
      return;
    }
    if (req.url.endsWith('/GetConversation')) {
      pollCount++;
      const runState = pollCount >= 2 ? 'RUN_STATE_IDLE' : 'RUN_STATE_RUNNING';
      res.end(JSON.stringify({
        conversation: {
          id: 'conv_spawned_999',
          state: { runState, summary: '已修复 2 个边界用例' },
        },
      }));
      return;
    }
    res.end(JSON.stringify({}));
  });
  await new Promise(resolve => mockLs.listen(0, '127.0.0.1', resolve));
  const mockAddr = `127.0.0.1:${mockLs.address().port}`;

  const inst = await startBridgeServer({
    port: 0,
    dataDir: dir,
    pollMs: 320,
    bridgeConfigOverride: {
      lsAddress: mockAddr,
      csrfToken: 'mock-csrf-xyz',
      projectId: 'proj_demo',
      conversationId: '',
    },
  });

  try {
    const ssePromise = collectSseEvents(`${inst.url}/api/bridge/stream`, { stopOnEvent: 'agent_completed', timeoutMs: 4000 });
    await new Promise(r => setTimeout(r, 60));

    const disp = await apiJson(`${inst.url}/api/bridge/dispatch`, {
      method: 'POST',
      token: inst.sessionToken,
      body: {
        title: '后台跑回归',
        instruction: '执行全套回归测试并修复失败用例',
        delivery: 'auto',
      },
    });
    assert.equal(disp.status, 200);
    assert.equal(disp.data.deliveredVia, 'new_session');
    assert.equal(disp.data.conversationId, 'conv_spawned_999');

    const createCall = mockRpcCalls.find(c => c.url.endsWith('/CreateConversation'));
    assert.ok(createCall);
    assert.equal(createCall.csrf, 'mock-csrf-xyz');
    assert.equal(createCall.body.projectId, 'proj_demo');

    const sseEvs = await ssePromise;
    const completedEv = sseEvs.find(e => e.event === 'agent_completed');
    assert.ok(completedEv, '应自动推送 agent_completed SSE 事件');
    assert.equal(completedEv.data.conversationId, 'conv_spawned_999');
    assert.ok(completedEv.data.summary.includes('已修复 2 个边界用例'));
  } finally {
    await inst.close();
    await new Promise(resolve => mockLs.close(resolve));
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('5. 通道 C 离线降级与嵌入式宿主服务器挂载（createAntigravityBridge.handleRequest）', async () => {
  const dir = await makeTempDir();
  const hookLog = [];

  const bridge = await createAntigravityBridge({
    dataDir: dir,
    prefix: '/custom-bridge',
    appName: '宿主业务平台',
    bridgeConfigOverride: { lsAddress: '', csrfToken: '', projectId: '', conversationId: '' },
    onDispatch: ({ event, deliveredVia }) => hookLog.push(`dispatch:${event.seq}:${deliveredVia}`),
    onComplete: ({ completion }) => hookLog.push(`complete:${completion.summary}`),
  });

  const hostServer = http.createServer(async (req, res) => {
    if (await bridge.handleRequest(req, res)) return;
    if (req.url === '/api/host-ping') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ host: 'ok' }));
      return;
    }
    res.writeHead(404);
    res.end();
  });
  await new Promise(resolve => hostServer.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${hostServer.address().port}`;

  try {
    // 宿主原路由不受影响
    const ping = await apiJson(`${baseUrl}/api/host-ping`);
    assert.equal(ping.status, 200);
    assert.equal(ping.data.host, 'ok');

    // 离线模式下自动降级为 offline_inbox
    const disp = await apiJson(`${baseUrl}/custom-bridge/dispatch`, {
      method: 'POST',
      token: bridge.sessionToken,
      body: { instruction: '离线测试任务' },
    });
    assert.equal(disp.status, 200);
    assert.equal(disp.data.deliveredVia, 'offline_inbox');
    assert.equal(disp.data.fallbackClipboard, true);

    await bridge.recordCompletion({ summary: '宿主内手动完工' });
    assert.deepEqual(hookLog, ['dispatch:1:offline_inbox', 'complete:宿主内手动完工']);
  } finally {
    await bridge.close();
    await new Promise(resolve => hostServer.close(resolve));
    await fs.rm(dir, { recursive: true, force: true });
  }
});

function runCmd(cmd, args, { env } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { env });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', d => { stdout += d.toString('utf8'); });
    child.stderr.on('data', d => { stderr += d.toString('utf8'); });
    child.on('error', reject);
    child.on('close', status => resolve({ status, stdout, stderr }));
  });
}

test('6. Python agy_bridge_cli.py 全链路联调（sync → watch 唤醒 → activity → done → status）', async () => {
  const dir = await makeTempDir();
  const inst = await startBridgeServer({
    port: 0,
    dataDir: dir,
    bridgeConfigOverride: { lsAddress: '', csrfToken: '', projectId: '', conversationId: '' },
  });

  const pyCmd = process.platform === 'win32' ? 'python' : 'python3';
  const env = {
    ...process.env,
    ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:45555',
    ANTIGRAVITY_CSRF_TOKEN: 'cli-secret-token',
    ANTIGRAVITY_PROJECT_ID: 'proj_cli',
    ANTIGRAVITY_CONVERSATION_ID: 'conv_cli_live',
  };

  try {
    // 1. sync
    const syncRes = await runCmd(pyCmd, [CLI_PATH, 'sync', '--data-dir', dir], { env });
    assert.equal(syncRes.status, 0, syncRes.stderr || syncRes.stdout);
    const syncJson = JSON.parse(syncRes.stdout);
    assert.equal(syncJson.ok, true);
    assert.equal(syncJson.bridge.hasSessionService, true);
    assert.equal(syncRes.stdout.includes('cli-secret-token'), false);

    // 2. 启动 watch 子进程（合批设为 100ms 加速测试）
    const watchChild = spawn(
      pyCmd,
      [CLI_PATH, 'watch', '--data-dir', dir, '--after-seq', '0', '--timeout', '15', '--coalesce-ms', '100'],
      { env },
    );
    let watchOut = '';
    let watchErr = '';
    watchChild.stdout.on('data', d => { watchOut += d.toString('utf8'); });
    watchChild.stderr.on('data', d => { watchErr += d.toString('utf8'); });
    const watchExit = new Promise(resolve => watchChild.on('close', code => resolve(code)));

    // 等待 watch 上线并被服务端识别为 hot_watcher
    let online = false;
    for (let i = 0; i < 30; i++) {
      const st = await apiJson(`${inst.url}/api/bridge/status`);
      if (st.data.watcherOnline) { online = true; break; }
      await new Promise(r => setTimeout(r, 100));
    }
    assert.equal(online, true, 'agy_bridge_cli.py watch 应成功注册为在线热值守');

    // 3. 通过 CLI dispatch 发送指令，验证走通道 A 热唤醒
    const d1 = await runCmd(
      pyCmd,
      [CLI_PATH, 'dispatch', '--data-dir', dir, '--source', 'wechat', '--title', '微信消息1', '--instruction', '帮我看下日志'],
      { env },
    );
    assert.equal(d1.status, 0, d1.stderr || d1.stdout);
    assert.equal(JSON.parse(d1.stdout).deliveredVia, 'hot_watcher');

    const code = await watchExit;
    assert.equal(code, 0, watchErr);
    const woke = JSON.parse(watchOut);
    assert.equal(woke.event, 'bridge_dispatch');
    assert.equal(woke.newMaxSeq, 1);
    assert.equal(woke.events[0].source, 'wechat');

    // 4. activity & done
    const actRes = await runCmd(
      pyCmd,
      [CLI_PATH, 'activity', '--data-dir', dir, '--state', 'working', '--message', '正在分析日志'],
      { env },
    );
    assert.equal(actRes.status, 0, actRes.stderr || actRes.stdout);

    const doneRes = await runCmd(
      pyCmd,
      [CLI_PATH, 'done', '--data-dir', dir, '--task-id', woke.events[0].taskId, '--summary', '日志分析完成，无报错'],
      { env },
    );
    assert.equal(doneRes.status, 0, doneRes.stderr || doneRes.stdout);

    // 5. status 验证完工状态已持久化送达
    const stRes = await runCmd(pyCmd, [CLI_PATH, 'status', '--data-dir', dir], { env });
    assert.equal(stRes.status, 0, stRes.stderr || stRes.stdout);
    const stJson = JSON.parse(stRes.stdout);
    assert.equal(stJson.lastCompletion.acknowledged, false);
    assert.ok(stJson.lastCompletion.summary.includes('日志分析完成'));
  } finally {
    await inst.close();
    await fs.rm(dir, { recursive: true, force: true });
  }
});
