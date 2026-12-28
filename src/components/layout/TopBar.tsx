import { Activity, CalendarDays } from 'lucide-react';
import { formatDateLong } from '../../utils/date';

export function TopBar() {
  return (
    <header className="sticky top-0 z-30 border-b border-line/60 bg-bg/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4 md:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-accent/25 bg-accent/10 text-accent">
            <Activity size={20} strokeWidth={2.4} />
          </div>
          <div>
            <h1 className="text-lg font-semibold leading-none tracking-tight">Cashflow</h1>
            <p className="mt-1 text-[11px] leading-none text-muted">Pengeluaran & arus kas</p>
          </div>
        </div>
        <div className="hidden items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-medium text-muted sm:flex">
          <CalendarDays size={14} className="text-accent" />
          {formatDateLong(new Date())}
        </div>
      </div>
    </header>
  );
}
