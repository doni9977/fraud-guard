import { useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { updateProfile } from '../../api/account';
import type { User } from '../../api/types';
import { formatDate } from '../../lib/format';
import { Field } from '../ui/Field';
import { FormMessage } from '../ui/FormMessage';
import { btnPrimary } from '../ui/styles';

export function ProfileForm({ user }: { user: User }) {
  const { t, i18n } = useTranslation();
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [password, setPassword] = useState('');
  const emailChanged = email.trim().toLowerCase() !== user.email;

  const mutation = useMutation({
    mutationFn: () =>
      updateProfile({ name, email, ...(emailChanged ? { current_password: password } : {}) }),
    onSuccess: () => setPassword(''),
  });

  const edit = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    mutation.reset();
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    mutation.mutate();
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-5">
      <div className="grid gap-5 md:grid-cols-2">
        <Field
          label={t('account.name')}
          autoComplete="name"
          maxLength={80}
          value={name}
          onChange={edit(setName)}
        />
        <Field
          label={t('account.email')}
          type="email"
          autoComplete="email"
          value={email}
          onChange={edit(setEmail)}
        />
      </div>
      {emailChanged && (
        <Field
          label={t('account.currentPassword')}
          type="password"
          autoComplete="current-password"
          hint={t('settings.profile.passwordForEmail')}
          value={password}
          onChange={edit(setPassword)}
        />
      )}
      <p className="text-sm text-slate-600">
        {t('settings.profile.about', {
          role: t(`account.role.${user.role}`),
          date: formatDate(user.created_at, i18n.resolvedLanguage ?? 'en'),
        })}
      </p>
      <FormMessage
        error={mutation.error}
        success={mutation.isSuccess && t('settings.profile.saved')}
      />
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={!email || (emailChanged && !password) || mutation.isPending}
          className={btnPrimary}
        >
          {t('settings.profile.save')}
        </button>
      </div>
    </form>
  );
}
