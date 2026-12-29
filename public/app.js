const state = {
  me: null,
  limits: { maxActiveFlows: 20, maxStepsPerFlow: 0, maxRunsPerDay: 1000, logRetentionDays: 7 },
  metrics: { activeFlows: 0, totalFlows: 0, runsToday: 0, connections: 0 },
  templates: [],
  flows: [],
  connections: [],
  runs: [],
  selectedFlowId: null,
  draftFlow: null,
  lastWebhookToken: '',
  lastTestResult: null,
};

const TRIGGER_LABELS = {
  webhook: 'Incoming Webhook',
  manual: 'Chạy thủ công',
  'desk.ticket.created': 'Desk · Ticket mới (Pha 2)',
  'desk.sla.breached': 'Desk · Quá hạn SLA (Pha 2)',
  'pulse.monitor.down': 'Pulse · Website down (Pha 2)',
  'pulse.monitor.recovered': 'Pulse · Website hồi phục (Pha 2)',
  'it_asset.ticket.created': 'IT Asset · Ticket mới (Pha 2)',
};

const STEP_LABELS = {
  filter: 'Điều kiện lọc',
  transform: 'Biến đổi dữ liệu',
  send_email: 'Gửi Email M365 (CyberSMA)',
  http_request: 'Gọi Webhook / API (Slack, Discord, Telegram, n8n)',
  it_asset_ticket: 'Tạo Ticket sang IT Asset',
};

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function toast(msg) {
  const node = document.getElementById('toast');
  if (!node) return;
  node.textContent = msg;
  node.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { node.hidden = true; }, 3500);
}

function formatDate(unixSec) {
  if (!unixSec) return '—';
  return new Date(Number(unixSec) * 1000).toLocaleString('vi-VN');
}

async function api(path, options = {}) {
  const res = await fetch(path, {
    credentials: 'same-origin',
    headers: options.body ? { 'content-type': 'application/json' } : undefined,
    ...options,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);
  return body;
}

function switchTab(tab) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('is-active', b.dataset.tab === tab));
  document.getElementById('tab-flows').hidden = tab !== 'flows';
  document.getElementById('tab-connections').hidden = tab !== 'connections';
  document.getElementById('tab-runs').hidden = tab !== 'runs';
  if (tab === 'connections') loadConnections();
  if (tab === 'runs') loadRuns();
}

function statusBadge(status) {
  if (status === 'success') return el('span', 'badge ok', 'Thành công');
  if (status === 'failed') return el('span', 'badge err', 'Lỗi');
  if (status === 'skipped') return el('span', 'badge warn', 'Bỏ qua (lọc)');
  return el('span', 'badge', 'Chưa chạy');
}

function renderMetrics() {
  const box = document.getElementById('overview-metrics');
  const card = (label, value) => {
    const m = el('div', 'metric');
    m.append(el('small', '', label), el('strong', '', value));
    return m;
  };
  box.replaceChildren(
    card('Quy trình đang bật', `${state.metrics.activeFlows} / ${state.limits.maxActiveFlows}`),
    card('Lượt chạy hôm nay', `${state.metrics.runsToday} / ${state.limits.maxRunsPerDay.toLocaleString('vi-VN')}`),
    card('Số bước / quy trình', 'Không giới hạn'),
    card('Lưu nhật ký', `${state.limits.logRetentionDays} ngày`),
  );
}

async function loadOverview() {
  const data = await api('/api/overview');
  state.limits = data.limits || state.limits;
  state.metrics = data.metrics || state.metrics;
  if (data.workspaceSlug) document.getElementById('workspace-badge').textContent = `autos-${data.workspaceSlug}.cybersma.org`;
  renderMetrics();
}

async function loadFlows() {
  const data = await api('/api/flows');
  state.flows = data.flows || [];
  renderFlowList();
}

