import { useState, type FormEvent } from 'react';
import { Lock, ScanText, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Classification, MessageLanguage } from '../api/types';
import { AnalyzingCard } from '../components/analysis/AnalyzingCard';
import { MessageField } from '../components/analysis/MessageField';
import { PageHeader } from '../components/ui/PageHeader';
import {
  btnPrimary,
  btnSecondary,
  card,
  eyebrow,
  focusRing,
  input,
  label as labelClass,
  pill,
} from '../components/ui/styles';
import { useAnalyze } from '../hooks/useAnalyze';
import { CLASSIFICATIONS } from '../lib/format';
import { validateMessage, type MessageError } from '../lib/validation';
import { EXAMPLE_MESSAGES } from '../mocks/fixtures';

const LANGUAGES: MessageLanguage[] = ['auto', 'en', 'ru', 'kk'];

type FormError = MessageError | 'consent';

export function AnalyzePage() {
  const { t } = useTranslation();
  const { analyze, isPending, errorKind } = useAnalyze();
  const [message, setMessage] = useState('');
  const [language, setLanguage] = useState<MessageLanguage>('auto');
  const [consent, setConsent] = useState(false);
  const [formError, setFormError] = useState<FormError | null>(null);

  if (isPending) return <AnalyzingCard />;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const error: FormError | null = validateMessage(message) ?? (consent ? null : 'consent');
    setFormError(error);
    if (!error) analyze({ message: message.trim(), language });
  };

  const messageError =
    formError && formError !== 'consent'
      ? t(`errors.${formError}`)
      : errorKind
        ? t(`errors.${errorKind}`)
        : null;

  const fillExample = (kind: Classification) => {
    setMessage(EXAMPLE_MESSAGES[kind]);
    setFormError(null);
  };

  const steps = [
    { title: t('analyze.how.s1'), text: t('analyze.how.s1d') },
    { title: t('analyze.how.s2'), text: t('analyze.how.s2d') },
    { title: t('analyze.how.s3'), text: t('analyze.how.s3d') },
  ];

  return (
    <div>
      <PageHeader title={t('analyze.title')} subtitle={t('analyze.subtitle')} />

      <div className="grid gap-6 lg:grid-cols-3">
        <section aria-labelledby="details-title" className={`${card} p-6 sm:p-8 lg:col-span-2`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="details-title" className="text-2xl font-medium text-slate-900">
                {t('analyze.detailsTitle')}
              </h2>
              <p className="mt-1 text-slate-600">{t('analyze.detailsSubtitle')}</p>
            </div>
            <span className={`${pill} border border-slate-200 bg-white text-slate-800`}>
              <Lock aria-hidden="true" className="h-3.5 w-3.5" />
              {t('analyze.encrypted')}
            </span>
          </div>

          <form noValidate onSubmit={handleSubmit} className="mt-6 space-y-4">
            <MessageField
              id="message-input"
              value={message}
              onChange={(value) => {
                setMessage(value);
                setFormError(null);
              }}
              error={messageError}
              rows={9}
            />

            <div className="-mt-2 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-slate-600">{t('analyze.examples')}</span>
              {CLASSIFICATIONS.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => fillExample(kind)}
                  className={`min-h-10 rounded-lg border border-slate-200 bg-white px-3 font-semibold text-slate-800 hover:bg-slate-50 ${focusRing}`}
                >
                  {t(`classification.${kind}`)}
                </button>
              ))}
            </div>

            <div className="grid gap-4 pt-2 sm:grid-cols-2">
              <div>
                <label htmlFor="message-language" className={labelClass}>
                  {t('analyze.language')}
                </label>
                <select
                  id="message-language"
                  value={language}
                  onChange={(event) => setLanguage(event.target.value as MessageLanguage)}
                  className={input}
                >
                  {LANGUAGES.map((lng) => (
                    <option key={lng} value={lng}>
                      {t(`analyze.lang.${lng}`)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="message-source" className={labelClass}>
                  {t('analyze.source')}
                </label>
                <select id="message-source" defaultValue="web" className={input}>
                  <option value="web">{t('analyze.sourceOptions.web')}</option>
                  <option value="sms" disabled>
                    {t('analyze.sourceOptions.sms')}
                  </option>
                  <option value="telegram" disabled>
                    {t('analyze.sourceOptions.telegram')}
                  </option>
                </select>
              </div>
            </div>

            <div>
              <label className="flex min-h-12 cursor-pointer items-center gap-3 text-slate-900">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(event) => {
                    setConsent(event.target.checked);
                    if (formError === 'consent') setFormError(null);
                  }}
                  aria-invalid={formError === 'consent'}
                  aria-describedby="consent-error"
                  className="h-5 w-5 rounded accent-blue-700"
                />
                {t('analyze.consent')}
              </label>
              <p id="consent-error" role="alert" className="text-sm font-medium text-red-700">
                {formError === 'consent' ? t('errors.consent') : ''}
              </p>
            </div>

            <div className="flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setMessage('');
                  setFormError(null);
                }}
                className={btnSecondary}
              >
                {t('analyze.clear')}
              </button>
              <button type="submit" className={btnPrimary}>
                <ScanText aria-hidden="true" className="h-5 w-5" />
                {t('analyze.run')}
              </button>
            </div>
          </form>

          <div className="mt-8 border-t border-slate-200 pt-8">
            <div className="flex gap-4 rounded-2xl border border-sky-200 bg-sky-50 p-5">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-800">
                <ShieldCheck aria-hidden="true" className="h-5 w-5" />
              </span>
              <div>
                <p className="font-semibold text-sky-950">{t('analyze.privacyTitle')}</p>
                <p className="mt-1 text-sm text-sky-950">{t('analyze.privacyText')}</p>
              </div>
            </div>
          </div>
        </section>

        <aside aria-labelledby="how-title" className={`${card} h-fit p-6 sm:p-8`}>
          <p className={eyebrow}>{t('analyze.how.eyebrow')}</p>
          <h2 id="how-title" className="mt-2 text-2xl font-medium text-slate-900">
            {t('analyze.how.title')}
          </h2>
          <p className="mt-2 text-slate-600">{t('analyze.how.subtitle')}</p>
          <ol className="mt-8 space-y-6">
            {steps.map((step, index) => (
              <li key={step.title} className="relative flex gap-4">
                {index < steps.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="absolute left-5 top-11 h-[calc(100%-1rem)] w-px bg-blue-200"
                  />
                )}
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-blue-200 bg-blue-50 font-semibold text-blue-700">
                  {index + 1}
                </span>
                <div>
                  <p className="font-semibold text-slate-900">{step.title}</p>
                  <p className="mt-1 text-sm text-slate-600">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </div>
  );
}
