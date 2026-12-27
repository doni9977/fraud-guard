import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet, useLocation } from 'react-router-dom';
import { useHistorySync } from '../../hooks/useHistorySync';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export function AppShell() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  useHistorySync();

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo?.(0, 0);
  }, [pathname]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3 focus:shadow"
      >
        {t('nav.skip')}
      </a>
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="flex min-h-screen flex-col lg:pl-72">
        <Topbar onOpenMenu={() => setMenuOpen(true)} />
        <main
          id="main"
          tabIndex={-1}
          className="flex-1 px-4 py-8 focus:outline-none sm:px-8 lg:px-12 lg:py-10"
        >
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
        <footer className="border-t border-slate-200 px-4 py-6 text-sm text-slate-600 sm:px-8 lg:px-12">
          <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-2">
            <span>{t('app.footer')}</span>
            <span>{t('app.footerRight')}</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
