import { CircleCheck, TrendingDown, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export type MarginStatus = 'loss' | 'caution' | 'good';

const STYLE: Record<MarginStatus, string> = {
  loss: 'bg-danger-soft text-danger',
  caution: 'bg-caution-soft text-caution',
  good: 'bg-good-soft text-good',
};

const ICON = {
  loss: TrendingDown,
  caution: TriangleAlert,
  good: CircleCheck,
} as const;

/** Status is never conveyed by colour alone: word + icon + colour. */
export function StatusChip({ status }: { status: MarginStatus }) {
  const { t } = useTranslation();
  const Icon = ICON[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${STYLE[status]}`}
    >
      <Icon aria-hidden="true" size={16} strokeWidth={2.5} />
      {t(`status.${status}`)}
    </span>
  );
}
