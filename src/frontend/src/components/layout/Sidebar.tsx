import {
  Code2,
  History,
  LayoutGrid,
  MoreHorizontal,
  Plug,
  Search,
  Settings,
  ShieldCheck,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { USE_MOCK } from '../../config';
import { initials, useSettings } from '../../lib/settings';
import { focusRing, iconButton } from '../ui/styles';

interface NavItem {
  to: string;
  labelKey: string;
  icon: LucideIcon;
  match: (path: string) => boolean;
}

const NAV: NavItem[] = [
  { to: '/', labelKey: 'nav.overview', icon: LayoutGrid, match: (p) => p === '/' },
  {
    to: '/analyze',
    labelKey: 'nav.analyze',
    icon: Search,
    match: (p) => p.startsWith('/analyze') || p.startsWith('/result'),
  },
  {
    to: '/history',
    labelKey: 'nav.history',
    icon: History,
    match: (p) => p.startsWith('/history'),
  },
  { to: '/sources', labelKey: 'nav.sources', icon: Plug, match: (p) => p.startsWith('/sources') },
  { to: '/api-docs', labelKey: 'nav.api', icon: Code2, match: (p) => p.startsWith('/api-docs') },
  {
    to: '/settings',
    labelKey: 'nav.settings',
    icon: Settings,
    match: (p) => p.startsWith('/settings'),
  },
];

export function Logo() {
  const { t } = useTranslation();
  return (
    <Link to="/" className={`flex items-center gap-3 rounded-lg ${focusRing}`}>
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-blue-700 text-white shadow-md shadow-blue-700/30">
        <ShieldCheck aria-hidden="true" className="h-6 w-6" />
      </span>
      <span>
        <span className="block text-xl font-bold leading-tight text-slate-900">
          {t('app.name')}
        </span>
        <span className="block text-[10px] font-semibold uppercase leading-tight tracking-[0.14em] text-slate-600">
          {t('app.tagline')}
        </span>
      </span>
    </Link>
  );
}

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const settings = useSettings();
  const name = settings.profile.name.trim() || t('user.defaultName');

  return (
    <>
      {open && (
        <div
          aria-hidden="true"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-slate-200 bg-white transition-transform lg:translate-x-0 ${
          open ? 'translate-x-0' : 'invisible -translate-x-full lg:visible'
        }`}
      >
        <div className="flex items-center justify-between px-6 pb-6 pt-8">
          <Logo />
          <button
            type="button"
            onClick={onClose}
            aria-label={t('nav.closeMenu')}
            className={`${iconButton} lg:hidden`}
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label={t('nav.label')} className="flex-1 overflow-y-auto px-4">
          <p className="px-3 pb-3 text-xs font-semibold uppercase tracking-[0.14em] text-slate-600">
            {t('nav.workspace')}
          </p>
          <ul className="space-y-1">
            {NAV.map((item) => {
              const active = item.match(pathname);
              const Icon = item.icon;
              return (
                <li key={item.to} className="relative">
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute -left-4 top-1/2 h-8 w-1 -translate-y-1/2 rounded-r bg-blue-700"
                    />
                  )}
                  <Link
                    to={item.to}
                    aria-current={active ? 'page' : undefined}
                    className={`flex min-h-12 items-center gap-3 rounded-xl px-3 font-medium transition ${focusRing} ${
                      active ? 'bg-blue-50 text-blue-700' : 'text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    <Icon aria-hidden="true" className="h-5 w-5" />
                    {t(item.labelKey)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="space-y-4 border-t border-slate-200 p-4">
          <div
            title={USE_MOCK ? t('app.demoModeHint') : undefined}
            className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold ${
              USE_MOCK
                ? 'border-amber-200 bg-amber-50 text-amber-900'
                : 'border-green-200 bg-green-50 text-green-800'
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-2.5 w-2.5 rounded-full ${USE_MOCK ? 'bg-amber-500' : 'bg-green-600'}`}
            />
            {USE_MOCK ? t('app.demoMode') : t('app.apiMode')}
          </div>
          <div className="flex items-center gap-3 px-1">
            <span
              aria-hidden="true"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-blue-700"
            >
              {initials(settings.profile.name, 'FG')}
            </span>
            <div className="min-w-0 flex-1">
              <p data-testid="sidebar-user-name" className="truncate font-semibold text-slate-900">
                {name}
              </p>
              <p className="truncate text-sm text-slate-600">{t('user.accountType')}</p>
            </div>
            <Link
              to="/settings"
              aria-label={t('user.openSettings')}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 ${focusRing}`}
            >
              <MoreHorizontal aria-hidden="true" className="h-5 w-5" />
            </Link>
          </div>
        </div>
      </aside>
    </>
  );
}
