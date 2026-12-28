import { useEffect, useMemo, useState } from 'react';
import { Target, TriangleAlert } from 'lucide-react';
import { useCashflowStore } from '../../store/useCashflowStore';
import { CategoryIcon } from '../../utils/icons';
import { daysInMonth, formatMonthYear, parseISODate } from '../../utils/date';
import { clampPercent, formatNumber, formatRupiah } from '../../utils/format';

export function BudgetPage() {
  const budget = useCashflowStore((s) => s.budget);
  const monthExpense = useCashflowStore((s) => s.monthSummary.expense);
  const categoryTotals = useCashflowStore((s) => s.monthCategoryTotals);
  const categories = useCashflowStore((s) => s.categories);
  const categoryBudgets = useCashflowStore((s) => s.categoryBudgets);
  const todayISO = useCashflowStore((s) => s.todayISO);
  const setMonthlyBudget = useCashflowStore((s) => s.setMonthlyBudget);
  const setCategoryBudgetAmount = useCashflowStore((s) => s.setCategoryBudgetAmount);
  const showToast = useCashflowStore((s) => s.showToast);

  const limit = budget?.amountLimit ?? 0;
  const [amountStr, setAmountStr] = useState(limit > 0 ? String(limit) : '');

  useEffect(() => {
    setAmountStr(limit > 0 ? String(limit) : '');
  }, [limit]);

  const stats = useMemo(() => {
    const today = parseISODate(todayISO);
    const totalDays = daysInMonth(today);
    const elapsed = today.getDate();
    const daysLeft = totalDays - elapsed + 1;
    const remaining = limit - monthExpense;
    const usedPct = limit > 0 ? clampPercent((monthExpense / limit) * 100) : 0;
    const avgPerDay = elapsed > 0 ? monthExpense / elapsed : 0;
    const safePerDay = Math.max(0, remaining) / Math.max(1, daysLeft);
    return { totalDays, elapsed, daysLeft, remaining, usedPct, avgPerDay, safePerDay };
  }, [todayISO, limit, monthExpense]);

  const parsedInput = Number(amountStr.replace(/\D/g, ''));
  const overBudget = limit > 0 && monthExpense > limit;
  const nearBudget = limit > 0 && !overBudget && stats.usedPct >= 80;

  async function save() {
    if (!amountStr.trim() || parsedInput <= 0) {
      showToast('Masukkan nominal anggaran lebih dari 0', 'error');
      return;
    }
    await setMonthlyBudget(parsedInput);
  }

  return (
    <div className="space-y-4">
      {/* Kepala halaman */}
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-accent/25 bg-accent/10 text-accent">
          <Target size={20} />
        </div>
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Anggaran</h2>
          <p className="text-xs text-muted">{formatMonthYear(new Date())}</p>
        </div>
      </div>

      {/* Ringkasan anggaran */}
      <section className="rounded-2xl border border-line bg-surface p-5">
        {limit <= 0 ? (
          <div className="py-6 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-surface-2 text-muted">
              <Target size={26} />
            </div>
            <p className="mt-3 text-sm font-medium text-white">Belum ada anggaran bulan ini</p>
            <p className="mt-1 text-xs text-muted">
              Atur batas pengeluaran di bawah untuk memantau sisa dana harianmu.
            </p>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-medium uppercase tracking-widest text-muted">Sisa Anggaran</p>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  overBudget
                    ? 'bg-danger/12 text-danger'
                    : nearBudget
                      ? 'bg-warn/12 text-warn'
                      : 'bg-success/12 text-success'
                }`}
              >
                {overBudget ? 'Melebihi Anggaran' : nearBudget ? 'Waspada' : 'Aman'}
              </span>
            </div>
            <p
              className={`mt-2 font-mono text-[32px] font-bold leading-tight tracking-tight tabular-nums ${
                overBudget ? 'text-danger' : nearBudget ? 'text-warn' : 'text-success'
              }`}
            >
              {stats.remaining >= 0 ? formatRupiah(stats.remaining) : `−${formatRupiah(Math.abs(stats.remaining))}`}
            </p>
            <p className="mt-1 text-xs text-muted">
              {formatRupiah(monthExpense)} dari {formatRupiah(limit)} terpakai ({stats.usedPct.toFixed(0)}%)
            </p>

            <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-line">
              <div
                className={`h-full rounded-full transition-all ${
                  overBudget ? 'bg-danger' : nearBudget ? 'bg-warn' : 'bg-accent'
                }`}
                style={{ width: `${stats.usedPct}%` }}
              />
            </div>

            {(overBudget || nearBudget) && (
              <div
                className={`mt-4 rounded-r-lg border-l-4 p-3 text-sm leading-relaxed ${
                  overBudget ? 'bg-alert-bg text-danger' : 'bg-warn/10 text-warn'
                }`}
                style={overBudget ? undefined : { backgroundColor: 'rgba(229, 168, 75, 0.08)' }}
                role="alert"
              >
                <p className="flex items-start gap-2">
                  <TriangleAlert size={16} className="mt-0.5 shrink-0" />
                  <span>
                    {overBudget
                      ? `Pengeluaran bulan ini melebihi anggaran sebesar ${formatRupiah(monthExpense - limit)}. Pertimbangkan menahan belanja sampai akhir bulan.`
                      : `Anggaran hampir habis — terpakai ${stats.usedPct.toFixed(0)}%. Sisa ${formatRupiah(Math.max(0, stats.remaining))} untuk ${stats.daysLeft} hari.`}
                  </span>
                </p>
              </div>
            )}

            <div className="mt-5 grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-line bg-bg p-3">
                <p className="text-[10px] uppercase tracking-widest text-muted">Rata-rata/hari</p>
                <p className="mt-1.5 font-mono text-sm font-semibold text-white tabular-nums">
                  {formatRupiah(stats.avgPerDay)}
                </p>
              </div>
              <div className="rounded-xl border border-line bg-bg p-3">
                <p className="text-[10px] uppercase tracking-widest text-muted">Aman/hari</p>
                <p className="mt-1.5 font-mono text-sm font-semibold text-accent tabular-nums">
                  {formatRupiah(stats.safePerDay)}
                </p>
              </div>
              <div className="rounded-xl border border-line bg-bg p-3">
                <p className="text-[10px] uppercase tracking-widest text-muted">Hari tersisa</p>
                <p className="mt-1.5 font-mono text-sm font-semibold text-white tabular-nums">
                  {stats.daysLeft}
                </p>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Form anggaran */}
      <section className="rounded-2xl border border-line bg-surface p-5">
        <h3 className="text-lg font-semibold tracking-tight">Atur Anggaran Bulan Ini</h3>
        <p className="mt-1 text-xs text-muted">
          Anggaran berlaku untuk {formatMonthYear(new Date())} dan otomatis disalin ke bulan berikutnya saat bulan
          berganti.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-line bg-bg px-4 py-3 focus-within:border-accent/60">
            <span className="font-mono text-sm font-semibold text-muted">Rp</span>
            <input
              value={amountStr ? formatNumber(parsedInput) : ''}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '');
                setAmountStr(digits.slice(0, 12));
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void save();
              }}
              inputMode="numeric"
              placeholder="3.500.000"
              aria-label="Nominal anggaran bulanan"
              className="w-full min-w-0 bg-transparent font-mono text-base text-white outline-none placeholder:text-muted/50"
            />
          </div>
          <button
            type="button"
            onClick={() => void save()}
            className="rounded-xl bg-accent px-5 py-3 text-sm font-bold text-[#0e1a26] transition hover:brightness-110 active:scale-[0.98]"
          >
            Simpan Anggaran
          </button>
          {limit > 0 && (
            <button
              type="button"
              onClick={() => void setMonthlyBudget(0)}
              className="rounded-xl border border-line px-4 py-3 text-sm font-medium text-muted transition hover:border-danger/40 hover:text-danger"
            >
              Hapus
            </button>
          )}
        </div>
      </section>

      {/* Pengeluaran & anggaran per kategori */}
      <CategoryBudgetSection
        categories={categories}
        totals={categoryTotals}
        categoryBudgets={categoryBudgets}
        monthExpense={monthExpense}
        onSetBudget={(catId, amount) => void setCategoryBudgetAmount(catId, amount)}
      />
    </div>
  );
}

/** Daftar kategori pengeluaran: nominal terpakai + input batas anggaran per kategori */
function CategoryBudgetSection({
  categories,
  totals,
  categoryBudgets,
  monthExpense,
  onSetBudget,
}: {
  categories: ReturnType<typeof useCashflowStore.getState>['categories'];
  totals: ReturnType<typeof useCashflowStore.getState>['monthCategoryTotals'];
  categoryBudgets: ReturnType<typeof useCashflowStore.getState>['categoryBudgets'];
  monthExpense: number;
  onSetBudget: (categoryId: string, amount: number) => void;
}) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const totalMap = useMemo(() => new Map(totals.map((t) => [t.categoryId, t.total])), [totals]);
  const budgetMap = useMemo(
    () => new Map(categoryBudgets.map((b) => [b.categoryId, b.amountLimit])),
    [categoryBudgets],
  );
  const expenseCats = useMemo(() => categories.filter((c) => c.type === 'expense'), [categories]);
  const sumCatBudgets = useMemo(
    () => categoryBudgets.reduce((acc, b) => acc + b.amountLimit, 0),
    [categoryBudgets],
  );

  function commit(catId: string) {
    const raw = drafts[catId];
    if (raw === undefined) return;
    const value = Number(raw.replace(/\D/g, '')) || 0;
    delete drafts[catId];
    setDrafts({ ...drafts });
    onSetBudget(catId, value);
  }

  return (
    <section className="rounded-2xl border border-line bg-surface p-5">
      <h3 className="text-lg font-semibold tracking-tight">Anggaran & Pengeluaran per Kategori</h3>
      <p className="mt-1 text-xs text-muted">
        Total {formatRupiah(monthExpense)} bulan ini
        {sumCatBudgets > 0 && ` · total batas kategori ${formatRupiah(sumCatBudgets)}`}
      </p>
      {expenseCats.length === 0 ? (
        <p className="mt-4 text-sm text-muted">Belum ada kategori pengeluaran.</p>
      ) : (
        <ul className="mt-4 space-y-4">
          {expenseCats.map((c) => {
            const spent = totalMap.get(c.id) ?? 0;
            const limit = budgetMap.get(c.id) ?? 0;
            const usedPct = limit > 0 ? clampPercent((spent / limit) * 100) : 0;
            const over = limit > 0 && spent > limit;
            const near = limit > 0 && !over && usedPct >= 80;
            const draft = drafts[c.id];
            const inputValue =
              draft !== undefined
                ? draft
                  ? formatNumber(Number(draft.replace(/\D/g, '')) || 0)
                  : ''
                : limit > 0
                  ? formatNumber(limit)
                  : '';
            return (
              <li key={c.id}>
                <div className="flex items-center gap-2.5">
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                    style={{ backgroundColor: `${c.color}1f`, color: c.color }}
                  >
                    <CategoryIcon name={c.icon} className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="truncate text-sm font-medium text-white">{c.name}</p>
                      <p className="shrink-0 font-mono text-sm font-semibold text-white tabular-nums">
                        {formatRupiah(spent)}
                        {limit > 0 && (
                          <span
                            className={`ml-1.5 text-[11px] font-medium ${
                              over ? 'text-danger' : near ? 'text-warn' : 'text-muted'
                            }`}
                          >
                            / {formatRupiah(limit)}
                          </span>
                        )}
                      </p>
                    </div>
                    {/* Bar hanya untuk kategori yang punya batas — supaya
                        maknanya konsisten: bar = pemakaian batas, bukan porsi. */}
                    {limit > 0 && (
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-line">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${usedPct}%`,
                            backgroundColor: over ? 'var(--color-danger)' : near ? 'var(--color-warn)' : c.color,
                          }}
                        />
                      </div>
                    )}
                  </div>
                  <div className="flex w-[120px] shrink-0 items-center gap-1.5 rounded-lg border border-line bg-bg px-2.5 py-1.5 focus-within:border-accent/60">
                    <span className="text-[10px] font-semibold text-muted">Rp</span>
                    <input
                      value={inputValue}
                      onChange={(e) => setDrafts({ ...drafts, [c.id]: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                      onBlur={() => commit(c.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.currentTarget.blur();
                        }
                      }}
                      inputMode="numeric"
                      placeholder="batas"
                      aria-label={`Anggaran kategori ${c.name}`}
                      className="w-full min-w-0 bg-transparent font-mono text-xs text-white outline-none placeholder:text-muted/50"
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-4 text-[11px] leading-relaxed text-muted">
        Kosongkan lalu tinggalkan kolom untuk menghapus batas kategori. Batas kategori juga otomatis disalin ke bulan
        berikutnya.
      </p>
    </section>
  );
}
