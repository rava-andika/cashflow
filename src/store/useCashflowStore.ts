import { create } from 'zustand';
import {
  clearTransactions,
  deleteCategory as repoDeleteCategory,
  deleteRecurring,
  deleteTransaction as repoDeleteTransaction,
  getCategoryBudgets,
  getCategoryTotals,
  getDailySeries,
  getBudget,
  getMeta,
  getSummary,
  hasRecurringOccurrence,
  insertCategory,
  insertRecurring,
  insertRecurringOccurrence,
  insertTransaction,
  listCategories,
  listRecurring,
  listTransactions,
  setBudget,
  setCategoryBudget as repoSetCategoryBudget,
  setMeta,
  updateRecurring,
  updateRecurringActive,
  updateTransaction as repoUpdateTransaction,
} from '../db/repo';
import {
  exportDatabaseBytes,
  getAutoBackup,
  initDatabase,
  persist,
  replaceDatabaseWithBytes,
  requestPersistentStorage,
  saveAutoBackup,
} from '../db/database';
import { loadDemoData, seedDefaultCategories, seedDemoDataIfNeeded } from '../db/seed';
import type {
  Budget,
  Category,
  CategoryBudget,
  CategoryTotal,
  DayPoint,
  NewTransaction,
  PeriodSummary,
  Recurring,
  TabId,
  Transaction,
  TxType,
} from '../types';
import { addDays, addMonths, dayShortLabel, endOfMonth, monthKey, startOfMonth, toISODate } from '../utils/date';
import { formatRupiah } from '../utils/format';
import { uid } from '../utils/id';
import {
  dueRecurringInMonth,
  resolveCarryOverBudget,
  resolveCarryOverCategoryBudgets,
} from '../utils/rollover';

export interface ToastAction {
  label: string;
  run: () => void;
}

export interface Toast {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
  action?: ToastAction;
}

export interface NewRecurringInput {
  description: string;
  amount: number;
  type: TxType;
  categoryId: string | null;
  dayOfMonth: number;
}

interface CashflowState {
  ready: boolean;
  initError: string | null;
  tab: TabId;
  quickAddOpen: boolean;
  categories: Category[];
  transactions: Transaction[];
  todayISO: string;
  todaySummary: PeriodSummary;
  monthSummary: PeriodSummary;
  prevMonthExpense: number;
  /** 7 hari terakhir (termasuk hari ini) untuk grafik dashboard */
  last7Days: DayPoint[];
  monthCategoryTotals: CategoryTotal[];
  budget: Budget | null;
  /** Anggaran per kategori untuk bulan berjalan */
  categoryBudgets: CategoryBudget[];
  /** Daftar transaksi berulang (kos, listrik, gaji, dsb.) */
  recurring: Recurring[];
  /** Transaksi yang sedang diedit (null = tutup) */
  editingTx: Transaction | null;
  /** ISO timestamp backup terakhir (dari meta) */
  lastBackupAt: string | null;
  /** Info cadangan otomatis terakhir (sebelum impor / hapus semua) */
  autoBackup: { at: string; reason: string } | null;
  /** Naik setiap data berubah — dipakai halaman Laporan untuk query ulang */
  revision: number;
  toast: Toast | null;

