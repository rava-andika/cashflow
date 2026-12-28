import type { Budget, CategoryBudget, Recurring } from '../types';
import { addMonths, monthKey } from './date';

/**
 * Logika otomatis pergantian bulan (carry-over anggaran & materialisasi
 * transaksi berulang). Sengaja dibuat murni (tanpa database) supaya bisa
 * diuji dengan tanggal palsu via `vi.setSystemTime()`.
 */

/** 0 = akhir bulan; selain itu dibatasi 1–28 */
export function recurringDateInMonth(dayOfMonth: number, mKey: string): string {
  const [y, m] = mKey.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  const day = dayOfMonth === 0 ? lastDay : Math.min(Math.max(dayOfMonth, 1), 28);
  return `${mKey}-${String(day).padStart(2, '0')}`;
}

export interface DueRecurring {
  item: Recurring;
  /** Tanggal ISO transaksi yang harus dibuat */
  date: string;
}

/**
 * Item berulang mana yang sudah jatuh tempo bulan ini dan belum tercatat.
 * `hasOccurrence(recurringId, month)` dipasang dari query database sehingga
 * hasilnya idempoten: refresh berkali-kali hanya menghasilkan transaksi sekali.
 */
export function dueRecurringInMonth(
  items: Recurring[],
  todayISO: string,
  hasOccurrence: (recurringId: string, month: string) => boolean,
): DueRecurring[] {
  const mKey = todayISO.slice(0, 7);
  const out: DueRecurring[] = [];
  for (const item of items) {
    if (!item.isActive) continue;
    if (hasOccurrence(item.id, mKey)) continue;
    const date = recurringDateInMonth(item.dayOfMonth, mKey);
    if (date > todayISO) continue;
    out.push({ item, date });
  }
  return out;
}

/**
 * Anggaran bulanan yang harus disalin ke bulan berjalan, atau null jika
 * bulan ini sudah punya anggaran / tidak ada anggaran di 12 bulan terakhir.
 */
export function resolveCarryOverBudget(
  now: Date,
  getBudget: (month: string) => Budget | null,
): Budget | null {
  const mKey = monthKey(now);
  if (getBudget(mKey)) return null;
  for (let i = 1; i <= 12; i++) {
    const prev = getBudget(monthKey(addMonths(now, -i)));
    if (prev && prev.amountLimit > 0) {
      return { monthYear: mKey, amountLimit: prev.amountLimit };
    }
  }
  return null;
}

/**
 * Anggaran per kategori bulan lalu yang harus disalin ke bulan berjalan
 * (hanya jika bulan berjalan belum punya satu pun batas kategori).
 */
export function resolveCarryOverCategoryBudgets(
  now: Date,
  getCategoryBudgets: (month: string) => CategoryBudget[],
): CategoryBudget[] {
  const mKey = monthKey(now);
  if (getCategoryBudgets(mKey).length > 0) return [];
  const prev = getCategoryBudgets(monthKey(addMonths(now, -1)));
  return prev.map((b) => ({ ...b, monthYear: mKey }));
}
