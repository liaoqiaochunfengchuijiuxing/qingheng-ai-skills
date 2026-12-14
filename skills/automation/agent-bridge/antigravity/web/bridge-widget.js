/**
 * agent-bridge / antigravity — 零框架即插即用 UI 组件（状态胶囊 + 跨刷新完工提醒卡 + 直发弹窗）
 *
 * 严格遵循安全 DOM 构建（全程 textContent，零 innerHTML 拼接不可信文本），无外部依赖。
 */

function createSvgCheckIcon() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 20 20');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', 'M4.5 10.5l3.5 3.5 7.5-8');
  svg.appendChild(p);
  return svg;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

export function mountBridgeWidget({
  client,
  statusTarget = null,
  bannerParent = typeof document !== 'undefined' ? document.body : null,
  defaultTarget = '',
  onAction = null,
  onDispatched = null,
} = {}) {
  if (!client) throw new Error('mountBridgeWidget 需要传入 createBridgeClient() 实例');

  let currentCompletion = null;

  /* ---------------- 1. 顶栏状态胶囊按钮 ---------------- */
  const pillBtn = el('button', 'ab-pill');
  pillBtn.type = 'button';
  const pillDot = el('span', 'ab-dot');
  pillDot.setAttribute('aria-hidden', 'true');
  const pillLabel = el('span', 'ab-pill-label', '正在连接 Agent...');
  pillBtn.append(pillDot, pillLabel);

  if (statusTarget) {
    statusTarget.replaceChildren(pillBtn);
  }

  /* ---------------- 2. 跨刷新持久化完工提醒卡片 ---------------- */
  const banner = el('section', 'ab-banner');
  banner.setAttribute('role', 'status');
  banner.setAttribute('aria-live', 'polite');
  banner.setAttribute('aria-hidden', 'true');
  banner.hidden = true;

  const bannerHeader = el('div', 'ab-banner-head');
  const bannerBadge = el('span', 'ab-banner-badge');
  bannerBadge.append(createSvgCheckIcon(), el('span', '', 'Agent 已完工'));
  const bannerTime = el('span', 'ab-banner-time', '');
  bannerHeader.append(bannerBadge, bannerTime);

  const bannerSummary = el('p', 'ab-banner-summary', '');
  const bannerMeta = el('p', 'ab-banner-meta', '');
  const bannerActions = el('div', 'ab-banner-actions');

  const primaryBtn = el('button', 'ab-btn ab-btn-primary', '查看结果');
  primaryBtn.type = 'button';
  const ackBtn = el('button', 'ab-btn ab-btn-ghost', '知道了');
  ackBtn.type = 'button';
  bannerActions.append(primaryBtn, ackBtn);

  banner.append(bannerHeader, bannerSummary, bannerMeta, bannerActions);
  if (bannerParent) bannerParent.appendChild(banner);

  /* ---------------- 3. 内置直发需求弹窗 ---------------- */
  const dialog = el('dialog', 'ab-dialog');
  const form = el('form', 'ab-form');
  form.method = 'dialog';

  const dlgHead = el('div', 'ab-dlg-head');
  const dlgTitle = el('h3', 'ab-dlg-title', '直发指令给 Antigravity');
  const dlgClose = el('button', 'ab-btn ab-btn-ghost ab-btn-sm', '关闭');
  dlgClose.type = 'button';
  dlgHead.append(dlgTitle, dlgClose);

  const fTitle = el('label', 'ab-field');
  fTitle.append(el('span', 'ab-label', '任务标题（可选）'));
  const inputTitle = el('input', 'ab-input');
  inputTitle.type = 'text';
  inputTitle.placeholder = '例如：精修第 3 章结尾 / 排查构建失败';
  fTitle.append(inputTitle);

  const fTarget = el('label', 'ab-field');
  fTarget.append(el('span', 'ab-label', '目标文件或对象（可选）'));
  const inputTarget = el('input', 'ab-input');
  inputTarget.type = 'text';
  inputTarget.value = defaultTarget || '';
  inputTarget.placeholder = '例如：src/server.ts 或 chapters/003.md';
  fTarget.append(inputTarget);

  const fDelivery = el('label', 'ab-field');
  fDelivery.append(el('span', 'ab-label', 'Antigravity 投递通道'));
  const selectDelivery = el('select', 'ab-input');
  for (const [val, txt] of [
    ['auto', '智能优先（当前热值守会话 → 否则自动开新会话）'],
    ['current', '仅发当前热值守会话（保留上下文）'],
    ['new_session', '新开独立 Antigravity 会话（并行处理）'],
  ]) {
    const opt = document.createElement('option');
    opt.value = val;
    opt.textContent = txt;
    selectDelivery.appendChild(opt);
  }
  fDelivery.append(selectDelivery);

  const fInst = el('label', 'ab-field');
  fInst.append(el('span', 'ab-label', '指令正文'));
  const textareaInst = el('textarea', 'ab-textarea');
  textareaInst.rows = 4;
  textareaInst.required = true;
  textareaInst.placeholder = '描述希望 Antigravity 执行的具体任务、修改意见或审稿要求...';
  fInst.append(textareaInst);

  const feedback = el('p', 'ab-feedback', '');
  feedback.hidden = true;

  const dlgFooter = el('div', 'ab-dlg-footer');
  const cancelBtn = el('button', 'ab-btn ab-btn-ghost', '取消');
  cancelBtn.type = 'button';
  const submitBtn = el('button', 'ab-btn ab-btn-primary', '直接发送给 Agent');
  submitBtn.type = 'submit';
  dlgFooter.append(cancelBtn, submitBtn);

  form.append(dlgHead, fTitle, fTarget, fDelivery, fInst, feedback, dlgFooter);
  dialog.appendChild(form);
  if (bannerParent) bannerParent.appendChild(dialog);

  /* ---------------- 渲染同步逻辑 ---------------- */
  function renderStatus() {
    const st = client.state.status || {};
    const act = client.state.activity || {};
    const comp = client.state.lastCompletion;
    const unacked = Boolean(comp && !comp.acknowledged);
    const working = act.state && act.state !== 'idle';

    pillBtn.classList.remove('is-hot', 'is-cold', 'is-working', 'is-completed', 'is-offline');

    if (unacked) {
      pillBtn.classList.add('is-completed');
      pillLabel.textContent = 'Agent 已完工 · 点击验收';
    } else if (working) {
      pillBtn.classList.add('is-working');
      pillLabel.textContent = act.message ? `执行中 · ${act.message.slice(0, 22)}` : 'Antigravity 正在处理...';
    } else if (st.mode === 'hot_watcher') {
      pillBtn.classList.add('is-hot');
      pillLabel.textContent = '已直连当前会话 · 实时值守中';
    } else if (st.mode === 'new_session') {
      pillBtn.classList.add('is-cold');
      pillLabel.textContent = '已接通 Antigravity · 可一键直发';
    } else {
      pillBtn.classList.add('is-offline');
      pillLabel.textContent = '离线队列模式 · 点击直发';
    }
  }

  function renderBanner() {
    const comp = client.state.lastCompletion;
    currentCompletion = comp;
    if (!comp || comp.acknowledged) {
      banner.hidden = true;
      banner.setAttribute('aria-hidden', 'true');
      return;
    }

    bannerSummary.textContent = comp.summary || 'Agent 已完成任务，请验收。';
    const metaParts = [];
    if (comp.title) metaParts.push(comp.title);
    if (comp.target) metaParts.push(comp.target);
    bannerMeta.textContent = metaParts.join(' · ');
    bannerMeta.hidden = metaParts.length === 0;

    if (comp.completedAt) {
      try {
        bannerTime.textContent = new Date(comp.completedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      } catch {
        bannerTime.textContent = '';
      }
    }

    const hasAction = Boolean(comp.actionUrl || typeof onAction === 'function');
    primaryBtn.hidden = !hasAction;
    primaryBtn.textContent = comp.actionLabel || (comp.target ? '打开对应目标' : '查看详情');

    banner.hidden = false;
    banner.setAttribute('aria-hidden', 'false');
  }

  function openDispatchDialog(preset = {}) {
    if (preset.title !== undefined) inputTitle.value = preset.title;
    if (preset.target !== undefined) inputTarget.value = preset.target;
    if (preset.instruction !== undefined) textareaInst.value = preset.instruction;
    if (preset.delivery) selectDelivery.value = preset.delivery;
    feedback.hidden = true;
    feedback.textContent = '';
    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
    textareaInst.focus();
  }

  function closeDispatchDialog() {
    if (typeof dialog.close === 'function' && dialog.open) dialog.close();
    else dialog.removeAttribute('open');
  }

  /* ---------------- 交互绑定 ---------------- */
  pillBtn.addEventListener('click', () => {
    const comp = client.state.lastCompletion;
    if (comp && !comp.acknowledged) {
      renderBanner();
      banner.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return;
    }
    openDispatchDialog();
  });

  primaryBtn.addEventListener('click', async () => {
    const comp = currentCompletion;
    if (!comp) return;
    try {
      await client.ackCompletion();
    } catch { /* ignore */ }
    if (typeof onAction === 'function') {
      onAction(comp);
    } else if (comp.actionUrl) {
      window.location.assign(comp.actionUrl);
    }
  });

  ackBtn.addEventListener('click', async () => {
    ackBtn.disabled = true;
    try {
      await client.ackCompletion();
    } finally {
      ackBtn.disabled = false;
    }
  });

  dlgClose.addEventListener('click', closeDispatchDialog);
  cancelBtn.addEventListener('click', closeDispatchDialog);

  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const instruction = textareaInst.value.trim();
    if (!instruction) return;
    submitBtn.disabled = true;
    feedback.hidden = true;
    try {
      const res = await client.dispatch({
        title: inputTitle.value.trim(),
        target: inputTarget.value.trim(),
        delivery: selectDelivery.value,
        instruction,
        source: 'web',
      });
      if (res.fallbackClipboard && navigator.clipboard) {
        try { await navigator.clipboard.writeText(instruction); } catch { /* ignore */ }
      }
      feedback.textContent = res.deliveryNote || '指令已发送。';
      feedback.className = 'ab-feedback is-ok';
      feedback.hidden = false;
      textareaInst.value = '';
      if (typeof onDispatched === 'function') onDispatched(res);
      setTimeout(() => closeDispatchDialog(), 900);
    } catch (err) {
      feedback.textContent = err.message || '发送失败';
      feedback.className = 'ab-feedback is-err';
      feedback.hidden = false;
    } finally {
      submitBtn.disabled = false;
    }
  });

  const unsubs = [
    client.on('status', () => { renderStatus(); renderBanner(); }),
    client.on('activity', () => { renderStatus(); renderBanner(); }),
    client.on('completed', () => { renderStatus(); renderBanner(); }),
  ];

  renderStatus();
  renderBanner();

  return {
    pillBtn,
    banner,
    dialog,
    openDispatchDialog,
    closeDispatchDialog,
    destroy() {
      for (const off of unsubs) off();
      pillBtn.remove();
      banner.remove();
      dialog.remove();
    },
  };
}
