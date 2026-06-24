/* ======================================================
   PLATFORM — APPLICATION LOGIC
   ====================================================== */

import { createClient } from '@supabase/supabase-js';
import { injectSpeedInsights } from '@vercel/speed-insights';

// Initialize Vercel Speed Insights
injectSpeedInsights();

// ── Supabase Client ────────────────────────────────────
const SUPABASE_URL = 'https://qvuzandxuuymdympmool.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InF2dXphbmR4dXV5bWR5bXBtb29sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYxNzA3MjEsImV4cCI6MjA5MTc0NjcyMX0.cziBLfeys0vPIj2Zza-mAIKQz8vKJyAocPQkvDsgpe4';
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// ── In-Memory Cache (mirrors Supabase data) ────────────
const Store = {
  customers: [],
  entries: [],

  // ── Read helpers (sync, used by render functions) ──
  getCustomerById(id) {
    return this.customers.find(c => c.id === id);
  },
  getEntriesForCustomer(id) {
    return this.entries.filter(e => e.customerId === id);
  },
  getHoreTotal(customerId) {
    return this.entries.filter(e => e.customerId === customerId && e.type === 'hore').reduce((s, e) => s + e.amount, 0);
  },
  getDanbeTotal(customerId) {
    return this.entries.filter(e => e.customerId === customerId && e.type === 'danbe').reduce((s, e) => s + e.amount, 0);
  },
  getCustomerTotal(customerId) {
    return this.getHoreTotal(customerId) + this.getDanbeTotal(customerId);
  },
  getUniqueDates() {
    const dates = {};
    this.entries.forEach(e => {
      if (!dates[e.date]) dates[e.date] = [];
      dates[e.date].push(e);
    });
    return Object.keys(dates).sort((a, b) => new Date(b) - new Date(a)).map(d => ({ date: d, entries: dates[d] }));
  },
  getCustomersForDate(date) {
    const entriesOnDate = this.entries.filter(e => e.date === date);
    const customerIds = [...new Set(entriesOnDate.map(e => e.customerId))];
    return customerIds.map(id => {
      const customer = this.getCustomerById(id);
      const custEntries = entriesOnDate.filter(e => e.customerId === id);
      const total = custEntries.reduce((s, e) => s + e.amount, 0);
      return { ...customer, entries: custEntries, total };
    });
  },
  getCustomersForPeriod(from, to) {
    const entriesInPeriod = this.entries.filter(e => e.date >= from && e.date <= to);
    const customerIds = [...new Set(entriesInPeriod.map(e => e.customerId))];
    return customerIds.map(id => {
      const customer = this.getCustomerById(id);
      const custEntries = entriesInPeriod.filter(e => e.customerId === id);
      const total = custEntries.reduce((s, e) => s + e.amount, 0);
      return { ...customer, entries: custEntries, total };
    });
  },

  // ── Write helpers (async, update Supabase + cache) ──
  async addCustomer(name, xaafada, tell, type) {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const customer = { id, name, xaafada, tell, type: type || 'Dhadheer', created_at: new Date().toISOString() };
    const { error } = await supabase.from('customers').insert([customer]);
    if (error) { showToast('Error saving customer'); console.error(error); return null; }
    const mapped = { id, name, xaafada, tell, type: customer.type, createdAt: customer.created_at };
    this.customers.push(mapped);
    return mapped;
  },

  async updateCustomer(id, data) {
    const dbData = {};
    if (data.name) dbData.name = data.name;
    if (data.xaafada) dbData.xaafada = data.xaafada;
    if (data.tell) dbData.tell = data.tell;
    if (data.type) dbData.type = data.type;
    const { error } = await supabase.from('customers').update(dbData).eq('id', id);
    if (error) { showToast('Error updating customer'); console.error(error); return null; }
    const index = this.customers.findIndex(c => c.id === id);
    if (index !== -1) { this.customers[index] = { ...this.customers[index], ...data }; return this.customers[index]; }
    return null;
  },

  async deleteCustomer(id) {
    const { error } = await supabase.from('customers').delete().eq('id', id);
    if (error) { showToast('Error deleting customer'); console.error(error); return; }
    this.customers = this.customers.filter(c => c.id !== id);
    this.entries = this.entries.filter(e => e.customerId !== id);
  },

  async addEntry(customerId, type, amount, celis, date) {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const row = { id, customer_id: customerId, type, amount: parseFloat(amount) || 0, celis: celis ? String(celis) : '', date, created_at: new Date().toISOString() };
    const { error } = await supabase.from('entries').insert([row]);
    if (error) { showToast('Error saving entry'); console.error(error); return null; }
    const entry = { id, customerId, type, amount: row.amount, celis: row.celis, date, createdAt: row.created_at };
    this.entries.push(entry);
    return entry;
  },

  async deleteEntriesForCustomerOnDate(customerId, date) {
    const { error } = await supabase.from('entries').delete().eq('customer_id', customerId).eq('date', date);
    if (error) { console.error(error); return; }
    this.entries = this.entries.filter(e => !(e.customerId === customerId && e.date === date));
  }
};

