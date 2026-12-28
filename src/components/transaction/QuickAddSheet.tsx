import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, CalendarDays, PenLine, X } from 'lucide-react';
import { useCashflowStore } from '../../store/useCashflowStore';
import { FALLBACK_EXPENSE_ID, FALLBACK_INCOME_ID } from '../../db/seed';
import type { Category, TxType } from '../../types';
import { parseQuickInput } from '../../utils/parser';
import { CategoryIcon } from '../../utils/icons';
import { formatRupiah } from '../../utils/format';

const EXAMPLES = ['25k makan siang', '50rb bensin', '1,5jt gaji'];

export function QuickAddSheet() {
  const open = useCashflowStore((s) => s.quickAddOpen);
  const close = useCashflowStore((s) => s.closeQuickAdd);
  const categories = useCashflowStore((s) => s.categories);
  const addTransaction = useCashflowStore((s) => s.addTransaction);
  const todayISO = useCashflowStore((s) => s.todayISO);

  const [text, setText] = useState('');
  const [manualType, setManualType] = useState<TxType | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [date, setDate] = useState(todayISO);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const parsed = useMemo(() => parseQuickInput(text, categories), [text, categories]);

  // Reset form setiap kali sheet dibuka
  useEffect(() => {
    if (!open) return;
    setText('');
    setManualType(null);
    setSelectedCategoryId(null);
    setDate(todayISO);
    setError(null);
    setSaving(false);
    const t = setTimeout(() => inputRef.current?.focus(), 320);
    return () => clearTimeout(t);
  }, [open, todayISO]);

  // Escape untuk menutup + kunci scroll body
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, close]);

  const selectedCategory = categories.find((c) => c.id === selectedCategoryId) ?? null;
  const effectiveType: TxType = selectedCategory?.type ?? manualType ?? parsed.detectedType ?? 'expense';
  const autoCategory = parsed.categoryId
    ? (categories.find((c) => c.id === parsed.categoryId && c.type === effectiveType) ?? null)
    : null;
  const activeCategory = selectedCategory ?? autoCategory;
  const visibleCategories = categories.filter((c) => c.type === effectiveType);

  async function submit(chipCategory?: Category) {
    if (saving) return;
    if (!parsed.amount) {
      setError('Nominal belum terbaca. Contoh: 25000, 25k, atau 1,5jt.');
      inputRef.current?.focus();
      return;
    }
    const chosen =
      chipCategory ??
      selectedCategory ??
      autoCategory ??
      categories.find((c) => c.id === (effectiveType === 'income' ? FALLBACK_INCOME_ID : FALLBACK_EXPENSE_ID));
    if (!chosen) {
      setError('Kategori tidak ditemukan.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await addTransaction({
        amount: parsed.amount,
        type: chosen.type,
        categoryId: chosen.id,
        description: parsed.description.trim() || chosen.name,
        rawInput: text.trim(),
        // "kemarin" di teks mengganti tanggal; selain itu pakai date picker
        date: parsed.dateISO ?? date,
      });
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(12);
      close();
    } catch (err) {
      console.error(err);
      setError('Gagal menyimpan transaksi. Coba lagi.');
      setSaving(false);
    }
  }

  async function handleChip(cat: Category) {
    setError(null);
    if (parsed.amount) {
      // Nominal sudah diketik: ketuk kategori = langsung tersimpan
      await submit(cat);
      return;
    }
    setSelectedCategoryId(cat.id);
    setManualType(cat.type);
    inputRef.current?.focus();
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Catat transaksi">
      <button
        type="button"
        aria-label="Tutup"
        onClick={close}
        className="absolute inset-0 h-full w-full cursor-default bg-black/70 backdrop-blur-sm animate-fade-in"
      />

      <div className="pointer-events-none absolute inset-0 flex items-end justify-center sm:items-center">
        <div className="pointer-events-auto flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[24px] border border-line bg-surface shadow-[0_-20px_80px_rgba(0,0,0,0.6)] animate-sheet-in sm:rounded-3xl">
          {/* Header */}
          <div className="flex items-center justify-between px-5 pt-4">
            <div className="flex h-5 w-10 items-center justify-center sm:hidden">
              <span className="h-1 w-10 rounded-full bg-line" />
            </div>
            <h2 className="hidden text-xl font-semibold tracking-tight sm:block">Catat Transaksi</h2>
            <button
              type="button"
              onClick={close}
              aria-label="Tutup"
              className="rounded-full border border-line bg-surface-2 p-2 text-muted transition hover:text-white"
            >
              <X size={16} />
            </button>
          </div>

          <div className="overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
            <h2 className="text-lg font-semibold tracking-tight sm:hidden">Catat Transaksi</h2>

            {/* Tipe transaksi */}
            <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl border border-line bg-bg p-1">
              <button
                type="button"
                onClick={() => {
                  setManualType('expense');
                  setSelectedCategoryId(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition ${
                  effectiveType === 'expense'
                    ? 'bg-danger/15 text-danger'
                    : 'text-muted hover:text-white'
                }`}
              >
                <ArrowDownRight size={15} />
                Pengeluaran
              </button>
              <button
                type="button"
                onClick={() => {
                  setManualType('income');
                  setSelectedCategoryId(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition ${
                  effectiveType === 'income'
                    ? 'bg-success/15 text-success'
                    : 'text-muted hover:text-white'
                }`}
              >
                <ArrowUpRight size={15} />
                Pemasukan
              </button>
            </div>

            {/* Input format bebas */}
            <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-line bg-bg px-4 py-3.5 transition focus-within:border-accent/60 focus-within:ring-2 focus-within:ring-accent/15">
              <PenLine size={18} className="shrink-0 text-accent" />
              <input
                ref={inputRef}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setError(null);
                  if (!e.target.value.trim()) setManualType(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void submit();
                  }
                }}
                type="text"
                inputMode="text"
                autoComplete="off"
                enterKeyHint="done"
                placeholder="cth: 25k makan siang"
                aria-label="Deskripsi transaksi"
                className="w-full bg-transparent text-[17px] font-medium text-white outline-none placeholder:font-normal placeholder:text-muted/60"
              />
              {text && (
                <button
                  type="button"
                  onClick={() => setText('')}
                  aria-label="Bersihkan"
                  className="shrink-0 rounded-full p-1 text-muted transition hover:text-white"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Preview parse / contoh */}
            {text.trim() === '' ? (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
                <span>Coba:</span>
                {EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => {
                      setText(ex);
                      inputRef.current?.focus();
                    }}
                    className="rounded-full border border-line bg-surface-2/70 px-2.5 py-1 font-mono text-[11px] text-muted transition hover:border-accent/40 hover:text-accent"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            ) : (
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-line bg-surface-2/50 px-3.5 py-3 text-sm">
                <span>
                  <span className="text-[11px] uppercase tracking-wide text-muted">Nominal </span>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      parsed.amount ? 'text-accent' : 'text-danger'
                    }`}
                  >
                    {parsed.amount ? formatRupiah(parsed.amount) : '—'}
                  </span>
                </span>
                <span>
                  <span className="text-[11px] uppercase tracking-wide text-muted">Kategori </span>
                  {activeCategory ? (
                    <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: activeCategory.color }}>
                      <CategoryIcon name={activeCategory.icon} className="h-3.5 w-3.5" />
                      {activeCategory.name}
                    </span>
                  ) : (
                    <span className="text-muted">otomatis</span>
                  )}
                </span>
                {parsed.description.trim() && (
                  <span className="min-w-0 basis-full truncate text-muted">
                    <span className="text-[11px] uppercase tracking-wide text-muted">Catatan </span>
                    “{parsed.description.trim()}”
                  </span>
                )}
                {parsed.dateISO && (
                  <span className="basis-full text-xs text-accent">
                    <CalendarDays size={12} className="mr-1 inline" />
                    Dicatat untuk tanggal kemarin ({parsed.dateISO})
                  </span>
                )}
              </div>
            )}

            {error && <p className="mt-2 text-xs font-medium text-danger">{error}</p>}

            {/* Chip kategori */}
            <div className="mt-4">
              <p className="text-[11px] font-medium uppercase tracking-widest text-muted">
                {parsed.amount ? 'Ketuk kategori untuk langsung menyimpan' : 'Pilih kategori'}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {visibleCategories.map((cat) => {
                  const active = selectedCategoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => void handleChip(cat)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-medium transition active:scale-95 ${
                        active ? 'border-transparent text-black' : 'border-line bg-surface-2/60 text-muted hover:border-line hover:text-white'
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
                    max={todayISO}
                    min="2000-01-01"
                    onChange={(e) => setDate(e.target.value || todayISO)}
                    className="bg-transparent font-mono text-xs text-white outline-none"
                    aria-label="Tanggal transaksi"
                  />
                </div>
              </div>
            </div>

            {/* Tombol simpan */}
            <button
              type="button"
              disabled={saving || !parsed.amount}
              onClick={() => void submit()}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-3.5 text-[15px] font-bold text-[#0e1a26] shadow-md transition hover:brightness-105 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
            >
              {saving
                ? 'Menyimpan…'
                : parsed.amount
                  ? `Simpan ${formatRupiah(parsed.amount)}`
                  : 'Simpan Transaksi'}
            </button>
            <p className="mt-3 text-center text-[11px] leading-relaxed text-muted">
              Ketik nominal + keterangan lalu tekan Enter, atau ketuk kategori di atas untuk menyimpan sekali ketuk.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
