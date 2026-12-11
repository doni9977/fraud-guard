import { useEffect, useState } from 'react';
import { Check, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { card, eyebrow } from '../ui/styles';

export function AnalyzingCard() {
  const { t } = useTranslation();
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const start = Date.now();
    const timer = setInterval(() => setElapsed(Date.now() - start), 120);
    return () => clearInterval(timer);
  }, []);

  const step = elapsed < 400 ? 0 : elapsed < 1000 ? 1 : 2;
  const progress = Math.min(92, 15 + elapsed / 18);
  const steps = [t('analyze.progress.s1'), t('analyze.progress.s2'), t('analyze.progress.s3')];

  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div
        role="status"
        aria-live="polite"
        className={`${card} w-full max-w-2xl p-8 text-center sm:p-12`}
      >
        <div className="relative mx-auto mb-8 h-28 w-28">
          <div className="absolute inset-0 animate-spin rounded-full border-4 border-blue-100 border-t-blue-700 motion-reduce:animate-none" />
          <div className="absolute inset-3 flex items-center justify-center rounded-full bg-blue-50">
            <ShieldCheck aria-hidden="true" className="h-10 w-10 text-blue-700" />
          </div>
        </div>
        <p className={eyebrow}>{t('analyze.progress.eyebrow')}</p>
        <h1 className="mt-3 text-3xl font-semibold text-slate-900">
          {t('analyze.progress.title')}
        </h1>
        <p className="mx-auto mt-3 max-w-md text-slate-600">{t('analyze.progress.text')}</p>

        <div className="mt-8 h-2 overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
          <div
            className="h-full rounded-full bg-blue-700 transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
        <ol className="mt-4 flex flex-col justify-between gap-2 text-sm sm:flex-row">
          {steps.map((label, index) => (
            <li
              key={label}
              className={`inline-flex items-center justify-center gap-2 ${
                index < step
                  ? 'text-green-800'
                  : index === step
                    ? 'font-semibold text-blue-700'
                    : 'text-slate-600'
              }`}
            >
              {index < step ? (
                <Check aria-hidden="true" className="h-4 w-4" />
              ) : (
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 rounded-full ${index === step ? 'bg-blue-700' : 'bg-slate-300'}`}
                />
              )}
              {label}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