  init: () => Promise<void>;
  refresh: () => Promise<void>;
  /** Buat transaksi dari item berulang yang sudah jatuh tempo bulan ini */
  materializeRecurring: () => number;
  setTab: (tab: TabId) => void;
  openQuickAdd: () => void;
  closeQuickAdd: () => void;
  addTransaction: (input: NewTransaction) => Promise<Transaction>;
  removeTransaction: (id: string, quiet?: boolean) => Promise<void>;
  updateTransaction: (input: {
    id: string;
    amount: number;
    type: TxType;
    categoryId: string;
    description: string;
    date: string;
  }) => Promise<void>;
  openEdit: (tx: Transaction) => void;
  closeEdit: () => void;
  addCategory: (input: { name: string; icon: string; color: string; type: TxType }) => Promise<void>;
  removeCategory: (id: string) => Promise<void>;
  setMonthlyBudget: (amount: number) => Promise<void>;
  setCategoryBudgetAmount: (categoryId: string, amount: number) => Promise<void>;
  addRecurring: (input: NewRecurringInput) => Promise<void>;
  updateRecurringItem: (input: NewRecurringInput & { id: string }) => Promise<void>;
  toggleRecurring: (id: string, isActive: boolean) => Promise<void>;
  removeRecurring: (id: string) => Promise<void>;
  clearAllTransactions: () => Promise<void>;
  loadDemo: () => Promise<void>;
  exportDb: () => Uint8Array | null;
  importDb: (bytes: Uint8Array) => Promise<void>;
  restoreAutoBackup: () => Promise<void>;
  showToast: (message: string, tone?: Toast['tone'], action?: ToastAction) => void;
  dismissToast: () => void;
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;
/** Bulan yang sudah diberi tahu carry-over anggaran (hindari toast berulang) */
let budgetCarryNotifiedMonth: string | null = null;

/** 0 = akhir bulan; selain itu dibatasi 1–28 */
function clampDayOfMonth(day: number): number {
  if (day === 0) return 0;
  return Math.min(28, Math.max(1, day));
}

export const useCashflowStore = create<CashflowState>((set, get) => ({
  ready: false,
  initError: null,
  tab: 'home',
  quickAddOpen: false,
  categories: [],
  transactions: [],
  todayISO: toISODate(new Date()),
  todaySummary: { expense: 0, income: 0, count: 0 },
  monthSummary: { expense: 0, income: 0, count: 0 },
  prevMonthExpense: 0,
  last7Days: [],
  monthCategoryTotals: [],
  budget: null,
  categoryBudgets: [],
  recurring: [],
  editingTx: null,
  lastBackupAt: null,
  autoBackup: null,
  revision: 0,
  toast: null,

  init: async () => {
    try {
      await initDatabase();
      void requestPersistentStorage();
      seedDefaultCategories();
      seedDemoDataIfNeeded();
      get().materializeRecurring();
      await persist();
      const backup = await getAutoBackup();
      set({ autoBackup: backup ? { at: backup.at, reason: backup.reason } : null });
      await get().refresh();
      set({ ready: true });
    } catch (err) {
      console.error(err);
      set({ initError: err instanceof Error ? err.message : String(err), ready: true });
    }
  },

  /** Buat transaksi dari item berulang yang sudah jatuh tempo bulan ini (idempoten) */
  materializeRecurring: () => {
    const now = new Date();
    const today = toISODate(now);
    const due = dueRecurringInMonth(listRecurring(), today, hasRecurringOccurrence);
    for (const { item, date } of due) {
      insertRecurringOccurrence({
        id: uid(),
        recurringId: item.id,
        amount: Math.round(item.amount),
        type: item.type,
        categoryId: item.categoryId,
        description: item.description,
        date,
        createdAt: now.toISOString(),
      });
    }
    return due.length;
  },

  refresh: async () => {
    const now = new Date();
    const today = toISODate(now);
    const mStart = startOfMonth(now);
    const mEnd = endOfMonth(now);
    const prev = addMonths(now, -1);

    // Carry-over anggaran: bila bulan ini belum diatur, salin dari bulan sebelumnya
    let budget = getBudget(monthKey(now));
    const carried = resolveCarryOverBudget(now, getBudget);
    if (!budget && carried) {
      setBudget(carried.monthYear, carried.amountLimit);
      budget = carried;
      if (budgetCarryNotifiedMonth !== carried.monthYear) {
        budgetCarryNotifiedMonth = carried.monthYear;
        get().showToast(
          `Anggaran bulan ini disalin dari bulan lalu (${formatRupiah(carried.amountLimit)})`,
          'info',
        );
      }
    }

    // Carry-over anggaran per kategori
    let categoryBudgets = getCategoryBudgets(monthKey(now));
    const carriedCatBudgets = resolveCarryOverCategoryBudgets(now, getCategoryBudgets);
    if (categoryBudgets.length === 0 && carriedCatBudgets.length > 0) {
      for (const cb of carriedCatBudgets) repoSetCategoryBudget(cb.monthYear, cb.categoryId, cb.amountLimit);
      categoryBudgets = getCategoryBudgets(monthKey(now));
    }

    const todaySummary = getSummary(today, today);
    const monthSummary = getSummary(toISODate(mStart), toISODate(mEnd));
    const prevMonthExpense = getSummary(toISODate(startOfMonth(prev)), toISODate(endOfMonth(prev))).expense;
    const last7Days = getDailySeries(toISODate(addDays(now, -6)), today).map((d) => ({
      ...d,
      label: dayShortLabel(d.date),
    }));
    const monthCategoryTotals = getCategoryTotals(toISODate(mStart), toISODate(mEnd), 'expense');

    set({
      categories: listCategories(),
      transactions: listTransactions(),
      todayISO: today,
      todaySummary,
      monthSummary,
      prevMonthExpense,
      last7Days,
      monthCategoryTotals,
      budget,
      categoryBudgets,
      recurring: listRecurring(),
      lastBackupAt: getMeta('lastBackupAt'),
    });
  },

  setTab: (tab) => set({ tab }),
  openQuickAdd: () => set({ quickAddOpen: true }),
  closeQuickAdd: () => set({ quickAddOpen: false }),

  addTransaction: async (input) => {
    const created: Transaction = {
      id: uid(),
      amount: Math.round(input.amount),
      type: input.type,
      categoryId: input.categoryId,
      categoryName: '',
      categoryIcon: 'circle',
      categoryColor: '#98989D',
      description: input.description.trim(),
      rawInput: input.rawInput ?? null,
      date: input.date,
      createdAt: new Date().toISOString(),
    };
    insertTransaction({
      id: created.id,
      amount: created.amount,
      type: created.type,
      categoryId: input.categoryId,
      description: created.description,
      rawInput: created.rawInput,
      date: created.date,
      createdAt: created.createdAt,
    });
    await persist();
    await get().refresh();
    set((s) => ({ revision: s.revision + 1 }));
    get().showToast(
      `${created.type === 'income' ? 'Pemasukan' : 'Pengeluaran'} ${formatRupiah(created.amount)} tersimpan`,
      'success',
      {
        label: 'Urungkan',
        run: () => void get().removeTransaction(created.id, true),
      },
    );
    return created;
  },

  removeTransaction: async (id, quiet = false) => {
    repoDeleteTransaction(id);
    await persist();
    await get().refresh();
    set((s) => ({ revision: s.revision + 1 }));
    if (!quiet) get().showToast('Transaksi dihapus', 'info');
  },

  updateTransaction: async (input) => {
    repoUpdateTransaction(input);
    await persist();
    await get().refresh();
    set((s) => ({ revision: s.revision + 1, editingTx: null }));
    get().showToast('Transaksi diperbarui', 'success');
  },

  openEdit: (tx) => set({ editingTx: tx, quickAddOpen: false }),
  closeEdit: () => set({ editingTx: null }),

  addCategory: async ({ name, icon, color, type }) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const exists = get().categories.some((c) => c.name.toLowerCase() === trimmed.toLowerCase() && c.type === type);
    if (exists) {
      get().showToast(`Kategori "${trimmed}" sudah ada`, 'error');
      return;
    }
    insertCategory({ id: uid('cat'), name: trimmed, icon, color, type, isDefault: false });
    await persist();
    await get().refresh();
    set((s) => ({ revision: s.revision + 1 }));
    get().showToast(`Kategori "${trimmed}" ditambahkan`, 'success');
  },

  removeCategory: async (id) => {
    const cat = get().categories.find((c) => c.id === id);
    if (!cat) return;
    if (cat.isDefault) {
      get().showToast('Kategori bawaan tidak bisa dihapus', 'error');
      return;
    }
    repoDeleteCategory(id);
    await persist();
    await get().refresh();
    set((s) => ({ revision: s.revision + 1 }));
    get().showToast(`Kategori "${cat.name}" dihapus`, 'info');
  },

  setMonthlyBudget: async (amount) => {
    const mKey = monthKey(new Date());
    setBudget(mKey, Math.max(0, Math.round(amount)));
    await persist();
    await get().refresh();
    set((s) => ({ revision: s.revision + 1 }));
    get().showToast(amount > 0 ? 'Anggaran bulan ini disimpan' : 'Anggaran dihapus', 'success');
  },

  setCategoryBudgetAmount: async (categoryId, amount) => {
    const mKey = monthKey(new Date());
    repoSetCategoryBudget(mKey, categoryId, Math.max(0, Math.round(amount)));
    await persist();
    await get().refresh();
    set((s) => ({ revision: s.revision + 1 }));
  },

  addRecurring: async (input) => {
    const item: Recurring = {
      id: uid('rec'),
      description: input.description.trim(),
      amount: Math.round(input.amount),
      type: input.type,
      categoryId: input.categoryId,
      dayOfMonth: clampDayOfMonth(input.dayOfMonth),
      isActive: true,
    };
    if (!item.description || item.amount <= 0) {
      get().showToast('Isi keterangan dan nominal transaksi berulang', 'error');
      return;
    }
    insertRecurring(item);
    const added = get().materializeRecurring();
    await persist();
    await get().refresh();
    set((s) => ({ revision: s.revision + 1 }));
    get().showToast(
      added > 0 ? `Transaksi berulang ditambahkan (${added} transaksi bulan ini dibuat)` : 'Transaksi berulang ditambahkan',
      'success',
    );
  },

  updateRecurringItem: async (input) => {
    const existing = get().recurring.find((r) => r.id === input.id);
    if (!existing) return;
    if (!input.description.trim() || input.amount <= 0) {
      get().showToast('Isi keterangan dan nominal transaksi berulang', 'error');
      return;
    }
    updateRecurring({
      id: input.id,
      description: input.description.trim(),
      amount: Math.round(input.amount),
      type: input.type,
      categoryId: input.categoryId,
      dayOfMonth: clampDayOfMonth(input.dayOfMonth),
    });
    const added = get().materializeRecurring();
    await persist();
    await get().refresh();
    set((s) => ({ revision: s.revision + 1 }));
    get().showToast(
      added > 0
        ? `Transaksi berulang diperbarui (${added} transaksi jatuh tempo bulan ini dibuat)`
        : 'Transaksi berulang diperbarui',
      'success',
    );
  },

  toggleRecurring: async (id, isActive) => {
    updateRecurringActive(id, isActive);
    await persist();
    await get().refresh();
    set((s) => ({ revision: s.revision + 1 }));
    get().showToast(isActive ? 'Transaksi berulang diaktifkan' : 'Transaksi berulang dijeda', 'info');
  },

  removeRecurring: async (id) => {
    deleteRecurring(id);
    await persist();
    await get().refresh();
    set((s) => ({ revision: s.revision + 1 }));
    get().showToast('Transaksi berulang dihapus', 'info');
  },

  clearAllTransactions: async () => {
    // Cadangkan dulu seperti impor — aksi ini destruktif
    try {
      await saveAutoBackup(exportDatabaseBytes(), 'sebelum hapus semua transaksi');
      set({ autoBackup: { at: new Date().toISOString(), reason: 'sebelum hapus semua transaksi' } });
    } catch (err) {
      console.warn('Gagal membuat cadangan sebelum hapus semua:', err);
    }
    clearTransactions();
    setMeta('seeded', '1');
    await persist();
    await get().refresh();
    set((s) => ({ revision: s.revision + 1 }));
    get().showToast('Semua transaksi dihapus — cadangan otomatis dibuat, bisa dipulihkan di Pengaturan', 'info');
  },

  loadDemo: async () => {
    loadDemoData();
    await persist();
    await get().refresh();
    set((s) => ({ revision: s.revision + 1 }));
    get().showToast('Data contoh dimuat', 'success');
  },

  exportDb: () => {
    try {
      const bytes = exportDatabaseBytes();
      const at = new Date().toISOString();
      setMeta('lastBackupAt', at);
      void persist();
      set({ lastBackupAt: at });
      return bytes;
    } catch (err) {
      console.error(err);
      get().showToast('Gagal mengekspor database', 'error');
      return null;
    }
  },

  importDb: async (bytes) => {
    try {
      // Cadankan database saat ini dulu supaya impor bisa dibatalkan
      await saveAutoBackup(exportDatabaseBytes(), 'sebelum impor database');
      await replaceDatabaseWithBytes(bytes);
      if (getMeta('seeded') === null) setMeta('seeded', '1');
      const backup = await getAutoBackup();
      await persist();
      await get().refresh();
      set((s) => ({
        revision: s.revision + 1,
        autoBackup: backup ? { at: backup.at, reason: backup.reason } : null,
      }));
      get().showToast('Database diimpor — cadangan otomatis data lama sudah dibuat', 'success', {
        label: 'Pulihkan',
        run: () => void get().restoreAutoBackup(),
      });
    } catch (err) {
      console.error(err);
      get().showToast('File database tidak valid', 'error');
      throw err;
    }
  },

  restoreAutoBackup: async () => {
    const backup = await getAutoBackup();
    if (!backup) {
      get().showToast('Tidak ada cadangan otomatis', 'error');
      return;
    }
    try {
      await replaceDatabaseWithBytes(backup.bytes);
      await persist();
      await get().refresh();
      set((s) => ({ revision: s.revision + 1 }));
      get().showToast('Database dipulihkan ke kondisi sebelum aksi terakhir', 'success');
    } catch (err) {
      console.error(err);
      get().showToast('Gagal memulihkan cadangan', 'error');
    }
  },

  showToast: (message, tone = 'success', action) => {
    if (toastTimer) clearTimeout(toastTimer);
    const toast: Toast = { id: Date.now(), message, tone, action };
    set({ toast });
    // Ada aksi (mis. Urungkan): beri waktu lebih lama
    toastTimer = setTimeout(() => set({ toast: null }), action ? 6000 : 2800);
  },

  dismissToast: () => {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toast: null });
  },
}));
