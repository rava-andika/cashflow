import { useCashflowStore } from '../../store/useCashflowStore';
import { formatRupiah } from '../../utils/format';
import { SpendingAreaChart } from '../charts/SpendingAreaChart';

interface ChartPanelProps {
  className?: string;
}

export function ChartPanel({ className = '' }: ChartPanelProps) {
  const last7Days = useCashflowStore((s) => s.last7Days);
  const total = last7Days.reduce((acc, d) => acc + d.expense, 0);
  const hasData = last7Days.some((d) => d.expense > 0 || d.income > 0);

  return (
    <section className={`rounded-2xl border border-line bg-surface p-5 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Arus Pengeluaran</h2>
          <p className="mt-0.5 text-xs text-muted">7 hari terakhir · total {formatRupiah(total)}</p>
        </div>
      </div>

      {hasData ? (
        <div className="mt-2">
          <SpendingAreaChart data={last7Days} />
        </div>
      ) : (
        <div className="flex h-[200px] items-center justify-center text-sm text-muted">
          Belum ada pengeluaran minggu ini
        </div>
      )}
    </section>
  );
}
