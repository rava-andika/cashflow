import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useCashflowStore } from '../../store/useCashflowStore';
import type { Transaction } from '../../types';
import { TransactionRow } from '../transaction/TransactionRow';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { formatRupiah } from '../../utils/format';

/** Riwayat lengkap: pencarian teks + filter tanggal dan kategori */
export function HistorySection() {
  const transactions = useCashflowStore((s) => s.transactions);
  const categories = useCashflowStore((s) => s.categories);
  const removeTransaction = useCashflowStore((s) => s.removeTransaction);
  const openEdit = useCashflowStore((s) => s.openEdit);

  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [pendingDelete, setPendingDelete] = useState<Transaction | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (q) {
        const haystack = `${tx.description} ${tx.categoryName}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (categoryId && tx.categoryId !== categoryId) return false;
      if (fromDate && tx.date < fromDate) return false;
      if (toDate && tx.date > toDate) return false;
      return true;
    });
  }, [transactions, query, categoryId, fromDate, toDate]);

  const hasFilter = query.trim() !== '' || categoryId !== '' || fromDate !== '' || toDate !== '';
  const total = filtered.reduce(
    (acc, tx) => acc + (tx.type === 'expense' ? -tx.amount : tx.amount),
    0,
  );

  return (
    <section className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold tracking-tight">Riwayat Transaksi</h3>
        <p className="text-xs text-muted">
          {filtered.length} transaksi ·{' '}
          <span className={`font-mono ${total >= 0 ? 'text-success' : 'text-danger'}`}>
            {total >= 0 ? '+' : '−'} {formatRupiah(Math.abs(total))}
          </span>
        </p>
      </div>

      {/* Filter */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="flex min-w-[180px] flex-1 items-center gap-2 rounded-xl border border-line bg-bg px-3.5 py-2.5 focus-within:border-accent/60">
          <Search size={15} className="shrink-0 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari keterangan atau kategori…"
            aria-label="Cari transaksi"
            className="w-full bg-transparent text-sm text-white outline-none placeholder:text-muted/50"
          />
        </div>
        <select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          aria-label="Filter kategori"
          className="rounded-xl border border-line bg-bg px-3 py-2.5 text-sm text-white outline-none"
        >
          <option value="">Semua kategori</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          aria-label="Dari tanggal"
          className="rounded-xl border border-line bg-bg px-3 py-2.5 font-mono text-xs text-white outline-none"
        />
        <input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          aria-label="Sampai tanggal"
          className="rounded-xl border border-line bg-bg px-3 py-2.5 font-mono text-xs text-white outline-none"
        />
        {hasFilter && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategoryId('');
              setFromDate('');
              setToDate('');
            }}
            className="rounded-xl border border-accent/40 bg-accent/10 px-3 py-2.5 text-xs font-medium text-accent transition hover:bg-accent/20"
          >
            Reset
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <p className="mt-6 text-sm text-muted">
          {hasFilter ? 'Tidak ada transaksi yang cocok dengan filter.' : 'Belum ada transaksi.'}
        </p>
      ) : (
        <div className="mt-3 max-h-[520px] overflow-y-auto pr-1">
          {filtered.map((tx) => (
            <TransactionRow key={tx.id} tx={tx} onDelete={() => setPendingDelete(tx)} onEdit={openEdit} />
          ))}
        </div>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Hapus transaksi ini?"
        description={
          pendingDelete
            ? `${pendingDelete.description.trim() || pendingDelete.categoryName} sebesar ${formatRupiah(
                pendingDelete.amount,
              )} akan dihapus permanen.`
            : undefined
        }
        confirmLabel="Hapus"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) void removeTransaction(pendingDelete.id);
          setPendingDelete(null);
        }}
      />
    </section>
  );
}
