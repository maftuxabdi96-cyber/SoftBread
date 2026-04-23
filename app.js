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

  addCustomer(name, xaafada, tell, type) {
    const customer = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name,
      xaafada,
      tell,
      type: type || 'Dhadheer',
      createdAt: new Date().toISOString()
    };
    this.customers.push(customer);
    this.save();
    return customer;
  },

  updateCustomer(id, data) {
    const index = this.customers.findIndex(c => c.id === id);
    if (index !== -1) {
      this.customers[index] = { ...this.customers[index], ...data };
      this.save();
      return this.customers[index];
    }
    return null;
  },

  deleteCustomer(id) {
    this.customers = this.customers.filter(c => c.id !== id);
    this.entries   = this.entries.filter(e => e.customerId !== id);
    this.save();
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
    return this.customers.map(c => {
      const total = this.entries
        .filter(e => e.customerId === c.id && e.type === type)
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
  demoCustomers.forEach((c, i) => {
    const types = ['Dhadheer', 'Kuruus', 'Saanjad'];
    Store.addCustomer(c.name, c.xaafada, c.tell, types[i % 3]);
  });

  // Add some demo entries
  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
  const twoDaysAgo = new Date(Date.now() - 172800000).toISOString().split('T')[0];

  Store.addEntry(Store.customers[0].id, 'hore', 150, 1001, today);
  Store.addEntry(Store.customers[0].id, 'danbe', 75, 1002, today);
  Store.addEntry(Store.customers[1].id, 'hore', 200, 1003, today);
  Store.addEntry(Store.customers[2].id, 'danbe', 350, 1004, yesterday);
  Store.addEntry(Store.customers[3].id, 'hore', 100, 1005, yesterday);
  Store.addEntry(Store.customers[4].id, 'hore', 420, 1006, twoDaysAgo);
  Store.addEntry(Store.customers[5].id, 'danbe', 260, 1007, twoDaysAgo);
  Store.addEntry(Store.customers[6].id, 'hore', 180, 1008, today);
  Store.addEntry(Store.customers[7].id, 'danbe', 90, 1009, yesterday);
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
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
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
    '#FF6B6B','#FFD93D','#6BCB77','#4D96FF',
    '#FF922B','#CC5DE8','#20C997','#F783AC',
    '#74C0FC','#A9E34B'
  ];
  const PARTICLE_COUNT = 120;
  const container = document.createElement('div');
  container.style.cssText = [
    'position:fixed','inset:0','pointer-events:none',
    'z-index:9999','overflow:hidden'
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
  const hore = Store.getHoreTotal(id);
  const danbe = Store.getDanbeTotal(id);
  const total = hore + danbe;
  const entries = Store.getEntriesForCustomer(id);
  const latestEntry = entries.sort((a, b) => new Date(b.date) - new Date(a.date))[0];
  const latestDate = latestEntry ? formatDate(latestEntry.date) : '—';
  
  const horeCelis = entries.filter(e => e.type === 'hore').reduce((sum, e) => sum + Number(e.celis || 0), 0);
  const danbeCelis = entries.filter(e => e.type === 'danbe').reduce((sum, e) => sum + Number(e.celis || 0), 0);
  const totalCelis = horeCelis + danbeCelis;

  $('#detailName').textContent = c.name;
  $('#detailHore').textContent = formatMoney(hore);
  $('#detailDanbe').textContent = formatMoney(danbe);
  $('#detailTotal').textContent = formatMoney(total);
  $('#detailLacagta').textContent = formatMoney(total * 400);
  $('#detailDate').textContent = latestDate;
  $('#detailCelis').textContent = totalCelis;
  $('#detailXaafada').textContent = c.xaafada;
  $('#detailTell').textContent = c.tell;
  $('#detailType').textContent = c.type || '—';
  
  // Set current ID for buttons
  $('#detailEditBtn').onclick = () => {
    closeModal('customerDetailModal');
    openEditCustomer(id);
  };

  openModal('customerDetailModal');
}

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

$('#editCustomerForm').addEventListener('submit', e => {
  e.preventDefault();
  const id = $('#editCustomerId').value;
  const name = $('#editName').value.trim();
  const xaafada = $('#editXaafada').value.trim();
  const tell = $('#editTell').value.trim();
  const type = $('#editType').value;

  if (!name || !xaafada || !tell || !type) return;

  Store.updateCustomer(id, { name, xaafada, tell, type });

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
}

function renderListPanel(type) {
  const panel = $(`#panel${type === 'hore' ? 'Hore' : 'Danbe'}`);
  const customers = Store.customers;

  if (customers.length === 0) {
    panel.innerHTML = `
      <div class="empty-state">
        <span class="material-icons-round empty-icon">group</span>
        <p>No customers available</p>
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
    </div>
  `).join('');

  panel.querySelectorAll('.list-customer-card').forEach(card => {
    // Row tap → open entry form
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
  $('#deleteConfirmBtn').onclick = () => {
    // Animate card out if present
    const cards = document.querySelectorAll(`.list-customer-card[data-id="${id}"]`);
    if (cards.length > 0) {
      cards.forEach(card => {
        card.style.transition = 'transform 0.3s ease, opacity 0.3s ease';
        card.style.transform = 'translateX(110%)';
        card.style.opacity = '0';
      });
      setTimeout(() => {
        Store.deleteCustomer(id);
        closeModal('deleteConfirmModal');
        renderList();
        renderHome($('#homeSearch').value);
        renderData();
        showToast(`${c.name} deleted.`);
      }, 300);
    } else {
      Store.deleteCustomer(id);
      closeModal('deleteConfirmModal');
      renderList();
      renderHome($('#homeSearch').value);
      renderData();
      showToast(`${c.name} deleted.`);
    }
  };
  
  $('#deleteConfirmCancel').onclick = () => closeModal('deleteConfirmModal');
  $('#deleteConfirmClose').onclick = () => closeModal('deleteConfirmModal');

  openModal('deleteConfirmModal');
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

  $('#entryFormDeleteCustomer').onclick = () => {
    closeModal('entryFormModal');
    confirmDeleteCustomer(customerId);
  };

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
  const type = $('#addType').value;

  if (!name || !xaafada || !tell || !type) return;

  Store.addCustomer(name, xaafada, tell, type);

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
  const entriesOnDate = Store.entries.filter(e => e.date === date);
  $('#dateDetailTitle').textContent = formatDate(date);

  if (entriesOnDate.length === 0) {
    $('#dateDetailBody').innerHTML = '<p style="color:var(--text-tertiary);text-align:center;padding:40px 0">No records on this date.</p>';
  } else {
    $('#dateDetailBody').innerHTML = entriesOnDate.map(entry => {
      const customer = Store.getCustomerById(entry.customerId);
      if (!customer) return '';
      return `
        <div class="list-customer-card" style="box-shadow:none; cursor:default; align-items: flex-start;">
          <div class="lc-avatar hore">${getInitials(customer.name)}</div>
          <div class="lc-info">
            <div class="lc-name">${customer.name}</div>
          </div>
          <div style="text-align:right">
            <div class="lc-amount">${formatMoney(entry.amount)}</div>
            <div class="lc-sub" style="font-size:12px; font-weight:600; margin-top:2px;">Celis: ${entry.celis}</div>
          </div>
        </div>
      `;
    }).join('');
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
