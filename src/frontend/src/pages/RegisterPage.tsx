import { useState, type FormEvent } from 'react';
import { UserPlus } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { register } from '../api/account';
import { AuthCard } from '../components/account/AuthCard';
import { Field } from '../components/ui/Field';
import { FormMessage } from '../components/ui/FormMessage';
import { btnLink, btnPrimary } from '../components/ui/styles';

export function RegisterPage() {
  const { t } = useTranslation();
  const { state } = useLocation();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const mutation = useMutation({ mutationFn: register });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    mutation.mutate({ name, email, password });
  };

  return (
    <AuthCard
      icon={UserPlus}
      title={t('account.signUp.title')}
      subtitle={t('account.signUp.subtitle')}
    >
      <form noValidate onSubmit={handleSubmit} className="space-y-5">
        <Field
          label={t('account.nameOptional')}
          autoComplete="name"
          maxLength={80}
          value={name}
          onChange={setName}
        />
        <Field
          label={t('account.email')}
          type="email"
          autoComplete="username"
          value={email}
          onChange={setEmail}
        />
        <Field
          label={t('account.password')}
          type="password"
          autoComplete="new-password"
          hint={t('account.passwordHint')}
          value={password}
          onChange={setPassword}
        />
        <FormMessage error={mutation.error} />
        <button
          type="submit"
          disabled={!email || !password || mutation.isPending}
          className={`${btnPrimary} w-full`}
        >
          {t('account.signUp.submit')}
        </button>
      </form>
      <p className="mt-6 text-sm text-slate-600">{t('account.signUp.movesHistory')}</p>
      <p className="mt-2 flex flex-wrap items-center gap-x-2 text-slate-700">
        {t('account.signUp.haveAccount')}
        <Link to="/login" state={state} className={btnLink}>
          {t('account.signIn.submit')}
        </Link>
      </p>
    </AuthCard>
  );
}
