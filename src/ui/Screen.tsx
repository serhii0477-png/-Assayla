import { ChevronLeft } from 'lucide-react';
import type { ReactNode } from 'react';

export interface ScreenProps {
  title?: string | undefined;
  /** Small line above the title (e.g. "Step 2 of 4"). */
  eyebrow?: string | undefined;
  onBack?: (() => void) | undefined;
  backLabel?: string | undefined;
  /** Sticky bottom area — the screen's one primary action (TZ principle 1). */
  footer?: ReactNode;
  children: ReactNode;
  /** Leaves room for the tab bar. */
  withTabBar?: boolean;
  /** Buttons on the right of the header (e.g. a "more" menu). */
  actions?: ReactNode;
}

export function Screen({
  title,
  eyebrow,
  onBack,
  backLabel,
  footer,
  children,
  withTabBar = false,
  actions,
}: ScreenProps) {
  return (
    <div
      className={[
        'mx-auto flex min-h-dvh w-full max-w-xl flex-col px-4 pt-[max(0.75rem,env(safe-area-inset-top))]',
        withTabBar ? 'pb-24' : '',
      ].join(' ')}
    >
      {onBack || title || eyebrow ? (
        <header className="flex flex-col gap-1 pt-1 pb-3">
          {onBack || actions ? (
            <div className="flex items-center justify-between gap-2">
              {onBack ? (
                <button
                  type="button"
                  onClick={onBack}
                  className="-ml-2 flex min-h-12 w-fit items-center gap-1 rounded-xl px-2 text-accent"
                >
                  <ChevronLeft aria-hidden="true" size={22} />
                  {backLabel}
                </button>
              ) : (
                <span />
              )}
              {actions}
            </div>
          ) : null}
          {eyebrow ? <p className="text-sm font-semibold text-accent">{eyebrow}</p> : null}
          {title ? <h1 className="text-2xl leading-tight font-bold">{title}</h1> : null}
        </header>
      ) : null}
      <main className="flex flex-1 flex-col gap-4 pb-4">{children}</main>
      {footer ? (
        <div
          className={[
            'sticky z-20 -mx-4 flex flex-col gap-2 border-t border-border bg-bg/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur',
            withTabBar ? 'bottom-20' : 'bottom-0',
          ].join(' ')}
        >
          {footer}
        </div>
      ) : null}
    </div>
  );
}
