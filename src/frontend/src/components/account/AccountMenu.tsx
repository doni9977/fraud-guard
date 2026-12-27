import { LogOut } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { signOut } from '../../api/account';
import { restoreSession } from '../../api/client';
import { useAuth } from '../../lib/auth';
import { errorText } from '../../lib/errors';
import { initials } from '../../lib/format';
import { btnPrimary, btnSecondary, focusRing } from '../ui/styles';

/** Who is signed in, at the bottom of the sidebar. */
export function AccountMenu() {
  const { t } = useTranslation();
  const { status, user } = useAuth();
  const retry = useMutation({ mutationFn: restoreSession });
  const leave = useMutation({ mutationFn: signOut });

  if (user) {
    return (
      <div className="px-1">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-blue-700"
          >
            {initials(user.name || user.email)}
          </span>
          <Link to="/settings" className={`min-w-0 flex-1 rounded-lg py-0.5 ${focusRing}`}>
            <span
              data-testid="sidebar-user-name"
              className="block truncate font-semibold text-slate-900"
            >
              {user.name || t(`account.role.${user.role}`)}
            </span>
            <span className="block truncate text-sm text-slate-600">{user.email}</span>
          </Link>
          <button
            type="button"
            onClick={() => leave.mutate()}
            disabled={leave.isPending}
            aria-label={t('account.signOut')}
            title={t('account.signOut')}
            className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 ${focusRing}`}
          >
            <LogOut aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>
        {leave.isError && (
          <p role="alert" className="mt-2 text-sm font-medium text-red-700">
            {errorText(t, leave.error)}
          </p>
        )}
      </div>
    );
  }

  if (status === 'offline') {
    return (
      <div className="px-1">
        <p className="text-sm text-slate-700">{t('account.offline')}</p>
        <button
          type="button"
          onClick={() => retry.mutate()}
          disabled={retry.isPending}
          className={`${btnSecondary} mt-3 w-full`}
        >
          {t('account.retry')}
        </button>
      </div>
    );
  }

  if (status === 'loading') {
    return <p className="px-1 text-sm text-slate-600">{t('account.loading')}</p>;
  }

  return (
    <div className="px-1">
      <p className="font-semibold text-slate-900">{t('account.guest')}</p>
      <p className="text-sm text-slate-600">{t('account.guestHint')}</p>
      <Link to="/login" className={`${btnPrimary} mt-3 w-full`}>
        {t('account.signIn.submit')}
      </Link>
    </div>
  );
}
