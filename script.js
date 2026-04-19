/* ============================================================
   Student Expense Tracker — script.js
   Modular, well-commented JavaScript using LocalStorage
   ============================================================ */

'use strict';

/* ============================================================
   CONSTANTS & CATEGORY CONFIG
   ============================================================ */
const STORAGE_KEY = 'studentExpenseTracker_v1';

/** Category metadata: emoji icon + display label */
const CATEGORIES = {
  Food:     { icon: '🍜', label: 'Food'     },
  Travel:   { icon: '🚌', label: 'Travel'   },
  Study:    { icon: '📚', label: 'Study'    },
  Shopping: { icon: '🛍', label: 'Shopping' },
  Other:    { icon: '✨', label: 'Other'    },
};

/* ============================================================
   STATE
   ============================================================ */
let transactions = [];  // Array of transaction objects
let activeFilter  = 'all';  // 'all' | 'income' | 'expense'
let searchQuery   = '';     // Current search string
let chartInstance = null;   // Chart.js instance reference

/* ============================================================
   LOCALSTORAGE HELPERS
   ============================================================ */

/** Load transactions array from LocalStorage (returns [] if empty) */
function loadTransactions() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.error('Failed to load transactions:', e);
    return [];
  }
}

/** Persist transactions array to LocalStorage */
function saveTransactions() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
  } catch (e) {
    console.error('Failed to save transactions:', e);
  }
}

/* ============================================================
   TRANSACTION CRUD
   ============================================================ */

/**
 * Create and add a new transaction.
 * @param {Object} data – { title, amount, type, category, date }
 */
function addTransaction(data) {
  const tx = {
    id:       Date.now().toString(36) + Math.random().toString(36).slice(2),
    title:    data.title.trim(),
    amount:   parseFloat(data.amount),
    type:     data.type,       // 'income' | 'expense'
    category: data.category,
    date:     data.date || new Date().toISOString().slice(0, 10), // fallback to today
    createdAt: Date.now(),
  };
  transactions.unshift(tx); // newest first
  saveTransactions();
  renderAll();
}

/**
 * Delete a transaction by ID.
 * @param {string} id
 */
function deleteTransaction(id) {
  transactions = transactions.filter(tx => tx.id !== id);
  saveTransactions();
  renderAll();
}

/** Delete every transaction (after confirmation via modal) */
function clearAllTransactions() {
  transactions = [];
  saveTransactions();
  renderAll();
}

/* ============================================================
   CALCULATIONS
   ============================================================ */

/** Sum of all income transactions */
function getTotalIncome() {
  return transactions
    .filter(tx => tx.type === 'income')
    .reduce((sum, tx) => sum + tx.amount, 0);
}

/** Sum of all expense transactions */
function getTotalExpense() {
  return transactions
    .filter(tx => tx.type === 'expense')
    .reduce((sum, tx) => sum + tx.amount, 0);
}

/** Net balance = income − expenses */
function getBalance() {
  return getTotalIncome() - getTotalExpense();
}

/**
 * Group expense totals by category.
 * @returns {Object} e.g. { Food: 450, Travel: 120, … }
 */
function getCategoryTotals() {
  const totals = {};
  transactions
    .filter(tx => tx.type === 'expense')
    .forEach(tx => {
      totals[tx.category] = (totals[tx.category] || 0) + tx.amount;
    });
  return totals;
}

/**
 * Group transactions by month (YYYY-MM).
 * Returns array sorted newest first: [{ month, income, expense, net }, …]
 */
function getMonthlyData() {
  const map = {};
  transactions.forEach(tx => {
    const key = tx.date.slice(0, 7); // YYYY-MM
    if (!map[key]) map[key] = { income: 0, expense: 0 };
    if (tx.type === 'income')  map[key].income  += tx.amount;
    if (tx.type === 'expense') map[key].expense += tx.amount;
  });

  return Object.entries(map)
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([month, data]) => ({
      month,
      income:  data.income,
      expense: data.expense,
      net:     data.income - data.expense,
    }));
}

