/* ======================================================
   PLATFORM — APPLICATION LOGIC
   ====================================================== */

// ── Data Store ─────────────────────────────────────────
const Store = {
  customers: JSON.parse(localStorage.getItem('platform_customers') || '[]'),
  entries: JSON.parse(localStorage.getItem('platform_entries') || '[]'),

  save() {
    localStorage.setItem('platform_customers', JSON.stringify(this.customers));
    localStorage.setItem('platform_entries', JSON.stringify(this.entries));
  },

  addCustomer(name, xaafada, tell) {
    const customer = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name,
      xaafada,
      tell,
      createdAt: new Date().toISOString()
    };
    this.customers.push(customer);
    this.save();
    return customer;
  },

  addEntry(customerId, type, amount, celis, date) {
    const entry = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      customerId,
      type, // 'hore' or 'danbe'
      amount: parseFloat(amount),
      celis,
      date,
      createdAt: new Date().toISOString()
    };
    this.entries.push(entry);
    this.save();
    return entry;
  },

  getCustomerById(id) {
    return this.customers.find(c => c.id === id);
  },

  getEntriesForCustomer(id) {
    return this.entries.filter(e => e.customerId === id);
  },

  getHoreTotal(customerId) {
    return this.entries
      .filter(e => e.customerId === customerId && e.type === 'hore')
      .reduce((sum, e) => sum + e.amount, 0);
  },

  getDanbeTotal(customerId) {
    return this.entries
      .filter(e => e.customerId === customerId && e.type === 'danbe')
      .reduce((sum, e) => sum + e.amount, 0);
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
    return Object.keys(dates)
      .sort((a, b) => new Date(b) - new Date(a))
      .map(d => ({ date: d, entries: dates[d] }));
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

  getCustomersWithType(type) {
    const ids = [...new Set(this.entries.filter(e => e.type === type).map(e => e.customerId))];
    return ids.map(id => {
      const c = this.getCustomerById(id);
      const total = this.entries
        .filter(e => e.customerId === id && e.type === type)
        .reduce((s, e) => s + e.amount, 0);
      return { ...c, total };
    });
  }
};

// ── Seed demo data if empty ────────────────────────────
if (Store.customers.length === 0) {
  const demoCustomers = [
    { name: 'Cabdirisaaq Maxamed', xaafada: 'Hodan', tell: '0615678901' },
    { name: 'Sahra Cali', xaafada: 'Wadajir', tell: '0617891234' },
    { name: 'Xasan Cabdi', xaafada: 'Kaaraan', tell: '0619012345' },
    { name: 'Faadumo Yusuf', xaafada: 'Howl-Wadaag', tell: '0612345678' },
    { name: 'Maxamed Nuur', xaafada: 'Wardhigley', tell: '0618765432' },
    { name: 'Halimo Axmed', xaafada: 'Yaqshiid', tell: '0613456789' },
    { name: 'Cismaan Daahir', xaafada: 'Shibis', tell: '0616543210' },
    { name: 'Amina Jaamac', xaafada: 'Xamar Jabjab', tell: '0617654321' },
  ];
  demoCustomers.forEach(c => Store.addCustomer(c.name, c.xaafada, c.tell));

  // Add some demo entries
  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
  const twoDaysAgo = new Date(Date.now() - 172800000).toISOString().split('T')[0];

  Store.addEntry(Store.customers[0].id, 'hore', 150.00, 'Lacag bixin', today);
  Store.addEntry(Store.customers[0].id, 'danbe', 75.50, 'Deyn', today);
  Store.addEntry(Store.customers[1].id, 'hore', 200.00, 'Iib', today);
  Store.addEntry(Store.customers[2].id, 'danbe', 350.00, 'Mushaar', yesterday);
  Store.addEntry(Store.customers[3].id, 'hore', 100.00, 'Lacag bixin', yesterday);
  Store.addEntry(Store.customers[4].id, 'hore', 420.00, 'Ganaax', twoDaysAgo);
  Store.addEntry(Store.customers[5].id, 'danbe', 260.00, 'Deyn', twoDaysAgo);
  Store.addEntry(Store.customers[6].id, 'hore', 180.00, 'Iib', today);
  Store.addEntry(Store.customers[7].id, 'danbe', 90.00, 'Lacag bixin', yesterday);
}

// ── Utility Helpers ────────────────────────────────────
function $(sel) { return document.querySelector(sel); }
function $$(sel) { return document.querySelectorAll(sel); }

function getInitials(name) {
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

function formatMoney(n) {
  return '$' + parseFloat(n).toFixed(2);
}

function formatDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

function showToast(msg) {
  const toast = $('#toast');
  $('#toastMsg').textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2800);
}