// ── Load all data from Supabase into cache ─────────────
async function initStore() {
  showLoader(true);
  const [{ data: customers, error: ce }, { data: entries, error: ee }] = await Promise.all([
    supabase.from('customers').select('*').order('created_at', { ascending: true }),
    supabase.from('entries').select('*').order('created_at', { ascending: true })
  ]);
  if (ce || ee) { console.error(ce || ee); showToast('Failed to load data from Supabase'); }
  if (customers) {
    Store.customers = customers.map(c => ({ id: c.id, name: c.name, xaafada: c.xaafada, tell: c.tell, type: c.type, createdAt: c.created_at }));
  }
  if (entries) {
    Store.entries = entries.map(e => ({ id: e.id, customerId: e.customer_id, type: e.type, amount: parseFloat(e.amount), celis: e.celis, date: e.date, createdAt: e.created_at }));
  }
  showLoader(false);
  renderHome();
  renderList();
  renderData();
}

function showLoader(visible) {
  let el = document.getElementById('globalLoader');
  if (!el) {
    el = document.createElement('div');
    el.id = 'globalLoader';
    el.style.cssText = 'position:fixed;top:0;left:0;right:0;height:3px;background:var(--primary);z-index:9999;transition:opacity 0.4s;';
    document.body.appendChild(el);
  }
  el.style.opacity = visible ? '1' : '0';
}

// ── Utility Helpers ────────────────────────────────────
function $(sel) { return document.querySelector(sel); }
function $$(sel) { return document.querySelectorAll(sel); }

function getInitials(name) {
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

function formatMoney(n) {
  return Math.round(parseFloat(n)).toLocaleString();
}

function formatDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

function showToast(msg) {
  const toast = $('#toast');
  $('#toastMsg').textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2800);
}

