import { ChartColumn, House, Plus, Settings, Target } from 'lucide-react';
import { useCashflowStore } from '../../store/useCashflowStore';
import type { TabId } from '../../types';

const LEFT_TABS: Array<{ id: TabId; label: string; icon: typeof House }> = [
  { id: 'home', label: 'Beranda', icon: House },
  { id: 'reports', label: 'Laporan', icon: ChartColumn },
];

const RIGHT_TABS: Array<{ id: TabId; label: string; icon: typeof House }> = [
  { id: 'budget', label: 'Anggaran', icon: Target },
  { id: 'settings', label: 'Pengaturan', icon: Settings },
];

function NavItem({
  id,
  label,
  icon: Icon,
  active,
  onClick,
}: {
  id: TabId;
  label: string;
  icon: typeof House;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      data-tab={id}
      className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2 transition-colors ${
        active ? 'text-accent' : 'text-muted hover:text-white'
      }`}
    >
      <Icon size={22} strokeWidth={active ? 2.4 : 2} />
      <span className="text-[11px] font-medium leading-none">{label}</span>
    </button>
  );
}

export function BottomNav() {
  const tab = useCashflowStore((s) => s.tab);
  const setTab = useCashflowStore((s) => s.setTab);
  const openQuickAdd = useCashflowStore((s) => s.openQuickAdd);

  return (
    <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-40">
      <div className="mx-auto w-full max-w-md px-4 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
        <div className="pointer-events-auto relative grid grid-cols-5 items-center rounded-[22px] border border-line bg-surface/95 px-1.5 shadow-[0_12px_48px_rgba(0,0,0,0.6)] backdrop-blur-xl">
          {LEFT_TABS.map((t) => (
            <NavItem key={t.id} {...t} active={tab === t.id} onClick={() => setTab(t.id)} />
          ))}

          {/* Tombol + utama, menonjol dari navbar (tanpa glow neon) */}
          <div className="flex justify-center">
            <button
              type="button"
              onClick={openQuickAdd}
              aria-label="Tambah transaksi"
              className="-mt-10 flex h-[4.25rem] w-[4.25rem] items-center justify-center rounded-full bg-accent text-[#0e1a26] shadow-lg ring-[6px] ring-bg transition hover:brightness-105 active:scale-95"
            >
              <Plus size={34} strokeWidth={2.75} />
            </button>
          </div>

          {RIGHT_TABS.map((t) => (
            <NavItem key={t.id} {...t} active={tab === t.id} onClick={() => setTab(t.id)} />
          ))}
        </div>
      </div>
    </nav>
  );
}
