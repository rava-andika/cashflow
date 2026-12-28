import { CheckCircle2, Info, XCircle } from 'lucide-react';
import { useCashflowStore } from '../../store/useCashflowStore';

export function Toast() {
  const toast = useCashflowStore((s) => s.toast);
  const dismiss = useCashflowStore((s) => s.dismissToast);

  if (!toast) return null;

  const Icon = toast.tone === 'success' ? CheckCircle2 : toast.tone === 'error' ? XCircle : Info;
  const color =
    toast.tone === 'success' ? 'text-success' : toast.tone === 'error' ? 'text-danger' : 'text-accent';

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-28 z-[90] flex justify-center px-4">
      <div
        key={toast.id}
        className="pointer-events-auto flex max-w-full items-center gap-2 rounded-full border border-line bg-surface-2/95 py-2.5 pl-4 pr-2.5 text-sm font-medium text-white shadow-[0_12px_40px_rgba(0,0,0,0.6)] backdrop-blur-md animate-toast-in"
      >
        <Icon size={17} className={`shrink-0 ${color}`} />
        <span className="truncate">{toast.message}</span>
        {toast.action && (
          <button
            type="button"
            onClick={() => {
              toast.action?.run();
              dismiss();
            }}
            className="shrink-0 rounded-full bg-accent/15 px-3 py-1 text-xs font-bold text-accent transition hover:bg-accent/25"
          >
            {toast.action.label}
          </button>
        )}
      </div>
    </div>
  );
}
