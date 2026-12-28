import { useMemo, useState } from 'react';
import { ChartColumn, ChevronLeft, ChevronRight } from 'lucide-react';
import { useCashflowStore } from '../../store/useCashflowStore';
import { getCategoryTotals, getDailySeries, getSummary } from '../../db/repo';
import { CategoryIcon } from '../../utils/icons';
import {
  addDays,
  addMonths,
  dayShortLabel,
  endOfMonth,
  formatMonthYear,
  formatWeekRange,
  parseISODate,
  startOfMonth,
  startOfWeek,
  toISODate,
} from '../../utils/date';
import { clampPercent, formatCompact, formatRupiah } from '../../utils/format';
import { SpendingAreaChart } from '../charts/SpendingAreaChart';
import { SpendingBarChart } from '../charts/SpendingBarChart';
import { HistorySection } from './HistorySection';

type Mode = 'weekly' | 'monthly';

export function ReportsPage() {
  const revision = useCashflowStore((s) => s.revision);
  const todayISO = useCashflowStore((s) => s.todayISO);
  const [mode, setMode] = useState<Mode>('weekly');
  const [anchorISO, setAnchorISO] = useState(todayISO);

  const period = useMemo(() => {
    const anchor = parseISODate(anchorISO);
    if (mode === 'weekly') {
      const start = startOfWeek(anchor);
      const end = addDays(start, 6);
      return { startISO: toISODate(start), endISO: toISODate(end) };
    }
    return { startISO: toISODate(startOfMonth(anchor)), endISO: toISODate(endOfMonth(anchor)) };
  }, [mode, anchorISO]);

  // Query SQL hanya untuk rentang yang diperlukan; revision memicu hitung ulang
  const report = useMemo(() => {
    void revision;
    const { startISO, endISO } = period;
    const lastISO = endISO > todayISO ? todayISO : endISO;
    const series = getDailySeries(startISO, lastISO).map((d) => ({
      ...d,
      label:
        mode === 'weekly'
          ? `${dayShortLabel(d.date)} ${parseISODate(d.date).getDate()}`
          : String(parseISODate(d.date).getDate()),
    }));
    return {
      series,
      summary: getSummary(startISO, endISO),
      categories: getCategoryTotals(startISO, endISO, 'expense'),
    };
  }, [period, revision, todayISO, mode]);

  const label =
    mode === 'weekly' ? formatWeekRange(period.startISO, period.endISO) : formatMonthYear(parseISODate(period.startISO));

  const canGoNext = useMemo(() => {
    const anchor = parseISODate(anchorISO);
    if (mode === 'weekly') return toISODate(addDays(startOfWeek(anchor), 7)) <= todayISO;
    const next = startOfMonth(addMonths(anchor, 1));
    return toISODate(next) <= todayISO;
  }, [anchorISO, mode, todayISO]);

  function shift(dir: -1 | 1) {
    const anchor = parseISODate(anchorISO);
    if (mode === 'weekly') {
      setAnchorISO(toISODate(addDays(startOfWeek(anchor), 7 * dir)));
    } else {
      setAnchorISO(toISODate(startOfMonth(addMonths(anchor, dir))));
    }
  }

  const net = report.summary.income - report.summary.expense;
  const hasData = report.series.some((d) => d.expense > 0 || d.income > 0);

  return (
    <div className="space-y-4">
      {/* Kepala halaman */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-accent/25 bg-accent/10 text-accent">
            <ChartColumn size={20} />
          </div>
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Laporan</h2>
            <p className="text-xs text-muted">{label}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-surface p-1">
            <button
              type="button"
              onClick={() => {
                setMode('weekly');
                setAnchorISO(todayISO);
              }}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
                mode === 'weekly' ? 'bg-surface-2 text-accent' : 'text-muted hover:text-white'
              }`}
            >
              Mingguan
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('monthly');
                setAnchorISO(todayISO);
              }}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
                mode === 'monthly' ? 'bg-surface-2 text-accent' : 'text-muted hover:text-white'
              }`}
            >
              Bulanan
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => shift(-1)}
              aria-label="Periode sebelumnya"
              className="rounded-full border border-line bg-surface p-2 text-muted transition hover:text-white"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={() => shift(1)}
              disabled={!canGoNext}
              aria-label="Periode berikutnya"
              className="rounded-full border border-line bg-surface p-2 text-muted transition hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* KPI */}
      <div className="grid grid-cols-3 gap-3 md:gap-4">
        <div className="rounded-2xl border border-line bg-surface p-4 md:p-5">
          <p className="text-[10px] font-medium uppercase tracking-widest text-muted">Pengeluaran</p>
          <p className="mt-2 font-mono text-lg font-bold text-accent tabular-nums md:text-2xl">
            {formatCompact(report.summary.expense)}
          </p>
          <p className="mt-1 hidden text-[11px] text-muted md:block">{formatRupiah(report.summary.expense)}</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4 md:p-5">
          <p className="text-[10px] font-medium uppercase tracking-widest text-muted">Pemasukan</p>
          <p className="mt-2 font-mono text-lg font-bold text-success tabular-nums md:text-2xl">
            {formatCompact(report.summary.income)}
          </p>
          <p className="mt-1 hidden text-[11px] text-muted md:block">{formatRupiah(report.summary.income)}</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4 md:p-5">
          <p className="text-[10px] font-medium uppercase tracking-widest text-muted">Selisih</p>
          <p
            className={`mt-2 font-mono text-lg font-bold tabular-nums md:text-2xl ${
              net >= 0 ? 'text-success' : 'text-danger'
            }`}
          >
            {net >= 0 ? '+' : '−'}
            {formatCompact(Math.abs(net))}
          </p>
          <p className="mt-1 hidden text-[11px] text-muted md:block">
            {net >= 0 ? '+' : '−'} {formatRupiah(Math.abs(net))}
          </p>
        </div>
      </div>

      {/* Grafik */}
      <section className="rounded-2xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-lg font-semibold tracking-tight">
              {mode === 'weekly' ? 'Tren Mingguan' : 'Tren Bulanan'}
            </h3>
            <p className="mt-0.5 text-xs text-muted">{label}</p>
          </div>
        </div>
        {hasData ? (
          <div className="mt-2">
            {mode === 'weekly' ? (
              <SpendingAreaChart data={report.series} height={250} />
            ) : (
              <SpendingBarChart data={report.series} height={250} />
            )}
          </div>
        ) : (
          <div className="flex h-[200px] items-center justify-center text-sm text-muted">
            Tidak ada transaksi pada periode ini
          </div>
        )}
      </section>

      {/* Rincian kategori */}
      <section className="rounded-2xl border border-line bg-surface p-5">
        <h3 className="text-lg font-semibold tracking-tight">Rincian per Kategori</h3>
        {report.categories.length === 0 ? (
          <p className="mt-4 text-sm text-muted">Belum ada pengeluaran pada periode ini.</p>
        ) : (
          <ul className="mt-4 space-y-4">
            {report.categories.map((c) => (
              <li key={`${c.categoryId}-${c.name}`}>
                <div className="flex items-center gap-3">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                    style={{ backgroundColor: `${c.color}1f`, color: c.color }}
                  >
                    <CategoryIcon name={c.icon} className="h-[18px] w-[18px]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="truncate text-sm font-medium text-white">{c.name}</p>
                      <p className="shrink-0 font-mono text-sm font-semibold text-white tabular-nums">
                        {formatRupiah(c.total)}
                      </p>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-line">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${clampPercent(c.share)}%`, backgroundColor: c.color }}
                      />
                    </div>
                  </div>
                  <p className="w-10 shrink-0 text-right font-mono text-xs text-muted tabular-nums">
                    {Math.round(c.share)}%
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Riwayat lengkap dengan pencarian & filter */}
      <HistorySection />
    </div>
  );
}
