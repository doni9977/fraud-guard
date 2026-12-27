import { useState, type FormEvent } from 'react';
import { LogIn } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { signIn } from '../api/account';
import { AuthCard } from '../components/account/AuthCard';
import { Field } from '../components/ui/Field';
import { FormMessage } from '../components/ui/FormMessage';
import { btnLink, btnPrimary } from '../components/ui/styles';
import { useAuth } from '../lib/auth';

export function LoginPage() {
  const { t } = useTranslation();
  const { state } = useLocation();
  const auth = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const mutation = useMutation({ mutationFn: signIn });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    mutation.mutate({ email, password });
  };

  return (
    <AuthCard
      icon={LogIn}
      title={t('account.signIn.title')}
      subtitle={t('account.signIn.subtitle')}
    >
      {auth.status === 'guest' && auth.expired && (
        <p
          role="status"
          className="mb-5 rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm font-medium text-sky-950"
        >
          {t('account.expired')}
        </p>
      )}
      <form noValidate onSubmit={handleSubmit} className="space-y-5">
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
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
        />
        <FormMessage error={mutation.error} />
        <button
          type="submit"
          disabled={!email || !password || mutation.isPending}
          className={`${btnPrimary} w-full`}
        >
          {t('account.signIn.submit')}
        </button>
      </form>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4">
        <Link to="/register" state={state} className={btnLink}>
          {t('account.signUp.submit')}
        </Link>
        <Link to="/forgot-password" className={btnLink}>
          {t('account.signIn.forgot')}
        </Link>
      </div>
    </AuthCard>
  );
}
