import { useCallback, useRef, useState } from 'react';
import { AlertTriangle, Bell } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useDismiss } from '../../hooks/useDismiss';
import { formatDate, formatTime, percent } from '../../lib/format';
import {
  markAllNotificationsRead,
  markNotificationRead,
  useNotifications,
} from '../../lib/notifications';
import { btnLink, focusRing, iconButton } from '../ui/styles';

export function NotificationsMenu() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const notifications = useNotifications();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, close, ref);

  const unread = notifications.filter((n) => !n.read).length;
  const locale = i18n.resolvedLanguage ?? 'en';

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={t('notifications.open')}
        aria-expanded={open}
        aria-haspopup="true"
        className={`${iconButton} relative`}
      >
        <Bell aria-hidden="true" className="h-5 w-5" />
        {unread > 0 && (
          <>
            <span
              aria-hidden="true"
              className="absolute right-2.5 top-2.5 h-2.5 w-2.5 rounded-full bg-red-600 ring-2 ring-white"
            />
            <span className="sr-only">{t('notifications.unread', { count: unread })}</span>
          </>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label={t('notifications.title')}
          className="absolute right-0 z-40 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-2 shadow-xl"
        >
          <div className="flex items-center justify-between gap-2 px-3 py-2">
            <h2 className="font-semibold text-slate-900">{t('notifications.title')}</h2>
            {unread > 0 && (
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className={`${btnLink} text-sm`}
              >
                {t('notifications.markAll')}
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <p className="px-3 pb-4 pt-1 text-sm text-slate-600">{t('notifications.empty')}</p>
          ) : (
            <ul className="max-h-96 overflow-y-auto">
              {notifications.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => {
                      markNotificationRead(n.id);
                      setOpen(false);
                      navigate(`/result/${n.analysisId}`);
                    }}
                    className={`flex w-full gap-3 rounded-xl p-3 text-left hover:bg-slate-50 ${focusRing} ${
                      n.read ? '' : 'bg-blue-50/60'
                    }`}
                  >
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-700">
                      <AlertTriangle aria-hidden="true" className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-slate-900">
                        {t('notifications.highRisk')}
                      </span>
                      <span className="block text-sm text-slate-700">
                        {t('notifications.body', {
                          source: t(`source.${n.source}`),
                          confidence: percent(n.confidence),
                        })}
                      </span>
                      <span className="block text-xs text-slate-600">
                        {formatDate(n.createdAt, locale)} · {formatTime(n.createdAt, locale)}
                      </span>
                    </span>
                    {!n.read && (
                      <span
                        aria-hidden="true"
                        className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-blue-700"
                      />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
