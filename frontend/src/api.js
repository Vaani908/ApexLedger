const DB_KEY = 'apexledger_db';
const TOKEN_KEY = 'apexledger_token';

const memory = {};
const store = {
  get(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return memory[key] ?? null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      memory[key] = value;
    }
  },
  remove(key) {
    try {
      localStorage.removeItem(key);
    } catch {
      delete memory[key];
    }
  },
};

export const tokenStore = {
  get: () => store.get(TOKEN_KEY),
  set: (token) => store.set(TOKEN_KEY, token),
  clear: () => store.remove(TOKEN_KEY),
};

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

const fail = (message, status = 400) => {
  throw new ApiError(message, status);
};

const CATEGORIES = [
  ['Salary', 'income'], ['Freelance', 'income'], ['Investment', 'income'],
  ['Housing', 'expense'], ['Food & Dining', 'expense'], ['Transport', 'expense'],
  ['Shopping', 'expense'], ['Utilities', 'expense'], ['Health', 'expense'],
  ['Entertainment', 'expense'], ['Travel', 'expense'], ['Education', 'expense'],
  ['Gift', 'income'], ['Business', 'income'], ['Other Income', 'income'], ['Other Expense', 'expense'],
].map(([name, type], i) => ({ category_id: i + 1, name, type }));

const categoryOf = (id) => CATEGORIES.find((c) => c.category_id === Number(id));

const emptyDb = () => ({
  seq: {},
  users: [],
  accounts: [],
  transactions: [],
  budgets: [],
  goals: [],
  bills: [],
  subscriptions: [],
  alerts: [],
  groups: [],
  groupMembers: [],
  groupExpenses: [],
  expenseShares: [],
  settlements: [],
});

function loadDb() {
  try {
    const raw = store.get(DB_KEY);
    if (raw) return { ...emptyDb(), ...JSON.parse(raw) };
  } catch {
  }
  return emptyDb();
}

const saveDb = (db) => store.set(DB_KEY, JSON.stringify(db));
const nextId = (db, table) => {
  db.seq[table] = (db.seq[table] || 0) + 1;
  return db.seq[table];
};

function currentUserId() {
  const match = /^local-(\d+)$/.exec(tokenStore.get() || '');
  return match ? Number(match[1]) : null;
}

function run(work, { needLogin = true } = {}) {
  return new Promise((resolve, reject) => {
    try {
      const db = loadDb();
      let userId = null;
      if (needLogin) {
        userId = currentUserId();
        if (!userId || !db.users.some((u) => u.user_id === userId)) fail('Please log in again.', 401);
      }
      const result = work(db, userId);
      saveDb(db);
      resolve(result);
    } catch (error) {
      reject(error instanceof ApiError ? error : new ApiError(error.message || 'Something went wrong', 500));
    }
  });
}

const pad = (n) => String(n).padStart(2, '0');
const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayISO = () => toISO(new Date());
const daysFromToday = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return toISO(d);
};
const dayNumber = (iso) => Math.floor(new Date(`${iso.slice(0, 10)}T00:00:00Z`).getTime() / 86400000);
const money2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const text = (v) => String(v ?? '').trim();
const sameEmail = (a, b) => text(a).toLowerCase() === text(b).toLowerCase();
const nowStamp = () => new Date().toISOString();