// ── Confetti Burst ─────────────────────────────────────
function launchConfetti() {
  const COLORS = [
    '#FF6B6B', '#FFD93D', '#6BCB77', '#4D96FF',
    '#FF922B', '#CC5DE8', '#20C997', '#F783AC',
    '#74C0FC', '#A9E34B'
  ];
  const PARTICLE_COUNT = 120;
  const container = document.createElement('div');
  container.style.cssText = [
    'position:fixed', 'inset:0', 'pointer-events:none',
    'z-index:9999', 'overflow:hidden'
  ].join(';');
  document.body.appendChild(container);

  const cx = window.innerWidth / 2;
  const cy = window.innerHeight * 0.45;

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const el = document.createElement('div');
    const size = 6 + Math.random() * 8;
    const color = COLORS[Math.floor(Math.random() * COLORS.length)];
    const angle = (Math.random() * 360) * (Math.PI / 180);
    const speed = 5 + Math.random() * 18;
    const vx = Math.cos(angle) * speed;
    const vy = Math.sin(angle) * speed - (8 + Math.random() * 6);
    const spin = (Math.random() - 0.5) * 18;
    const isRect = Math.random() > 0.5;
    el.style.cssText = [
      `position:absolute`,
      `width:${size}px`,
      `height:${isRect ? size * 0.45 : size}px`,
      `background:${color}`,
      `border-radius:${isRect ? '2px' : '50%'}`,
      `left:${cx}px`,
      `top:${cy}px`,
      `opacity:1`,
      `transform:translate(-50%,-50%) rotate(0deg)`
    ].join(';');
    container.appendChild(el);

    let x = 0, y = 0, vy2 = vy, rot = 0;
    const gravity = 0.55;
    const startTime = performance.now();
    const duration = 1400 + Math.random() * 600;

    function tick(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      x += vx * 0.6;
      vy2 += gravity;
      y += vy2 * 0.6;
      rot += spin;
      const opacity = 1 - Math.pow(progress, 1.8);
      el.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) rotate(${rot}deg)`;
      el.style.opacity = opacity;
      if (progress < 1) {
        requestAnimationFrame(tick);
      } else {
        el.remove();
        if (container.children.length === 0) container.remove();
      }
    }
    requestAnimationFrame(tick);
  }
}

// ══════════════════════════════════════════════════════
//   NAVIGATION
// ══════════════════════════════════════════════════════
const screens = {
  Home: '#screenHome',
  List: '#screenList',
  Add: '#screenAdd',
  Data: '#screenData',
  Profile: '#screenProfile',
};

let currentTab = 'Home';

function switchTab(tab) {
  if (tab === currentTab) return;
  currentTab = tab;

  // Update nav items
  $$('.nav-item').forEach(n => n.classList.remove('active'));
  $$(`.nav-item[data-tab="${tab}"]`).forEach(n => n.classList.add('active'));

  // Switch screens
  $$('.screen').forEach(s => s.classList.remove('active'));
  $(screens[tab]).classList.add('active');

  // Refresh screen content
  if (tab === 'Home') renderHome();
  if (tab === 'List') renderList();
  if (tab === 'Data') renderData();
}

$$('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

// ══════════════════════════════════════════════════════
//   HOME SCREEN
// ══════════════════════════════════════════════════════
function renderHome(filter = '') {
  const list = $('#homeList');
  const empty = $('#homeEmpty');
  const today = new Date().toISOString().split('T')[0];

  let displayCustomers = Store.getCustomersForDate(today);

  if (filter) {
    displayCustomers = displayCustomers.filter(c =>
      c.name.toLowerCase().includes(filter.toLowerCase())
    );
  }

  if (displayCustomers.length === 0) {
    list.innerHTML = '';
    empty.querySelector('p').textContent = filter ? 'No matches found' : 'No activity today';
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');

  list.innerHTML = displayCustomers.map((c, i) => {
    const totalCelis = c.entries.reduce((sum, e) => sum + Number(e.celis || 0), 0);
    const latestEntry = [...c.entries].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
    const timeStr = latestEntry && latestEntry.createdAt ? new Date(latestEntry.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';

    return `
    <div class="customer-card" data-id="${c.id}" style="animation-delay:${i * 40}ms">
      <div class="card-avatar">${getInitials(c.name)}</div>
      <div style="flex:1">
        <div class="card-name">${c.name}</div>
        <div style="font-size:13px; color:var(--text-tertiary); margin-top:4px; display:flex; flex-wrap:wrap; gap:10px;">
          <span><strong>Total:</strong> $${formatMoney(c.total)}</span>
          <span>Celis: ${totalCelis}</span>
          <span>${timeStr}</span>
        </div>
      </div>
      <span class="material-icons-round card-arrow">chevron_right</span>
    </div>
    `;
  }).join('');

  // Attach click handlers
  list.querySelectorAll('.customer-card').forEach(card => {
    card.addEventListener('click', () => openCustomerDetail(card.dataset.id));
  });
}

// Search
$('#homeSearch').addEventListener('input', e => {
  const val = e.target.value;
  $('#homeSearchClear').classList.toggle('hidden', !val);
  renderHome(val);
});
$('#homeSearchClear').addEventListener('click', () => {
  $('#homeSearch').value = '';
  $('#homeSearchClear').classList.add('hidden');
  renderHome();
});

// ── Customer Detail Modal ──────────────────────────────
function openCustomerDetail(id) {
  const c = Store.getCustomerById(id);
  if (!c) return;
  const today = new Date().toISOString().split('T')[0];
  const allEntries = Store.getEntriesForCustomer(id);
  // Today's Data
  const todayEntries = allEntries.filter(e => e.date === today);
  const todayHore = todayEntries.filter(e => e.type === 'hore').reduce((sum, e) => sum + e.amount, 0);
  const todayDanbe = todayEntries.filter(e => e.type === 'danbe').reduce((sum, e) => sum + e.amount, 0);
  const todayTotal = todayHore + todayDanbe;
  const todayCelis = todayEntries.reduce((sum, e) => sum + Number(e.celis || 0), 0);

  $('#detailName').textContent = c.name;

  $('#detailDate').textContent = formatDate(today);
  $('#detailHore').textContent = formatMoney(todayHore);
  $('#detailDanbe').textContent = formatMoney(todayDanbe);
  $('#detailTotal').textContent = formatMoney(todayTotal);
  $('#detailCelis').textContent = todayCelis;
  $('#detailLacagta').textContent = formatMoney(todayTotal * 400);

  $('#detailXaafada').textContent = c.xaafada;
  $('#detailTell').textContent = c.tell;
  $('#detailType').textContent = c.type || '—';

  // Set current ID for buttons
  $('#detailEditBtn').onclick = () => {
    closeModal('customerDetailModal');
    openEditCustomer(id);
  };

  $('#detailUpdateRecordBtn').onclick = () => {
    closeModal('customerDetailModal');
    openUpdateRecord(id, today, todayHore, todayDanbe, todayCelis);
  };

  openModal('customerDetailModal');
}

function openUpdateRecord(id, date, hore, danbe, celis) {
  $('#updateRecordCustomerId').value = id;
  $('#updateRecordDate').value = date;
  $('#updateHore').value = hore || '';
  $('#updateDanbe').value = danbe || '';
  $('#updateCelis').value = celis || '';
  openModal('updateRecordModal');
}

$('#updateRecordClose').addEventListener('click', () => closeModal('updateRecordModal'));

$('#updateRecordForm').addEventListener('submit', async e => {
  e.preventDefault();
  const id = $('#updateRecordCustomerId').value;
  const date = $('#updateRecordDate').value;
  const hore = parseFloat($('#updateHore').value) || 0;
  const danbe = parseFloat($('#updateDanbe').value) || 0;
  const celis = $('#updateCelis').value;

  // Remove existing entries for this customer on this date
  await Store.deleteEntriesForCustomerOnDate(id, date);

  if (hore > 0 || danbe > 0 || celis !== '') {
    if (hore > 0 && danbe > 0) {
      await Store.addEntry(id, 'hore', hore, celis, date);
      await Store.addEntry(id, 'danbe', danbe, '', date);
    } else if (hore > 0) {
      await Store.addEntry(id, 'hore', hore, celis, date);
    } else if (danbe > 0) {
      await Store.addEntry(id, 'danbe', danbe, celis, date);
    } else {
      await Store.addEntry(id, 'hore', 0, celis, date);
    }
  }

  closeModal('updateRecordModal');
  showToast('Record updated successfully!');
  renderHome($('#homeSearch').value);
  renderList();
  renderData();
});

function openEditCustomer(id) {
  const c = Store.getCustomerById(id);
  if (!c) return;

  $('#editCustomerId').value = c.id;
  $('#editName').value = c.name;
  $('#editXaafada').value = c.xaafada;
  $('#editTell').value = c.tell;
  $('#editType').value = c.type;

  openModal('editCustomerModal');
}

$('#editCustomerClose').addEventListener('click', () => closeModal('editCustomerModal'));

$('#editCustomerForm').addEventListener('submit', async e => {
  e.preventDefault();
  const id = $('#editCustomerId').value;
  const name = $('#editName').value.trim();
  const xaafada = $('#editXaafada').value.trim();
  const tell = $('#editTell').value.trim();
  const type = $('#editType').value;

  if (!name || !xaafada || !tell || !type) return;

  await Store.updateCustomer(id, { name, xaafada, tell, type });

  closeModal('editCustomerModal');
  showToast(`Updated ${name} successfully!`);

  // Refresh views
  renderHome($('#homeSearch').value);
  renderList();
});

$('#detailClose').addEventListener('click', () => closeModal('customerDetailModal'));

// ══════════════════════════════════════════════════════
//   LIST SCREEN
// ══════════════════════════════════════════════════════
function renderList() {
  renderListPanel('hore');
  renderListPanel('danbe');
  // Update customer counts on shift cards
  const count = Store.customers.length;
  const horeEl = $('#horeCustomerCount');
  const danbeEl = $('#danbeCustomerCount');
  if (horeEl) horeEl.textContent = count;
  if (danbeEl) danbeEl.textContent = count;
}

function renderListPanel(type, filter = '') {
  const listContainer = $(`#list${type === 'hore' ? 'Hore' : 'Danbe'}`);
  let customers = Store.customers;

  if (filter) {
    customers = customers.filter(c =>
      c.name.toLowerCase().includes(filter.toLowerCase()) || 
      c.xaafada.toLowerCase().includes(filter.toLowerCase())
    );
  }

  if (customers.length === 0) {
    listContainer.innerHTML = `
      <div class="empty-state">
        <span class="material-icons-round empty-icon">group</span>
        <p>${filter ? 'No matches found' : 'No customers available'}</p>
      </div>
    `;
    return;
  }

  listContainer.innerHTML = customers.map((c, i) => `
    <div class="list-customer-card" data-id="${c.id}" data-type="${type}" style="animation-delay:${i * 40}ms">
      <div class="lc-number">${i + 1}</div>
      <div class="lc-avatar ${type}">${getInitials(c.name)}</div>
      <div class="lc-info">
        <div class="lc-name">${c.name}</div>
        <div class="lc-sub">${c.xaafada}</div>
      </div>
    </div>
  `).join('');

  listContainer.querySelectorAll('.list-customer-card').forEach(card => {
    card.addEventListener('click', e => {
      openEntryForm(card.dataset.id, card.dataset.type);
    });
  });
}