/* ============================================================
   FORMATTING HELPERS
   ============================================================ */

/** Format number as Indian-style currency: ₹1,23,456.00 */
function formatCurrency(amount) {
  return '₹' + Math.abs(amount).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Format ISO date string to readable label.
 * @param {string} dateStr  e.g. '2024-06-15'
 * @returns {string}        e.g. '15 Jun 2024'
 */
function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00'); // avoid timezone offset
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

/**
 * Format YYYY-MM to readable month name.
 * @param {string} yearMonth  e.g. '2024-06'
 * @returns {string}          e.g. 'June 2024'
 */
function formatMonth(yearMonth) {
  const [year, month] = yearMonth.split('-');
  const d = new Date(parseInt(year), parseInt(month) - 1);
  return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

/* ============================================================
   RENDER FUNCTIONS
   ============================================================ */

/** Master render — updates every UI section */
function renderAll() {
  renderSummary();
  renderCategoryPills();
  renderTransactionList();
  renderChart();
  renderMonthlyGrid();
}

/** Update the three summary cards */
function renderSummary() {
  const balance = getBalance();
  const income  = getTotalIncome();
  const expense = getTotalExpense();

  document.getElementById('totalBalance').textContent = formatCurrency(balance);
  document.getElementById('totalIncome').textContent  = formatCurrency(income);
  document.getElementById('totalExpense').textContent = formatCurrency(expense);

  // Colour balance based on positive/negative
  const balanceEl = document.getElementById('totalBalance');
  balanceEl.style.color = balance >= 0 ? 'var(--balance-pos)' : 'var(--balance-neg)';

  // Animate balance progress bar (income vs expense ratio)
  const fill = document.getElementById('balanceFill');
  const total = income + expense;
  const pct   = total > 0 ? Math.min((income / total) * 100, 100) : 0;
  fill.style.width = pct + '%';
  fill.style.background = balance >= 0
    ? 'linear-gradient(90deg,#2d7a5a,#4fc98a)'
    : 'linear-gradient(90deg,#c8531a,#f08050)';
}

/** Render category expense pills */
function renderCategoryPills() {
  const container = document.getElementById('categoryPills');
  const totals    = getCategoryTotals();
  const keys      = Object.keys(totals);

  if (keys.length === 0) {
    container.innerHTML = '<span class="no-data-hint">No expense data yet</span>';
    return;
  }

  // Sort categories by amount descending
  keys.sort((a, b) => totals[b] - totals[a]);

  container.innerHTML = keys.map(cat => {
    const meta = CATEGORIES[cat] || { icon: '📦', label: cat };
    return `
      <div class="cat-pill">
        <span>${meta.icon}</span>
        <span>${meta.label}</span>
        <span class="cat-amount">−${formatCurrency(totals[cat])}</span>
      </div>
    `;
  }).join('');
}

/**
 * Filter transactions by activeFilter + searchQuery.
 * @returns {Array} filtered transactions
 */
function getFilteredTransactions() {
  return transactions.filter(tx => {
    const matchesFilter = activeFilter === 'all' || tx.type === activeFilter;
    const q = searchQuery.toLowerCase();
    const matchesSearch = !q
      || tx.title.toLowerCase().includes(q)
      || tx.category.toLowerCase().includes(q)
      || tx.amount.toString().includes(q);
    return matchesFilter && matchesSearch;
  });
}

/** Render the transaction list */
function renderTransactionList() {
  const list    = document.getElementById('transactionList');
  const empty   = document.getElementById('emptyState');
  const filtered = getFilteredTransactions();

  if (filtered.length === 0) {
    empty.style.display = 'block';
    // Remove all items except the empty state placeholder
    Array.from(list.querySelectorAll('.tx-item')).forEach(el => el.remove());
    return;
  }

  empty.style.display = 'none';

  // Rebuild list items (avoid full innerHTML wipe to preserve animations)
  const existingIds = new Set(
    Array.from(list.querySelectorAll('.tx-item')).map(el => el.dataset.id)
  );
  const filteredIds  = new Set(filtered.map(tx => tx.id));

  // Remove items no longer in filtered set
  list.querySelectorAll('.tx-item').forEach(el => {
    if (!filteredIds.has(el.dataset.id)) el.remove();
  });

  // Add or update items
  filtered.forEach((tx, index) => {
    if (existingIds.has(tx.id)) return; // Already rendered

    const meta = CATEGORIES[tx.category] || { icon: '📦' };
    const sign = tx.type === 'income' ? '+' : '−';

    const li = document.createElement('li');
    li.className = `tx-item ${tx.type}`;
    li.dataset.id = tx.id;
    li.style.animationDelay = `${index * 0.04}s`;

    li.innerHTML = `
      <div class="tx-left">
        <div class="tx-icon">${meta.icon}</div>
        <div class="tx-info">
          <div class="tx-title">${escapeHTML(tx.title)}</div>
          <div class="tx-meta">${tx.category} &bull; ${formatDate(tx.date)}</div>
        </div>
      </div>
      <div class="tx-right">
        <span class="tx-amount">${sign}${formatCurrency(tx.amount)}</span>
        <button class="tx-delete" data-id="${tx.id}" title="Delete transaction">✕</button>
      </div>
    `;

    // Insert in the correct sorted position
    const allItems = list.querySelectorAll('.tx-item');
    if (allItems.length === 0 || index >= allItems.length) {
      list.appendChild(li);
    } else {
      list.insertBefore(li, allItems[index]);
    }
  });
}

/** Escape HTML special chars to prevent XSS */
function escapeHTML(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Render/update the Chart.js doughnut chart */
function renderChart() {
  const canvas     = document.getElementById('expenseChart');
  const emptyLabel = document.getElementById('chartEmpty');
  const totals     = getCategoryTotals();
  const keys       = Object.keys(totals);

  if (keys.length === 0) {
    emptyLabel.style.display = 'block';
    canvas.style.display     = 'none';
    if (chartInstance) { chartInstance.destroy(); chartInstance = null; }
    return;
  }

  emptyLabel.style.display = 'none';
  canvas.style.display     = 'block';

  const labels = keys;
  const data   = keys.map(k => totals[k]);
  const PALETTE = ['#c8531a','#2d7a5a','#4a6fa5','#e0a045','#8b5cf6'];

  if (chartInstance) {
    // Update existing chart
    chartInstance.data.labels              = labels;
    chartInstance.data.datasets[0].data   = data;
    chartInstance.data.datasets[0].backgroundColor = labels.map((_, i) => PALETTE[i % PALETTE.length]);
    chartInstance.update();
  } else {
    // Create fresh chart
    chartInstance = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{
          data,
          backgroundColor: labels.map((_, i) => PALETTE[i % PALETTE.length]),
          borderWidth: 2,
          borderColor: '#fff',
          hoverOffset: 6,
        }],
      },
      options: {
        responsive: true,
        cutout: '68%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              font: { family: "'DM Sans', sans-serif", size: 12 },
              padding: 14,
              boxWidth: 10,
              boxHeight: 10,
            },
          },
          tooltip: {
            callbacks: {
              label: ctx => ` ${formatCurrency(ctx.parsed)}`,
            },
          },
        },
      },
    });
  }
}

