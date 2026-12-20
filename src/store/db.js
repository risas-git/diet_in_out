const STORAGE_KEY = 'resist_reward_v1';

const DEFAULT_STATE = {
  temptations: [
    { id: 't1', name: 'Iced Caramel Latte', priceCents: 550, calories: 250, createdAt: Date.now() },
    { id: 't2', name: 'Chocolate Croissant', priceCents: 425, calories: 340, createdAt: Date.now() },
    { id: 't3', name: 'Bag of Chips', priceCents: 250, calories: 280, createdAt: Date.now() },
    { id: 't4', name: 'Bubble Tea', priceCents: 650, calories: 380, createdAt: Date.now() },
  ],
  rewards: [
    { id: 'r1', name: 'Guilt-Free Ramen Bowl', type: 'food', costCalories: 650, costCents: 0, createdAt: Date.now() },
    { id: 'r2', name: 'Artisan Gelato Scoop', type: 'food', costCalories: 300, costCents: 0, createdAt: Date.now() },
    { id: 'r3', name: 'New Running Socks', type: 'money', costCalories: 0, costCents: 1800, createdAt: Date.now() },
    { id: 'r4', name: 'Indie Game / Book', type: 'money', costCalories: 0, costCents: 2500, createdAt: Date.now() },
  ],
  ledgerEntries: [
    {
      id: 'l1',
      entryType: 'resist',
      title: 'Iced Caramel Latte',
      deltaCents: 550,
      deltaCalories: 250,
      sourceId: 't1',
      timestamp: Date.now() - 86400000,
    },
    {
      id: 'l2',
      entryType: 'resist',
      title: 'Bubble Tea',
      deltaCents: 650,
      deltaCalories: 380,
      sourceId: 't4',
      timestamp: Date.now() - 3600000 * 5,
    },
  ],
};

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = clone(DEFAULT_STATE);
      saveState(initial);
      return initial;
    }
    return JSON.parse(raw);
  } catch {
    return clone(DEFAULT_STATE);
  }
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function resetDemoState() {
  const initial = clone(DEFAULT_STATE);
  saveState(initial);
  return initial;
}

/**
 * Single source of truth: compute balances directly from ledgerEntries.
 * Mirrors a Room @Query / Kotlin Flow transformation.
 */
export function computeBalances(ledgerEntries) {
  let availableCents = 0;
  let availableCalories = 0;
  let allTimeSavedCents = 0;
  let allTimeSavedCalories = 0;

  for (const entry of ledgerEntries) {
    availableCents += entry.deltaCents;
    availableCalories += entry.deltaCalories;
    if (entry.entryType === 'resist') {
      allTimeSavedCents += entry.deltaCents;
      allTimeSavedCalories += entry.deltaCalories;
    }
  }

  return {
    availableCents: Math.max(0, availableCents),
    availableCalories: Math.max(0, availableCalories),
    allTimeSavedCents,
    allTimeSavedCalories,
  };
}

export function formatMoney(cents) {
  return `€${(cents / 100).toFixed(2)}`;
}

export function formatCalories(kcal) {
  return `${kcal.toLocaleString()} kcal`;
}
