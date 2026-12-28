import { useMemo, useRef, useState } from 'react';
import {
  CalendarClock,
  Database,
  Download,
  Info,
  Pencil,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { useCashflowStore } from '../../store/useCashflowStore';
import type { Category, Recurring, TxType } from '../../types';
import { CategoryIcon, COLOR_OPTIONS, ICON_OPTIONS } from '../../utils/icons';
import { formatRupiah } from '../../utils/format';
import { toISODate } from '../../utils/date';
import { ConfirmDialog } from '../common/ConfirmDialog';

/** Uint8Array → base64 tanpa bergantung pada Buffer (aman di WebView) */
function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function formatBackupTime(iso: string | null): string {
  if (!iso) return 'Belum pernah';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Belum pernah';
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(d);
}

export function SettingsPage() {
  const categories = useCashflowStore((s) => s.categories);
  const transactions = useCashflowStore((s) => s.transactions);
  const transactionCount = transactions.length;
  const lastBackupAt = useCashflowStore((s) => s.lastBackupAt);
  const autoBackup = useCashflowStore((s) => s.autoBackup);
  const addCategory = useCashflowStore((s) => s.addCategory);
  const removeCategory = useCashflowStore((s) => s.removeCategory);
  const exportDb = useCashflowStore((s) => s.exportDb);
  const importDb = useCashflowStore((s) => s.importDb);
  const restoreAutoBackup = useCashflowStore((s) => s.restoreAutoBackup);
  const clearAllTransactions = useCashflowStore((s) => s.clearAllTransactions);
  const loadDemo = useCashflowStore((s) => s.loadDemo);

  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState<TxType>('expense');
  const [icon, setIcon] = useState<string>(ICON_OPTIONS[0]);
  const [color, setColor] = useState<string>(COLOR_OPTIONS[0]);

  const [confirm, setConfirm] = useState<'clear' | 'demo' | null>(null);
  const [pendingImport, setPendingImport] = useState<Uint8Array | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const grouped = useMemo(() => {
    const expense = categories.filter((c) => c.type === 'expense');
    const income = categories.filter((c) => c.type === 'income');
    return { expense, income };
  }, [categories]);

  async function submitCategory() {
    if (!name.trim()) return;
    await addCategory({ name: name.trim(), icon, color, type });
    setName('');
    setShowForm(false);
  }

  async function handleExport() {
    const bytes = exportDb();
    if (!bytes) return;
    const fileName = `cashflow-backup-${toISODate(new Date())}.sqlite`;
    if (Capacitor.isNativePlatform()) {
      // Di Android WebView, unduhan <a download> tidak selalu berfungsi.
      // Tulis ke file app-level lalu tampilkan share sheet agar bisa disimpan
      // ke folder pilihan pengguna atau dikirim ke aplikasi lain.
      try {
        // Tanpa `encoding`, plugin menulis data sebagai base64 → byte persis.
        const result = await Filesystem.writeFile({
          path: fileName,
          data: bytesToBase64(bytes),
          directory: Directory.Cache,
        });
        await Share.share({
          title: 'Cadangan Cashflow',
          text: 'Cadangan database Cashflow (.sqlite)',
          url: result.uri,
          dialogTitle: 'Simpan cadangan',
        });
        return;
      } catch (err) {
        // Dibatalkan pengguna atau gagal — fallback ke unduhan browser
        if (!(err instanceof Error && err.message.includes('cancel'))) console.warn(err);
      }
    }
    const blob = new Blob([bytes as BlobPart], { type: 'application/x-sqlite3' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void file.arrayBuffer().then((buf) => {
      setPendingImport(new Uint8Array(buf));
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-accent/25 bg-accent/10 text-accent">
          <Info size={20} />
        </div>
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Pengaturan</h2>
          <p className="text-xs text-muted">Kategori, transaksi berulang, data, dan cadangan</p>
        </div>
      </div>

      {/* Kategori */}
      <section className="rounded-2xl border border-line bg-surface p-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-semibold tracking-tight">Kategori</h3>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full bg-accent/12 px-3.5 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent/20"
          >
            {showForm ? <X size={13} /> : <Plus size={13} />}
            {showForm ? 'Tutup' : 'Tambah kategori'}
          </button>
        </div>

        {showForm && (
          <div className="mt-4 rounded-xl border border-line bg-bg p-4">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void submitCategory();
              }}
              placeholder="Nama kategori, mis. Hadiah"
              className="w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-sm text-white outline-none transition focus:border-accent/60 placeholder:text-muted/60"
            />
            <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl border border-line bg-surface p-1">
              <button
                type="button"
                onClick={() => setType('expense')}
                className={`rounded-lg py-1.5 text-sm font-semibold transition ${
                  type === 'expense' ? 'bg-danger/15 text-danger' : 'text-muted hover:text-white'
                }`}
              >
                Pengeluaran
              </button>
              <button
                type="button"
                onClick={() => setType('income')}
                className={`rounded-lg py-1.5 text-sm font-semibold transition ${
                  type === 'income' ? 'bg-success/15 text-success' : 'text-muted hover:text-white'
                }`}
              >
                Pemasukan
              </button>
            </div>

            <p className="mt-3 text-[11px] font-medium uppercase tracking-widest text-muted">Ikon</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {ICON_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  aria-label={`Ikon ${opt}`}
                  onClick={() => setIcon(opt)}
                  className={`flex h-9 w-9 items-center justify-center rounded-xl border transition ${
                    icon === opt
                      ? 'border-accent bg-accent/12 text-accent'
                      : 'border-line bg-surface-2 text-muted hover:text-white'
                  }`}
                >
                  <CategoryIcon name={opt} className="h-4 w-4" />
                </button>
              ))}
            </div>

            <p className="mt-3 text-[11px] font-medium uppercase tracking-widest text-muted">Warna</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {COLOR_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  aria-label={`Warna ${opt}`}
                  onClick={() => setColor(opt)}
                  className={`h-7 w-7 rounded-full border-2 transition ${
                    color === opt ? 'scale-110 border-white' : 'border-transparent hover:scale-105'
                  }`}
                  style={{ backgroundColor: opt }}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => void submitCategory()}
              disabled={!name.trim()}
              className="mt-4 w-full rounded-xl bg-accent py-2.5 text-sm font-bold text-[#0e1a26] transition hover:brightness-110 active:scale-[0.99] disabled:opacity-40"
            >
              Tambah Kategori
            </button>
          </div>
        )}

        <div className="mt-4">
          <CategoryGroup title="Pengeluaran" items={grouped.expense} onDelete={(id) => void removeCategory(id)} />
          <CategoryGroup title="Pemasukan" items={grouped.income} onDelete={(id) => void removeCategory(id)} />
        </div>
      </section>

      {/* Transaksi berulang */}
      <RecurringSection />

      {/* Data & cadangan */}
      <section className="rounded-2xl border border-line bg-surface p-5">
        <h3 className="text-lg font-semibold tracking-tight">Data & Cadangan</h3>

        <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-line bg-bg p-3 text-xs leading-relaxed text-muted">
          <ShieldCheck size={15} className="mt-0.5 shrink-0 text-success" />
          <span>
            Data tersimpan lokal di perangkat ini. Untuk menghindari hilang saat data browser dibersihkan, rutin
            ekspor cadangan. Terakhir backup:{' '}
            <span className="font-medium text-white">{formatBackupTime(lastBackupAt)}</span>.
          </span>
        </div>

        <div className="mt-2 divide-y divide-line">
          <DataRow
            icon={<Download size={18} />}
            title="Ekspor database"
            desc="Unduh seluruh data sebagai file SQLite (.sqlite)"
            action={
              <button
                type="button"
                onClick={() => void handleExport()}
                className="rounded-xl border border-line bg-surface-2 px-4 py-2 text-xs font-medium text-white transition hover:bg-line/60"
              >
                Unduh
              </button>
            }
          />
          <DataRow
            icon={<Upload size={18} />}
            title="Impor database"
            desc="Ganti seluruh data dengan file cadangan SQLite (backup otomatis dibuat dulu)"
            action={
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".sqlite,.db,.sqlite3"
                  className="hidden"
                  onChange={handleImportFile}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-xl border border-line bg-surface-2 px-4 py-2 text-xs font-medium text-white transition hover:bg-line/60"
                >
                  Pilih file
                </button>
              </>
            }
          />
          {autoBackup && (
            <DataRow
              icon={<RotateCcw size={18} />}
              title={`Pulihkan kondisi ${autoBackup.reason}`}
              desc={`Cadangan otomatis: ${formatBackupTime(autoBackup.at)}`}
              action={
                <button
                  type="button"
                  onClick={() => void restoreAutoBackup()}
                  className="rounded-xl border border-line bg-surface-2 px-4 py-2 text-xs font-medium text-white transition hover:bg-line/60"
                >
                  Pulihkan
                </button>
              }
            />
          )}
          {/* Data contoh hanya relevan saat database masih kosong */}
          {transactionCount === 0 && (
            <DataRow
              icon={<Sparkles />}
              title="Mulai dengan data contoh"
              desc="Isi aplikasi dengan data contoh ±6 minggu untuk mencoba fitur"
              action={
                <button
                  type="button"
                  onClick={() => setConfirm('demo')}
                  className="rounded-xl border border-line bg-surface-2 px-4 py-2 text-xs font-medium text-white transition hover:bg-line/60"
                >
                  Muat
                </button>
              }
            />
          )}
          <DataRow
            icon={<Trash2 size={18} />}
            title="Hapus semua transaksi"
            desc="Semua catatan transaksi dihapus (kategori & anggaran tetap). Cadangan otomatis dibuat dulu sehingga masih bisa dipulihkan."
            action={
              <button
                type="button"
                onClick={() => setConfirm('clear')}
                className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-2 text-xs font-medium text-danger transition hover:bg-danger/20"
              >
                Hapus
              </button>
            }
          />
        </div>
      </section>

      {/* Tentang */}
      <section className="rounded-2xl border border-line bg-surface p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-accent/25 bg-accent/10 text-accent">
            <Database size={22} />
          </div>
          <div>
            <p className="font-semibold text-white">Cashflow v0.2.0</p>
            <p className="text-xs text-muted">Expense tracker dengan database SQLite lokal</p>
          </div>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted">
          Seluruh data tersimpan lokal di perangkat ini (SQLite WebAssembly + IndexedDB) dan tidak dikirim ke server
          mana pun. Aplikasi ini siap dikemas ke Android menggunakan Capacitor tanpa mengubah kode.
        </p>
      </section>

      {/* Dialog konfirmasi */}
      <ConfirmDialog
        open={confirm === 'clear'}
        title="Hapus semua transaksi?"
        description="Semua catatan pengeluaran dan pemasukan akan dihapus permanen. Kategori dan anggaran tetap ada."
        confirmLabel="Hapus semua"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          void clearAllTransactions();
          setConfirm(null);
        }}
      />
      <ConfirmDialog
        open={confirm === 'demo'}
        title="Muat data contoh?"
        description="Aplikasi akan diisi dengan data contoh sekitar 6 minggu terakhir agar kamu bisa mencoba fiturnya."
        confirmLabel="Muat data contoh"
        tone="accent"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          void loadDemo();
          setConfirm(null);
        }}
      />
      <ConfirmDialog
        open={pendingImport !== null}
        title="Impor database ini?"
        description="Seluruh data saat ini akan DIGANTI oleh isi file cadangan yang kamu pilih. Cadangan otomatis dibuat sebelum impor sehingga masih bisa dipulihkan."
        confirmLabel="Impor"
        onCancel={() => setPendingImport(null)}
        onConfirm={() => {
          if (pendingImport) void importDb(pendingImport);
          setPendingImport(null);
        }}
      />
    </div>
  );
}

