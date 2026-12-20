import {
  loadState,
  saveState,
  resetDemoState,
  computeBalances,
  formatMoney,
  formatCalories,
  uid,
} from './store/db.js';
import { icon } from './ui/icons.js?v=3';

let state = loadState();
let activeTab = 'dashboard';
let rewardFilter = 'all'; // 'all' | 'food' | 'money'

const mainEl = document.getElementById('main-content');
const navItems = document.querySelectorAll('.nav-item');
const modalBackdrop = document.getElementById('modal-backdrop');
const modalTitle = document.getElementById('modal-title');
const modalBody = document.getElementById('modal-body');
const modalClose = document.getElementById('modal-close');
const toastEl = document.getElementById('toast');
const btnResetDemo = document.getElementById('btn-reset-demo');

let toastTimer = null;

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2400);
}

function openModal(title, htmlContent) {
  modalTitle.textContent = title;
  modalBody.innerHTML = htmlContent;
  modalBackdrop.classList.remove('hidden');
}

function closeModal() {
  modalBackdrop.classList.add('hidden');
  modalBody.innerHTML = '';
}

modalClose.addEventListener('click', closeModal);
modalBackdrop.addEventListener('click', (e) => {
  if (e.target === modalBackdrop) closeModal();
});

btnResetDemo.addEventListener('click', () => {
  if (confirm('Reset all data back to the initial demo state?')) {
    state = resetDemoState();
    render();
    showToast('Demo data reset');
  }
});

navItems.forEach((btn) => {
  btn.addEventListener('click', () => {
    activeTab = btn.dataset.tab;
    navItems.forEach((b) => b.classList.toggle('active', b === btn));
    render();
  });
});

// --- Actions ---

function logResistedTemptation(temptation) {
  state.ledgerEntries.unshift({
    id: uid('log'),
    entryType: 'resist',
    title: temptation.name,
    deltaCents: temptation.priceCents,
    deltaCalories: temptation.calories,
    sourceId: temptation.id || null,
    timestamp: Date.now(),
  });
  saveState(state);
  render();
  showToast(`Saved ${formatMoney(temptation.priceCents)} & ${temptation.calories} kcal!`);
}

function redeemReward(reward) {
  const balances = computeBalances(state.ledgerEntries);
  if (reward.type === 'food' && balances.availableCalories < reward.costCalories) {
    showToast('Not enough saved calories yet');
    return;
  }
  if (reward.type === 'money' && balances.availableCents < reward.costCents) {
    showToast('Not enough saved money yet');
    return;
  }

  state.ledgerEntries.unshift({
    id: uid('log'),
    entryType: 'redeem',
    title: reward.name,
    deltaCents: reward.type === 'money' ? -reward.costCents : 0,
    deltaCalories: reward.type === 'food' ? -reward.costCalories : 0,
    sourceId: reward.id,
    timestamp: Date.now(),
  });
  saveState(state);
  render();
  showToast(`Redeemed "${reward.name}"!`);
}

function deleteLedgerEntry(entryId) {
  state.ledgerEntries = state.ledgerEntries.filter((e) => e.id !== entryId);
  saveState(state);
  render();
  showToast('Entry removed & balances synced');
}

function deleteTemptation(id) {
  state.temptations = state.temptations.filter((t) => t.id !== id);
  saveState(state);
  render();
  showToast('Temptation deleted');
}

function deleteReward(id) {
  state.rewards = state.rewards.filter((r) => r.id !== id);
  saveState(state);
  render();
  showToast('Reward deleted');
}

// --- Modals ---

function openCustomResistModal() {
  openModal(
    'Quick Custom Resist',
    `
    <form id="custom-resist-form">
      <div class="form-group">
        <label for="cr-name">What did you resist?</label>
        <input id="cr-name" type="text" placeholder="e.g. Vending machine snack" required />
      </div>
      <div class="form-group">
        <label for="cr-price">Price ($)</label>
        <input id="cr-price" type="number" step="0.01" min="0" placeholder="3.50" required />
      </div>
      <div class="form-group">
        <label for="cr-cal">Calories (kcal)</label>
        <input id="cr-cal" type="number" min="0" placeholder="220" required />
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-tonal" id="cr-cancel">Cancel</button>
        <button type="submit" class="btn btn-primary">Log Resist</button>
      </div>
    </form>
  `
  );
  document.getElementById('cr-cancel').addEventListener('click', closeModal);
  document.getElementById('custom-resist-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('cr-name').value.trim();
    const priceCents = Math.round(parseFloat(document.getElementById('cr-price').value || '0') * 100);
    const calories = parseInt(document.getElementById('cr-cal').value || '0', 10);
    if (!name) return;
    closeModal();
    logResistedTemptation({ id: null, name, priceCents, calories });
  });
}

