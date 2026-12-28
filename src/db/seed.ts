import { persist } from './database';
import {
  bulkInsert,
  clearTransactions,
  countCategories,
  countTransactions,
  getMeta,
  insertCategory,
  insertTransaction,
  setMeta,
  setBudget,
} from './repo';
import type { Category, TxType } from '../types';
import { addDays, addMonths, monthKey, startOfDay, startOfMonth, toISODate } from '../utils/date';

export const FALLBACK_EXPENSE_ID = 'cat-lainnya';
export const FALLBACK_INCOME_ID = 'cat-income-lain';

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-makan', name: 'Makan', icon: 'utensils', color: '#E5A84B', type: 'expense', isDefault: true },
  { id: 'cat-transport', name: 'Transport', icon: 'bus', color: '#6E9BD6', type: 'expense', isDefault: true },
  { id: 'cat-belanja', name: 'Belanja', icon: 'shopping-bag', color: '#B08DD9', type: 'expense', isDefault: true },
  { id: 'cat-tagihan', name: 'Tagihan', icon: 'receipt', color: '#D9C26A', type: 'expense', isDefault: true },
  { id: 'cat-hiburan', name: 'Hiburan', icon: 'gamepad-2', color: '#D97793', type: 'expense', isDefault: true },
  { id: 'cat-kesehatan', name: 'Kesehatan', icon: 'heart-pulse', color: '#6CC48E', type: 'expense', isDefault: true },
  { id: 'cat-pendidikan', name: 'Pendidikan', icon: 'graduation-cap', color: '#8B87C9', type: 'expense', isDefault: true },
  { id: 'cat-lainnya', name: 'Lainnya', icon: 'more-horizontal', color: '#98989D', type: 'expense', isDefault: true },
  { id: 'cat-gaji', name: 'Gaji', icon: 'wallet', color: '#6CC48E', type: 'income', isDefault: true },
  { id: 'cat-bonus', name: 'Bonus', icon: 'gift', color: '#7FB2E5', type: 'income', isDefault: true },
  { id: 'cat-income-lain', name: 'Pemasukan Lain', icon: 'piggy-bank', color: '#98B79A', type: 'income', isDefault: true },
];

export function seedDefaultCategories(): void {
  if (countCategories() > 0) return;
  bulkInsert(DEFAULT_CATEGORIES, (c) => insertCategory(c));
}

/* ----------------------------- Data contoh (demo) ---------------------------- */

interface DemoTemplate {
  desc: string;
  cat: string;
  type: TxType;
  min: number;
  max: number;
}

const TEMPLATES: DemoTemplate[] = [
  { desc: 'Makan siang', cat: 'cat-makan', type: 'expense', min: 18000, max: 35000 },
  { desc: 'Kopi pagi', cat: 'cat-makan', type: 'expense', min: 15000, max: 28000 },
  { desc: 'Sarapan', cat: 'cat-makan', type: 'expense', min: 10000, max: 20000 },
  { desc: 'Makan malam', cat: 'cat-makan', type: 'expense', min: 25000, max: 60000 },
  { desc: 'Bensin', cat: 'cat-transport', type: 'expense', min: 30000, max: 70000 },
  { desc: 'Ojek online', cat: 'cat-transport', type: 'expense', min: 12000, max: 30000 },
  { desc: 'Parkir', cat: 'cat-transport', type: 'expense', min: 3000, max: 10000 },
  { desc: 'Belanja kebutuhan', cat: 'cat-belanja', type: 'expense', min: 50000, max: 200000 },
  { desc: 'Nonton film', cat: 'cat-hiburan', type: 'expense', min: 40000, max: 90000 },
  { desc: 'Vitamin', cat: 'cat-kesehatan', type: 'expense', min: 35000, max: 90000 },
  { desc: 'Buku bacaan', cat: 'cat-pendidikan', type: 'expense', min: 60000, max: 150000 },
  { desc: 'Lain-lain', cat: 'cat-lainnya', type: 'expense', min: 15000, max: 45000 },
];

function makeRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