/** Ikon kecil di tombol "data contoh" */
function Sparkles() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9.937 15.5 5 20l-1-1 4.5-4.937M9.937 15.5 4 10l6-6 4 4-4.063 7.5Z" />
      <path d="M20 20l-2.5-2.5M20 20l-2.5 2.5" />
      <path d="M15 4l1 3 3 1-3 1-1 3-1-3-3-1 3-1 1-3Z" />
    </svg>
  );
}

/* --------------------------- Transaksi berulang --------------------------- */

function RecurringSection() {
  const recurring = useCashflowStore((s) => s.recurring);
  const categories = useCashflowStore((s) => s.categories);
  const addRecurring = useCashflowStore((s) => s.addRecurring);
  const updateRecurringItem = useCashflowStore((s) => s.updateRecurringItem);
  const toggleRecurring = useCashflowStore((s) => s.toggleRecurring);
  const removeRecurring = useCashflowStore((s) => s.removeRecurring);

  /** ID item yang sedang diedit (null = form untuk tambah baru) */
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [description, setDescription] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [type, setType] = useState<TxType>('expense');
  const [categoryId, setCategoryId] = useState('');
  const [dayStr, setDayStr] = useState('1');
  /** true = dicatat tiap akhir bulan (day_of_month = 0) */
  const [endOfMonth, setEndOfMonth] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  const visibleCategories = categories.filter((c) => c.type === type);
  const amountValue = Number(amountStr.replace(/\D/g, '')) || 0;
  const dayValue = endOfMonth ? 0 : Math.min(28, Math.max(1, Number(dayStr.replace(/\D/g, '')) || 1));

  function catName(id: string | null): string {
    return categories.find((c) => c.id === id)?.name ?? 'Tanpa kategori';
  }

  /** Buka form terisi untuk mengedit item yang sudah ada */
  function startEdit(item: Recurring) {
    setEditingId(item.id);
    setDescription(item.description);
    setAmountStr(String(item.amount));
    setType(item.type);
    setCategoryId(item.categoryId ?? '');
    setEndOfMonth(item.dayOfMonth === 0);
    setDayStr(item.dayOfMonth === 0 ? '1' : String(item.dayOfMonth));
    setShowForm(true);
  }

  function resetForm() {
    setEditingId(null);
    setDescription('');
    setAmountStr('');
    setCategoryId('');
    setDayStr('1');
    setEndOfMonth(false);
    setShowForm(false);
  }

  async function submit() {
    if (!description.trim() || amountValue <= 0) return;
    const input = {
      description: description.trim(),
      amount: amountValue,
      type,
      categoryId: categoryId || null,
      dayOfMonth: dayValue,
    };
    if (editingId) {
      await updateRecurringItem({ ...input, id: editingId });
    } else {
      await addRecurring(input);
    }
    resetForm();
  }

  return (
    <section className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold tracking-tight">Transaksi Berulang</h3>
          <p className="mt-0.5 text-xs text-muted">Kos, listrik, langganan, gaji — otomatis dicatat tiap bulan</p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (showForm) resetForm();
            else {
              setEditingId(null);
              setShowForm(true);
            }
          }}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-accent/12 px-3.5 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent/20"
        >
          {showForm ? <X size={13} /> : <Plus size={13} />}
          {showForm ? 'Tutup' : 'Tambah'}
        </button>
      </div>

      {showForm && (
        <div className="mt-4 rounded-xl border border-line bg-bg p-4">
          {editingId && (
            <p className="mb-2 text-[11px] font-medium uppercase tracking-widest text-accent">Edit transaksi berulang</p>
          )}
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Keterangan, mis. Kos bulanan"
            aria-label="Keterangan transaksi berulang"
            className="w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-sm text-white outline-none transition focus:border-accent/60 placeholder:text-muted/60"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <div className="flex min-w-[140px] flex-1 items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 focus-within:border-accent/60">
              <span className="font-mono text-sm font-semibold text-muted">Rp</span>
              <input
                value={amountStr ? new Intl.NumberFormat('id-ID').format(amountValue) : ''}
                onChange={(e) => setAmountStr(e.target.value.replace(/\D/g, '').slice(0, 12))}
                inputMode="numeric"
                placeholder="800000"
                aria-label="Nominal transaksi berulang"
                className="w-full min-w-0 bg-transparent font-mono text-sm text-white outline-none placeholder:text-muted/50"
              />
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2.5">
              <CalendarClock size={15} className="text-muted" />
              {endOfMonth ? (
                <span className="text-xs font-medium text-white">tiap akhir bulan</span>
              ) : (
                <>
                  <span className="text-xs text-muted">tiap tanggal</span>
                  <input
                    value={dayStr}
                    onChange={(e) => setDayStr(e.target.value.replace(/\D/g, '').slice(0, 2))}
                    onBlur={() => setDayStr(String(dayValue || 1))}
                    inputMode="numeric"
                    aria-label="Tanggal tiap bulan"
                    className="w-9 bg-transparent text-center font-mono text-sm text-white outline-none"
                  />
                </>
              )}
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <button
              type="button"
              role="switch"
              aria-checked={endOfMonth}
              onClick={() => setEndOfMonth((v) => !v)}
              className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                endOfMonth ? 'bg-accent/15 text-accent' : 'bg-surface-2 text-muted hover:text-white'
              }`}
            >
              <span
                className={`relative h-3.5 w-6 rounded-full transition ${endOfMonth ? 'bg-accent' : 'bg-line'}`}
              >
                <span
                  className={`absolute top-0.5 h-2.5 w-2.5 rounded-full bg-white transition-all ${
                    endOfMonth ? 'left-3' : 'left-0.5'
                  }`}
                />
              </span>
              Akhir bulan (tanggal 29–31 / akhir Feb)
            </button>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
            Tanggal 1–28 dicatat pada tanggal itu. Untuk gaji akhir bulan atau tagihan tanggal 29–31, aktifkan opsi
            akhir bulan.
          </p>

          <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl border border-line bg-surface p-1">
            <button
              type="button"
              onClick={() => {
                setType('expense');
                setCategoryId('');
              }}
              className={`rounded-lg py-1.5 text-sm font-semibold transition ${
                type === 'expense' ? 'bg-danger/15 text-danger' : 'text-muted hover:text-white'
              }`}
            >
              Pengeluaran
            </button>
            <button
              type="button"
              onClick={() => {
                setType('income');
                setCategoryId('');
              }}
              className={`rounded-lg py-1.5 text-sm font-semibold transition ${
                type === 'income' ? 'bg-success/15 text-success' : 'text-muted hover:text-white'
              }`}
            >
              Pemasukan
            </button>
          </div>

          <p className="mt-3 text-[11px] font-medium uppercase tracking-widest text-muted">Kategori</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {visibleCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryId(cat.id)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-medium transition active:scale-95 ${
                  categoryId === cat.id
                    ? 'border-transparent text-black'
                    : 'border-line bg-surface-2/60 text-muted hover:text-white'
                }`}
                style={categoryId === cat.id ? { backgroundColor: cat.color } : undefined}
              >
                <CategoryIcon name={cat.icon} className="h-3.5 w-3.5" />
                {cat.name}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void submit()}
            disabled={!description.trim() || amountValue <= 0}
            className="mt-4 w-full rounded-xl bg-accent py-2.5 text-sm font-bold text-[#0e1a26] transition hover:brightness-110 active:scale-[0.99] disabled:opacity-40"
          >
            {editingId ? 'Simpan Perubahan' : 'Tambah Transaksi Berulang'}
          </button>
        </div>
      )}

      {recurring.length === 0 ? (
        <p className="mt-4 text-sm text-muted">
          Belum ada transaksi berulang. Tambahkan untuk tagihan rutin seperti kos atau gaji.
        </p>
      ) : (
        <ul className="mt-4">
          {recurring.map((r) => (
            <li
              key={r.id}
              className="group flex items-center gap-3 border-b border-line/70 py-2.5 last:border-b-0"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-2 text-muted">
                <CalendarClock size={16} />
              </div>
              <div className="min-w-0 flex-1">
                <p className={`truncate text-sm font-medium ${r.isActive ? 'text-white' : 'text-muted line-through'}`}>
                  {r.description}
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {catName(r.categoryId)} · {r.dayOfMonth === 0 ? 'tiap akhir bulan' : `tiap tanggal ${r.dayOfMonth}`}
                </p>
              </div>
              <p
                className={`shrink-0 font-mono text-sm font-semibold tabular-nums ${
                  r.type === 'income' ? 'text-success' : 'text-white'
                }`}
              >
                {r.type === 'income' ? '+' : '−'} {formatRupiah(r.amount)}
              </p>
              <button
                type="button"
                onClick={() => startEdit(r)}
                aria-label={`Edit ${r.description}`}
                className="shrink-0 rounded-lg p-1.5 text-muted transition hover:bg-accent/10 hover:text-accent"
              >
                <Pencil size={15} />
              </button>
              <button
                type="button"
                onClick={() => void toggleRecurring(r.id, !r.isActive)}
                aria-label={r.isActive ? `Jeda ${r.description}` : `Aktifkan ${r.description}`}
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                  r.isActive
                    ? 'bg-success/12 text-success hover:bg-success/20'
                    : 'bg-surface-2 text-muted hover:text-white'
                }`}
              >
                {r.isActive ? 'Aktif' : 'Jeda'}
              </button>
              <button
                type="button"
                onClick={() => setPendingDelete(r.id)}
                aria-label={`Hapus ${r.description}`}
                className="shrink-0 rounded-lg p-1.5 text-muted opacity-60 transition hover:bg-danger/10 hover:text-danger sm:opacity-0 sm:group-hover:opacity-100"
              >
                <Trash2 size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Hapus transaksi berulang ini?"
        description="Transaksi bulan ini yang sudah tercatat tidak ikut terhapus, tapi bulan-bulan berikutnya tidak dibuat lagi."
        confirmLabel="Hapus"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) void removeRecurring(pendingDelete);
          setPendingDelete(null);
        }}
      />
    </section>
  );
}

/* --------------------------------- Umum ---------------------------------- */

function CategoryGroup({
  title,
  items,
  onDelete,
}: {
  title: string;
  items: Category[];
  onDelete: (id: string) => void;
}) {
  if (items.length === 0) return null;
  return (
    <div className="mb-2 last:mb-0">
      <p className="px-1 text-[11px] font-medium uppercase tracking-widest text-muted">{title}</p>
      <ul className="mt-1">
        {items.map((c) => (
          <li
            key={c.id}
            className="group flex items-center gap-3 border-b border-line/70 px-1 py-2.5 last:border-b-0 hover:bg-surface-2/60"
          >
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              style={{ backgroundColor: `${c.color}1f`, color: c.color }}
            >
              <CategoryIcon name={c.icon} className="h-[18px] w-[18px]" />
            </span>
            <p className="min-w-0 flex-1 truncate text-sm font-medium text-white">{c.name}</p>
            {!c.isDefault && (
              <button
                type="button"
                aria-label={`Hapus kategori ${c.name}`}
                onClick={() => onDelete(c.id)}
                className="rounded-lg p-1.5 text-muted opacity-60 transition hover:bg-danger/10 hover:text-danger sm:opacity-0 sm:group-hover:opacity-100"
              >
                <Trash2 size={15} />
              </button>
            )}
            {c.isDefault && <span className="text-[10px] uppercase tracking-wide text-muted/60">bawaan</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function DataRow({
  icon,
  title,
  desc,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  action: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 py-3.5 first:pt-1">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-2 text-muted">
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-white">{title}</p>
        <p className="mt-0.5 text-xs text-muted">{desc}</p>
      </div>
      <div className="shrink-0">{action}</div>
    </div>
  );
}