function openAddTemptationModal() {
  openModal(
    'Add Temptation',
    `
    <form id="add-temptation-form">
      <div class="form-group">
        <label for="t-name">Snack / Sweet Name</label>
        <input id="t-name" type="text" placeholder="e.g. Glazed Donut" required />
      </div>
      <div class="form-group">
        <label for="t-price">Price ($)</label>
        <input id="t-price" type="number" step="0.01" min="0" placeholder="2.75" required />
      </div>
      <div class="form-group">
        <label for="t-cal">Calories (kcal)</label>
        <input id="t-cal" type="number" min="0" placeholder="260" required />
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-tonal" id="t-cancel">Cancel</button>
        <button type="submit" class="btn btn-primary">Save Item</button>
      </div>
    </form>
  `
  );
  document.getElementById('t-cancel').addEventListener('click', closeModal);
  document.getElementById('add-temptation-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('t-name').value.trim();
    const priceCents = Math.round(parseFloat(document.getElementById('t-price').value || '0') * 100);
    const calories = parseInt(document.getElementById('t-cal').value || '0', 10);
    if (!name) return;
    state.temptations.unshift({
      id: uid('t'),
      name,
      priceCents,
      calories,
      createdAt: Date.now(),
    });
    saveState(state);
    closeModal();
    render();
    showToast(`Added "${name}"`);
  });
}

function openAddRewardModal() {
  openModal(
    'Add Reward',
    `
    <form id="add-reward-form">
      <div class="form-group">
        <label for="r-name">Reward Name</label>
        <input id="r-name" type="text" placeholder="e.g. Sushi Night / New Headphones" required />
      </div>
      <div class="form-group">
        <label for="r-type">Reward Type</label>
        <select id="r-type">
          <option value="food">Food Reward (Calories)</option>
          <option value="money">Item / Experience (Money)</option>
        </select>
      </div>
      <div class="form-group" id="r-cal-group">
        <label for="r-cal">Calorie Cost (kcal)</label>
        <input id="r-cal" type="number" min="1" placeholder="500" />
      </div>
      <div class="form-group" id="r-price-group" style="display:none;">
        <label for="r-price">Money Cost ($)</label>
        <input id="r-price" type="number" step="0.01" min="0.01" placeholder="20.00" />
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-tonal" id="r-cancel">Cancel</button>
        <button type="submit" class="btn btn-primary">Save Reward</button>
      </div>
    </form>
  `
  );
  const typeSelect = document.getElementById('r-type');
  const calGroup = document.getElementById('r-cal-group');
  const priceGroup = document.getElementById('r-price-group');
  typeSelect.addEventListener('change', () => {
    const isFood = typeSelect.value === 'food';
    calGroup.style.display = isFood ? 'flex' : 'none';
    priceGroup.style.display = isFood ? 'none' : 'flex';
  });
  document.getElementById('r-cancel').addEventListener('click', closeModal);
  document.getElementById('add-reward-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('r-name').value.trim();
    const type = typeSelect.value;
    const costCalories = type === 'food' ? parseInt(document.getElementById('r-cal').value || '0', 10) : 0;
    const costCents =
      type === 'money' ? Math.round(parseFloat(document.getElementById('r-price').value || '0') * 100) : 0;
    if (!name) return;
    if (type === 'food' && costCalories <= 0) return;
    if (type === 'money' && costCents <= 0) return;

    state.rewards.push({
      id: uid('r'),
      name,
      type,
      costCalories,
      costCents,
      createdAt: Date.now(),
    });
    saveState(state);
    closeModal();
    render();
    showToast(`Added reward "${name}"`);
  });
}

// --- Views ---

