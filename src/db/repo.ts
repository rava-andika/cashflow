import { all, run, transaction } from './database';
import type {
  Budget,
  Category,
  CategoryBudget,
  CategoryTotal,
  DayPoint,
  PeriodSummary,
  Recurring,
  Transaction,
  TxType,
} from '../types';
import { rangeDates } from '../utils/date';

export interface CategoryRow {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: string;
  is_default: number;
}

export interface TxRow {
  id: string;
  amount: number;
  type: string;
  category_id: string | null;
  category_name: string;
  category_icon: string;
  category_color: string;
  description: string;
  raw_input: string | null;
  transaction_date: string;
  created_at: string;
}

function toCategory(r: CategoryRow): Category {
  return {
    id: r.id,
    name: r.name,
    icon: r.icon,
    color: r.color,
    type: (r.type === 'income' ? 'income' : 'expense') as TxType,
    isDefault: r.is_default === 1,
  };
}

function toTransaction(r: TxRow): Transaction {
  return {
    id: r.id,
    amount: r.amount,
    type: (r.type === 'income' ? 'income' : 'expense') as TxType,
    categoryId: r.category_id,
    categoryName: r.category_name,
    categoryIcon: r.category_icon,
    categoryColor: r.category_color,
    description: r.description,
    rawInput: r.raw_input,
    date: r.transaction_date,
    createdAt: r.created_at,
  };
}

/* ---------------------------------- Kategori --------------------------------- */

export function listCategories(): Category[] {
  return all<CategoryRow>(
    `SELECT * FROM categories
     ORDER BY CASE WHEN type = 'expense' THEN 0 ELSE 1 END, rowid`,
  ).map(toCategory);
}

export function countCategories(): number {
  const row = all<{ c: number }>('SELECT COUNT(*) AS c FROM categories')[0];
  return row?.c ?? 0;
}

export function insertCategory(cat: Category): void {
  run(
    'INSERT INTO categories (id, name, icon, color, type, is_default) VALUES (?, ?, ?, ?, ?, ?)',
    [cat.id, cat.name, cat.icon, cat.color, cat.type, cat.isDefault ? 1 : 0],
  );
}

export function deleteCategory(id: string): void {
  run('DELETE FROM categories WHERE id = ?', [id]);
}

/* -------------------------------- Transaksi -------------------------------- */

export function listTransactions(): Transaction[] {
  return all<TxRow>(
    `SELECT t.id, t.amount, t.type, t.category_id,
            COALESCE(c.name, 'Tanpa Kategori') AS category_name,
            COALESCE(c.icon, 'circle') AS category_icon,
            COALESCE(c.color, '#98989D') AS category_color,
            t.description, t.raw_input, t.transaction_date, t.created_at
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id
     ORDER BY t.transaction_date DESC, t.created_at DESC, t.rowid DESC`,
  ).map(toTransaction);
}