/** Render monthly summary blocks */
function renderMonthlyGrid() {
  const grid    = document.getElementById('monthlyGrid');
  const monthly = getMonthlyData();

  if (monthly.length === 0) {
    grid.innerHTML = '<p class="no-data-hint">No data yet</p>';
    return;
  }

  grid.innerHTML = monthly.map(m => `
    <div class="month-block">
      <div class="month-name">${formatMonth(m.month)}</div>
      <div class="month-income">↑ ${formatCurrency(m.income)}</div>
      <div class="month-expense">↓ ${formatCurrency(m.expense)}</div>
      <div class="month-net" style="color:${m.net >= 0 ? 'var(--income-color)' : 'var(--expense-color)'}">
        Net: ${m.net >= 0 ? '+' : '−'}${formatCurrency(m.net)}
      </div>
    </div>
  `).join('');
}

/* ============================================================
   FORM HANDLING
   ============================================================ */

/** Validate the form; return error message or null */
function validateForm(title, amount) {
  if (!title.trim()) return 'Please enter a title.';
  if (!amount || isNaN(amount) || parseFloat(amount) <= 0)
    return 'Please enter a valid positive amount.';
  return null;
}

/** Handle form submission */
function handleFormSubmit(e) {
  e.preventDefault();

  const title    = document.getElementById('txTitle').value;
  const amount   = document.getElementById('txAmount').value;
  const type     = document.querySelector('input[name="txType"]:checked').value;
  const category = document.getElementById('txCategory').value;
  const date     = document.getElementById('txDate').value;

  const error = validateForm(title, amount);
  if (error) {
    showFormError(error);
    return;
  }

  clearFormError();
  addTransaction({ title, amount, type, category, date });
  resetForm();

  // Brief "success" flash on button
  const btn = document.querySelector('.btn-submit');
  btn.textContent = '✓ Added!';
  btn.style.background = 'var(--income-color)';
  setTimeout(() => {
    btn.textContent = '+ Add Transaction';
    btn.style.background = '';
  }, 1400);
}

