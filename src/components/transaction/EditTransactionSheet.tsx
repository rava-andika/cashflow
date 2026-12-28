import { useEffect, useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, CalendarDays, X } from 'lucide-react';
import { useCashflowStore } from '../../store/useCashflowStore';
import type { TxType } from '../../types';
import { CategoryIcon } from '../../utils/icons';
import { formatNumber, formatRupiah } from '../../utils/format';

/** Bottom sheet untuk mengubah transaksi yang sudah tersimpan */
export function EditTransactionSheet() {
  const tx = useCashflowStore((s) => s.editingTx);
  const closeEdit = useCashflowStore((s) => s.closeEdit);
  const categories = useCashflowStore((s) => s.categories);
  const updateTransaction = useCashflowStore((s) => s.updateTransaction);
  const todayISO = useCashflowStore((s) => s.todayISO);

  const [amount, setAmount] = useState('');
  const [type, setType] = useState<TxType>('expense');
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Isi form setiap kali transaksi lain dibuka
  useEffect(() => {
    if (!tx) return;
    setAmount(String(tx.amount));
    setType(tx.type);
    setCategoryId(tx.categoryId ?? '');
    setDescription(tx.description);
    setDate(tx.date);
    setSaving(false);
    setError(null);
  }, [tx]);

  // Escape untuk menutup + kunci scroll body
  useEffect(() => {
    if (!tx) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeEdit();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [tx, closeEdit]);

  const visibleCategories = useMemo(() => categories.filter((c) => c.type === type), [categories, type]);
  const amountValue = Number(amount.replace(/\D/g, '')) || 0;

  async function save() {
    if (!tx) return;
    if (amountValue <= 0) {
      setError('Nominal harus lebih dari 0.');
      return;
    }
    if (!categoryId) {
      setError('Pilih kategori.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateTransaction({
        id: tx.id,
        amount: amountValue,
        type,
        categoryId,
        description: description.trim(),
        date,
      });
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(12);
    } catch (err) {
      console.error(err);
      setError('Gagal menyimpan perubahan.');
      setSaving(false);
    }
  }

  if (!tx) return null;
  const label = tx.description.trim() || tx.categoryName;

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Ubah transaksi">
      <button
        type="button"
        aria-label="Tutup"
        onClick={closeEdit}
        className="absolute inset-0 h-full w-full cursor-default bg-black/70 backdrop-blur-sm animate-fade-in"
      />

      <div className="pointer-events-none absolute inset-0 flex items-end justify-center sm:items-center">
        <div className="pointer-events-auto flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[24px] border border-line bg-surface shadow-[0_-20px_80px_rgba(0,0,0,0.6)] animate-sheet-in sm:rounded-3xl">
          <div className="flex items-center justify-between px-5 pt-4">
            <div className="flex h-5 w-10 items-center justify-center sm:hidden">
              <span className="h-1 w-10 rounded-full bg-line" />
            </div>
            <h2 className="hidden text-xl font-semibold tracking-tight sm:block">Ubah Transaksi</h2>
            <button
              type="button"
              onClick={closeEdit}
              aria-label="Tutup"
              className="rounded-full border border-line bg-surface-2 p-2 text-muted transition hover:text-white"
            >
              <X size={16} />
            </button>
          </div>

          <div className="overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
            <h2 className="text-lg font-semibold tracking-tight sm:hidden">Ubah Transaksi</h2>
            <p className="mt-1 text-xs text-muted">
              Mengubah “{label}” {formatRupiah(tx.amount)}
            </p>

            {/* Nominal */}
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-line bg-bg px-4 py-3.5 focus-within:border-accent/60">
              <span className="font-mono text-sm font-semibold text-muted">Rp</span>
              <input
                value={amount ? formatNumber(amountValue) : ''}
                onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 12))}
                inputMode="numeric"
                placeholder="25000"
                aria-label="Nominal transaksi"
                className="w-full bg-transparent font-mono text-[17px] font-semibold text-white outline-none placeholder:text-muted/50"
              />
            </div>

            {/* Tipe */}
            <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl border border-line bg-bg p-1">
              <button
                type="button"
                onClick={() => {
                  setType('expense');
                  setCategoryId('');
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition ${
                  type === 'expense' ? 'bg-danger/15 text-danger' : 'text-muted hover:text-white'
                }`}
              >
                <ArrowDownRight size={15} />
                Pengeluaran
              </button>
              <button
                type="button"
                onClick={() => {
                  setType('income');
                  setCategoryId('');
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition ${
                  type === 'income' ? 'bg-success/15 text-success' : 'text-muted hover:text-white'
                }`}
              >
                <ArrowUpRight size={15} />
                Pemasukan
              </button>
            </div>

            {/* Deskripsi */}
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Keterangan (opsional)"
              aria-label="Keterangan transaksi"
              className="mt-4 w-full rounded-xl border border-line bg-bg px-4 py-3 text-[15px] text-white outline-none transition focus:border-accent/60 placeholder:text-muted/50"
            />

            {/* Kategori */}
            <p className="mt-4 text-[11px] font-medium uppercase tracking-widest text-muted">Kategori</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {visibleCategories.map((cat) => {
                const active = categoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryId(cat.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-medium transition active:scale-95 ${
                      active
                        ? 'border-transparent text-black'
                        : 'border-line bg-surface-2/60 text-muted hover:border-line hover:text-white'
                    }`}
                    style={active ? { backgroundColor: cat.color } : undefined}
                  >
                    <CategoryIcon
                      name={cat.icon}
                      className="h-3.5 w-3.5"
                      style={active ? { color: '#000' } : { color: cat.color }}
                    />
                    {cat.name}
                  </button>
                );
              })}
            </div>

            {/* Tanggal */}
            <div className="mt-4 flex items-center justify-between gap-3">
              <p className="text-[11px] font-medium uppercase tracking-widest text-muted">Tanggal</p>
              <div className="flex items-center gap-2">
                {date !== todayISO && (
                  <button
                    type="button"
                    onClick={() => setDate(todayISO)}
                    className="rounded-full border border-accent/40 bg-accent/10 px-2.5 py-1 text-[11px] font-medium text-accent transition hover:bg-accent/20"
                  >
                    Hari ini
                  </button>
                )}
                <div className="flex items-center gap-2 rounded-lg border border-line bg-bg px-3 py-1.5">
                  <CalendarDays size={14} className="text-muted" />
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value || todayISO)}
                    className="bg-transparent font-mono text-xs text-white outline-none"
                    aria-label="Tanggal transaksi"
                  />
                </div>
              </div>
            </div>

            {error && <p className="mt-2 text-xs font-medium text-danger">{error}</p>}

            <button
              type="button"
              disabled={saving || amountValue <= 0 || !categoryId}
              onClick={() => void save()}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-3.5 text-[15px] font-bold text-[#0e1a26] shadow-md transition hover:brightness-105 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
            >
              {saving ? 'Menyimpan…' : 'Simpan Perubahan'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
