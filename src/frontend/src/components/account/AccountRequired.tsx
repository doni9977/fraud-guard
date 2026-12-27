import type { ReactNode } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { restoreSession } from '../../api/client';
import { useAuth } from '../../lib/auth';
import { btnPrimary, btnSecondary } from '../ui/styles';
import type { ReturnState } from './GuestOnly';

/** Shows the children to a signed-in user. Others see why they cannot use this part and what to do. */
export function AccountRequired({ reason, children }: { reason: string; children: ReactNode }) {
  const { t } = useTranslation();
  const { status } = useAuth();
  const { pathname } = useLocation();
  const retry = useMutation({ mutationFn: restoreSession });
  const returnState: ReturnState = { from: pathname };

  if (status === 'signedIn') return children;
  if (status === 'loading') return <p className="text-slate-600">{t('account.loading')}</p>;
  if (status === 'offline') {
    return (
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-slate-800">{t('account.offline')}</p>
        <button
          type="button"
          onClick={() => retry.mutate()}
          disabled={retry.isPending}
          className={btnSecondary}
        >
          {t('account.retry')}
        </button>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <p className="min-w-0 flex-1 basis-64 text-slate-800">{reason}</p>
      <div className="flex flex-wrap gap-3">
        <Link to="/login" state={returnState} className={btnPrimary}>
          {t('account.signIn.submit')}
        </Link>
        <Link to="/register" state={returnState} className={btnSecondary}>
          {t('account.signUp.submit')}
        </Link>
      </div>
    </div>
  );
}
