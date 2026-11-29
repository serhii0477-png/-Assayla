/**
 * One toast at a time with an optional action ("Undo" for 5 s after a delete, TZ §6).
 * A tiny external store — no provider needed.
 */
export interface Toast {
  id: number;
  message: string;
  actionLabel?: string | undefined;
  onAction?: (() => void) | undefined;
  durationMs: number;
}

let current: Toast | null = null;
let seq = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function showToast(toast: Omit<Toast, 'id' | 'durationMs'> & { durationMs?: number }): void {
  seq += 1;
  current = { durationMs: 5000, ...toast, id: seq };
  emit();
}

export function dismissToast(): void {
  current = null;
  emit();
}

export function subscribeToasts(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function currentToast(): Toast | null {
  return current;
}
