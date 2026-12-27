import { useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { changePassword, deleteAccount, signOut } from '../../api/account';
import type { User } from '../../api/types';
import { Field } from '../ui/Field';
import { FormMessage } from '../ui/FormMessage';
import { Modal } from '../ui/Modal';
import { btnDanger, btnPrimary, btnSecondary } from '../ui/styles';

function PasswordForm({ user }: { user: User }) {
  const { t } = useTranslation();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const mutation = useMutation({
    mutationFn: () => changePassword(current, next),
    onSuccess: () => {
      setCurrent('');
      setNext('');
    },
  });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    mutation.mutate();
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-5">
      {/* Tells a password manager which account the new password belongs to. */}
      <input type="email" autoComplete="username" value={user.email} readOnly hidden />
      <div className="grid gap-5 md:grid-cols-2">
        <Field
          label={t('account.currentPassword')}
          type="password"
          autoComplete="current-password"
          value={current}
          onChange={setCurrent}
        />
        <Field
          label={t('account.newPassword')}
          type="password"
          autoComplete="new-password"
          hint={t('account.passwordHint')}
          value={next}
          onChange={setNext}
        />
      </div>
      <FormMessage
        error={mutation.error}
        success={mutation.isSuccess && t('settings.security.changed')}
      />
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={!current || !next || mutation.isPending}
          className={btnPrimary}
        >
          {t('settings.security.change')}
        </button>
      </div>
    </form>
  );
}

function DeleteAccountDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  const mutation = useMutation({ mutationFn: () => deleteAccount(password) });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    mutation.mutate();
  };

  return (
    <Modal title={t('settings.security.deleteConfirmTitle')} onClose={onClose} size="sm">
      <form noValidate onSubmit={handleSubmit} className="space-y-5">
        <p className="text-slate-700">{t('settings.security.deleteText')}</p>
        <Field
          label={t('account.currentPassword')}
          type="password"
          autoComplete="current-password"
          data-autofocus
          value={password}
          onChange={setPassword}
        />
        <FormMessage error={mutation.error} />
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" onClick={onClose} className={btnSecondary}>
            {t('common.cancel')}
          </button>
          <button type="submit" disabled={!password || mutation.isPending} className={btnDanger}>
            {t('settings.security.delete')}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function SecuritySettings({ user }: { user: User }) {
  const { t } = useTranslation();
  const [deleting, setDeleting] = useState(false);
  const leave = useMutation({ mutationFn: signOut });

  return (
    <>
      <PasswordForm user={user} />
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-6">
        <div>
          <p className="font-semibold text-slate-900">{t('settings.security.signOutTitle')}</p>
          <p className="text-sm text-slate-600">{t('settings.security.signOutText')}</p>
        </div>
        <button
          type="button"
          onClick={() => leave.mutate()}
          disabled={leave.isPending}
          className={btnSecondary}
        >
          {t('account.signOut')}
        </button>
        <FormMessage error={leave.error} />
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 p-5">
        <div className="min-w-0 flex-1 basis-64">
          <p className="font-semibold text-red-950">{t('settings.security.deleteTitle')}</p>
          <p className="text-sm text-red-900">{t('settings.security.deleteText')}</p>
        </div>
        <button type="button" onClick={() => setDeleting(true)} className={btnDanger}>
          {t('settings.security.delete')}
        </button>
      </div>
      {deleting && <DeleteAccountDialog onClose={() => setDeleting(false)} />}
    </>
  );
}