// ── Delete Confirmation ────────────────────────────────
function confirmDeleteCustomer(id) {
  const c = Store.getCustomerById(id);
  if (!c) return;
  $('#deleteConfirmName').textContent = c.name;
  $('#deleteConfirmBtn').onclick = async () => {
    // Animate card out if present
    const cards = document.querySelectorAll(`.list-customer-card[data-id="${id}"]`);
    if (cards.length > 0) {
      cards.forEach(card => {
        card.style.transition = 'transform 0.3s ease, opacity 0.3s ease';
        card.style.transform = 'translateX(110%)';
        card.style.opacity = '0';
      });
      await new Promise(r => setTimeout(r, 300));
    }
    await Store.deleteCustomer(id);
    closeModal('deleteConfirmModal');
    renderList();
    renderHome($('#homeSearch').value);
    renderData();
    showToast(`${c.name} deleted.`);
  };

  $('#deleteConfirmCancel').onclick = () => closeModal('deleteConfirmModal');
  $('#deleteConfirmClose').onclick = () => closeModal('deleteConfirmModal');

  openModal('deleteConfirmModal');
}

// ── Shift Card Toggle ──────────────────────────────────
function setupShiftCards() {
  const cardHore = $('#shiftCardHore');
  const cardDanbe = $('#shiftCardDanbe');
  const panelHore = $('#panelHore');
  const panelDanbe = $('#panelDanbe');
  if (!cardHore || !cardDanbe) return;

  cardHore.addEventListener('click', () => {
    const isOpen = !panelHore.classList.contains('hidden');
    panelHore.classList.toggle('hidden', isOpen);
    panelDanbe.classList.add('hidden');
    cardHore.classList.toggle('shift-card-active', !isOpen);
    cardDanbe.classList.remove('shift-card-active');
  });

  cardDanbe.addEventListener('click', () => {
    const isOpen = !panelDanbe.classList.contains('hidden');
    panelDanbe.classList.toggle('hidden', isOpen);
    panelHore.classList.add('hidden');
    cardDanbe.classList.toggle('shift-card-active', !isOpen);
    cardHore.classList.remove('shift-card-active');
  });
}
setupShiftCards();

