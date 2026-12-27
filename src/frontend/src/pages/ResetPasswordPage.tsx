import { useEffect, useState, type FormEvent } from 'react';
import { KeyRound } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { resetPassword } from '../api/account';
import { AuthCard } from '../components/account/AuthCard';
import { Field } from '../components/ui/Field';
import { FormMessage } from '../components/ui/FormMessage';
import { btnLink, btnPrimary } from '../components/ui/styles';

export function ResetPasswordPage() {
  const { t } = useTranslation();
  const { hash, pathname } = useLocation();
  const navigate = useNavigate();
  const [token] = useState(() => new URLSearchParams(hash.slice(1)).get('token'));
  const [password, setPassword] = useState('');
  const mutation = useMutation({ mutationFn: () => resetPassword(token ?? '', password) });

  // The link gives access to the account until it is used, so it must not stay in the browser history.
  useEffect(() => {
    if (hash) navigate(pathname, { replace: true });
  }, [hash, pathname, navigate]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    mutation.mutate();
  };

  return (
    <AuthCard
      icon={KeyRound}
      title={t('account.reset.title')}
      subtitle={t(token ? 'account.reset.subtitle' : 'account.reset.noToken')}
    >
      {token && !mutation.isSuccess && (
        <form noValidate onSubmit={handleSubmit} className="space-y-5">
          <Field
            label={t('account.newPassword')}
            type="password"
            autoComplete="new-password"
            hint={t('account.passwordHint')}
            value={password}
            onChange={setPassword}
          />
          <FormMessage error={mutation.error} />
          <button
            type="submit"
            disabled={!password || mutation.isPending}
            className={`${btnPrimary} w-full`}
          >
            {t('account.reset.submit')}
          </button>
        </form>
      )}
      <FormMessage success={mutation.isSuccess && t('account.reset.done')} />
      {mutation.isSuccess ? (
        <Link to="/login" className={`${btnPrimary} mt-6 w-full`}>
          {t('account.signIn.submit')}
        </Link>
      ) : (
        <Link to="/forgot-password" className={`${btnLink} mt-4`}>
          {t('account.reset.again')}
        </Link>
      )}
    </AuthCard>
  );
}