function renderFlowList() {
  const list = document.getElementById('flow-list');
  if (!state.flows.length) {
    list.replaceChildren(el('p', 'muted', 'Chưa có quy trình nào. Chọn một mẫu bên trên để tạo nhanh!'));
    return;
  }
  list.replaceChildren(...state.flows.map(f => {
    const row = el('button', `flow-row${state.selectedFlowId === f.id ? ' is-active' : ''}`);
    row.type = 'button';
    const badges = el('div', 'badges');
    badges.append(
      el('span', 'badge info', f.flowCode),
      el('span', f.enabled ? 'badge ok' : 'badge', f.enabled ? 'Đang bật' : 'Đang tắt'),
    );
    if (f.lastStatus) badges.append(statusBadge(f.lastStatus));
    row.append(
      badges,
      el('strong', '', f.name),
      el('small', '', `${TRIGGER_LABELS[f.triggerType] || f.triggerType} · ${(f.steps || []).length} bước · ${f.runCount} lượt`),
    );
    row.addEventListener('click', () => {
      state.selectedFlowId = f.id;
      state.draftFlow = structuredClone(f);
      state.lastWebhookToken = '';
      state.lastTestResult = null;
      renderFlowList();
      renderFlowEditor();
    });
    return row;
  }));
}

function defaultStep(type) {
  if (type === 'filter') return { type: 'filter', name: 'Điều kiện lọc', field: 'trigger.severity', operator: 'equals', value: 'high' };
  if (type === 'transform') return { type: 'transform', name: 'Biến đổi dữ liệu', output: { text: '{{trigger.title}} — {{trigger.message}}' } };
  if (type === 'send_email') return { type: 'send_email', name: 'Gửi email M365', to: '', subject: '[Autos] {{trigger.title}}', text: '{{trigger.message}}' };
  if (type === 'it_asset_ticket') return { type: 'it_asset_ticket', name: 'Tạo ticket IT Asset', title: '[Autos] {{trigger.title}}', description: '{{trigger.message}}', template: 'STANDARD', category: 'OTHER', priority: 'MEDIUM', fullName: '{{trigger.fullName}}', email: '{{trigger.email}}' };
  return { type: 'http_request', name: 'Gọi Webhook / API', method: 'POST', url: '', connectionId: '', body: { text: '{{trigger.message}}' } };
}