// ── Shift Panel Search ─────────────────────────────────
if ($('#searchHore')) {
  $('#searchHore').addEventListener('input', e => {
    const val = e.target.value;
    $('#searchHoreClear').classList.toggle('hidden', !val);
    renderListPanel('hore', val);
  });
  $('#searchHoreClear').addEventListener('click', () => {
    $('#searchHore').value = '';
    $('#searchHoreClear').classList.add('hidden');
    renderListPanel('hore');
  });
}

if ($('#searchDanbe')) {
  $('#searchDanbe').addEventListener('input', e => {
    const val = e.target.value;
    $('#searchDanbeClear').classList.toggle('hidden', !val);
    renderListPanel('danbe', val);
  });
  $('#searchDanbeClear').addEventListener('click', () => {
    $('#searchDanbe').value = '';
    $('#searchDanbeClear').classList.add('hidden');
    renderListPanel('danbe');
  });
}

// ── Entry Form Modal ───────────────────────────────────
function openEntryForm(customerId, type) {
  const c = Store.getCustomerById(customerId);
  if (!c) return;
  $('#entryFormTitle').textContent = `${c.name} — ${type === 'hore' ? 'Galin Hore' : 'Galin Danbe'}`;
  $('#entryCustomerId').value = customerId;
  $('#entryType').value = type;
  $('#entryAmount').value = '';
  $('#entryCelis').value = '';
  $('#entryDate').value = new Date().toISOString().split('T')[0];

  $('#entryFormDeleteCustomer').onclick = () => {
    closeModal('entryFormModal');
    confirmDeleteCustomer(customerId);
  };

  openModal('entryFormModal');
}

