import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  dueRecurringInMonth,
  recurringDateInMonth,
  resolveCarryOverBudget,
  resolveCarryOverCategoryBudgets,
} from './rollover';
import { toISODate } from './date';
import type { Budget, CategoryBudget, Recurring } from '../types';

function makeRecurring(overrides: Partial<Recurring> = {}): Recurring {
  return {
    id: 'rec-kos',
    description: 'Kos Bulanan',
    amount: 800_000,
    type: 'expense',
    categoryId: 'cat-tagihan',
    dayOfMonth: 1,
    isActive: true,
    ...overrides,
  };
}

/** Simulasi tabel "transactions" di memori: pasang ke dueRecurringInMonth */
function makeOccurrenceStore() {
  const recorded = new Set<string>(); // key: `${recurringId}|${month}`
  return {
    has: (recurringId: string, month: string) => recorded.has(`${recurringId}|${month}`),
    record: (recurringId: string, month: string) => recorded.add(`${recurringId}|${month}`),
    size: () => recorded.size,
  };
}

describe('tes pergantian bulan: anggaran carry-over', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('menyalin anggaran Desember ke Januari saat bulan berganti', () => {
    vi.setSystemTime(new Date(2026, 11, 28)); // 28 Des 2026
    const budgets = new Map<string, Budget>([['2026-12', { monthYear: '2026-12', amountLimit: 500_000 }]]);
    const getBudget = (m: string) => budgets.get(m) ?? null;

    // Desember sudah punya anggaran → tidak ada yang perlu disalin
    expect(resolveCarryOverBudget(new Date(), getBudget)).toBeNull();

    // Berganti ke 1 Januari 2027
    vi.setSystemTime(new Date(2027, 0, 1));
    const carried = resolveCarryOverBudget(new Date(), getBudget);
    expect(carried).toEqual({ monthYear: '2027-01', amountLimit: 500_000 });
  });

  it('carry-over idempoten: setelah disalin, refresh berkali-kali tidak menyalin lagi', () => {
    vi.setSystemTime(new Date(2027, 0, 3)); // dibuka tanggal 3
    const budgets = new Map<string, Budget>([['2026-12', { monthYear: '2026-12', amountLimit: 500_000 }]]);
    const getBudget = (m: string) => budgets.get(m) ?? null;

    const first = resolveCarryOverBudget(new Date(), getBudget);
    expect(first?.amountLimit).toBe(500_000);
    // Simulasikan hasil salinan tersimpan ke DB (seperti setBudget di refresh())
    if (first) budgets.set(first.monthYear, first);

    // Refresh ke-2, ke-3, ... → null (sudah ada anggaran bulan ini)
    expect(resolveCarryOverBudget(new Date(), getBudget)).toBeNull();
    expect(resolveCarryOverBudget(new Date(), getBudget)).toBeNull();
  });

  it('tidak menyalin bila tidak ada anggaran sama sekali di 12 bulan terakhir', () => {
    vi.setSystemTime(new Date(2027, 0, 1));
    const budgets = new Map<string, Budget>([['2025-06', { monthYear: '2025-06', amountLimit: 100_000 }]]);
    const getBudget = (m: string) => budgets.get(m) ?? null;
    expect(resolveCarryOverBudget(new Date(), getBudget)).toBeNull();
  });

  it('carry-over anggaran per kategori dari bulan lalu', () => {
    vi.setSystemTime(new Date(2027, 0, 3));
    const prev: CategoryBudget[] = [
      { monthYear: '2026-12', categoryId: 'cat-makan', amountLimit: 300_000 },
      { monthYear: '2026-12', categoryId: 'cat-transport', amountLimit: 100_000 },
    ];
    const getCategoryBudgets = (m: string) => (m === '2026-12' ? prev : []);
    const carried = resolveCarryOverCategoryBudgets(new Date(), getCategoryBudgets);
    expect(carried).toHaveLength(2);
    expect(carried[0]).toEqual({ monthYear: '2027-01', categoryId: 'cat-makan', amountLimit: 300_000 });
  });
});

