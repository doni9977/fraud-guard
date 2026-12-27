import { useState, type FormEvent } from 'react';
import { KeyRound } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { requestPasswordReset } from '../api/account';
import { AuthCard } from '../components/account/AuthCard';
import { Field } from '../components/ui/Field';
import { FormMessage } from '../components/ui/FormMessage';
import { btnLink, btnPrimary } from '../components/ui/styles';

export function ForgotPasswordPage() {
  const { t, i18n } = useTranslation();
  const [email, setEmail] = useState('');
  const mutation = useMutation({
    mutationFn: () => requestPasswordReset(email, i18n.resolvedLanguage ?? 'en'),
  });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    mutation.mutate();
  };

  return (
    <AuthCard
      icon={KeyRound}
      title={t('account.forgot.title')}
      subtitle={t('account.forgot.subtitle')}
    >
      <form noValidate onSubmit={handleSubmit} className="space-y-5">
        <Field
          label={t('account.email')}
          type="email"
          autoComplete="username"
          value={email}
          onChange={(value) => {
            setEmail(value);
            mutation.reset();
          }}
        />
        <FormMessage
          error={mutation.error}
          success={mutation.isSuccess && t('account.forgot.sent')}
        />
        {mutation.isSuccess && import.meta.env.DEV && (
          <p className="text-sm text-slate-600">{t('account.forgot.devHint')}</p>
        )}
        <button
          type="submit"
          disabled={!email || mutation.isPending || mutation.isSuccess}
          className={`${btnPrimary} w-full`}
        >
          {t('account.forgot.submit')}
        </button>
      </form>
      <Link to="/login" className={`${btnLink} mt-4`}>
        {t('account.forgot.back')}
      </Link>
    </AuthCard>
  );
}
