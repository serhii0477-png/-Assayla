import { LayoutGrid, Settings, ShoppingBasket } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'wouter';

const TABS = [
  { href: '/', key: 'nav.products', Icon: LayoutGrid },
  { href: '/ingredients', key: 'nav.ingredients', Icon: ShoppingBasket },
  { href: '/settings', key: 'nav.settings', Icon: Settings },
] as const;

/** Three tabs (TZ §6): Products, Ingredients, Settings. */
export function TabBar() {
  const { t } = useTranslation();
  const [location] = useLocation();
  return (
    <nav
      aria-label={t('nav.label')}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 pb-[var(--inset-bottom)] backdrop-blur"
    >
      <ul className="mx-auto flex max-w-xl">
        {TABS.map(({ href, key, Icon }) => {
          const active = href === '/' ? location === '/' : location.startsWith(href);
          return (
            <li key={href} className="min-w-0 flex-1">
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                aria-label={t(key)}
                className={[
                  'group flex min-h-16 min-w-0 flex-col items-center justify-center gap-0.5 text-sm',
                  active ? 'font-bold text-text' : 'text-muted',
                ].join(' ')}
              >
                <span
                  className={[
                    'flex h-8 w-14 items-center justify-center rounded-full transition-colors',
                    active ? 'bg-peach' : 'group-hover:bg-surface-2',
                  ].join(' ')}
                >
                  <Icon aria-hidden="true" size={22} strokeWidth={active ? 2.4 : 2} />
                </span>
                {/* At 200% font a long label ("Налаштування") is cut with "…"; the name stays full. */}
                <span className="max-w-full truncate px-1">{t(key)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