let isSubmitting = false;

$('#entryForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (isSubmitting) return;
  isSubmitting = true;

  const btn = $('#entryForm').querySelector('button[type="submit"]');
  if (btn) btn.disabled = true;

  await Store.addEntry(
    $('#entryCustomerId').value,
    $('#entryType').value,
    $('#entryAmount').value,
    $('#entryCelis').value,
    $('#entryDate').value
  );

  isSubmitting = false;
  if (btn) btn.disabled = false;

  closeModal('entryFormModal');
  showToast('Entry saved successfully!');
  renderList();
  renderHome($('#homeSearch').value);
});

$('#entryFormClose').addEventListener('click', () => {
  isSubmitting = false;
  const btn = $('#entryForm').querySelector('button[type="submit"]');
  if (btn) btn.disabled = false;
  closeModal('entryFormModal');
});

// ══════════════════════════════════════════════════════
//   ADD SCREEN
// ══════════════════════════════════════════════════════
$('#addForm').addEventListener('submit', async e => {
  e.preventDefault();
  const name = $('#addName').value.trim();
  const xaafada = $('#addXaafada').value.trim();
  const tell = $('#addTell').value.trim();
  const type = $('#addType').value;

  if (!name || !xaafada || !tell || !type) return;

  const customer = await Store.addCustomer(name, xaafada, tell, type);
  if (!customer) return;

  // Reset form
  $('#addName').value = '';
  $('#addXaafada').value = '';
  $('#addTell').value = '';
  $('#addType').value = '';

  // 🎉 Celebrate!
  launchConfetti();
  showToast(`🎉 ${name} added successfully!`);

  // Refresh other views
  renderHome($('#homeSearch').value);
  renderList();
});

