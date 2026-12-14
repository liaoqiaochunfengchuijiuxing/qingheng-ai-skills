import { createBridgeClient } from '/bridge-client.js';
import { mountBridgeWidget } from '/bridge-widget.js';

const client = createBridgeClient({ prefix: '/api/bridge' });

const appNameEl = document.getElementById('demo-app-name');
const statusSlot = document.getElementById('bridge-status-slot');
const kvMode = document.getElementById('kv-mode');
const kvWatcher = document.getElementById('kv-watcher');
const kvService = document.getElementById('kv-service');
const kvConv = document.getElementById('kv-conv');
const kvSeq = document.getElementById('kv-seq');
const kvActivity = document.getElementById('kv-activity');
const historyList = document.getElementById('demo-history');

const quickForm = document.getElementById('demo-quick-form');
const inputTitle = document.getElementById('demo-title');
const inputTarget = document.getElementById('demo-target');
const selectDelivery = document.getElementById('demo-delivery');
const inputInst = document.getElementById('demo-instruction');
const sendBtn = document.getElementById('demo-send-btn');
const resultEl = document.getElementById('demo-result');
const openModalBtn = document.getElementById('demo-open-modal');

const MODE_LABELS = {
  hot_watcher: 'hot_watcher（通道 A · 同会话实时热值守）',
  new_session: 'new_session（通道 B · 可自动拉起新会话）',
  offline: 'offline（通道 C · 离线持久化队列）',
};

function renderTelemetry() {
  const st = client.state.status || {};
  const act = client.state.activity || {};
  if (st.appName) appNameEl.textContent = st.appName;
  kvMode.textContent = MODE_LABELS[st.mode] || st.mode || '-';
  kvWatcher.textContent = st.watcherOnline ? `在线（活跃连接 ${st.activeWatcherCount || 0}）` : '离线';
  kvService.textContent = st.hasSessionService ? '已配置本机 ConversationService' : '未同步（执行 agy_bridge_cli.py sync）';
  kvConv.textContent = st.boundConversationId || '-';
  kvSeq.textContent = String(st.latestSeq ?? 0);
  kvActivity.textContent = act.message ? `[${act.state || 'idle'}] ${act.message}` : '-';
}

function renderHistory() {
  const items = client.state.history || [];
  historyList.replaceChildren();
  if (!items.length) {
    const empty = document.createElement('li');
    empty.className = 'ab-list-item ab-list-muted';
    empty.textContent = '暂无派发记录，点击上方「直接发送给 Agent」体验秒级唤醒。';
    historyList.appendChild(empty);
    return;
  }
  for (const ev of items.slice(0, 20)) {
    const li = document.createElement('li');
    li.className = 'ab-list-item';
    const head = document.createElement('div');
    head.className = 'ab-list-head';
    const title = document.createElement('span');
    title.textContent = `#${ev.seq} ${ev.title || ev.kind || '指令'}`;
    const time = document.createElement('span');
    time.className = 'ab-list-muted';
    time.textContent = ev.source || 'web';
    head.append(title, time);

    const body = document.createElement('div');
    body.textContent = ev.instruction || '';

    const meta = document.createElement('div');
    meta.className = 'ab-list-muted';
    meta.textContent = [ev.target ? `目标: ${ev.target}` : '', `taskId: ${ev.taskId || '-'}`].filter(Boolean).join(' · ');

    li.append(head, body, meta);
    historyList.appendChild(li);
  }
}

const widget = mountBridgeWidget({
  client,
  statusTarget: statusSlot,
  onAction(comp) {
    resultEl.textContent = `已确认验收：${comp.summary}${comp.target ? `（目标：${comp.target}）` : ''}`;
    resultEl.className = 'ab-feedback is-ok';
    resultEl.hidden = false;
  },
  onDispatched() {
    renderTelemetry();
    renderHistory();
  },
});

openModalBtn.addEventListener('click', () => {
  widget.openDispatchDialog({
    title: inputTitle.value.trim(),
    target: inputTarget.value.trim(),
    delivery: selectDelivery.value,
    instruction: inputInst.value.trim(),
  });
});

quickForm.addEventListener('submit', async ev => {
  ev.preventDefault();
  const instruction = inputInst.value.trim();
  if (!instruction) return;
  sendBtn.disabled = true;
  resultEl.hidden = true;
  try {
    const res = await client.dispatch({
      title: inputTitle.value.trim(),
      target: inputTarget.value.trim(),
      delivery: selectDelivery.value,
      instruction,
      source: 'web-demo',
    });
    if (res.fallbackClipboard && navigator.clipboard) {
      try { await navigator.clipboard.writeText(instruction); } catch { /* ignore */ }
    }
    resultEl.textContent = `[${res.deliveredVia}] ${res.deliveryNote}`;
    resultEl.className = 'ab-feedback is-ok';
    resultEl.hidden = false;
    inputInst.value = '';
    renderTelemetry();
    renderHistory();
  } catch (err) {
    resultEl.textContent = err.message || '发送失败';
    resultEl.className = 'ab-feedback is-err';
    resultEl.hidden = false;
  } finally {
    sendBtn.disabled = false;
  }
});

client.on('status', renderTelemetry);
client.on('activity', renderTelemetry);
client.on('dispatch', () => { renderTelemetry(); renderHistory(); });
client.on('completed', renderTelemetry);

client.connect().then(() => {
  renderTelemetry();
  renderHistory();
});