// ── Status Bar Clock ───────────────────────────────────
function updateClock() {
  const now = new Date();
  const h = now.getHours().toString().padStart(2, '0');
  const m = now.getMinutes().toString().padStart(2, '0');
  $('#statusTime').textContent = `${h}:${m}`;
}
updateClock();
setInterval(updateClock, 10000);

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
  let customers = Store.customers;

  if (filter) {
    customers = customers.filter(c =>
      c.name.toLowerCase().includes(filter.toLowerCase())
    );
  }

  if (customers.length === 0) {
    list.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');

  list.innerHTML = customers.map((c, i) => `
    <div class="customer-card" data-id="${c.id}" style="animation-delay:${i * 40}ms">
      <div class="card-avatar">${getInitials(c.name)}</div>
      <span class="card-name">${c.name}</span>
      <span class="material-icons-round card-arrow">chevron_right</span>
    </div>
  `).join('');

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
  const hore = Store.getHoreTotal(id);
  const danbe = Store.getDanbeTotal(id);
  const total = hore + danbe;
  const entries = Store.getEntriesForCustomer(id);
  const latestEntry = entries.sort((a, b) => new Date(b.date) - new Date(a.date))[0];
  const latestCelis = latestEntry ? latestEntry.celis : '—';
  const latestDate = latestEntry ? formatDate(latestEntry.date) : '—';

  $('#detailName').textContent = c.name;
  $('#detailHore').textContent = formatMoney(hore);
  $('#detailDanbe').textContent = formatMoney(danbe);
  $('#detailTotal').textContent = formatMoney(total);
  $('#detailDate').textContent = latestDate;
  $('#detailCelis').textContent = latestCelis;
  $('#detailXaafada').textContent = c.xaafada;
  $('#detailTell').textContent = c.tell;

  openModal('customerDetailModal');
}

$('#detailClose').addEventListener('click', () => closeModal('customerDetailModal'));

// ══════════════════════════════════════════════════════
//   LIST SCREEN
// ══════════════════════════════════════════════════════
function renderList() {
  renderListPanel('hore');
  renderListPanel('danbe');
}

function renderListPanel(type) {
  const panel = $(`#panel${type === 'hore' ? 'Hore' : 'Danbe'}`);
  const customers = Store.getCustomersWithType(type);

  if (customers.length === 0) {
    panel.innerHTML = `
      <div class="empty-state">
        <span class="material-icons-round empty-icon">inbox</span>
        <p>No ${type === 'hore' ? 'Galin Hore' : 'Galin Danbe'} records</p>
      </div>
    `;
    return;
  }

  panel.innerHTML = customers.map((c, i) => `
    <div class="list-customer-card" data-id="${c.id}" data-type="${type}" style="animation-delay:${i * 40}ms">
      <div class="lc-avatar ${type}">${getInitials(c.name)}</div>
      <div class="lc-info">
        <div class="lc-name">${c.name}</div>
        <div class="lc-sub">${c.xaafada}</div>
      </div>
      <span class="lc-amount ${type === 'hore' ? 'positive' : 'negative'}">${formatMoney(c.total)}</span>
    </div>
  `).join('');

  panel.querySelectorAll('.list-customer-card').forEach(card => {
    card.addEventListener('click', () => openEntryForm(card.dataset.id, card.dataset.type));
  });
}

// Segment tab switching
$$('.seg-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    $$('.seg-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    $$('.segment-panel').forEach(p => p.classList.remove('active'));
    $(`#panel${tab.dataset.seg === 'hore' ? 'Hore' : 'Danbe'}`).classList.add('active');
  });
});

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
  openModal('entryFormModal');
}

$('#entryForm').addEventListener('submit', e => {
  e.preventDefault();
  Store.addEntry(
    $('#entryCustomerId').value,
    $('#entryType').value,
    $('#entryAmount').value,
    $('#entryCelis').value,
    $('#entryDate').value
  );
  closeModal('entryFormModal');
  showToast('Entry saved successfully!');
  renderList();
  renderHome($('#homeSearch').value);
});

$('#entryFormClose').addEventListener('click', () => closeModal('entryFormModal'));

// ══════════════════════════════════════════════════════
//   ADD SCREEN
// ══════════════════════════════════════════════════════
$('#addForm').addEventListener('submit', e => {
  e.preventDefault();
  const name = $('#addName').value.trim();
  const xaafada = $('#addXaafada').value.trim();
  const tell = $('#addTell').value.trim();

  if (!name || !xaafada || !tell) return;

  Store.addCustomer(name, xaafada, tell);

  // Reset form
  $('#addName').value = '';
  $('#addXaafada').value = '';
  $('#addTell').value = '';

  showToast(`${name} added successfully!`);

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

function openDateDetail(date) {
  const customers = Store.getCustomersForDate(date);
  $('#dateDetailTitle').textContent = formatDate(date);

  if (customers.length === 0) {
    $('#dateDetailBody').innerHTML = '<p style="color:var(--text-tertiary);text-align:center;padding:40px 0">No customers on this date.</p>';
  } else {
    $('#dateDetailBody').innerHTML = customers.map(c => `
      <div class="date-customer-item">
        <div>
          <div class="dci-name">${c.name}</div>
          <div class="dci-detail">${c.entries.map(e => e.celis).join(', ')}</div>
        </div>
        <span class="dci-amount">${formatMoney(c.total)}</span>
      </div>
    `).join('');
  }

  openModal('dateDetailModal');
}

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
renderHome();
renderList();
renderData();
