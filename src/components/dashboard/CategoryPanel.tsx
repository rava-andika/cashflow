import { useCashflowStore } from '../../store/useCashflowStore';
import { CategoryIcon } from '../../utils/icons';
import { clampPercent, formatRupiah } from '../../utils/format';

interface CategoryPanelProps {
  className?: string;
}

/** Panel samping: kategori teratas bulan ini (tanpa duplikasi peringatan anggaran) */
export function CategoryPanel({ className = '' }: CategoryPanelProps) {
  const totals = useCashflowStore((s) => s.monthCategoryTotals);
  const setTab = useCashflowStore((s) => s.setTab);

  const top = totals.slice(0, 4);

  return (
    <section className={`rounded-2xl border border-line bg-surface p-5 ${className}`}>
      <h2 className="text-lg font-semibold tracking-tight">Kategori Teratas</h2>
      <p className="mt-0.5 text-xs text-muted">Pengeluaran bulan ini</p>

      {top.length === 0 ? (
        <p className="mt-6 text-sm text-muted">Belum ada pengeluaran bulan ini.</p>
      ) : (
        <ul className="mt-4 space-y-4">
          {top.map((c) => (
            <li key={`${c.categoryId}-${c.name}`}>
              <div className="flex items-center gap-2.5">
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                  style={{ backgroundColor: `${c.color}1f`, color: c.color }}
                >
                  <CategoryIcon name={c.icon} className="h-4 w-4" />
                </span>
                <p className="min-w-0 flex-1 truncate text-sm font-medium text-white">{c.name}</p>
                <p className="shrink-0 font-mono text-xs font-semibold text-white tabular-nums">
                  {formatRupiah(c.total)}
                </p>
                <p className="w-9 shrink-0 text-right font-mono text-xs text-muted tabular-nums">
                  {Math.round(c.share)}%
                </p>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-line">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${clampPercent(c.share)}%`, backgroundColor: c.color }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      <button
        type="button"
        onClick={() => setTab('reports')}
        className="mt-5 w-full rounded-xl border border-line bg-surface-2 px-4 py-2.5 text-xs font-medium text-muted transition hover:text-white"
      >
        Lihat laporan lengkap
      </button>
    </section>
  );
}