function renderDashboard(balances) {
  const quickTemptations = state.temptations.slice(0, 4);
  mainEl.innerHTML = `
    <section class="card balance-hero">
      <div class="balance-hero__label">Available Balance</div>
      <div class="balance-grid">
        <div class="balance-metric">
          <div class="balance-metric__value">${formatMoney(balances.availableCents)}</div>
          <div class="balance-metric__sub">Spendable Money</div>
        </div>
        <div class="balance-metric">
          <div class="balance-metric__value">${formatCalories(balances.availableCalories)}</div>
          <div class="balance-metric__sub">Guilt-Free Budget</div>
        </div>
      </div>
    </section>

    <section class="card all-time-card">
      <div class="balance-hero__label" style="color: var(--md-on-surface-variant);">All-Time Totals (Never Decrease)</div>
      <div class="balance-grid">
        <div class="balance-metric">
          <div class="balance-metric__value">${formatMoney(balances.allTimeSavedCents)}</div>
          <div class="balance-metric__sub">Total Money Saved</div>
        </div>
        <div class="balance-metric">
          <div class="balance-metric__value">${formatCalories(balances.allTimeSavedCalories)}</div>
          <div class="balance-metric__sub">Total Calories Cut</div>
        </div>
      </div>
    </section>

    <section>
      <div class="section-header">
        <h2 class="section-title">Quick Resist</h2>
        <button class="btn btn-tonal btn-sm" id="btn-custom-resist">+ Custom</button>
      </div>
      ${
        quickTemptations.length === 0
          ? `<div class="empty-state">No temptations yet. Add some in the Resist tab!</div>`
          : `<div class="quick-grid">
              ${quickTemptations
                .map(
                  (t) => `
                <button class="quick-chip" data-resist-id="${t.id}">
                  <span class="quick-chip__name">${escapeHtml(t.name)}</span>
                  <span class="quick-chip__meta">+${formatMoney(t.priceCents)} · +${t.calories} kcal</span>
                </button>
              `
                )
                .join('')}
            </div>`
      }
    </section>
  `;

  document.getElementById('btn-custom-resist').addEventListener('click', openCustomResistModal);
  mainEl.querySelectorAll('[data-resist-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = state.temptations.find((t) => t.id === btn.dataset.resistId);
      if (item) logResistedTemptation(item);
    });
  });
}

function renderTemptations() {
  mainEl.innerHTML = `
    <div class="section-header">
      <h2 class="section-title">Temptation List</h2>
      <button class="btn btn-primary btn-sm" id="btn-add-temptation">+ Add</button>
    </div>
    <p style="font-size:0.85rem; color:var(--md-on-surface-variant);">
      Tap <strong>Resist</strong> whenever you skip an item to add its money and calories to your balance.
    </p>
    <div class="item-list">
      ${
        state.temptations.length === 0
          ? `<div class="empty-state">No temptations saved yet.</div>`
          : state.temptations
              .map(
                (t) => `
          <div class="list-row">
            <div class="list-row__info">
              <div class="list-row__title">${escapeHtml(t.name)}</div>
              <div class="list-row__sub">${formatMoney(t.priceCents)} · ${t.calories} kcal</div>
            </div>
            <div class="list-row__actions">
              <button class="btn btn-primary btn-sm" data-log-id="${t.id}">Resist</button>
              <button class="icon-btn" data-del-t="${t.id}" title="Remove" aria-label="Remove">${icon('close', 18)}</button>
            </div>
          </div>
        `
              )
              .join('')
      }
    </div>
  `;

  document.getElementById('btn-add-temptation').addEventListener('click', openAddTemptationModal);
  mainEl.querySelectorAll('[data-log-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = state.temptations.find((t) => t.id === btn.dataset.logId);
      if (item) logResistedTemptation(item);
    });
  });
  mainEl.querySelectorAll('[data-del-t]').forEach((btn) => {
    btn.addEventListener('click', () => deleteTemptation(btn.dataset.delT));
  });
}

