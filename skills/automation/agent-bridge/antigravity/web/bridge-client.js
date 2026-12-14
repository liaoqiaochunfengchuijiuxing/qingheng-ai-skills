/**
 * agent-bridge / antigravity — 零依赖浏览器客户端 SDK (Pure ESM)
 *
 * 用法：
 *   import { createBridgeClient } from './bridge-client.js';
 *   const client = createBridgeClient({ prefix: '/api/bridge' });
 *   await client.connect();
 *   client.on('completed', (notice) => console.log('Agent 已完工:', notice));
 *   await client.dispatch({ title: '检查构建', instruction: '跑一遍单测并汇总失败项' });
 */

export function createBridgeClient({
  baseUrl = '',
  prefix = '/api/bridge',
  token = '',
  autoTitlePrefix = true,
  completedTitlePrefix = '[已完工] ',
} = {}) {
  const normBase = String(baseUrl || '').replace(/\/+$/, '');
  const normPrefix = `/${String(prefix || '/api/bridge').replace(/^\/+|\/+$/g, '')}`;
  const apiUrl = path => `${normBase}${normPrefix}${path}`;

  let sessionToken = String(token || '').trim();
  let sse = null;
  let reconnectTimer = null;
  let closed = false;
  const baseDocTitle = typeof document !== 'undefined' ? document.title.replace(/^\[已完工\]\s*/, '') : '';

  const state = {
    connected: false,
    status: null,
    activity: null,
    lastCompletion: null,
    history: [],
  };

  const listeners = new Map(); // event -> Set<fn>

  function on(eventName, fn) {
    if (!listeners.has(eventName)) listeners.set(eventName, new Set());
    listeners.get(eventName).add(fn);
    return () => listeners.get(eventName)?.delete(fn);
  }

  function emit(eventName, payload) {
    const set = listeners.get(eventName);
    if (!set) return;
    for (const fn of [...set]) {
      try { fn(payload); } catch { /* listener isolated */ }
    }
  }

  function syncDocumentTitle() {
    if (!autoTitlePrefix || typeof document === 'undefined') return;
    const unacked = Boolean(state.lastCompletion && !state.lastCompletion.acknowledged);
    const cleanCurrent = document.title.replace(/^\[已完工\]\s*/, '') || baseDocTitle;
    const target = unacked ? `${completedTitlePrefix}${cleanCurrent}` : cleanCurrent;
    if (document.title !== target) document.title = target;
  }

  async function request(path, { method = 'GET', body = null } = {}) {
    const headers = { Accept: 'application/json' };
    if (sessionToken) headers['x-bridge-token'] = sessionToken;
    if (body !== null) headers['Content-Type'] = 'application/json';
    const resp = await fetch(apiUrl(path), {
      method,
      headers,
      body: body !== null ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
    });
    const text = await resp.text();
    let data = {};
    try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }
    if (!resp.ok) {
      throw new Error(data.error || `请求失败 (${resp.status})`);
    }
    return data;
  }

  async function bootstrap() {
    if (!sessionToken) {
      try {
        const boot = await request('/bootstrap');
        if (boot.sessionToken) sessionToken = boot.sessionToken;
        if (boot.status) state.status = boot.status;
        if (boot.activity) {
          state.activity = boot.activity;
          state.lastCompletion = boot.activity.lastCompletion || null;
        }
        if (Array.isArray(boot.history)) state.history = boot.history;
        syncDocumentTitle();
        emit('status', state.status);
        emit('activity', state.activity);
        if (state.lastCompletion && !state.lastCompletion.acknowledged) {
          emit('completed', state.lastCompletion);
        }
        return boot;
      } catch {
        // 若宿主关闭了 bootstrap 并自行传入 token，则降级直读 /status
      }
    }
    const st = await request('/status');
    state.status = st;
    state.activity = st.activity || null;
    state.lastCompletion = st.lastCompletion || null;
    syncDocumentTitle();
    emit('status', state.status);
    emit('activity', state.activity);
    if (state.lastCompletion && !state.lastCompletion.acknowledged) {
      emit('completed', state.lastCompletion);
    }
    return st;
  }

  function openStream() {
    if (closed || typeof EventSource === 'undefined') return;
    if (sse) {
      try { sse.close(); } catch { /* ignore */ }
    }
    sse = new EventSource(apiUrl('/stream'));

    sse.addEventListener('hello', ev => {
      state.connected = true;
      try {
        const data = JSON.parse(ev.data);
        if (data.bridge) {
          state.status = { ...(state.status || {}), ...data.bridge };
          emit('status', state.status);
        }
        if (data.activity) {
          state.activity = data.activity;
          state.lastCompletion = data.activity.lastCompletion || data.lastCompletion || null;
          syncDocumentTitle();
          emit('activity', state.activity);
          if (state.lastCompletion && !state.lastCompletion.acknowledged) {
            emit('completed', state.lastCompletion);
          }
        }
      } catch { /* ignore */ }
      emit('connected', true);
    });

    sse.addEventListener('bridge_status', ev => {
      try {
        const data = JSON.parse(ev.data);
        state.status = { ...(state.status || {}), ...data };
        emit('status', state.status);
      } catch { /* ignore */ }
    });

    sse.addEventListener('activity', ev => {
      try {
        const act = JSON.parse(ev.data);
        state.activity = act;
        state.lastCompletion = act.lastCompletion || null;
        syncDocumentTitle();
        emit('activity', act);
      } catch { /* ignore */ }
    });

    sse.addEventListener('agent_completed', ev => {
      try {
        const notice = JSON.parse(ev.data);
        state.lastCompletion = notice;
        syncDocumentTitle();
        emit('completed', notice);
      } catch { /* ignore */ }
    });

    sse.addEventListener('dispatch_created', ev => {
      try {
        const data = JSON.parse(ev.data);
        if (data.event) {
          state.history = [data.event, ...state.history.filter(x => x.id !== data.event.id)].slice(0, 50);
        }
        emit('dispatch', data);
      } catch { /* ignore */ }
    });

    sse.onerror = () => {
      state.connected = false;
      emit('connected', false);
      if (sse) {
        try { sse.close(); } catch { /* ignore */ }
        sse = null;
      }
      if (!closed && !reconnectTimer) {
        reconnectTimer = setTimeout(() => {
          reconnectTimer = null;
          openStream();
        }, 2500);
      }
    };
  }

  async function connect() {
    closed = false;
    const boot = await bootstrap();
    openStream();
    return boot;
  }

  function disconnect() {
    closed = true;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (sse) {
      try { sse.close(); } catch { /* ignore */ }
      sse = null;
    }
    state.connected = false;
  }

  async function dispatch(payload) {
    const res = await request('/dispatch', { method: 'POST', body: payload });
    if (res.bridge) {
      state.status = { ...(state.status || {}), ...res.bridge };
      emit('status', state.status);
    }
    if (res.event) {
      state.history = [res.event, ...state.history.filter(x => x.id !== res.event.id)].slice(0, 50);
    }
    return res;
  }

  async function ackCompletion() {
    const res = await request('/ack', { method: 'POST', body: {} });
    if (res.activity) {
      state.activity = res.activity;
      state.lastCompletion = res.activity.lastCompletion || null;
      syncDocumentTitle();
      emit('activity', res.activity);
    }
    return res;
  }

  async function getStatus() {
    const st = await request('/status');
    state.status = st;
    state.activity = st.activity || state.activity;
    state.lastCompletion = st.lastCompletion || null;
    syncDocumentTitle();
    emit('status', st);
    return st;
  }

  async function getHistory(limit = 30) {
    const res = await request(`/history?limit=${encodeURIComponent(limit)}`);
    if (Array.isArray(res.events)) state.history = res.events;
    return res;
  }

  return {
    state,
    on,
    connect,
    disconnect,
    dispatch,
    ackCompletion,
    getStatus,
    getHistory,
    setToken(nextToken) { sessionToken = String(nextToken || '').trim(); },
  };
}
