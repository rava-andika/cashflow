import { useEffect } from 'react';
import { Activity } from 'lucide-react';
import { useCashflowStore } from './store/useCashflowStore';
import { TopBar } from './components/layout/TopBar';
import { BottomNav } from './components/layout/BottomNav';
import { HomePage } from './components/dashboard/HomePage';
import { ReportsPage } from './components/reports/ReportsPage';
import { BudgetPage } from './components/budget/BudgetPage';
import { SettingsPage } from './components/settings/SettingsPage';
import { QuickAddSheet } from './components/transaction/QuickAddSheet';
import { EditTransactionSheet } from './components/transaction/EditTransactionSheet';
import { Toast } from './components/common/Toast';

function SplashScreen() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4">
      <div className="flex h-16 w-16 animate-pulse items-center justify-center rounded-2xl border border-accent/25 bg-accent/10 text-accent">
        <Activity size={30} />
      </div>
      <p className="text-sm text-muted">Menyiapkan database…</p>
    </div>
  );
}

export default function App() {
  const ready = useCashflowStore((s) => s.ready);
  const initError = useCashflowStore((s) => s.initError);
  const init = useCashflowStore((s) => s.init);
  const tab = useCashflowStore((s) => s.tab);

  useEffect(() => {
    void init();
  }, [init]);

  if (!ready) return <SplashScreen />;

  if (initError) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-base font-semibold text-danger">Gagal memuat database</p>
        <p className="max-w-md text-sm text-muted">{initError}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-[#0e1a26] transition hover:brightness-110"
        >
          Coba lagi
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-bg font-sans text-white">
      <TopBar />
      <main className="mx-auto w-full max-w-5xl px-4 pb-40 pt-5 md:px-6">
        {tab === 'home' && <HomePage />}
        {tab === 'reports' && <ReportsPage />}
        {tab === 'budget' && <BudgetPage />}
        {tab === 'settings' && <SettingsPage />}
      </main>
      <BottomNav />
      <QuickAddSheet />
      <EditTransactionSheet />
      <Toast />
    </div>
  );
}