function roundTo(n: number, step: number) {
  return Math.max(step, Math.round(n / step) * step);
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/** Isi data contoh untuk ~6 minggu terakhir + anggaran bulan ini (hanya sekali) */
export function seedDemoDataIfNeeded(): boolean {
  if (getMeta('seeded') === '1') return false;
  // Database impor yang sudah berisi transaksi tidak perlu diisi data contoh
  if (getMeta('seeded') === null && countTransactions() > 0) {
    setMeta('seeded', '1');
    void persist();
    return false;
  }

  const today = startOfDay(new Date());
  const currentMonthStart = startOfMonth(today);
  const prevMonthStart = addMonths(currentMonthStart, -1);
  const start = prevMonthStart;
  const rng = makeRng(20260101);

  const fixedBills = (monthStart: Date) => {
    const y = monthStart.getFullYear();
    const m = monthStart.getMonth();
    const dayISO = (d: number) => toISODate(new Date(y, m, d));
    return [
      { date: dayISO(1), amount: 6_500_000, type: 'income' as TxType, cat: 'cat-gaji', desc: 'Gaji bulanan' },
      { date: dayISO(5), amount: 265_000, type: 'expense' as TxType, cat: 'cat-tagihan', desc: 'Listrik' },
      { date: dayISO(10), amount: 200_000, type: 'expense' as TxType, cat: 'cat-tagihan', desc: 'Internet' },
      { date: dayISO(14), amount: 350_000, type: 'expense' as TxType, cat: 'cat-belanja', desc: 'Belanja bulanan' },
    ];
  };

  const fixed = [...fixedBills(prevMonthStart), ...fixedBills(currentMonthStart)];

  // Pastikan transaksi tetap berada dalam rentang tanggal yang valid (mis. tgl 14 di bulan berjalan)
  const fixedValid = fixed.filter((f) => {
    if (f.date > toISODate(today)) return false;
    if (f.date < toISODate(prevMonthStart)) return false;
    return true;
  });

  const txList: { date: string; amount: number; type: TxType; cat: string; desc: string; hour: number; min: number }[] = [];

  for (const f of fixedValid) {
    txList.push({ ...f, hour: 9, min: 0 });
  }

  const fixedDates = new Set(fixedValid.map((f) => `${f.date}|${f.cat}`));

  for (let cur = new Date(start); cur.getTime() <= today.getTime(); cur = addDays(cur, 1)) {
    const dateISO = toISODate(cur);
    const isCurrentMonth = cur.getMonth() === today.getMonth() && cur.getFullYear() === today.getFullYear();
    const count = isCurrentMonth
      ? 1 + Math.floor(rng() * 3) // 1–3 transaksi/hari
      : Math.floor(rng() * 3); // 0–2 transaksi/hari
    for (let i = 0; i < count; i++) {
      const tpl = TEMPLATES[Math.floor(rng() * TEMPLATES.length)];
      if (fixedDates.has(`${dateISO}|${tpl.cat}`) && rng() < 0.5) continue;
      const raw = tpl.min + rng() * (tpl.max - tpl.min);
      const amount = roundTo(raw, 500);
      txList.push({
        date: dateISO,
        amount,
        type: tpl.type,
        cat: tpl.cat,
        desc: tpl.desc,
        hour: 7 + Math.floor(rng() * 14),
        min: Math.floor(rng() * 60),
      });
    }
  }

  // Pastikan ada transaksi hari ini agar ringkasan tidak kosong
  if (!txList.some((t) => t.date === toISODate(today))) {
    txList.push({ date: toISODate(today), amount: 25000, type: 'expense', cat: 'cat-makan', desc: 'Makan siang', hour: 12, min: 30 });
    txList.push({ date: toISODate(today), amount: 18000, type: 'expense', cat: 'cat-transport', desc: 'Ojek online', hour: 17, min: 10 });
  }

  bulkInsert(txList, (t) => {
    insertTransaction({
      id: `demo-${t.date}-${t.hour}${pad2(t.min)}-${Math.random().toString(36).slice(2, 8)}`,
      amount: t.amount,
      type: t.type,
      categoryId: t.cat,
      description: t.desc,
      rawInput: null,
      date: t.date,
      createdAt: `${t.date}T${pad2(t.hour)}:${pad2(t.min)}:00`,
    });
  });

  setBudget(monthKey(today), 3_500_000);
  setMeta('seeded', '1');
  setMeta('demo', '1');
  void persist();
  return true;
}

/** Muat ulang data contoh (dipanggil dari Pengaturan) — mengganti transaksi yang ada */
export function loadDemoData(): void {
  clearTransactions();
  setMeta('seeded', '0');
  seedDemoDataIfNeeded();
  setMeta('demo', '1');
  void persist();
}
