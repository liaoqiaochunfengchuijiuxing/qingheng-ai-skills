#!/usr/bin/env node
/**
 * agent-bridge / antigravity — 独立 Sidecar 启动入口（Pure Node 18+ ESM · 零外部依赖）
 *
 * 用法：
 *   node bridge-server.mjs --port 5280 --data-dir ./.agent-bridge [--lan] [--token <secret>] [--app-name "My Studio"] [--no-ui]
 *
 * 适用场景：
 *   - 30 秒体验与联调演示（内置 / 演示台 demo.html）
 *   - 作为独立边车服务给 Python / Go / 静态网页 / 微信 / 飞书 / 钉钉 / Telegram / Webhook 统一接入 Antigravity
 */

import http from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createAntigravityBridge, isPrivateLanHost } from './bridge-core.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB_DIR = path.join(HERE, 'web');

const STATIC_ASSETS = new Map([
  ['/', { file: 'demo.html', mime: 'text/html; charset=utf-8' }],
  ['/index.html', { file: 'demo.html', mime: 'text/html; charset=utf-8' }],
  ['/demo.html', { file: 'demo.html', mime: 'text/html; charset=utf-8' }],
  ['/demo.js', { file: 'demo.js', mime: 'text/javascript; charset=utf-8' }],
  ['/bridge-client.js', { file: 'bridge-client.js', mime: 'text/javascript; charset=utf-8' }],
  ['/bridge-widget.js', { file: 'bridge-widget.js', mime: 'text/javascript; charset=utf-8' }],
  ['/bridge-widget.css', { file: 'bridge-widget.css', mime: 'text/css; charset=utf-8' }],
]);

function getLanIpv4Addresses() {
  const ifaces = os.networkInterfaces();
  const out = [];
  for (const list of Object.values(ifaces)) {
    for (const addr of list || []) {
      if (addr.family === 'IPv4' && !addr.internal) {
        out.push(addr.address);
      }
    }
  }
  return out;
}

export async function startBridgeServer({
  port = 5280,
  host = '127.0.0.1',
  lan = false,
  dataDir = path.join(process.cwd(), '.agent-bridge'),
  prefix = '/api/bridge',
  token = '',
  appName = 'Agent Bridge · Antigravity',
  serveUi = true,
  pollMs = 2500,
  graceMs = 20000,
  exposeBootstrap = true,
  bridgeConfigOverride = null,
  buildPrompt = null,
  onDispatch = null,
  onComplete = null,
  onAck = null,
  conversationServiceFetcher = null,
} = {}) {
  const bindHost = lan ? '0.0.0.0' : host;
  const lanMode = bindHost === '0.0.0.0' || bindHost === '::';
  const sockets = new Set();

  const bridge = await createAntigravityBridge({
    dataDir,
    prefix,
    token,
    lanMode,
    pollMs,
    graceMs,
    appName,
    exposeBootstrap,
    bridgeConfigOverride,
    buildPrompt,
    onDispatch,
    onComplete,
    onAck,
    conversationServiceFetcher,
  });

  const server = http.createServer(async (req, res) => {
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cache-Control', 'no-store');

    const address = server.address();
    const expectedPort = address && typeof address === 'object' ? address.port : port;
    const rawHost = req.headers.host || '';
    const allowedLoopback = new Set([`127.0.0.1:${expectedPort}`, `localhost:${expectedPort}`]);
    const hostOk = allowedLoopback.has(rawHost) || (lanMode && isPrivateLanHost(rawHost, expectedPort));
    if (!hostOk) {
      res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        error: lanMode ? '仅允许本机或局域网私有地址访问' : '仅允许本机回环地址访问（如需手机局域网访问请加 --lan 启动）',
      }));
      return;
    }

    // 1. 优先交由桥接核心处理所有 /api/bridge/* 路由
    const handled = await bridge.handleRequest(req, res, { checkHost: false, expectedPort });
    if (handled) return;

    // 2. 内置零依赖演示台与前端 SDK 静态资源
    const method = (req.method || 'GET').toUpperCase();
    if (serveUi && ['GET', 'HEAD'].includes(method)) {
      const url = new URL(req.url || '/', `http://${rawHost}`);
      const asset = STATIC_ASSETS.get(decodeURIComponent(url.pathname));
      if (asset) {
        try {
          const data = await fs.readFile(path.join(WEB_DIR, asset.file));
          res.writeHead(200, { 'Content-Type': asset.mime });
          res.end(method === 'HEAD' ? undefined : data);
          return;
        } catch {
          /* fall through to 404 */
        }
      }
    }

    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: '接口或资源不存在' }));
  });

  server.on('connection', sock => {
    sockets.add(sock);
    sock.on('close', () => sockets.delete(sock));
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, bindHost, resolve);
  });

  const addr = server.address();
  const actualPort = addr.port;
  const displayHost = lanMode ? '127.0.0.1' : bindHost;
  const url = `http://${displayHost}:${actualPort}`;

  await bridge.writeRuntime({ url, host: bindHost, port: actualPort, lanMode });

  async function close() {
    await bridge.close();
    for (const s of sockets) {
      try { s.destroy(); } catch { /* ignore */ }
    }
    await new Promise(resolve => server.close(resolve));
  }

  return { server, bridge, url, port: actualPort, lanMode, sessionToken: bridge.sessionToken, close };
}