function showFormError(msg) {
  document.getElementById('formError').textContent = msg;
}

function clearFormError() {
  document.getElementById('formError').textContent = '';
}

function resetForm() {
  document.getElementById('transactionForm').reset();
  // Restore default "expense" radio selection
  document.querySelector('input[name="txType"][value="expense"]').checked = true;
}

/* ============================================================
   EVENT LISTENERS
   ============================================================ */

function initEventListeners() {

  /* --- Form submit --- */
  document.getElementById('transactionForm')
    .addEventListener('submit', handleFormSubmit);

  /* --- Delete transaction (event delegation) --- */
  document.getElementById('transactionList')
    .addEventListener('click', e => {
      const btn = e.target.closest('.tx-delete');
      if (!btn) return;
      const id = btn.dataset.id;
      // Animate removal
      const item = document.querySelector(`.tx-item[data-id="${id}"]`);
      if (item) {
        item.style.transition = 'opacity 0.25s, transform 0.25s';
        item.style.opacity    = '0';
        item.style.transform  = 'translateX(20px)';
        setTimeout(() => deleteTransaction(id), 240);
      }
    });

  /* --- Filter buttons --- */
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeFilter = btn.dataset.filter;
      renderTransactionList();
    });
  });

  /* --- Search input --- */
  document.getElementById('searchInput').addEventListener('input', e => {
    searchQuery = e.target.value;
    renderTransactionList();
  });

  /* --- Clear All button → opens modal --- */
  document.getElementById('clearAllBtn').addEventListener('click', () => {
    document.getElementById('modalOverlay').classList.add('active');
  });

  /* --- Modal cancel --- */
  document.getElementById('modalCancel').addEventListener('click', () => {
    document.getElementById('modalOverlay').classList.remove('active');
  });

  /* --- Modal confirm (delete all) --- */
  document.getElementById('modalConfirm').addEventListener('click', () => {
    document.getElementById('modalOverlay').classList.remove('active');
    clearAllTransactions();
  });

  /* --- Close modal on overlay click --- */
  document.getElementById('modalOverlay').addEventListener('click', e => {
    if (e.target === e.currentTarget)
      e.currentTarget.classList.remove('active');
  });

  /* --- Set today's date as default in date input --- */
  const dateInput = document.getElementById('txDate');
  dateInput.value = new Date().toISOString().slice(0, 10);
}

/* ============================================================
   INIT
   ============================================================ */

/** Bootstrap the app */
function init() {
  transactions = loadTransactions();
  initEventListeners();
  renderAll();
}

// Run on DOM ready
document.addEventListener('DOMContentLoaded', init);
