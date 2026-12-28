import { ArrowDownRight, ArrowUpRight, Target } from 'lucide-react';
import { useCashflowStore } from '../../store/useCashflowStore';
import { clampPercent, formatRupiah } from '../../utils/format';

/** Nilai KPI besar: penuh di layar lebar, ringkas (jt/rb) di layar sempit */
function KpiValue({ value, className = '' }: { value: number; className?: string }) {
  return (
    <>
      <span className={`hidden sm:inline ${className}`}>{formatRupiah(value)}</span>
      <span className={`sm:hidden ${className}`}>{compactRupiah(value)}</span>
    </>
  );
}

function compactRupiah(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `Rp ${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(abs / 1_000_000)}jt`;
  if (abs >= 1_000) return `Rp ${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(abs / 1_000)}rb`;
  return formatRupiah(n);
}

/* --------------------------------- Hari ini --------------------------------- */

export function TodayCard({ className = '' }: { className?: string }) {
  const summary = useCashflowStore((s) => s.todaySummary);
  const last7Days = useCashflowStore((s) => s.last7Days);

  // Perbandingan dengan rata-rata 6 hari sebelumnya (hari ini tidak dihitung)
  const prev6 = last7Days.slice(0, 6);
  const prevAvg = prev6.length > 0 ? prev6.reduce((acc, d) => acc + d.expense, 0) / prev6.length : 0;
  let delta: { pct: number; up: boolean } | null = null;
  if (prevAvg > 0) {
    const pct = ((summary.expense - prevAvg) / prevAvg) * 100;
    delta = { pct: Math.abs(pct), up: pct >= 0 };
  }

  return (
    <section className={`rounded-2xl border border-line bg-surface p-5 ${className}`}>
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-medium uppercase tracking-widest text-muted">Pengeluaran Hari Ini</p>
        {summary.count > 0 && (
          <span className="rounded-full border border-accent/25 bg-accent/10 px-2 py-0.5 text-[11px] font-medium text-accent">
            {summary.count} transaksi
          </span>
        )}
      </div>
      <p className="mt-3 font-mono text-[32px] font-bold leading-none tracking-tight text-white tabular-nums">
        {formatRupiah(summary.expense)}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
        {summary.expense === 0 ? (
          <span>
            Belum ada pengeluaran hari ini
            {summary.income > 0 && (
              <span className="text-success">
                {' '}
                · <span className="font-medium">+ {formatRupiah(summary.income)}</span> masuk
              </span>
            )}
          </span>
        ) : (
          <>
            {delta && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  delta.up ? 'bg-danger/12 text-danger' : 'bg-success/12 text-success'
                }`}
              >
                {delta.up ? <ArrowUpRight size={11} /> : <ArrowDownRight size={11} />}
                {delta.pct.toFixed(0)}%
              </span>
            )}
            <span>
              {delta ? 'vs rata-rata 6 hari terakhir ' : 'Rata-rata 6 hari terakhir '}
              <span className="font-mono text-[11px] text-white/80">{formatRupiah(prevAvg)}</span>
            </span>
            {summary.income > 0 && (
              <span className="text-success">
                · <span className="font-medium">+ {formatRupiah(summary.income)}</span> masuk
              </span>
            )}
          </>
        )}
      </div>
    </section>
  );
}

/* -------------------------------- Bulan ini -------------------------------- */

export function MonthCard({ className = '' }: { className?: string }) {
  const summary = useCashflowStore((s) => s.monthSummary);
  const prevExpense = useCashflowStore((s) => s.prevMonthExpense);

  let delta: { pct: number; up: boolean } | null = null;
  if (prevExpense > 0) {
    const pct = ((summary.expense - prevExpense) / prevExpense) * 100;
    delta = { pct: Math.abs(pct), up: pct >= 0 };
  }

  return (
    <section className={`rounded-2xl border border-line bg-surface p-5 ${className}`}>
      <p className="text-[11px] font-medium uppercase tracking-widest text-muted">Pengeluaran Bulan Ini</p>
      <KpiValue value={summary.expense} className="mt-3 block font-mono text-[22px] font-bold leading-tight tracking-tight text-white tabular-nums xl:text-[32px]" />
      <div className="mt-3 flex items-center gap-2">
        {delta && (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
              delta.up ? 'bg-danger/12 text-danger' : 'bg-success/12 text-success'
            }`}
          >
            {delta.up ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
            {delta.pct.toFixed(0)}%
          </span>
        )}
        <span className="text-xs text-muted">vs bulan lalu ({compactRupiah(prevExpense)})</span>
      </div>
    </section>
  );
}

/* -------------------------------- Anggaran --------------------------------- */

export function BudgetCard({ className = '' }: { className?: string }) {
  const budget = useCashflowStore((s) => s.budget);
  const monthExpense = useCashflowStore((s) => s.monthSummary.expense);
  const setTab = useCashflowStore((s) => s.setTab);

  if (!budget || budget.amountLimit <= 0) {
    return (
      <section className={`rounded-2xl border border-dashed border-line bg-surface p-5 ${className}`}>
        <div className="flex h-full flex-col items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-widest text-muted">Anggaran Bulan Ini</p>
            <p className="mt-2 text-sm text-muted">Belum diatur. Tetapkan batas pengeluaran bulanan.</p>
          </div>
          <button
            type="button"
            onClick={() => setTab('budget')}
            className="inline-flex items-center gap-1.5 rounded-full bg-accent/12 px-3.5 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent/20"
          >
            <Target size={13} />
            Atur anggaran
          </button>
        </div>
      </section>
    );
  }

  const remaining = budget.amountLimit - monthExpense;
  const usedPct = clampPercent((monthExpense / budget.amountLimit) * 100);
  const over = usedPct >= 100;
  const near = usedPct >= 80;
  const barColor = over ? 'bg-danger' : near ? 'bg-warn' : 'bg-accent';
  const valueColor = over ? 'text-danger' : near ? 'text-warn' : 'text-success';

  return (
    <section className={`rounded-2xl border border-line bg-surface p-5 ${className}`}>
      <p className="text-[11px] font-medium uppercase tracking-widest text-muted">Sisa Anggaran</p>
      <p
        className={`mt-3 font-mono text-[22px] font-bold leading-tight tracking-tight tabular-nums xl:text-[32px] ${valueColor}`}
      >
        {remaining < 0 && '−'}
        <KpiValue value={Math.abs(remaining)} />
      </p>
      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-line">
        <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${usedPct}%` }} />
      </div>
      <p className="mt-2 text-xs text-muted">
        Terpakai {usedPct.toFixed(0)}% dari {compactRupiah(budget.amountLimit)}
      </p>
    </section>
  );
}
