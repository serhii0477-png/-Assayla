import { useEffect, useSyncExternalStore } from 'react';
import { currentToast, dismissToast, subscribeToasts } from './toast';

/** Renders the current toast (one at a time) above the tab bar. */
export function ToastHost() {
  const toast = useSyncExternalStore(subscribeToasts, currentToast);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      if (currentToast()?.id === toast.id) dismissToast();
    }, toast.durationMs);
    return () => clearTimeout(timer);
  }, [toast]);

  if (!toast) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4">
      <div
        role="status"
        className="pointer-events-auto flex w-full max-w-xl items-center gap-3 rounded-card bg-text px-4 py-2 text-bg shadow-lg"
      >
        <span className="flex-1">{toast.message}</span>
        {toast.actionLabel ? (
          <button
            type="button"
            className="min-h-12 rounded-xl px-3 font-semibold text-accent-soft"
            onClick={() => {
              toast.onAction?.();
              dismissToast();
            }}
          >
            {toast.actionLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}
