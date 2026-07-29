/* ================================================
 * Cherry 的工作台（轻量版）
 * 定位：律师助理个人备忘 - 客户进度 + 关键节点提醒
 * 不做金额统计，不做复杂流程，律所系统已有详细信息
 * ================================================ */

const STORAGE_KEY = 'cherry_lite_v1';

const CASE_TYPES = {
  traffic:  { label: '交通事故', icon: '🚗', cardClass: 'type-traffic', tagClass: 'tag-traffic' },
  injury:   { label: '工伤',    icon: '⛑️', cardClass: 'type-injury',  tagClass: 'tag-injury' },
  personal: { label: '人损',    icon: '🩼', cardClass: 'type-personal',tagClass: 'tag-personal' },
};

let clients = [];
let currentView = 'list';        // list | reminders | settings
let currentFilter = 'all';
let searchKeyword = '';

// ========== 工具 ==========
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const saveData = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(clients));

function loadData() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) {
    try { clients = JSON.parse(raw); } catch(e) { clients = []; }
  }
  if (!clients.length) {
    clients = getSampleData();
    saveData();
  }
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return `${d.getMonth()+1}月${d.getDate()}日`;
}

function formatDateFull(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return `${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日`;
}

function daysUntil(dateStr) {
  if (!dateStr) return null;
  const t = new Date(dateStr); t.setHours(0,0,0,0);
  const n = new Date(); n.setHours(0,0,0,0);
  return Math.round((t - n) / 86400000);
}

function getTodayStr() {
  const d = new Date();
  return `${d.getMonth()+1}月${d.getDate()}日 星期${'日一二三四五六'[d.getDay()]}`;
}

