import { Pencil, Trash2 } from 'lucide-react';
import type { Transaction } from '../../types';
import { CategoryIcon } from '../../utils/icons';
import { formatDateShort } from '../../utils/date';
import { formatRupiah } from '../../utils/format';

interface TransactionRowProps {
  tx: Transaction;
  onDelete: (id: string) => void;
  onEdit: (tx: Transaction) => void;
}

export function TransactionRow({ tx, onDelete, onEdit }: TransactionRowProps) {
  const label = tx.description.trim() || tx.categoryName;
  const isIncome = tx.type === 'income';

  return (
    <div className="group flex items-center gap-3 border-b border-line/80 px-2 py-3.5 transition-colors last:border-b-0 hover:bg-surface-2">
      <div
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
        style={{ backgroundColor: `${tx.categoryColor}1f`, color: tx.categoryColor }}
      >
        <CategoryIcon name={tx.categoryIcon} className="h-[18px] w-[18px]" />
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-white">{label}</p>
        <p className="mt-0.5 truncate text-xs text-muted">
          {tx.categoryName} · {formatDateShort(tx.date)}
        </p>
      </div>

      <p
        className={`shrink-0 font-mono text-sm font-semibold tabular-nums ${
          isIncome ? 'text-success' : 'text-white'
        }`}
      >
        {isIncome ? '+' : '−'} {formatRupiah(tx.amount)}
      </p>

      <button
        type="button"
        onClick={() => onEdit(tx)}
        aria-label={`Ubah transaksi ${label}`}
        className="shrink-0 rounded-lg p-1.5 text-muted opacity-60 transition hover:bg-accent/10 hover:text-accent focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
      >
        <Pencil size={15} />
      </button>
      <button
        type="button"
        onClick={() => onDelete(tx.id)}
        aria-label={`Hapus transaksi ${label}`}
        className="shrink-0 rounded-lg p-1.5 text-muted opacity-60 transition hover:bg-danger/10 hover:text-danger focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
      >
        <Trash2 size={16} />
      </button>
    </div>
  );
}