describe('tes pergantian bulan: materialisasi transaksi berulang', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('"Kos Bulanan" (tanggal 1) tercatat tepat sekali walau dibuka tanggal 3', () => {
    vi.setSystemTime(new Date(2027, 0, 3)); // 3 Jan 2027
    const store = makeOccurrenceStore();
    const items = [makeRecurring()];

    const due1 = dueRecurringInMonth(items, toISODate(new Date()), store.has);
    expect(due1).toHaveLength(1);
    expect(due1[0]?.date).toBe('2027-01-01');
    // Simulasikan insert + tanda bulan ini sudah tercatat
    for (const d of due1) store.record(d.item.id, '2027-01');

    // Refresh berkali-kali → tidak menambah apa pun
    expect(dueRecurringInMonth(items, toISODate(new Date()), store.has)).toHaveLength(0);
    expect(dueRecurringInMonth(items, toISODate(new Date()), store.has)).toHaveLength(0);
    expect(store.size()).toBe(1);
  });

  it('tercatat juga saat aplikasi dibuka tepat tanggal jatuh tempo (1 Jan)', () => {
    vi.setSystemTime(new Date(2027, 0, 1));
    const store = makeOccurrenceStore();
    const due = dueRecurringInMonth([makeRecurring()], toISODate(new Date()), store.has);
    expect(due).toHaveLength(1);
    expect(due[0]?.date).toBe('2027-01-01');
  });

  it('belum jatuh tempo di awal bulan bila tanggalnya akhir bulan', () => {
    vi.setSystemTime(new Date(2027, 0, 3));
    const store = makeOccurrenceStore();
    const items = [makeRecurring({ id: 'rec-gaji', description: 'Gaji', dayOfMonth: 0 })]; // akhir bulan
    expect(dueRecurringInMonth(items, toISODate(new Date()), store.has)).toHaveLength(0);

    // Akhir bulan Januari (31 Jan) → tercatat tanggal 31
    vi.setSystemTime(new Date(2027, 0, 31));
    const due = dueRecurringInMonth(items, toISODate(new Date()), store.has);
    expect(due).toHaveLength(1);
    expect(due[0]?.date).toBe('2027-01-31');
  });

  it('opsi "akhir bulan" menyesuaikan panjang bulan (Feb = 28/29)', () => {
    expect(recurringDateInMonth(0, '2027-01')).toBe('2027-01-31');
    expect(recurringDateInMonth(0, '2027-02')).toBe('2027-02-28');
    expect(recurringDateInMonth(0, '2028-02')).toBe('2028-02-29'); // tahun kabisat
  });

  it('tanggal 29–31 dikonfirmasi ke 28 (atau "akhir bulan" bila dipilih)', () => {
    expect(recurringDateInMonth(31, '2027-03')).toBe('2027-03-28');
    expect(recurringDateInMonth(15, '2027-03')).toBe('2027-03-15');
  });

  it('item yang dijeda (is_active = 0) tidak dimaterialisasi', () => {
    vi.setSystemTime(new Date(2027, 0, 3));
    const store = makeOccurrenceStore();
    const items = [makeRecurring({ isActive: false })];
    expect(dueRecurringInMonth(items, toISODate(new Date()), store.has)).toHaveLength(0);
  });

  it('bulan berikutnya (Feb) tercatat lagi sekali — data Feb berbeda dari Jan', () => {
    vi.setSystemTime(new Date(2027, 0, 3));
    const store = makeOccurrenceStore();
    const items = [makeRecurring()];
    for (const d of dueRecurringInMonth(items, toISODate(new Date()), store.has)) {
      store.record(d.item.id, '2027-01');
    }

    vi.setSystemTime(new Date(2027, 1, 5)); // 5 Feb 2027
    const due = dueRecurringInMonth(items, toISODate(new Date()), store.has);
    expect(due).toHaveLength(1);
    expect(due[0]?.date).toBe('2027-02-01');
  });
});
