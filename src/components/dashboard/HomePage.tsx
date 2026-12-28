import { BudgetCard, MonthCard, TodayCard } from './SummaryCards';
import { ChartPanel } from './ChartPanel';
import { CategoryPanel } from './CategoryPanel';
import { RecentTransactions } from '../transaction/RecentTransactions';

export function HomePage() {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-12">
      {/* Baris KPI: 3 kolom di layar lebar (design.md §5) */}
      <TodayCard className="col-span-2 lg:col-span-4" />
      <MonthCard className="col-span-1 lg:col-span-4" />
      <BudgetCard className="col-span-1 lg:col-span-4" />

      {/* Grafik utama 8 kolom + panel samping 4 kolom di layar lebar */}
      <ChartPanel className="col-span-2 lg:col-span-8" />
      <CategoryPanel className="col-span-2 lg:col-span-4" />

      <RecentTransactions className="col-span-2 lg:col-span-12" />
    </div>
  );
}