function renderFlowEditor() {
  const host = document.getElementById('flow-editor-card');
  const flow = state.draftFlow;
  if (!flow) {
    host.replaceChildren(el('p', 'muted', 'Chọn một quy trình bên trái hoặc bấm + Tạo quy trình để cấu hình.'));
    return;
  }

  const canEdit = Boolean(state.me?.canEdit);
  const nodes = [];

  const head = el('div', 'panel-head');
  const titleWrap = el('div');
  const badges = el('div', 'badges');
  if (flow.flowCode) badges.append(el('span', 'badge info', flow.flowCode));
  badges.append(el('span', flow.enabled ? 'badge ok' : 'badge', flow.id ? (flow.enabled ? 'Đang bật' : 'Đang tắt') : 'Bản nháp mới'));
  titleWrap.append(badges, el('h2', '', flow.id ? flow.name : 'Tạo quy trình mới'));
  head.append(titleWrap);

  if (canEdit && flow.id) {
    const actions = el('div', 'inline-row');
    const toggleBtn = el('button', flow.enabled ? 'btn-ghost btn-sm' : 'btn-primary btn-sm', flow.enabled ? 'Tạm tắt' : 'Bật quy trình');
    toggleBtn.type = 'button';
    toggleBtn.addEventListener('click', async () => {
      try {
        const res = await api(`/api/flows/${encodeURIComponent(flow.id)}/toggle`, { method: 'POST', body: JSON.stringify({ enabled: !flow.enabled }) });
        flow.enabled = res.enabled;
        toast(res.enabled ? 'Đã bật quy trình.' : 'Đã tạm tắt quy trình.');
        await Promise.all([loadOverview(), loadFlows()]);
        renderFlowEditor();
      } catch (err) {
        toast(err.message);
      }
    });
    const testBtn = el('button', 'btn-info btn-sm', 'Chạy thử');
    testBtn.type = 'button';
    testBtn.addEventListener('click', async () => {
      testBtn.disabled = true;
      try {
        const res = await api(`/api/flows/${encodeURIComponent(flow.id)}/test`, { method: 'POST', body: JSON.stringify({}) });
        state.lastTestResult = res;
        toast(res.ok ? `Chạy thử: ${res.status}` : `Chạy thử lỗi: ${res.errorMessage}`);
        await Promise.all([loadOverview(), loadFlows()]);
        renderFlowEditor();
      } catch (err) {
        toast(err.message);
      } finally {
        testBtn.disabled = false;
      }
    });
    const delBtn = el('button', 'btn-danger btn-sm', 'Xóa');
    delBtn.type = 'button';
    delBtn.addEventListener('click', async () => {
      if (!window.confirm(`Xóa quy trình "${flow.name}" cùng toàn bộ lịch sử chạy?`)) return;
      try {
        await api(`/api/flows/${encodeURIComponent(flow.id)}`, { method: 'DELETE' });
        state.selectedFlowId = null;
        state.draftFlow = null;
        toast('Đã xóa quy trình.');
        await Promise.all([loadOverview(), loadFlows()]);
        renderFlowEditor();
      } catch (err) {
        toast(err.message);
      }
    });
    actions.append(toggleBtn, testBtn, delBtn);
    head.append(actions);
  }
  nodes.push(head);

  if (flow.id && flow.triggerType === 'webhook') {
    const wh = el('div', 'webhook-box');
    wh.append(el('strong', '', 'Incoming Webhook (POST):'), el('code', '', flow.webhookUrl));
    if (state.lastWebhookToken) {
      wh.append(el('strong', '', 'Webhook Token (chỉ hiện 1 lần — gửi qua header X-Autos-Token hoặc ?token=):'), el('code', '', state.lastWebhookToken));
    } else {
      wh.append(el('small', 'muted', 'Token đã được băm SHA-256. Bấm "Xoay token" nếu cần cấp token mới.'));
    }
    if (canEdit) {
      const rot = el('button', 'btn-ghost btn-sm', 'Xoay token Webhook');
      rot.type = 'button';
      rot.addEventListener('click', async () => {
        const res = await api(`/api/flows/${encodeURIComponent(flow.id)}/rotate-webhook`, { method: 'POST' });
        state.lastWebhookToken = res.webhookToken;
        toast('Đã tạo token Webhook mới.');
        renderFlowEditor();
      });
      wh.append(rot);
    }
    nodes.push(wh);
  }

  const form = el('form', 'form-stack');
  form.style.marginTop = '12px';

  const nameInput = el('input');
  nameInput.value = flow.name || '';
  nameInput.placeholder = 'Vd: Cảnh báo Webhook → Slack + Email';
  nameInput.required = true;
  nameInput.disabled = !canEdit;
  nameInput.addEventListener('input', () => { flow.name = nameInput.value; });

  const trigSel = el('select');
  trigSel.disabled = !canEdit;
  Object.entries(TRIGGER_LABELS).forEach(([k, v]) => trigSel.append(new Option(v, k, false, k === flow.triggerType)));
  trigSel.addEventListener('change', () => { flow.triggerType = trigSel.value; renderFlowEditor(); });

  const grid = el('div', 'grid-2');
  const nameLbl = el('label', '', 'Tên quy trình *'); nameLbl.append(nameInput);
  const trigLbl = el('label', '', 'Điểm kích hoạt (Trigger)'); trigLbl.append(trigSel);
  grid.append(nameLbl, trigLbl);

  const descInput = el('input');
  descInput.value = flow.description || '';
  descInput.placeholder = 'Mô tả ngắn mục đích của quy trình...';
  descInput.disabled = !canEdit;
  descInput.addEventListener('input', () => { flow.description = descInput.value; });
  const descLbl = el('label', '', 'Mô tả'); descLbl.append(descInput);

  form.append(grid, descLbl);

  // Dynamic unlimited steps builder
  form.append(el('h3', '', `Các bước hành động (${(flow.steps || []).length} bước — không giới hạn)`));
  const stepsWrap = el('div', 'list-stack');
  (flow.steps || []).forEach((step, idx) => {
    const sc = el('div', 'step-card');
    const sh = el('div', 'step-head');
    sh.append(el('strong', '', `Bước ${idx + 1}: ${STEP_LABELS[step.type] || step.type}`));
    if (canEdit) {
      const ctrl = el('div', 'inline-row');
      if (idx > 0) {
        const up = el('button', 'btn-ghost btn-sm', '↑'); up.type = 'button';
        up.addEventListener('click', () => {
          [flow.steps[idx - 1], flow.steps[idx]] = [flow.steps[idx], flow.steps[idx - 1]];
          renderFlowEditor();
        });
        ctrl.append(up);
      }
      if (idx < flow.steps.length - 1) {
        const dn = el('button', 'btn-ghost btn-sm', '↓'); dn.type = 'button';
        dn.addEventListener('click', () => {
          [flow.steps[idx], flow.steps[idx + 1]] = [flow.steps[idx + 1], flow.steps[idx]];
          renderFlowEditor();
        });
        ctrl.append(dn);
      }
      const rm = el('button', 'btn-danger btn-sm', 'Xóa'); rm.type = 'button';
      rm.addEventListener('click', () => { flow.steps.splice(idx, 1); renderFlowEditor(); });
      ctrl.append(rm);
      sh.append(ctrl);
    }
    sc.append(sh);

    const field = (labelText, value, onInput, { placeholder = '', textarea = false } = {}) => {
      const l = el('label', '', labelText);
      const inp = el(textarea ? 'textarea' : 'input');
      if (textarea) inp.rows = 2;
      inp.value = value ?? '';
      inp.placeholder = placeholder;
      inp.disabled = !canEdit;
      inp.addEventListener('input', () => onInput(inp.value));
      l.append(inp);
      return l;
    };

    if (step.type === 'filter') {
      const r = el('div', 'grid-2');
      r.append(
        field('Trường kiểm tra (vd: trigger.severity)', step.field, v => { step.field = v; }),
        field('Giá trị so sánh', step.value, v => { step.value = v; }),
      );
      const opSel = el('select'); opSel.disabled = !canEdit;
      [['equals', 'Bằng (=)'], ['not_equals', 'Khác (!=)'], ['contains', 'Chứa'], ['in', 'Thuộc danh sách (phẩy)'], ['gt', 'Lớn hơn'], ['lt', 'Nhỏ hơn'], ['exists', 'Có tồn tại']].forEach(([v, l]) => opSel.append(new Option(l, v, false, v === (step.operator || 'equals'))));
      opSel.addEventListener('change', () => { step.operator = opSel.value; });
      const opLbl = el('label', '', 'Toán tử'); opLbl.append(opSel);
      sc.append(r, opLbl);
    } else if (step.type === 'transform') {
      sc.append(field('JSON đầu ra (hỗ trợ {{trigger.ten_truong}})', JSON.stringify(step.output || {}, null, 2), v => {
        try { step.output = JSON.parse(v); } catch { /* keep last valid */ }
      }, { textarea: true }));
    } else if (step.type === 'send_email') {
      sc.append(
        field('Người nhận (Email)', step.to, v => { step.to = v; }, { placeholder: 'admin@company.com' }),
        field('Tiêu đề email', step.subject, v => { step.subject = v; }),
        field('Nội dung email', step.text, v => { step.text = v; }, { textarea: true }),
      );
    } else if (step.type === 'it_asset_ticket') {
      sc.append(
        field('Tiêu đề Ticket', step.title, v => { step.title = v; }),
        field('Mô tả', step.description, v => { step.description = v; }, { textarea: true }),
        field('Email nhân viên (tự gắn hồ sơ IT Asset)', step.email, v => { step.email = v; }),
      );
    } else if (step.type === 'http_request') {
      const connSel = el('select'); connSel.disabled = !canEdit;
      connSel.append(new Option('— Không dùng kết nối đã lưu —', '', false, !step.connectionId));
      state.connections.forEach(c => connSel.append(new Option(`${c.name} (${c.kind})`, c.id, false, c.id === step.connectionId)));
      connSel.addEventListener('change', () => { step.connectionId = connSel.value || ''; });
      const connLbl = el('label', '', 'Dùng kết nối đã lưu (tùy chọn)'); connLbl.append(connSel);
      sc.append(
        connLbl,
        field('URL đích HTTPS (hoặc bỏ trống nếu dùng kết nối)', step.url, v => { step.url = v; }, { placeholder: 'https://hooks.slack.com/services/...' }),
        field('JSON Body (hỗ trợ {{trigger.*}}, {{steps.0.data.*}})', JSON.stringify(step.body || {}, null, 2), v => {
          try { step.body = JSON.parse(v); } catch { /* keep last valid */ }
        }, { textarea: true }),
      );
    }
    stepsWrap.append(sc);
  });
  form.append(stepsWrap);

  if (canEdit) {
    const addRow = el('div', 'inline-row');
    const addSel = el('select');
    Object.entries(STEP_LABELS).forEach(([k, v]) => addSel.append(new Option(v, k)));
    const addBtn = el('button', 'btn-ghost btn-sm', '+ Thêm bước'); addBtn.type = 'button';
    addBtn.addEventListener('click', () => {
      if (!Array.isArray(flow.steps)) flow.steps = [];
      flow.steps.push(defaultStep(addSel.value));
      renderFlowEditor();
    });
    addRow.append(addSel, addBtn);
    form.append(addRow);

    const saveBtn = el('button', 'btn-primary', flow.id ? 'Lưu thay đổi' : 'Tạo quy trình');
    saveBtn.type = 'submit';
    form.addEventListener('submit', async event => {
      event.preventDefault();
      saveBtn.disabled = true;
      try {
        if (flow.id) {
          const res = await api(`/api/flows/${encodeURIComponent(flow.id)}`, {
            method: 'PUT',
            body: JSON.stringify({ name: flow.name, description: flow.description, triggerType: flow.triggerType, steps: flow.steps }),
          });
          state.draftFlow = structuredClone(res.flow);
          toast('Đã lưu quy trình.');
        } else {
          const res = await api('/api/flows', {
            method: 'POST',
            body: JSON.stringify({ name: flow.name, description: flow.description, triggerType: flow.triggerType, steps: flow.steps, enabled: true }),
          });
          state.selectedFlowId = res.flow.id;
          state.draftFlow = structuredClone(res.flow);
          state.lastWebhookToken = res.webhookToken || '';
          toast('Đã tạo quy trình mới!');
        }
        await Promise.all([loadOverview(), loadFlows()]);
        renderFlowEditor();
      } catch (err) {
        toast(err.message);
      } finally {
        saveBtn.disabled = false;
      }
    });
    form.append(saveBtn);
  }
  nodes.push(form);

  if (state.lastTestResult) {
    const res = state.lastTestResult;
    const box = el('div', 'test-result');
    box.style.marginTop = '12px';
    box.append(el('strong', '', `Kết quả chạy thử: ${res.status} (${res.durationMs} ms)`));
    const ul = el('ul', 'run-steps');
    (res.stepsLog || []).forEach(s => ul.append(el('li', '', `Bước ${s.index + 1} (${s.name}): ${s.status} — ${s.message}`)));
    box.append(ul);
    nodes.push(box);
  }

  host.replaceChildren(...nodes);
}