function parseCliArgs(argv) {
  const opts = {
    port: 5280,
    host: '127.0.0.1',
    lan: false,
    dataDir: path.join(process.cwd(), '.agent-bridge'),
    prefix: '/api/bridge',
    token: '',
    appName: 'Agent Bridge · Antigravity',
    serveUi: true,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--port' && argv[i + 1]) opts.port = Number(argv[++i]);
    else if (a === '--host' && argv[i + 1]) opts.host = argv[++i];
    else if (a === '--lan') opts.lan = true;
    else if (a === '--data-dir' && argv[i + 1]) opts.dataDir = argv[++i];
    else if (a === '--prefix' && argv[i + 1]) opts.prefix = argv[++i];
    else if (a === '--token' && argv[i + 1]) opts.token = argv[++i];
    else if (a === '--app-name' && argv[i + 1]) opts.appName = argv[++i];
    else if (a === '--no-ui') opts.serveUi = false;
    else if (a === '-h' || a === '--help') {
      console.log([
        '用法: node bridge-server.mjs [选项]',
        '',
        '选项:',
        '  --port <端口>        监听端口（默认 5280）',
        '  --host <地址>        监听主机（默认 127.0.0.1）',
        '  --lan                允许局域网 / Tailscale 私有地址访问（绑定 0.0.0.0）',
        '  --data-dir <目录>    持久化状态与凭据目录（默认 ./.agent-bridge，务必加入 .gitignore）',
        '  --prefix <路径>      API 路由前缀（默认 /api/bridge）',
        '  --token <令牌>       固定访问令牌（省略则每次启动随机生成）',
        '  --app-name <名称>    展示名称（默认 Agent Bridge · Antigravity）',
        '  --no-ui              关闭内置演示台页面，仅暴露 API/SSE',
      ].join('\n'));
      process.exit(0);
    }
  }
  return opts;
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  const opts = parseCliArgs(process.argv.slice(2));
  const inst = await startBridgeServer(opts);
  console.log(`[agent-bridge] 服务已启动：${inst.url}`);
  if (inst.lanMode) {
    for (const ip of getLanIpv4Addresses()) {
      console.log(`[agent-bridge] 局域网 / Tailscale：http://${ip}:${inst.port}`);
    }
  }
  console.log(`[agent-bridge] 数据目录：${inst.bridge.dataDir}`);
  console.log(`[agent-bridge] API 前缀：${inst.bridge.prefix}`);
  if (opts.serveUi) {
    console.log(`[agent-bridge] 演示控制台：${inst.url}/`);
  }
  const shutdown = async () => {
    await inst.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