function renderRewards(balances) {
  const filtered = state.rewards.filter((r) => rewardFilter === 'all' || r.type === rewardFilter);

  mainEl.innerHTML = `
    <div class="section-header">
      <h2 class="section-title">Rewards</h2>
      <button class="btn btn-primary btn-sm" id="btn-add-reward">+ Add</button>
    </div>

    <div class="segmented" role="tablist">
      <button class="segmented__btn ${rewardFilter === 'all' ? 'active' : ''}" data-filter="all">All</button>
      <button class="segmented__btn ${rewardFilter === 'food' ? 'active' : ''}" data-filter="food">Food (kcal)</button>
      <button class="segmented__btn ${rewardFilter === 'money' ? 'active' : ''}" data-filter="money">Items ($)</button>
    </div>

    <div class="item-list">
      ${
        filtered.length === 0
          ? `<div class="empty-state">No rewards in this category yet.</div>`
          : filtered
              .map((r) => {
                const isFood = r.type === 'food';
                const current = isFood ? balances.availableCalories : balances.availableCents;
                const target = isFood ? r.costCalories : r.costCents;
                const pct = Math.min(100, Math.round((current / target) * 100));
                const canRedeem = current >= target;
                const progressLabel = isFood
                  ? `${formatCalories(Math.min(current, target))} / ${formatCalories(target)}`
                  : `${formatMoney(Math.min(current, target))} / ${formatMoney(target)}`;

                return `
                  <div class="reward-card">
                    <div class="reward-card__top">
                      <div>
                        <span class="badge ${isFood ? 'badge--food' : 'badge--money'}">
                          ${isFood ? icon('food', 13) : icon('bag', 13)} ${isFood ? 'Food' : 'Item'}
                        </span>
                        <div class="list-row__title" style="margin-top:4px;">${escapeHtml(r.name)}</div>
                      </div>
                      <div class="list-row__actions">
                        <button class="btn ${canRedeem ? 'btn-primary' : 'btn-tonal'} btn-sm"
                          data-redeem-id="${r.id}" ${canRedeem ? '' : 'disabled'}>
                          Redeem
                        </button>
                        <button class="icon-btn" data-del-r="${r.id}" title="Delete" aria-label="Delete">${icon('delete', 18)}</button>
                      </div>
                    </div>
                    <div class="progress-track">
                      <div class="progress-fill" style="width:${pct}%"></div>
                    </div>
                    <div class="progress-meta">
                      <span>${progressLabel}</span>
                      <span>${pct}%</span>
                    </div>
                  </div>
                `;
              })
              .join('')
      }
    </div>
  `;

  document.getElementById('btn-add-reward').addEventListener('click', openAddRewardModal);
  mainEl.querySelectorAll('[data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      rewardFilter = btn.dataset.filter;
      render();
    });
  });
  mainEl.querySelectorAll('[data-redeem-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const reward = state.rewards.find((r) => r.id === btn.dataset.redeemId);
      if (reward) redeemReward(reward);
    });
  });
  mainEl.querySelectorAll('[data-del-r]').forEach((btn) => {
    btn.addEventListener('click', () => deleteReward(btn.dataset.delR));
  });
}

function renderHistory() {
  mainEl.innerHTML = `
    <div class="section-header">
      <h2 class="section-title">History Log</h2>
    </div>
    <p style="font-size:0.85rem; color:var(--md-on-surface-variant);">
      Balances are calculated from this log. Deleting an entry automatically updates your totals.
    </p>
    <div class="item-list">
      ${
        state.ledgerEntries.length === 0
          ? `<div class="empty-state">No entries yet. Resist a temptation to get started!</div>`
          : state.ledgerEntries
              .map((entry) => {
                const isResist = entry.entryType === 'resist';
                const dateStr = new Date(entry.timestamp).toLocaleString([], {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                });
                const deltaParts = [];
                if (entry.deltaCents !== 0) {
                  deltaParts.push(`${entry.deltaCents > 0 ? '+' : '-'}${formatMoney(Math.abs(entry.deltaCents))}`);
                }
                if (entry.deltaCalories !== 0) {
                  deltaParts.push(
                    `${entry.deltaCalories > 0 ? '+' : '-'}${Math.abs(entry.deltaCalories)} kcal`
                  );
                }

                return `
                  <div class="list-row">
                    <div class="list-row__info">
                      <div class="list-row__title list-row__title--with-icon">${isResist ? icon('plus', 16) : icon('gift', 16)} <span>${escapeHtml(entry.title)}</span></div>
                      <div class="list-row__sub">${dateStr} · ${deltaParts.join(' · ')}</div>
                    </div>
                    <button class="btn btn-danger-tonal btn-sm" data-undo-id="${entry.id}">Undo</button>
                  </div>
                `;
              })
              .join('')
      }
    </div>
  `;

  mainEl.querySelectorAll('[data-undo-id]').forEach((btn) => {
    btn.addEventListener('click', () => deleteLedgerEntry(btn.dataset.undoId));
  });
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function render() {
  const balances = computeBalances(state.ledgerEntries);
  if (activeTab === 'dashboard') renderDashboard(balances);
  else if (activeTab === 'temptations') renderTemptations();
  else if (activeTab === 'rewards') renderRewards(balances);
  else if (activeTab === 'history') renderHistory();
}

render();