export function insertTransaction(input: {
  id: string;
  amount: number;
  type: TxType;
  categoryId: string;
  description: string;
  rawInput: string | null;
  date: string;
  createdAt: string;
}): void {
  run(
    `INSERT INTO transactions (id, amount, type, category_id, description, raw_input, transaction_date, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [input.id, input.amount, input.type, input.categoryId, input.description, input.rawInput, input.date, input.createdAt],
  );
}

export function deleteTransaction(id: string): void {
  run('DELETE FROM transactions WHERE id = ?', [id]);
}

export function updateTransaction(input: {
  id: string;
  amount: number;
  type: TxType;
  categoryId: string | null;
  description: string;
  date: string;
}): void {
  run(
    `UPDATE transactions
     SET amount = ?, type = ?, category_id = ?, description = ?, transaction_date = ?
     WHERE id = ?`,
    [input.amount, input.type, input.categoryId, input.description, input.date, input.id],
  );
}

export function clearTransactions(): void {
  run('DELETE FROM transactions');
}

export function countTransactions(): number {
  const row = all<{ c: number }>('SELECT COUNT(*) AS c FROM transactions')[0];
  return row?.c ?? 0;
}

/* --------------------------------- Ringkasan -------------------------------- */

export function getSummary(startISO: string, endISO: string): PeriodSummary {
  const row = all<{ expense: number; income: number; count: number }>(
    `SELECT
       COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expense,
       COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS income,
       COUNT(*) AS count
     FROM transactions
     WHERE transaction_date BETWEEN ? AND ?`,
    [startISO, endISO],
  )[0];
  return { expense: row?.expense ?? 0, income: row?.income ?? 0, count: row?.count ?? 0 };
}

/** Total harian dalam rentang (termasuk hari tanpa transaksi) */
export function getDailySeries(startISO: string, endISO: string): DayPoint[] {
  const rows = all<{ transaction_date: string; expense: number; income: number }>(
    `SELECT transaction_date,
       SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) AS expense,
       SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) AS income
     FROM transactions
     WHERE transaction_date BETWEEN ? AND ?
     GROUP BY transaction_date`,
    [startISO, endISO],
  );
  const map = new Map(rows.map((r) => [r.transaction_date, r]));
  return rangeDates(startISO, endISO).map((date) => {
    const r = map.get(date);
    return { date, label: date, expense: r?.expense ?? 0, income: r?.income ?? 0 };
  });
}

/** Total per kategori dalam rentang, terurut terbesar */
export function getCategoryTotals(startISO: string, endISO: string, type: TxType = 'expense'): CategoryTotal[] {
  const rows = all<{
    category_id: string;
    name: string;
    icon: string;
    color: string;
    total: number;
  }>(
    `SELECT t.category_id, COALESCE(c.name, 'Tanpa Kategori') AS name,
            COALESCE(c.icon, 'circle') AS icon, COALESCE(c.color, '#98989D') AS color,
            SUM(t.amount) AS total
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id
     WHERE t.type = ? AND t.transaction_date BETWEEN ? AND ?
     GROUP BY t.category_id
     ORDER BY total DESC`,
    [type, startISO, endISO],
  );
  const grand = rows.reduce((acc, r) => acc + r.total, 0);
  return rows.map((r) => ({
    categoryId: r.category_id ?? '',
    name: r.name,
    icon: r.icon,
    color: r.color,
    total: r.total,
    share: grand > 0 ? (r.total / grand) * 100 : 0,
  }));
}

/* --------------------------------- Anggaran -------------------------------- */

export function getBudget(month: string): Budget | null {
  const row = all<{ month_year: string; amount_limit: number }>(
    'SELECT month_year, amount_limit FROM budgets WHERE month_year = ?',
    [month],
  )[0];
  return row ? { monthYear: row.month_year, amountLimit: row.amount_limit } : null;
}

export function setBudget(month: string, amountLimit: number): void {
  if (amountLimit <= 0) {
    run('DELETE FROM budgets WHERE month_year = ?', [month]);
    return;
  }
  run(
    `INSERT INTO budgets (month_year, amount_limit) VALUES (?, ?)
     ON CONFLICT(month_year) DO UPDATE SET amount_limit = excluded.amount_limit`,
    [month, amountLimit],
  );
}

/* ------------------------- Anggaran per kategori --------------------------- */

export function getCategoryBudgets(month: string): CategoryBudget[] {
  return all<{ month_year: string; category_id: string; amount_limit: number }>(
    'SELECT month_year, category_id, amount_limit FROM category_budgets WHERE month_year = ?',
    [month],
  ).map((r) => ({ monthYear: r.month_year, categoryId: r.category_id, amountLimit: r.amount_limit }));
}

export function setCategoryBudget(month: string, categoryId: string, amountLimit: number): void {
  if (amountLimit <= 0) {
    run('DELETE FROM category_budgets WHERE month_year = ? AND category_id = ?', [month, categoryId]);
    return;
  }
  run(
    `INSERT INTO category_budgets (month_year, category_id, amount_limit) VALUES (?, ?, ?)
     ON CONFLICT(month_year, category_id) DO UPDATE SET amount_limit = excluded.amount_limit`,
    [month, categoryId, amountLimit],
  );
}

/* ----------------------------- Transaksi berulang --------------------------- */

export interface RecurringRow {
  id: string;
  description: string;
  amount: number;
  type: string;
  category_id: string | null;
  day_of_month: number;
  is_active: number;
}

function toRecurring(r: RecurringRow): Recurring {
  return {
    id: r.id,
    description: r.description,
    amount: r.amount,
    type: (r.type === 'income' ? 'income' : 'expense') as TxType,
    categoryId: r.category_id,
    dayOfMonth: r.day_of_month,
    isActive: r.is_active === 1,
  };
}

export function listRecurring(): Recurring[] {
  return all<RecurringRow>('SELECT * FROM recurring ORDER BY is_active DESC, rowid').map(toRecurring);
}

export function insertRecurring(item: Recurring): void {
  run(
    `INSERT INTO recurring (id, description, amount, type, category_id, day_of_month, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [item.id, item.description, item.amount, item.type, item.categoryId, item.dayOfMonth, item.isActive ? 1 : 0],
  );
}

export function updateRecurring(item: {
  id: string;
  description: string;
  amount: number;
  type: TxType;
  categoryId: string | null;
  dayOfMonth: number;
}): void {
  run(
    `UPDATE recurring
     SET description = ?, amount = ?, type = ?, category_id = ?, day_of_month = ?
     WHERE id = ?`,
    [item.description, item.amount, item.type, item.categoryId, item.dayOfMonth, item.id],
  );
}

export function updateRecurringActive(id: string, isActive: boolean): void {
  run('UPDATE recurring SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, id]);
}

export function deleteRecurring(id: string): void {
  run('DELETE FROM recurring WHERE id = ?', [id]);
}

/** Sudah ada transaksi hasil recurring ini untuk bulan (YYYY-MM) tertentu? */
export function hasRecurringOccurrence(recurringId: string, month: string): boolean {
  const row = all<{ c: number }>(
    `SELECT COUNT(*) AS c FROM transactions WHERE recurring_id = ? AND substr(transaction_date, 1, 7) = ?`,
    [recurringId, month],
  )[0];
  return (row?.c ?? 0) > 0;
}

/** Insert transaksi hasil recurring (dipakai saat materialisasi bulan berjalan) */
export function insertRecurringOccurrence(input: {
  id: string;
  recurringId: string;
  amount: number;
  type: TxType;
  categoryId: string | null;
  description: string;
  date: string;
  createdAt: string;
}): void {
  run(
    `INSERT INTO transactions (id, amount, type, category_id, description, raw_input, transaction_date, created_at, recurring_id)
     VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?)`,
    [input.id, input.amount, input.type, input.categoryId, input.description, input.date, input.createdAt, input.recurringId],
  );
}

/* ----------------------------------- Meta ---------------------------------- */

export function getMeta(key: string): string | null {
  const row = all<{ value: string }>('SELECT value FROM meta WHERE key = ?', [key])[0];
  return row?.value ?? null;
}

export function setMeta(key: string, value: string): void {
  run(
    'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, value],
  );
}

/** Beberapa insert dalam satu commit database */
export function bulkInsert<T>(items: T[], fn: (item: T) => void): void {
  transaction(() => {
    items.forEach(fn);
  });
}
