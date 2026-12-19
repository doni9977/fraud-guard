import { ChevronRight, Menu } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { initials, useSettings } from '../../lib/settings';
import { focusRing, iconButton } from '../ui/styles';
import { LanguageMenu } from './LanguageMenu';
import { NotificationsMenu } from './NotificationsMenu';

const PAGE_KEYS: [RegExp, string][] = [
  [/^\/$/, 'nav.overview'],
  [/^\/analyze/, 'nav.analyze'],
  [/^\/result\//, 'nav.result'],
  [/^\/history/, 'nav.history'],
  [/^\/sources/, 'nav.sources'],
  [/^\/api-docs/, 'nav.api'],
  [/^\/settings/, 'nav.settingsPage'],
];

function pageTitleKey(pathname: string): string {
  return PAGE_KEYS.find(([re]) => re.test(pathname))?.[1] ?? 'nav.notFound';
}

export function Topbar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { profile } = useSettings();

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="flex h-20 items-center gap-3 px-4 sm:px-8 lg:px-12">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label={t('nav.openMenu')}
          className={`${iconButton} lg:hidden`}
        >
          <Menu aria-hidden="true" className="h-5 w-5" />
        </button>

        <nav aria-label={t('nav.breadcrumb')} className="min-w-0 flex-1">
          <ol className="flex items-center gap-2 text-sm sm:text-base">
            <li className="hidden sm:block">
              <Link to="/" className={`rounded text-slate-600 hover:text-slate-900 ${focusRing}`}>
                {t('app.name')}
              </Link>
            </li>
            <li aria-hidden="true" className="hidden text-slate-400 sm:block">
              <ChevronRight className="h-4 w-4" />
            </li>
            <li aria-current="page" className="truncate font-semibold text-slate-900">
              {t(pageTitleKey(pathname))}
            </li>
          </ol>
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <NotificationsMenu />
          <LanguageMenu />
          <Link
            to="/settings"
            aria-label={t('user.openSettings')}
            className={`inline-flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-blue-700 ${focusRing}`}
          >
            <span aria-hidden="true">{initials(profile.name, 'FG')}</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
