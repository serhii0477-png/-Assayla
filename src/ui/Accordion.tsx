import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';

export interface AccordionProps {
  title: string;
  /** Short value shown on the closed header (e.g. a sum). */
  summary?: string | undefined;
  defaultOpen?: boolean;
  id?: string;
  children: ReactNode;
}

/** Native <details>: keyboard and screen-reader friendly, no JS state. */
export function Accordion({ title, summary, defaultOpen = false, id, children }: AccordionProps) {
  return (
    <details
      id={id}
      open={defaultOpen}
      className="group rounded-card border border-border bg-surface open:pb-4"
    >
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <span className="flex-1 text-base font-semibold">{title}</span>
        {summary ? <span className="text-sm text-muted tabular-nums">{summary}</span> : null}
        <ChevronDown
          aria-hidden="true"
          size={20}
          className="shrink-0 text-muted transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="flex flex-col gap-4 px-4">{children}</div>
    </details>
  );
}
