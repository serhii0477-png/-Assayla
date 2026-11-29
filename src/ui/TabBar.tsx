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
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto flex max-w-xl">
        {TABS.map(({ href, key, Icon }) => {
          const active = href === '/' ? location === '/' : location.startsWith(href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={[
                  'flex min-h-16 flex-col items-center justify-center gap-0.5 text-sm',
                  active ? 'font-semibold text-accent' : 'text-muted',
                ].join(' ')}
              >
                <Icon aria-hidden="true" size={22} strokeWidth={active ? 2.5 : 2} />
                {t(key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