function showToast(msg) {
  let t = document.querySelector('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove('show'), 1800);
}

function confirmDialog(title, msg, onConfirm) {
  const ov = document.createElement('div');
  ov.className = 'confirm-dialog show';
  ov.innerHTML = `<div class="confirm-box"><h3>${title}</h3><p>${msg}</p>
    <div class="btn-row"><button class="btn btn-secondary btn-block" onclick="this.closest('.confirm-dialog').remove()">取消</button>
    <button class="btn btn-danger btn-block" id="cfYes">确定</button></div></div>`;
  document.body.appendChild(ov);
  ov.querySelector('#cfYes').onclick = () => { ov.remove(); onConfirm(); };
  ov.onclick = e => { if (e.target === ov) ov.remove(); };
}

// ========== 示例数据 ==========
function getSampleData() {
  const today = new Date();
  const addDays = n => { const d = new Date(today); d.setDate(d.getDate()+n); return d.toISOString().slice(0,10); };
  return [
    {
      id: uid(), type: 'traffic', clientName: '张伟',
      caseNote: '电动自行车与轿车碰撞，右腿骨折',
      currentStep: '等伤残鉴定结果',
      createdAt: addDays(-30), updatedAt: addDays(-1),
      reminders: [
        { id: uid(), title: '鉴定结果出来', date: addDays(2), note: '周三去鉴定所取结论', done: false },
        { id: uid(), title: '约客户签字', date: addDays(8), note: '', done: false },
      ]
    },
    {
      id: uid(), type: 'injury', clientName: '李芳',
      caseNote: '工厂机器伤手，食指截指',
      currentStep: '等劳动能力鉴定',
      createdAt: addDays(-60), updatedAt: addDays(-2),
      reminders: [
        { id: uid(), title: '鉴定材料已交', date: addDays(-5), note: '已窗口递交', done: true },
        { id: uid(), title: '催鉴定进度', date: addDays(1), note: '电话问鉴定委员会', done: false },
      ]
    },
    {
      id: uid(), type: 'personal', clientName: '王强',
      caseNote: '商场摔倒，腰椎间盘突出',
      currentStep: '等法院判决书',
      createdAt: addDays(-120), updatedAt: addDays(-5),
      reminders: [
        { id: uid(), title: '判决书下来', date: addDays(12), note: '预计两周内', done: false },
      ]
    },
    {
      id: uid(), type: 'traffic', clientName: '赵敏',
      caseNote: '被电动车撞，软组织挫伤',
      currentStep: '与对方谈赔偿',
      createdAt: addDays(-15), updatedAt: addDays(-3),
      reminders: [
        { id: uid(), title: '整理医疗费单据', date: addDays(0), note: '今天交清单', done: false },
      ]
    },
    {
      id: uid(), type: 'injury', clientName: '陈刚',
      caseNote: '建筑工地坠落，多处骨折',
      currentStep: '已结案',
      createdAt: addDays(-200), updatedAt: addDays(-30),
      reminders: []
    },
  ];
}

// ========== 主渲染 ==========
function render() {
  const app = document.getElementById('app');
  if (currentView === 'list')      app.innerHTML = renderListView();
  else if (currentView === 'reminders') app.innerHTML = renderRemindersView();
  else if (currentView === 'settings')  app.innerHTML = renderSettingsView();

  if (!document.querySelector('.bottom-nav')) renderBottomNav();
  else updateBottomNav();
}

function renderBottomNav() {
  const nav = document.createElement('div');
  nav.className = 'bottom-nav';
  nav.innerHTML = `
    <div class="nav-item ${currentView==='list'?'active':''}" onclick="switchView('list')">
      <div class="nav-icon">📋</div><div class="nav-label">客户</div>
    </div>
    <div class="nav-item ${currentView==='reminders'?'active':''}" onclick="switchView('reminders')">
      <div class="nav-icon">🔔</div><div class="nav-label">提醒</div>
    </div>
    <div class="nav-item center" onclick="openClientForm()">
      <div class="nav-fab">+</div>
    </div>
    <div class="nav-item ${currentView==='settings'?'active':''}" onclick="switchView('settings')">
      <div class="nav-icon">⚙️</div><div class="nav-label">设置</div>
    </div>`;
  document.body.appendChild(nav);
}

function updateBottomNav() {
  document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
  const items = document.querySelectorAll('.nav-item');
  if (currentView === 'list') items[0]?.classList.add('active');
  else if (currentView === 'reminders') items[1]?.classList.add('active');
  else if (currentView === 'settings') items[3]?.classList.add('active');
}

function switchView(v) {
  currentView = v;
  render();
  window.scrollTo(0, 0);
}

// ========== 客户列表 ==========
function renderListView() {
  const urgentCount = clients.filter(hasUrgent).length;
  let html = `
    <div class="header">
      <div class="header-top">
        <div>
          <div class="header-title"><span class="cherry-icon">🍒</span> Cherry 的工作台</div>
          <div class="header-date">${getTodayStr()}</div>
        </div>
        <div class="header-actions">
          <button class="icon-btn" onclick="switchView('reminders')">🔔</button>
        </div>
      </div>
      <div class="stats-row">
        <div class="stat-card"><div class="stat-num">${clients.length}</div><div class="stat-label">客户数</div></div>
        <div class="stat-card danger"><div class="stat-num">${urgentCount}</div><div class="stat-label">待办提醒</div></div>
        <div class="stat-card"><div class="stat-num">${clients.filter(c=>c.currentStep==='已结案').length}</div><div class="stat-label">已结案</div></div>
      </div>
    </div>
    <div class="search-bar">
      <input class="search-input" type="search" placeholder="搜索客户姓名或备注..."
        value="${searchKeyword}" oninput="onSearch(this.value)">
    </div>
    <div class="filter-tabs">
      <div class="filter-tab ${currentFilter==='all'?'active':''}" onclick="setFilter('all')">全部</div>
      <div class="filter-tab ${currentFilter==='traffic'?'active':''}" onclick="setFilter('traffic')">🚗 交通事故</div>
      <div class="filter-tab ${currentFilter==='injury'?'active':''}" onclick="setFilter('injury')">⛑️ 工伤</div>
      <div class="filter-tab ${currentFilter==='personal'?'active':''}" onclick="setFilter('personal')">🩼 人损</div>
    </div>`;

  let list = clients;
  if (currentFilter !== 'all') list = list.filter(c => c.type === currentFilter);
  if (searchKeyword) {
    const kw = searchKeyword.toLowerCase();
    list = list.filter(c => c.clientName.toLowerCase().includes(kw) || (c.caseNote||'').toLowerCase().includes(kw));
  }

  // 排序：有紧急提醒的在前，再按更新时间
  list = [...list].sort((a,b) => {
    const au = hasUrgent(a), bu = hasUrgent(b);
    if (au && !bu) return -1;
    if (!au && bu) return 1;
    return new Date(b.updatedAt) - new Date(a.updatedAt);
  });

  if (!list.length) {
    html += `<div class="empty-state"><div class="empty-icon">📋</div><p>暂无客户记录</p>
      <p style="font-size:13px;">点击下方 + 添加客户</p></div>`;
  } else {
    html += '<div class="case-list">';
    list.forEach(c => html += renderClientCard(c));
    html += '</div>';
  }
  return html;
}

function renderClientCard(c) {
  const ti = CASE_TYPES[c.type];
  const next = getNextReminder(c);
  let stepHtml = '';

  if (c.currentStep === '已结案') {
    stepHtml = '<span class="case-reminder reminder-done">✅ 已结案</span>';
  } else {
    stepHtml = `<div class="case-stage"><span class="stage-dot"></span>${c.currentStep || '未设置进度'}</div>`;
  }

  let reminderHtml = '';
  if (next) {
    const d = daysUntil(next.date);
    if (d < 0)      reminderHtml = `<span class="case-reminder reminder-urgent">⚠️ 逾期${Math.abs(d)}天 · ${next.title}</span>`;
    else if (d === 0) reminderHtml = `<span class="case-reminder reminder-urgent">🔥 今天 · ${next.title}</span>`;
    else if (d <= 3)  reminderHtml = `<span class="case-reminder reminder-soon">⏰ ${d}天后 · ${next.title}</span>`;
    else              reminderHtml = `<span class="case-reminder reminder-normal">📅 ${d}天后 · ${next.title}</span>`;
  }

  return `
    <div class="case-card ${ti.cardClass}" onclick="openClientDetail('${c.id}')">
      <div class="case-card-header">
        <div class="case-client-name">${c.clientName}</div>
        <div class="case-type-tag ${ti.tagClass}">${ti.icon} ${ti.label}</div>
      </div>
      ${c.caseNote ? `<div style="font-size:13px;color:var(--text-secondary);margin-bottom:6px;">${c.caseNote}</div>` : ''}
      ${stepHtml}
      <div class="case-footer">
        ${reminderHtml || '<span class="case-updated">暂无待办</span>'}
        <span class="case-updated">更新 ${formatDate(c.updatedAt)}</span>
      </div>
    </div>`;
}

// ========== 提醒页 ==========
function renderRemindersView() {
  const all = [];
  clients.forEach(c => (c.reminders||[]).forEach(r => {
    if (!r.done) all.push({ ...r, client: c });
  }));
  all.sort((a,b) => new Date(a.date) - new Date(b.date));

  const overdue = all.filter(r => daysUntil(r.date) < 0);
  const today   = all.filter(r => daysUntil(r.date) === 0);
  const soon    = all.filter(r => { const d = daysUntil(r.date); return d > 0 && d <= 7; });
  const later   = all.filter(r => daysUntil(r.date) > 7);

  let html = `
    <div class="header">
      <div class="header-top">
        <div>
          <div class="header-title"><span class="cherry-icon">🔔</span> 关键节点提醒</div>
          <div class="header-date">${getTodayStr()}</div>
        </div>
      </div>
      <div class="stats-row">
        <div class="stat-card danger"><div class="stat-num">${overdue.length}</div><div class="stat-label">已逾期</div></div>
        <div class="stat-card warning"><div class="stat-num">${today.length}</div><div class="stat-label">今日</div></div>
        <div class="stat-card"><div class="stat-num">${soon.length}</div><div class="stat-label">本周内</div></div>
        <div class="stat-card"><div class="stat-num">${later.length}</div><div class="stat-label">之后</div></div>
      </div>
    </div>`;

  if (!all.length) {
    html += `<div class="empty-state"><div class="empty-icon">✅</div><p>暂无待办提醒</p>
      <p style="font-size:13px;">所有节点都已完成</p></div>`;
    return html;
  }

  const group = (title, items, emoji) => items.length ? `
    <div class="section-title">${emoji} ${title} <span class="count">${items.length}项</span></div>
    <div class="reminder-list">${items.map(renderReminderItem).join('')}</div>` : '';

  html += group('已逾期', overdue, '🔴');
  html += group('今日待办', today, '🔥');
  html += group('本周内', soon, '⏰');
  html += group('之后', later, '📅');
  return html;
}

function renderReminderItem(r) {
  const d = daysUntil(r.date);
  const dt = new Date(r.date);
  let boxClass = 'normal', dayText = '';
  if (d < 0)      { boxClass = 'overdue'; dayText = `逾期${Math.abs(d)}天`; }
  else if (d === 0){ boxClass = 'soon';   dayText = '今天'; }
  else if (d <= 7) { boxClass = 'soon';   dayText = `${d}天后`; }
  else             { dayText = `${d}天后`; }
  const ti = CASE_TYPES[r.client.type];
  return `
    <div class="reminder-item" onclick="openClientDetail('${r.client.id}')">
      <div class="reminder-date-box ${boxClass}">
        <div class="reminder-day">${dt.getDate()}</div>
        <div class="reminder-month">${dt.getMonth()+1}月</div>
      </div>
      <div class="reminder-info">
        <div class="r-client">${r.client.clientName} <span style="font-size:11px;color:var(--text-secondary);font-weight:400;">${ti.icon} ${ti.label}</span></div>
        <div class="r-title">${r.title}</div>
        ${r.note ? `<div style="font-size:12px;color:var(--text-secondary);margin-top:2px;">${r.note}</div>` : ''}
        <div class="r-days" style="color:${d<0?'var(--danger)':d<=7?'var(--warning)':'var(--info)'}">${dayText}</div>
      </div>
    </div>`;
}

// ========== 设置页 ==========
function renderSettingsView() {
  const typeStats = {
    traffic:  clients.filter(c => c.type === 'traffic').length,
    injury:   clients.filter(c => c.type === 'injury').length,
    personal: clients.filter(c => c.type === 'personal').length,
  };
  return `
    <div class="header">
      <div class="header-top">
        <div>
          <div class="header-title"><span class="cherry-icon">⚙️</span> 设置</div>
          <div class="header-date">${getTodayStr()}</div>
        </div>
      </div>
    </div>
    <div class="section-title">📋 客户概况</div>
    <div class="settings-group">
      <div class="settings-item"><div class="settings-item-label">客户总数</div><div class="settings-item-value fw-bold">${clients.length}</div></div>
      <div class="settings-item"><div class="settings-item-label">🚗 交通事故</div><div class="settings-item-value">${typeStats.traffic}</div></div>
      <div class="settings-item"><div class="settings-item-label">⛑️ 工伤</div><div class="settings-item-value">${typeStats.injury}</div></div>
      <div class="settings-item"><div class="settings-item-label">🩼 人损</div><div class="settings-item-value">${typeStats.personal}</div></div>
    </div>
    <div class="section-title">💾 数据管理</div>
    <div class="settings-group">
      <div class="settings-item" onclick="exportData()"><div class="settings-item-label">📤 导出备份</div><div class="settings-item-arrow">›</div></div>
      <div class="settings-item" onclick="importData()"><div class="settings-item-label">📥 导入备份</div><div class="settings-item-arrow">›</div></div>
      <div class="settings-item" onclick="clearAllData()"><div class="settings-item-label" style="color:var(--danger);">🗑️ 清空所有数据</div><div class="settings-item-arrow">›</div></div>
    </div>
    <div class="about-card">
      <div class="logo">🍒</div>
      <h3>Cherry 的工作台</h3>
      <p>律师助理个人备忘 · 客户进度与节点提醒</p>
      <p style="margin-top:4px;font-size:12px;">数据保存在手机本地，建议定期导出备份</p>
    </div>`;
}

// ========== 辅助 ==========
function hasUrgent(c) {
  return (c.reminders||[]).some(r => !r.done && r.date && daysUntil(r.date) <= 3);
}
function getNextReminder(c) {
  const pending = (c.reminders||[]).filter(r => !r.done && r.date);
  if (!pending.length) return null;
  pending.sort((a,b) => new Date(a.date) - new Date(b.date));
  return pending[0];
}

function onSearch(val) {
  searchKeyword = val;
  document.getElementById('app').innerHTML = renderListView();
}
function setFilter(f) { currentFilter = f; render(); }

// ========== 客户表单（新增/编辑） ==========
let editingId = null;
let selectedType = 'traffic';

function openClientForm(id) {
  editingId = id || null;
  const isEdit = !!id;
  const c = isEdit ? clients.find(x => x.id === id) : null;
  selectedType = c ? c.type : 'traffic';

  const ov = document.createElement('div');
  ov.className = 'modal-overlay';
  ov.id = 'clientFormOverlay';
  ov.innerHTML = `
    <div class="modal-sheet">
      <div class="modal-handle"></div>
      <div class="modal-header">
        <div class="modal-title">${isEdit ? '编辑客户' : '添加客户'}</div>
        <button class="modal-close" onclick="closeModal('clientFormOverlay')">✕</button>
      </div>
      <div class="modal-body">
        <div class="form-group">
          <label class="form-label">案件类型</label>
          <div class="type-selector" id="typeSelector">
            ${Object.entries(CASE_TYPES).map(([k,v]) => `
              <div class="type-option ${selectedType===k?'active':''}" onclick="selectType('${k}')">
                <span class="type-icon">${v.icon}</span>${v.label}
              </div>`).join('')}
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">客户姓名 *</label>
          <input class="form-input" id="f_name" type="text" placeholder="客户姓名" value="${c?.clientName || ''}">
        </div>
        <div class="form-group">
          <label class="form-label">案件备注</label>
          <textarea class="form-textarea" id="f_note" placeholder="简记案件情况，如：右腿骨折、对方全责">${c?.caseNote || ''}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label">当前到哪一步了</label>
          <input class="form-input" id="f_step" type="text" placeholder="如：等伤残鉴定结果、与对方谈赔偿" value="${c?.currentStep || ''}">
        </div>
        <div class="form-group">
          <label class="form-label" style="display:flex;align-items:center;gap:6px;">
            <input type="checkbox" id="f_done" ${c?.currentStep==='已结案'?'checked':''} style="width:18px;height:18px;">
            标记为已结案
          </label>
        </div>
        <div class="btn-row">
          ${isEdit ? `<button class="btn btn-danger btn-block" onclick="deleteClient('${id}')">删除客户</button>` : ''}
          <button class="btn btn-primary btn-block" onclick="saveClient()">${isEdit ? '保存' : '添加'}</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(ov);
  setTimeout(() => ov.classList.add('show'), 10);
}

function selectType(t) {
  selectedType = t;
  document.querySelectorAll('#typeSelector .type-option').forEach((el,i) => {
    el.classList.toggle('active', Object.keys(CASE_TYPES)[i] === t);
  });
}

function saveClient() {
  const name = document.getElementById('f_name').value.trim();
  if (!name) { showToast('请填写客户姓名'); return; }
  const note = document.getElementById('f_note').value.trim();
  const stepInput = document.getElementById('f_step').value.trim();
  const isDone = document.getElementById('f_done').checked;
  const step = isDone ? '已结案' : stepInput;
  const today = new Date().toISOString().slice(0,10);

  if (editingId) {
    const c = clients.find(x => x.id === editingId);
    c.type = selectedType;
    c.clientName = name;
    c.caseNote = note;
    c.currentStep = step;
    c.updatedAt = today;
    showToast('已保存');
  } else {
    clients.unshift({
      id: uid(), type: selectedType, clientName: name,
      caseNote: note, currentStep: step,
      createdAt: today, updatedAt: today,
      reminders: []
    });
    showToast('已添加');
  }
  saveData();
  closeModal('clientFormOverlay');
  render();
}

function deleteClient(id) {
  confirmDialog('删除客户', '确定删除该客户及其所有提醒？不可恢复。', () => {
    clients = clients.filter(c => c.id !== id);
    saveData();
    closeModal('clientFormOverlay');
    closeModal('clientDetailOverlay');
    render();
    showToast('已删除');
  });
}

// ========== 客户详情 ==========
function openClientDetail(id) {
  const c = clients.find(x => x.id === id);
  if (!c) return;
  const ti = CASE_TYPES[c.type];

  let remHtml = '';
  if (c.reminders && c.reminders.length) {
    remHtml = c.reminders.map(r => {
      let dotClass = '', badge = '';
      if (r.done) {
        dotClass = 'completed';
        badge = '<span class="timeline-reminder-badge badge-done">✅ 已完成</span>';
      } else if (r.date) {
        const d = daysUntil(r.date);
        if (d < 0)      { dotClass = 'overdue'; badge = `<span class="timeline-reminder-badge badge-overdue">⚠️ 逾期${Math.abs(d)}天</span>`; }
        else if (d === 0){ dotClass = 'reminder'; badge = `<span class="timeline-reminder-badge badge-overdue">🔥 今天</span>`; }
        else if (d <= 7) { dotClass = 'reminder'; badge = `<span class="timeline-reminder-badge badge-soon">⏰ ${d}天后</span>`; }
        else             { badge = `<span class="timeline-reminder-badge badge-normal">📅 ${d}天后</span>`; }
      }
      return `
        <div class="timeline-item">
          <div class="timeline-dot ${dotClass}"></div>
          <div class="timeline-content">
            <div class="timeline-title">${r.title}${r.date ? `<span class="timeline-date">${formatDateFull(r.date)}</span>` : ''}</div>
            ${r.note ? `<div class="timeline-note">${r.note}</div>` : ''}
            ${badge}
            <div class="timeline-actions">
              ${!r.done ? `<button class="timeline-action-btn complete" onclick="toggleReminder('${c.id}','${r.id}')">标记完成</button>`
                        : `<button class="timeline-action-btn" onclick="toggleReminder('${c.id}','${r.id}')">撤销完成</button>`}
              <button class="timeline-action-btn delete" onclick="deleteReminder('${c.id}','${r.id}')">删除</button>
            </div>
          </div>
        </div>`;
    }).join('');
  } else {
    remHtml = '<div style="text-align:center;padding:20px;color:var(--text-secondary);font-size:14px;">暂无备忘节点<br>点击下方按钮添加</div>';
  }

  const ov = document.createElement('div');
  ov.className = 'modal-overlay';
  ov.id = 'clientDetailOverlay';
  ov.innerHTML = `
    <div class="modal-sheet">
      <div class="modal-handle"></div>
      <div class="modal-header">
        <div class="modal-title">${c.clientName} ${ti.icon}</div>
        <button class="modal-close" onclick="closeModal('clientDetailOverlay')">✕</button>
      </div>
      <div class="modal-body">
        <div class="detail-section">
          <div class="detail-card">
            <div class="detail-row"><span class="label">类型</span><span class="value">${ti.icon} ${ti.label}</span></div>
            ${c.caseNote ? `<div class="detail-row"><span class="label">备注</span><span class="value">${c.caseNote}</span></div>` : ''}
            <div class="detail-row"><span class="label">当前进度</span><span class="value" style="color:${c.currentStep==='已结案'?'var(--success)':'var(--primary)'};font-weight:600;">${c.currentStep || '未设置'}</span></div>
            <div class="detail-row"><span class="label">建档</span><span class="value">${formatDateFull(c.createdAt)}</span></div>
          </div>
        </div>
        <div class="detail-section">
          <div class="detail-section-title"><span>📌 关键节点备忘</span></div>
          <div class="timeline">${remHtml}</div>
          <button class="btn btn-secondary btn-block btn-sm mt-10" onclick="addReminderForm('${c.id}')">+ 添加备忘节点</button>
        </div>
        <div class="btn-row">
          <button class="btn btn-secondary btn-block" onclick="closeModal('clientDetailOverlay')">关闭</button>
          <button class="btn btn-primary btn-block" onclick="editFromDetail('${c.id}')">编辑</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(ov);
  setTimeout(() => ov.classList.add('show'), 10);
}

function editFromDetail(id) {
  closeModal('clientDetailOverlay');
  setTimeout(() => openClientForm(id), 300);
}

// ========== 备忘节点 ==========
function addReminderForm(clientId) {
  const ov = document.createElement('div');
  ov.className = 'modal-overlay';
  ov.id = 'reminderFormOverlay';
  ov.innerHTML = `
    <div class="modal-sheet">
      <div class="modal-handle"></div>
      <div class="modal-header">
        <div class="modal-title">添加备忘节点</div>
        <button class="modal-close" onclick="closeModal('reminderFormOverlay')">✕</button>
      </div>
      <div class="modal-body">
        <div class="form-group">
          <label class="form-label">事项 *</label>
          <input class="form-input" id="r_title" type="text" placeholder="如：鉴定结果出来、开庭、约客户签字">
        </div>
        <div class="form-group">
          <label class="form-label">日期</label>
          <input class="form-input" id="r_date" type="date">
        </div>
        <div class="form-group">
          <label class="form-label">备注</label>
          <textarea class="form-textarea" id="r_note" placeholder="补充说明..."></textarea>
        </div>
        <div class="btn-row">
          <button class="btn btn-primary btn-block" onclick="saveReminder('${clientId}')">添加</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(ov);
  setTimeout(() => ov.classList.add('show'), 10);
}

function saveReminder(clientId) {
  const title = document.getElementById('r_title').value.trim();
  if (!title) { showToast('请填写事项'); return; }
  const date = document.getElementById('r_date').value;
  const note = document.getElementById('r_note').value.trim();
  const c = clients.find(x => x.id === clientId);
  if (!c.reminders) c.reminders = [];
  c.reminders.push({ id: uid(), title, date, note, done: false });
  c.updatedAt = new Date().toISOString().slice(0,10);
  saveData();
  closeModal('reminderFormOverlay');
  closeModal('clientDetailOverlay');
  setTimeout(() => openClientDetail(clientId), 300);
  showToast('节点已添加');
}

function toggleReminder(clientId, rid) {
  const c = clients.find(x => x.id === clientId);
  const r = c.reminders.find(x => x.id === rid);
  r.done = !r.done;
  c.updatedAt = new Date().toISOString().slice(0,10);
  saveData();
  closeModal('clientDetailOverlay');
  setTimeout(() => openClientDetail(clientId), 300);
  showToast(r.done ? '已标记完成' : '已撤销');
}

function deleteReminder(clientId, rid) {
  confirmDialog('删除节点', '确定删除该备忘节点？', () => {
    const c = clients.find(x => x.id === clientId);
    c.reminders = c.reminders.filter(r => r.id !== rid);
    c.updatedAt = new Date().toISOString().slice(0,10);
    saveData();
    closeModal('clientDetailOverlay');
    setTimeout(() => openClientDetail(clientId), 300);
    showToast('已删除');
  });
}

// ========== 通用 ==========
function closeModal(id) {
  const ov = document.getElementById(id);
  if (!ov) return;
  ov.querySelector('.modal-sheet')?.classList.remove('show');
  ov.classList.remove('show');
  setTimeout(() => ov.remove(), 300);
}

function exportData() {
  const blob = new Blob([JSON.stringify(clients, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `cherry_${new Date().toISOString().slice(0,10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('已导出');
}

function importData() {
  const input = document.createElement('input');
  input.type = 'file'; input.accept = '.json';
  input.onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const data = JSON.parse(ev.target.result);
        if (Array.isArray(data)) {
          confirmDialog('导入数据', `将导入 ${data.length} 条数据，覆盖当前？`, () => {
            clients = data; saveData(); render(); showToast('导入成功');
          });
        } else showToast('文件格式错误');
      } catch(err) { showToast('导入失败'); }
    };
    reader.readAsText(f);
  };
  input.click();
}

function clearAllData() {
  confirmDialog('清空数据', '⚠️ 将删除所有数据且不可恢复，建议先导出备份。确定？', () => {
    clients = []; saveData(); render(); showToast('已清空');
  });
}

// ========== 初始化 ==========
loadData();
render();

document.addEventListener('click', e => {
  if (e.target.classList?.contains('modal-overlay')) closeModal(e.target.id);
});

let lastTouch = 0;
document.addEventListener('touchend', e => {
  const now = Date.now();
  if (now - lastTouch < 300) e.preventDefault();
  lastTouch = now;
}, { passive: false });