async function loadConnections() {
  const data = await api('/api/connections');
  state.connections = data.connections || [];
  const host = document.getElementById('conn-list');
  if (!state.connections.length) {
    host.replaceChildren(el('p', 'muted', 'Chưa có kết nối nào được lưu.'));
    return;
  }
  host.replaceChildren(...state.connections.map(c => {
    const row = el('div', 'list-row');
    const left = el('div');
    left.append(el('strong', '', c.name), el('small', 'muted', ` · ${c.kind.toUpperCase()} · Đã mã hóa AES-256-GCM · ${formatDate(c.createdAt)}`));
    row.append(left);
    if (state.me?.canEdit) {
      const del = el('button', 'btn-danger btn-sm', 'Xóa');
      del.addEventListener('click', async () => {
        await api(`/api/connections/${encodeURIComponent(c.id)}`, { method: 'DELETE' });
        toast('Đã xóa kết nối.');
        await loadConnections();
      });
      row.append(del);
    }
    return row;
  }));
}

async function loadRuns() {
  const data = await api('/api/runs');
  state.runs = data.runs || [];
  const host = document.getElementById('runs-list');
  if (!state.runs.length) {
    host.replaceChildren(el('p', 'muted', 'Chưa có lượt chạy nào trong 7 ngày gần nhất.'));
    return;
  }
  host.replaceChildren(...state.runs.map(r => {
    const card = el('div', 'run-card');
    const top = el('div', 'badges');
    top.append(statusBadge(r.status), el('strong', '', r.flowName || r.flowId), el('span', 'badge info', r.triggerSource), el('small', 'muted', `${r.durationMs} ms · ${formatDate(r.createdAt)}`));
    card.append(top);
    if (r.errorMessage) card.append(el('div', 'muted', `Lỗi: ${r.errorMessage}`));
    const ul = el('ul', 'run-steps');
    (r.stepsLog || []).forEach(s => ul.append(el('li', '', `Bước ${s.index + 1} (${s.name}): ${s.status} — ${s.message}`)));
    card.append(ul);
    return card;
  }));
}