// ══════════════════════════════════════════════════════
//   DATA SCREEN
// ══════════════════════════════════════════════════════
function renderData() {
  const list = $('#dataList');
  const empty = $('#dataEmpty');
  const dates = Store.getUniqueDates();

  // Populate customer dropdown
  const select = $('#reportCustomer');
  if (select) {
    select.innerHTML = '<option value="">All Customers (Period Summary)</option>' +
      Store.customers.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
  }

  if (dates.length === 0) {
    list.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');

  list.innerHTML = dates.map((d, i) => `
    <div class="date-card" data-date="${d.date}" style="animation-delay:${i * 40}ms">
      <div class="dc-icon"><span class="material-icons-round">calendar_today</span></div>
      <div class="dc-info">
        <div class="dc-date">${formatDate(d.date)}</div>
        <div class="dc-count">${d.entries.length} record${d.entries.length !== 1 ? 's' : ''}</div>
      </div>
      <span class="material-icons-round dc-arrow">chevron_right</span>
    </div>
  `).join('');

  list.querySelectorAll('.date-card').forEach(card => {
    card.addEventListener('click', () => openDateDetail(card.dataset.date));
  });
}

function openReportModal(title, reportData, isHistory = false) {
  $('#dateDetailTitle').textContent = title;

  if (reportData.length === 0) {
    $('#dateDetailBody').innerHTML = '<p style="color:var(--text-tertiary);text-align:center;padding:40px 0">No records found.</p>';
  } else {
    let html = `<div style="overflow-x: auto; margin: 0 -16px; padding: 0 16px;">
      <table style="width: 100%; border-collapse: collapse; font-size: 14px; text-align: right; min-width: 500px;">
        <thead>
          <tr style="border-bottom: 2px solid var(--border); color: var(--text-secondary);">
            <th style="text-align: left; padding: 10px 4px;">${isHistory ? 'Date' : 'Customer'}</th>
            <th style="padding: 10px 4px;">G/Hore</th>
            <th style="padding: 10px 4px;">G/Danbe</th>
            <th style="padding: 10px 4px;">Total</th>
            <th style="padding: 10px 4px;">Celis</th>
            <th style="padding: 10px 4px;">Lacagta</th>
          </tr>
        </thead>
        <tbody>`;

    let sumHore = 0, sumDanbe = 0, sumTotal = 0, sumCelis = 0, sumLacagta = 0;

    reportData.forEach(item => {
      const hore = item.entries.filter(e => e.type === 'hore').reduce((s, e) => s + e.amount, 0);
      const danbe = item.entries.filter(e => e.type === 'danbe').reduce((s, e) => s + e.amount, 0);
      const totalCelis = item.entries.reduce((sum, e) => sum + Number(e.celis || 0), 0);
      const totalAmount = hore + danbe;
      const lacagta = totalAmount * 400;

      sumHore += hore; sumDanbe += danbe; sumTotal += totalAmount; sumCelis += totalCelis; sumLacagta += lacagta;

      const firstColText = isHistory ? formatDate(item.date) : item.name;

      html += `
          <tr style="border-bottom: 1px solid var(--border);">
            <td style="text-align: left; padding: 12px 4px; font-weight: 500;">${firstColText}</td>
            <td style="padding: 12px 4px;">${formatMoney(hore)}</td>
            <td style="padding: 12px 4px;">${formatMoney(danbe)}</td>
            <td style="padding: 12px 4px; font-weight: 600; color: var(--primary);">${formatMoney(totalAmount)}</td>
            <td style="padding: 12px 4px;">${totalCelis}</td>
            <td style="padding: 12px 4px; font-weight: 600;">${formatMoney(lacagta)}</td>
          </tr>
      `;
    });

    html += `
        </tbody>
        <tfoot>
          <tr style="border-top: 2px solid var(--border); font-weight: bold; color: var(--text-primary);">
            <td style="text-align: left; padding: 12px 4px;">GRAND TOTAL</td>
            <td style="padding: 12px 4px;">${formatMoney(sumHore)}</td>
            <td style="padding: 12px 4px;">${formatMoney(sumDanbe)}</td>
            <td style="padding: 12px 4px; color: var(--primary);">${formatMoney(sumTotal)}</td>
            <td style="padding: 12px 4px;">${sumCelis}</td>
            <td style="padding: 12px 4px;">${formatMoney(sumLacagta)}</td>
          </tr>
        </tfoot>
      </table>
    </div>`;
    $('#dateDetailBody').innerHTML = html;
  }

  openModal('dateDetailModal');
}

function openDateDetail(date) {
  const customersForDate = Store.getCustomersForDate(date);
  openReportModal(formatDate(date), customersForDate);
}

$('#generateReportBtn').addEventListener('click', () => {
  const from = $('#reportFrom').value;
  const to = $('#reportTo').value;
  const customerId = $('#reportCustomer').value;

  if (!from || !to) {
    showToast('Please select both dates');
    return;
  }
  if (from > to) {
    showToast('Invalid date range');
    return;
  }

  if (customerId) {
    const customer = Store.getCustomerById(customerId);
    const entriesInPeriod = Store.entries.filter(e => e.customerId === customerId && e.date >= from && e.date <= to);

    // Group by Date
    const dates = {};
    entriesInPeriod.forEach(e => {
      if (!dates[e.date]) dates[e.date] = [];
      dates[e.date].push(e);
    });

    const reportData = Object.keys(dates).sort((a, b) => new Date(a) - new Date(b)).map(d => {
      return { date: d, entries: dates[d] };
    });

    openReportModal(`${customer.name}`, reportData, true);
  } else {
    const customersData = Store.getCustomersForPeriod(from, to);
    openReportModal(`Report: ${formatDate(from)} - ${formatDate(to)}`, customersData, false);
  }
});

$('#dateDetailClose').addEventListener('click', () => closeModal('dateDetailModal'));
$('#datePrintBtn').addEventListener('click', () => window.print());

// ══════════════════════════════════════════════════════
//   PROFILE / DARK MODE
// ══════════════════════════════════════════════════════
const darkToggle = $('#darkToggle');

// Load preference
if (localStorage.getItem('platform_dark') === 'true') {
  document.documentElement.setAttribute('data-theme', 'dark');
  darkToggle.checked = true;
}

darkToggle.addEventListener('change', () => {
  if (darkToggle.checked) {
    document.documentElement.setAttribute('data-theme', 'dark');
    localStorage.setItem('platform_dark', 'true');
  } else {
    document.documentElement.removeAttribute('data-theme');
    localStorage.setItem('platform_dark', 'false');
  }
});

// ══════════════════════════════════════════════════════
//   MODAL SYSTEM
// ══════════════════════════════════════════════════════
function openModal(id) {
  const overlay = $(`#${id}`);
  overlay.classList.add('open');
  // Close on background click
  overlay.onclick = e => {
    if (e.target === overlay) closeModal(id);
  };
}

function closeModal(id) {
  $(`#${id}`).classList.remove('open');
}

// ── Keyboard dismiss on Escape ─────────────────────────
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    $$('.modal-overlay.open').forEach(m => m.classList.remove('open'));
  }
});

// ══════════════════════════════════════════════════════
//   INITIAL RENDER
// ══════════════════════════════════════════════════════
initStore();

// ══════════════════════════════════════════════════════
//   SPLASH SCREEN
// ══════════════════════════════════════════════════════
window.addEventListener('load', () => {
  const splash = document.getElementById('splashScreen');
  if (splash) {
    // Wait 2.4s (all letter animations + dot bounces are visible), then fade out
    setTimeout(() => {
      splash.classList.add('hide');
      setTimeout(() => splash.remove(), 700);
    }, 2400);
  }
});