async function hashPassword(password, salt) {
  const input = `${salt}:${password}`;
  try {
    if (globalThis.crypto?.subtle) {
      const bytes = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
      return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
  }
  let h = 5381;
  for (let i = 0; i < input.length; i += 1) h = ((h << 5) + h + input.charCodeAt(i)) | 0;
  return `s${(h >>> 0).toString(16)}`;
}
const newSalt = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

const publicUser = (u) => ({ id: u.user_id, firstName: u.first_name, lastName: u.last_name, email: u.email });

function changeBalance(account, delta) {
  const next = money2(account.balance + delta);
  if (next < 0) fail('This change would make an account balance negative.');
  account.balance = next;
}

function addAlert(db, userId, message) {
  db.alerts.push({ alert_id: nextId(db, 'alerts'), user_id: userId, message, created_at: nowStamp() });
}

function insertTransaction(db, { userId, accountId, categoryId, amount, date, note }) {
  const account = db.accounts.find((a) => a.account_id === Number(accountId) && a.user_id === userId);
  const category = categoryOf(categoryId);
  const value = Number(amount);
  if (!account) fail('Please choose an account.');
  if (!category) fail('Please choose a category.');
  if (!(value > 0)) fail('Amount must be greater than 0.');
  if (!date) fail('Please choose a date.');

  if (category.type === 'expense' && account.balance < value) {
    fail('Insufficient balance in the selected account');
  }
  changeBalance(account, category.type === 'income' ? value : -value);

  const txn = {
    txn_id: nextId(db, 'transactions'),
    user_id: userId,
    account_id: account.account_id,
    category_id: category.category_id,
    amount: money2(value),
    txn_date: String(date).slice(0, 10),
    note: note || null,
  };
  db.transactions.push(txn);

  if (category.type === 'expense') {
    const budget = db.budgets.find((b) => b.user_id === userId && b.category_id === category.category_id);
    if (budget) {
      const month = txn.txn_date.slice(0, 7);
      const spent = db.transactions
        .filter((t) => t.user_id === userId && t.category_id === category.category_id && t.txn_date.slice(0, 7) === month)
        .reduce((sum, t) => sum + t.amount, 0);
      const pct = (spent / budget.monthly_limit) * 100;
      if (pct >= 100) addAlert(db, userId, `${category.name} budget exceeded: ${Math.round(pct)}% used`);
      else if (pct >= 80) addAlert(db, userId, `${category.name} budget warning: ${Math.round(pct)}% used`);
    }
  }
  return txn;
}

function removeTransaction(db, userId, txnId) {
  const index = db.transactions.findIndex((t) => t.txn_id === Number(txnId) && t.user_id === userId);
  if (index < 0) return false;
  const txn = db.transactions[index];
  const account = db.accounts.find((a) => a.account_id === txn.account_id);
  if (account) changeBalance(account, categoryOf(txn.category_id).type === 'income' ? -txn.amount : txn.amount);
  db.transactions.splice(index, 1);
  return true;
}

function seedDemoData(db, userId) {
  db.transactions = db.transactions.filter((t) => t.user_id !== userId);
  db.budgets = db.budgets.filter((b) => b.user_id !== userId);
  db.goals = db.goals.filter((g) => g.user_id !== userId);
  db.alerts = db.alerts.filter((a) => a.user_id !== userId);

  const ensure = (type, name) => {
    let account = db.accounts.find((a) => a.user_id === userId && a.account_type === type);
    if (!account) {
      account = { account_id: nextId(db, 'accounts'), user_id: userId, account_name: name, account_type: type, balance: 0 };
      db.accounts.push(account);
    }
    return account;
  };
  const bank = ensure('Bank', 'Bank Account');
  const card = ensure('Card', 'Credit Card');
  const cash = ensure('Cash', 'Cash Wallet');
  bank.balance = 0;
  card.balance = 2500;
  cash.balance = 300;

  const idOf = (name) => CATEGORIES.find((c) => c.name === name).category_id;
  const rows = [
    [bank, 'Salary', 6050, 63, 'Monthly salary'],
    [card, 'Food & Dining', 102, 60, 'Groceries'],
    [card, 'Entertainment', 48, 55, 'Concert'],
    [bank, 'Freelance', 650, 50, 'Logo design'],
    [card, 'Shopping', 190, 45, 'Clothing'],
    [bank, 'Utilities', 172, 40, 'Electricity + internet'],
    [bank, 'Housing', 1800, 34, 'Rent'],
    [bank, 'Salary', 6200, 33, 'Monthly salary'],
    [card, 'Food & Dining', 95, 33, 'Groceries'],
    [bank, 'Education', 120, 25, 'Online course'],
    [cash, 'Transport', 52, 22, 'Rideshare'],
    [card, 'Travel', 410, 20, 'Weekend trip'],
    [bank, 'Investment', 150, 18, 'Dividend payout'],
    [card, 'Food & Dining', 88, 15, 'Dining out'],
    [cash, 'Health', 55, 13, 'Pharmacy'],
    [card, 'Shopping', 240, 11, 'New shoes'],
    [bank, 'Utilities', 180, 9, 'Electricity + internet'],
    [bank, 'Freelance', 900, 8, 'Design project'],
    [card, 'Entertainment', 64, 6, 'Streaming + movie'],
    [card, 'Transport', 96, 5, 'Fuel'],
    [card, 'Food & Dining', 210, 4, 'Groceries'],
    [bank, 'Housing', 1800, 3, 'Rent'],
    [bank, 'Salary', 6200, 2, 'Monthly salary'],
  ];
  rows.forEach(([account, category, amount, daysAgo, note]) =>
    insertTransaction(db, {
      userId,
      accountId: account.account_id,
      categoryId: idOf(category),
      amount,
      date: daysFromToday(-daysAgo),
      note,
    }),
  );
 [['Food & Dining', 450], ['Shopping', 350], ['Entertainment', 150], ['Transport', 200], ['Utilities', 220]].forEach(
    ([name, limit]) =>
      db.budgets.push({ budget_id: nextId(db, 'budgets'), user_id: userId, category_id: idOf(name), monthly_limit: limit }),
  );
  [
    ['Emergency fund', 12000, 5200, 90, 120],
    ['New laptop', 2200, 800, 60, 60],
    ['Trip to Lisbon', 3000, 1650, 45, 40],
  ].forEach(([name, target, current, startAgo, deadlineIn]) =>
    db.goals.push({
      goal_id: nextId(db, 'goals'),
      user_id: userId,
      name,
      target_amount: target,
      current_amount: current,
      start_date: daysFromToday(-startAgo),
      deadline: daysFromToday(deadlineIn),
    }),
  );
}

function goalDaysLeft(goal) {
  if (goal.current_amount >= goal.target_amount) return 0;
  const days = dayNumber(todayISO()) - dayNumber(goal.start_date);
  if (days <= 0 || goal.current_amount === 0) return -1;
  const pace = goal.current_amount / days;
  return Math.ceil((goal.target_amount - goal.current_amount) / pace);
}

function groupBalances(db, groupId) {
  const expenseIds = new Set(db.groupExpenses.filter((e) => e.group_id === groupId).map((e) => e.expense_id));
  const settlements = db.settlements.filter((s) => s.group_id === groupId);
  return db.groupMembers
    .filter((m) => m.group_id === groupId)
    .map((m) => {
      const user = db.users.find((u) => u.user_id === m.user_id);
      const paid = db.groupExpenses.filter((e) => e.group_id === groupId && e.paid_by === m.user_id).reduce((s, e) => s + e.amount, 0);
      const owed = db.expenseShares.filter((s) => expenseIds.has(s.expense_id) && s.user_id === m.user_id).reduce((s, x) => s + x.share_amount, 0);
      const sent = settlements.filter((s) => s.from_user === m.user_id).reduce((s, x) => s + x.amount, 0);
      const received = settlements.filter((s) => s.to_user === m.user_id).reduce((s, x) => s + x.amount, 0);
      const net = money2(paid - owed + sent - received);
      return {
        userId: m.user_id,
        member: `${user.first_name} ${user.last_name}`,
        paid: money2(paid),
        owed: money2(owed),
        netBalance: net,
        status: net > 0 ? 'Gets back' : net < 0 ? 'Owes' : 'Settled',
      };
    });
}

function requireMember(db, groupId, userId) {
  if (!db.groupMembers.some((m) => m.group_id === groupId && m.user_id === userId)) {
    fail('You are not a member of this group.', 403);
  }
}

const fullName = (db, userId) => {
  const u = db.users.find((x) => x.user_id === userId);
  return u ? `${u.first_name} ${u.last_name}` : '';
};

const byDateThenIdDesc = (dateKey, idKey) => (a, b) =>
  String(b[dateKey]).localeCompare(String(a[dateKey])) || b[idKey] - a[idKey];

function groupDetail(db, id) {
  const group = db.groups.find((g) => g.group_id === id);
  if (!group) fail('Group not found.', 404);
  const members = db.groupMembers
    .filter((m) => m.group_id === id)
    .sort((a, b) => String(a.joined_at).localeCompare(String(b.joined_at)) || a.user_id - b.user_id)
    .map((m) => {
      const u = db.users.find((x) => x.user_id === m.user_id);
      return { id: u.user_id, name: `${u.first_name} ${u.last_name}`, email: u.email };
    });
  const expenses = db.groupExpenses
    .filter((e) => e.group_id === id)
    .sort(byDateThenIdDesc('expense_date', 'expense_id'))
    .map((e) => {
      const shares = db.expenseShares.filter((s) => s.expense_id === e.expense_id);
      return {
        id: e.expense_id,
        description: e.description,
        amount: e.amount,
        date: e.expense_date,
        paidById: e.paid_by,
        paidBy: fullName(db, e.paid_by),
        sharedWith: shares.map((s) => fullName(db, s.user_id)).join(', '),
        peopleCount: shares.length,
        shareEach: shares.length ? Math.min(...shares.map((s) => s.share_amount)) : null,
      };
    });
  const balances = groupBalances(db, id).sort((a, b) => b.netBalance - a.netBalance);
  return { group: { id: group.group_id, name: group.group_name }, members, expenses, balances };
}

export const api = {
  async signup({ firstName, lastName, email, password } = {}) {
    if (!firstName || !lastName || !email || !password || String(password).length < 6) {
      fail('All fields required; password min 6 characters.');
    }
    const salt = newSalt();
    const hash = await hashPassword(String(password), salt);
    return run(
      (db) => {
        if (db.users.some((u) => sameEmail(u.email, email))) fail('An account with this email already exists.');
        const user = {
          user_id: nextId(db, 'users'),
          first_name: firstName,
          last_name: lastName,
          email,
          salt,
          password_hash: hash,
          created_at: nowStamp(),
        };
        db.users.push(user);
        [['Bank Account', 'Bank'], ['Credit Card', 'Card'], ['Cash Wallet', 'Cash']].forEach(([name, type]) =>
          db.accounts.push({ account_id: nextId(db, 'accounts'), user_id: user.user_id, account_name: name, account_type: type, balance: 0 }),
        );
        seedDemoData(db, user.user_id);
        return { token: `local-${user.user_id}`, user: publicUser(user) };
      },
      { needLogin: false },
    );
  },

  async login({ email, password } = {}) {
    const user = await run((db) => db.users.find((u) => sameEmail(u.email, email)), { needLogin: false });
    const hash = user ? await hashPassword(String(password ?? ''), user.salt) : null;
    if (!user || hash !== user.password_hash) fail('Incorrect email or password.', 401);
    return { token: `local-${user.user_id}`, user: publicUser(user) };
  },

  me: () =>
    run((db, userId) => {
      const u = db.users.find((x) => x.user_id === userId);
      return { ...publicUser(u), createdAt: u.created_at };
    }),

  updateProfile: (body = {}) =>
    run((db, userId) => {
      const firstName = text(body.firstName);
      const lastName = text(body.lastName);
      const email = text(body.email);
      if (!firstName || !lastName || !email) fail('All fields are required.');
      if (db.users.some((u) => u.user_id !== userId && sameEmail(u.email, email))) fail('That email is already in use.');
      const user = db.users.find((u) => u.user_id === userId);
      Object.assign(user, { first_name: firstName, last_name: lastName, email });
      return { id: userId, firstName, lastName, email };
    }),

  async changePassword({ currentPassword, newPassword } = {}) {
    const user = await run((db, userId) => ({ ...db.users.find((u) => u.user_id === userId) }));
    const current = await hashPassword(String(currentPassword || ''), user.salt);
    if (current !== user.password_hash) fail('Current password is incorrect.');
    if (!newPassword || String(newPassword).length < 6) fail('New password must be at least 6 characters.');
    const salt = newSalt();
    const hash = await hashPassword(String(newPassword), salt);
    return run((db, userId) => {
      const u = db.users.find((x) => x.user_id === userId);
      u.salt = salt;
      u.password_hash = hash;
      return { ok: true };
    });
  },

  deleteAccount: () =>
    run((db, userId) => {
      db.settlements = db.settlements.filter((s) => s.from_user !== userId && s.to_user !== userId);
      const paidIds = new Set(db.groupExpenses.filter((e) => e.paid_by === userId).map((e) => e.expense_id));
      db.groupExpenses = db.groupExpenses.filter((e) => e.paid_by !== userId);
      db.expenseShares = db.expenseShares.filter((s) => s.user_id !== userId && !paidIds.has(s.expense_id));
      const ownGroups = new Set(db.groups.filter((g) => g.created_by === userId).map((g) => g.group_id));
      db.groups = db.groups.filter((g) => !ownGroups.has(g.group_id));
      const goneExpenses = new Set(db.groupExpenses.filter((e) => ownGroups.has(e.group_id)).map((e) => e.expense_id));
      db.groupExpenses = db.groupExpenses.filter((e) => !ownGroups.has(e.group_id));
      db.expenseShares = db.expenseShares.filter((s) => !goneExpenses.has(s.expense_id));
      db.settlements = db.settlements.filter((s) => !ownGroups.has(s.group_id));
      db.groupMembers = db.groupMembers.filter((m) => !ownGroups.has(m.group_id) && m.user_id !== userId);
      ['accounts', 'transactions', 'budgets', 'goals', 'bills', 'subscriptions', 'alerts'].forEach((table) => {
        db[table] = db[table].filter((row) => row.user_id !== userId);
      });
      db.users = db.users.filter((u) => u.user_id !== userId);
      return { ok: true };
    }),

  resetDemo: () =>
    run((db, userId) => {
      seedDemoData(db, userId);
      return { ok: true };
    }),

  categories: () =>
    run((db, userId) => {
      void db;
      void userId;
      return [...CATEGORIES].sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name));
    }),
  accounts: () => run((db, userId) => db.accounts.filter((a) => a.user_id === userId).map((a) => ({ ...a }))),
  alerts: () =>
    run((db, userId) =>
      db.alerts
        .filter((a) => a.user_id === userId)
        .sort((a, b) => b.alert_id - a.alert_id)
        .slice(0, 50)
        .map((a) => ({ id: a.alert_id, message: a.message, createdAt: a.created_at })),
    ),

  transactions: () =>
    run((db, userId) =>
      db.transactions
        .filter((t) => t.user_id === userId)
        .sort(byDateThenIdDesc('txn_date', 'txn_id'))
        .map((t) => {
          const category = categoryOf(t.category_id);
          const account = db.accounts.find((a) => a.account_id === t.account_id);
          return {
            id: t.txn_id,
            amount: t.amount,
            date: t.txn_date,
            note: t.note,
            category: category.name,
            type: category.type,
            categoryId: t.category_id,
            accountId: t.account_id,
            account: account?.account_name,
          };
        }),
    ),
  addTransaction: (body = {}) => run((db, userId) => ({ id: insertTransaction(db, { userId, ...body }).txn_id })),
  updateTransaction: (id, body = {}) =>
    run((db, userId) => {
      if (!removeTransaction(db, userId, id)) fail('Transaction not found.', 404);
      return { id: insertTransaction(db, { userId, ...body }).txn_id };
    }),
  deleteTransaction: (id) =>
    run((db, userId) => {
      removeTransaction(db, userId, id);
      return { ok: true };
    }),

  budgets: () =>
    run((db, userId) =>
      db.budgets
        .filter((b) => b.user_id === userId)
        .map((b) => ({
          id: b.budget_id,
          categoryId: b.category_id,
          category: categoryOf(b.category_id).name,
          monthlyLimit: b.monthly_limit,
        })),
    ),
  addBudget: ({ categoryId, monthlyLimit } = {}) =>
    run((db, userId) => {
      if (!categoryOf(categoryId)) fail('Choose a category');
      if (!(Number(monthlyLimit) > 0)) fail('Enter a limit greater than 0');
      const existing = db.budgets.find((b) => b.user_id === userId && b.category_id === Number(categoryId));
      if (existing) existing.monthly_limit = Number(monthlyLimit);
      else
        db.budgets.push({
          budget_id: nextId(db, 'budgets'),
          user_id: userId,
          category_id: Number(categoryId),
          monthly_limit: Number(monthlyLimit),
        });
      return { ok: true };
    }),
  updateBudget: (id, { categoryId, monthlyLimit } = {}) =>
    run((db, userId) => {
      if (db.budgets.some((b) => b.user_id === userId && b.category_id === Number(categoryId) && b.budget_id !== Number(id))) {
        fail('A budget for this category already exists.');
      }
      const budget = db.budgets.find((b) => b.budget_id === Number(id) && b.user_id === userId);
      if (!budget) fail('Budget not found.', 404);
      if (!categoryOf(categoryId)) fail('Choose a category');
      if (!(Number(monthlyLimit) > 0)) fail('Enter a limit greater than 0');
      budget.category_id = Number(categoryId);
      budget.monthly_limit = Number(monthlyLimit);
      return { ok: true };
    }),
  deleteBudget: (id) =>
    run((db, userId) => {
      db.budgets = db.budgets.filter((b) => !(b.budget_id === Number(id) && b.user_id === userId));
      return { ok: true };
    }),
  budgetReport: (year, month) =>
    run((db, userId) => {
      const now = new Date();
      const key = `${Number(year) || now.getFullYear()}-${pad(Number(month) || now.getMonth() + 1)}`;
      return db.budgets
        .filter((b) => b.user_id === userId)
        .map((b) => {
          const spent = db.transactions
            .filter((t) => t.user_id === userId && t.category_id === b.category_id && t.txn_date.slice(0, 7) === key)
            .reduce((sum, t) => sum + t.amount, 0);
          const pct = (spent / b.monthly_limit) * 100;
          return {
            user_id: userId,
            category: categoryOf(b.category_id).name,
            monthly_limit: b.monthly_limit,
            spent: money2(spent),
            percent_used: money2(pct),
            status: pct >= 100 ? 'EXCEEDED' : pct >= 80 ? 'WARNING' : 'ON TRACK',
          };
        });
    }),

  goals: () =>
    run((db, userId) =>
      db.goals
        .filter((g) => g.user_id === userId)
        .map((g) => ({
          id: g.goal_id,
          name: g.name,
          target: g.target_amount,
          current: g.current_amount,
          startDate: g.start_date,
          deadline: g.deadline,
          daysLeft: goalDaysLeft(g),
        })),
    ),
  addGoal: ({ name, target, current = 0, deadline } = {}) =>
    run((db, userId) => {
      if (!text(name) || !(Number(target) > 0) || Number(current) < 0 || !deadline) fail('Please fill in the goal correctly.');
      const goal = {
        goal_id: nextId(db, 'goals'),
        user_id: userId,
        name: text(name),
        target_amount: Number(target),
        current_amount: Number(current),
        start_date: todayISO(),
        deadline: String(deadline).slice(0, 10),
      };
      db.goals.push(goal);
      return { id: goal.goal_id };
    }),
  updateGoal: (id, current) =>
    run((db, userId) => {
      const goal = db.goals.find((g) => g.goal_id === Number(id) && g.user_id === userId);
      if (goal) {
        if (!(Number(current) >= 0)) fail('Saved amount cannot be negative.');
        goal.current_amount = Number(current);
      }
      return { ok: true };
    }),
  deleteGoal: (id) =>
    run((db, userId) => {
      db.goals = db.goals.filter((g) => !(g.goal_id === Number(id) && g.user_id === userId));
      return { ok: true };
    }),

  groups: () =>
    run((db, userId) =>
      db.groups
        .filter((g) => db.groupMembers.some((m) => m.group_id === g.group_id && m.user_id === userId))
        .sort((a, b) => b.group_id - a.group_id)
        .map((g) => ({
          id: g.group_id,
          name: g.group_name,
          createdAt: g.created_at,
          members: db.groupMembers.filter((m) => m.group_id === g.group_id).length,
        })),
    ),
  createGroup: (name) =>
    run((db, userId) => {
      const clean = text(name);
      if (!clean) fail('Group name is required.');
      const group = { group_id: nextId(db, 'groups'), group_name: clean, created_by: userId, created_at: nowStamp() };
      db.groups.push(group);
      db.groupMembers.push({ group_id: group.group_id, user_id: userId, joined_at: nowStamp() });
      return { id: group.group_id };
    }),
  group: (id) =>
    run((db, userId) => {
      requireMember(db, Number(id), userId);
      return groupDetail(db, Number(id));
    }),
    
  addMember: (id, email) =>
    run((db, userId) => {
      const groupId = Number(id);
      requireMember(db, groupId, userId);
      const friend = db.users.find((u) => sameEmail(u.email, email));
      if (!friend) fail('No user with this email. Ask your friend to sign up first.', 404);
      if (db.groupMembers.some((m) => m.group_id === groupId && m.user_id === friend.user_id)) {
        fail('This person is already in the group.');
      }
      db.groupMembers.push({ group_id: groupId, user_id: friend.user_id, joined_at: nowStamp() });
      return { ok: true };
    }),
  addGroupExpense: (id, body = {}) =>
    run((db, userId) => {
      const groupId = Number(id);
      requireMember(db, groupId, userId);
      const amount = Number(body.amount);
      const paidBy = Number(body.paidBy);
      if (!(amount > 0)) fail('Amount must be positive');
      if (!db.groupMembers.some((m) => m.group_id === groupId && m.user_id === paidBy)) {
        fail('The payer is not a member of this group');
      }
      const chosen = new Set((body.participants || []).map(Number));
      const sharers = db.groupMembers.filter((m) => m.group_id === groupId && chosen.has(m.user_id));
      if (!sharers.length) fail('No valid members selected to share this expense');
      const expense = {
        expense_id: nextId(db, 'groupExpenses'),
        group_id: groupId,
        paid_by: paidBy,
        description: text(body.description),
        amount: money2(amount),
        expense_date: String(body.date).slice(0, 10),
      };
      db.groupExpenses.push(expense);
      const each = money2(amount / sharers.length);
      sharers.forEach((m) => db.expenseShares.push({ expense_id: expense.expense_id, user_id: m.user_id, share_amount: each }));
      return { expense_id: expense.expense_id, people_sharing: sharers.length, share_each: each };
    }),
  settleUp: (id, { fromUser, toUser, amount } = {}) =>
    run((db, userId) => {
      const groupId = Number(id);
      requireMember(db, groupId, userId);
      const from = Number(fromUser);
      const to = Number(toUser);
      const isMember = (u) => db.groupMembers.some((m) => m.group_id === groupId && m.user_id === u);
      if (!isMember(from) || !isMember(to)) fail('Both people must be members of the group');
      if (from === to) fail('Choose a different person');
      if (!(Number(amount) > 0)) fail('Amount must be positive');
      const net = groupBalances(db, groupId).find((b) => b.userId === from)?.netBalance ?? 0;
      if (net >= 0) fail('This member does not owe anything');
      if (Number(amount) > -net) fail('Amount is more than the member owes');
      db.settlements.push({
        settlement_id: nextId(db, 'settlements'),
        group_id: groupId,
        from_user: from,
        to_user: to,
        amount: money2(amount),
        settled_at: nowStamp(),
      });
      return { result: 'Settlement recorded' };
    }),

    deleteGroup: (id) =>
  run((db, userId) => {
    const groupId = Number(id);
    requireMember(db, groupId, userId);

    const expenseIds = db.groupExpenses
      .filter((e) => e.group_id === groupId)
      .map((e) => e.expense_id);

    db.groups = db.groups.filter((g) => g.group_id !== groupId);
    db.groupMembers = db.groupMembers.filter((m) => m.group_id !== groupId);
    db.groupExpenses = db.groupExpenses.filter((e) => e.group_id !== groupId);
    db.expenseShares = db.expenseShares.filter((s) => !expenseIds.includes(s.expense_id));
    db.settlements = db.settlements.filter((s) => s.group_id !== groupId);

    return { result: 'Group deleted successfully' };
  }),

  bills: () =>
    run((db, userId) =>
      db.bills
        .filter((b) => b.user_id === userId)
        .sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)) || a.bill_id - b.bill_id)
        .map((b) => ({
          id: b.bill_id,
          name: b.name,
          amount: b.amount,
          dueDate: b.due_date,
          frequency: b.frequency,
          status: b.status,
          category: categoryOf(b.category_id).name,
        })),
    ),
  addBill: ({ name, categoryId, amount, dueDate, frequency = 'Monthly' } = {}) =>
    run((db, userId) => {
      if (!text(name) || !categoryOf(categoryId) || !(Number(amount) > 0) || !dueDate) fail('Please fill in the bill correctly.');
      const bill = {
        bill_id: nextId(db, 'bills'),
        user_id: userId,
        category_id: Number(categoryId),
        name: text(name),
        amount: Number(amount),
        due_date: String(dueDate).slice(0, 10),
        frequency,
        status: 'Pending',
      };
      db.bills.push(bill);
      return { id: bill.bill_id };
    }),
  updateBill: (id, { name, categoryId, amount, dueDate, frequency = 'Monthly' } = {}) =>
    run((db, userId) => {
      const bill = db.bills.find((b) => b.bill_id === Number(id) && b.user_id === userId);
      if (!bill) fail('Bill not found.', 404);
      if (!text(name) || !categoryOf(categoryId) || !(Number(amount) > 0) || !dueDate) fail('Please fill in the bill correctly.');
      Object.assign(bill, {
        name: text(name),
        category_id: Number(categoryId),
        amount: Number(amount),
        due_date: String(dueDate).slice(0, 10),
        frequency,
      });
      return { ok: true };
    }),
  deleteBill: (id) =>
    run((db, userId) => {
      db.bills = db.bills.filter((b) => !(b.bill_id === Number(id) && b.user_id === userId));
      return { ok: true };
    }),
  payBill: (id, accountId) =>
    run((db, userId) => {
      const bill = db.bills.find((b) => b.bill_id === Number(id) && b.user_id === userId);
      if (!bill) fail('Bill not found.', 404);
      if (bill.status === 'Paid') fail('Payment failed - rolled back');
      try {
        insertTransaction(db, {
          userId,
          accountId,
          categoryId: bill.category_id,
          amount: bill.amount,
          date: todayISO(),
          note: `Bill payment: ${bill.name}`,
        });
      } catch {
        fail('Payment failed - rolled back');
      }
      bill.status = 'Paid';
      return { result: 'Bill paid' };
    }),
  flagOverdue: () =>
    run((db, userId) => {
      const today = todayISO();
      let count = 0;
      db.bills
        .filter((b) => b.user_id === userId && b.status === 'Pending' && b.due_date < today)
        .forEach((b) => {
          b.status = 'Overdue';
          addAlert(db, userId, `Bill overdue: ${b.name}`);
          count += 1;
        });
      return { bills_marked_overdue: count };
    }),
  subscriptions: () =>
    run((db, userId) =>
      db.subscriptions
        .filter((s) => s.user_id === userId)
        .map((s) => ({
          id: s.sub_id,
          name: s.name,
          price: s.price,
          cycle: s.cycle,
          renewalDate: s.renewal_date,
          status: s.status,
          category: categoryOf(s.category_id).name,
        })),
    ),
  addSubscription: ({ name, categoryId, price, cycle = 'Monthly', renewalDate } = {}) =>
    run((db, userId) => {
      if (!text(name) || !categoryOf(categoryId) || !(Number(price) > 0) || !renewalDate) fail('Please fill in the subscription correctly.');
      const sub = {
        sub_id: nextId(db, 'subscriptions'),
        user_id: userId,
        category_id: Number(categoryId),
        name: text(name),
        price: Number(price),
        cycle,
        renewal_date: String(renewalDate).slice(0, 10),
        status: 'Active',
      };
      db.subscriptions.push(sub);
      return { id: sub.sub_id };
    }),
  updateSubscription: (id, { name, categoryId, price, cycle = 'Monthly', renewalDate, status = 'Active' } = {}) =>
    run((db, userId) => {
      const sub = db.subscriptions.find((s) => s.sub_id === Number(id) && s.user_id === userId);
      if (!sub) fail('Subscription not found.', 404);
      if (!text(name) || !categoryOf(categoryId) || !(Number(price) > 0) || !renewalDate) fail('Please fill in the subscription correctly.');
      Object.assign(sub, {
        name: text(name),
        category_id: Number(categoryId),
        price: Number(price),
        cycle,
        renewal_date: String(renewalDate).slice(0, 10),
        status,
      });
      return { ok: true };
    }),
  deleteSubscription: (id) =>
    run((db, userId) => {
      db.subscriptions = db.subscriptions.filter((s) => !(s.sub_id === Number(id) && s.user_id === userId));
      return { ok: true };
    }),

  transfer: ({ fromAccountId, toAccountId, amount } = {}) =>
    run((db, userId) => {
      const from = db.accounts.find((a) => a.account_id === Number(fromAccountId) && a.user_id === userId);
      const to = db.accounts.find((a) => a.account_id === Number(toAccountId) && a.user_id === userId);
      if (!from || !to || from === to) fail('Invalid accounts.');
      const value = Number(amount);
      if (!(value > 0) || from.balance < value) fail('Transfer failed - rolled back');
      from.balance = money2(from.balance - value);
      to.balance = money2(to.balance + value);
      return { result: 'Transfer successful' };
    }),
};
