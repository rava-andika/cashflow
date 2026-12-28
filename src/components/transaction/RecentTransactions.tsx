import { useState } from 'react';
import { ReceiptText } from 'lucide-react';
import { useCashflowStore } from '../../store/useCashflowStore';
import type { Transaction } from '../../types';
import { TransactionRow } from './TransactionRow';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { formatRupiah } from '../../utils/format';

const RECENT_COUNT = 8;

interface RecentTransactionsProps {
  className?: string;
}

export function RecentTransactions({ className = '' }: RecentTransactionsProps) {
  const transactions = useCashflowStore((s) => s.transactions);
  const removeTransaction = useCashflowStore((s) => s.removeTransaction);
  const openEdit = useCashflowStore((s) => s.openEdit);
  const [showAll, setShowAll] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Transaction | null>(null);

  const visible = showAll ? transactions : transactions.slice(0, RECENT_COUNT);

  return (
    <section className={`rounded-2xl border border-line bg-surface p-5 ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">Transaksi Terbaru</h2>
        {transactions.length > RECENT_COUNT && (
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="rounded-full border border-line bg-surface-2 px-3 py-1 text-xs font-medium text-muted transition hover:text-white"
          >
            {showAll ? 'Ringkas' : `Lihat semua (${transactions.length})`}
          </button>
        )}
      </div>

      {visible.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-surface-2 text-muted">
            <ReceiptText size={24} />
          </div>
          <div>
            <p className="text-sm font-medium text-white">Belum ada transaksi</p>
            <p className="mt-1 text-xs text-muted">Tekan tombol + untuk mencatat pengeluaran pertamamu.</p>
          </div>
        </div>
      ) : (
        <div className={`mt-2 ${showAll ? 'max-h-[540px] overflow-y-auto pr-1' : ''}`}>
          {visible.map((tx) => (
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