function bindEvents() {
  document.querySelectorAll('.tab-btn').forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
  document.getElementById('refresh-runs-btn').addEventListener('click', loadRuns);
  document.getElementById('new-flow-btn').addEventListener('click', () => {
    state.selectedFlowId = null;
    state.lastWebhookToken = '';
    state.lastTestResult = null;
    state.draftFlow = { name: '', description: '', triggerType: 'webhook', enabled: true, steps: [defaultStep('http_request')] };
    renderFlowList();
    renderFlowEditor();
  });
  document.getElementById('conn-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      await api('/api/connections', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name.value,
          kind: form.kind.value,
          url: form.url.value,
          bearerToken: form.bearerToken.value,
          chatId: form.chatId.value,
        }),
      });
      form.reset();
      toast('Đã mã hóa và lưu kết nối.');
      await Promise.all([loadConnections(), loadOverview()]);
    } catch (err) {
      toast(err.message);
    }
  });
  document.getElementById('logout-btn').addEventListener('click', async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
    window.location.reload();
  });
}

(async function init() {
  bindEvents();
  try {
    state.me = await api('/api/auth/me');
  } catch {
    state.me = { authenticated: false, canEdit: false };
  }
  if (!state.me?.authenticated) {
    document.getElementById('view-login').hidden = false;
    return;
  }
  document.getElementById('view-login').hidden = true;
  document.getElementById('sso-login-btn').hidden = true;
  document.getElementById('main-nav').hidden = false;
  document.getElementById('user-box').hidden = false;
  document.getElementById('user-name').textContent = state.me.name || state.me.email;
  document.getElementById('app-shell').hidden = false;

  if (state.me.canEdit) {
    document.getElementById('new-flow-btn').hidden = false;
    document.getElementById('conn-form').hidden = false;
    try {
      const tpl = await api('/api/templates');
      state.templates = tpl.templates || [];
      if (state.templates.length) {
        document.getElementById('template-picker').hidden = false;
        document.getElementById('template-list').replaceChildren(...state.templates.map(t => {
          const b = el('button', 'template-btn');
          b.type = 'button';
          b.append(el('strong', '', t.name), el('small', '', t.description));
          b.addEventListener('click', () => {
            state.selectedFlowId = null;
            state.lastWebhookToken = '';
            state.lastTestResult = null;
            state.draftFlow = { name: t.name, description: t.description, triggerType: t.triggerType, enabled: true, steps: structuredClone(t.steps) };
            renderFlowList();
            renderFlowEditor();
          });
          return b;
        }));
      }
    } catch { /* ignore */ }
  }

  await Promise.all([loadOverview(), loadFlows(), loadConnections()]);
})();
