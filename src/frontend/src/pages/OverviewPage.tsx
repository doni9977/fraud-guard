import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ChevronRight,
  Globe,
  Lock,
  Plug,
  ScanText,
  Search,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { MessageLanguage } from '../api/types';
import { AnalyzingCard } from '../components/analysis/AnalyzingCard';
import { HistoryTable } from '../components/analysis/HistoryTable';
import { MessageField } from '../components/analysis/MessageField';
import { PageHeader } from '../components/ui/PageHeader';
import {
  btnLink,
  btnPrimary,
  btnSecondary,
  card,
  eyebrow,
  focusRing,
  pill,
} from '../components/ui/styles';
import { useAnalyze } from '../hooks/useAnalyze';
import { useHistory } from '../lib/history';
import { validateMessage, type MessageError } from '../lib/validation';

const LANGUAGES: MessageLanguage[] = ['auto', 'en', 'ru', 'kk'];

interface StatProps {
  label: string;
  value: string;
  hint: string;
  icon: LucideIcon;
  tone: 'blue' | 'red' | 'sky' | 'green';
}

const TONES = {
  blue: { chip: 'bg-blue-50 text-blue-700', dot: 'bg-blue-700' },
  red: { chip: 'bg-red-50 text-red-700', dot: 'bg-red-600' },
  sky: { chip: 'bg-sky-50 text-sky-700', dot: 'bg-sky-700' },
  green: { chip: 'bg-green-50 text-green-700', dot: 'bg-green-600' },
};

function StatCard({ label, value, hint, icon: Icon, tone }: StatProps) {
  return (
    <div className={`${card} p-6`}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-700">{label}</p>
        <span
          className={`inline-flex h-11 w-11 items-center justify-center rounded-lg ${TONES[tone].chip}`}
        >
          <Icon aria-hidden="true" className="h-5 w-5" />
        </span>
      </div>
      <p className="mt-2 text-4xl font-bold tracking-tight text-slate-900">{value}</p>
      <p className="mt-4 flex items-center gap-2 text-sm text-slate-700">
        <span aria-hidden="true" className={`h-2 w-2 rounded-full ${TONES[tone].dot}`} />
        {hint}
      </p>
    </div>
  );
}

export function OverviewPage() {
  const { t } = useTranslation();
  const history = useHistory();
  const { analyze, isPending, errorKind } = useAnalyze();
  const [message, setMessage] = useState('');
  const [language, setLanguage] = useState<MessageLanguage>('auto');
  const [validationError, setValidationError] = useState<MessageError | null>(null);

  if (isPending) return <AnalyzingCard />;

  const now = new Date();
  const thisMonth = history.filter((e) => {
    const d = new Date(e.createdAt);
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  });
  const average =
    history.length > 0
      ? `${((history.reduce((sum, e) => sum + e.confidence, 0) / history.length) * 100).toFixed(1)}%`
      : t('overview.stats.noData');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const error = validateMessage(message);
    setValidationError(error);
    if (!error) analyze({ message: message.trim(), language });
  };

  const errorText = validationError
    ? t(`errors.${validationError}`)
    : errorKind
      ? t(`errors.${errorKind}`)
      : null;

  return (
    <div className="space-y-8">
      <PageHeader
        title={t('overview.title')}
        subtitle={t('overview.subtitle')}
        actions={
          <Link to="/analyze" className={btnPrimary}>
            <Search aria-hidden="true" className="h-5 w-5" />
            {t('overview.cta')}
          </Link>
        }
      />

      <section aria-label={t('overview.statsNote')}>
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label={t('overview.stats.analyzed')}
            value={String(thisMonth.length)}
            hint={t('overview.stats.analyzedHint')}
            icon={ScanText}
            tone="blue"
          />
          <StatCard
            label={t('overview.stats.highRisk')}
            value={String(thisMonth.filter((e) => e.classification === 'fraudulent').length)}
            hint={t('overview.stats.highRiskHint')}
            icon={AlertTriangle}
            tone="red"
          />
          <StatCard
            label={t('overview.stats.avgConfidence')}
            value={average}
            hint={t('overview.stats.avgConfidenceHint')}
            icon={ShieldCheck}
            tone="sky"
          />
          <StatCard
            label={t('overview.stats.sources')}
            value="0"
            hint={t('overview.stats.sourcesHint')}
            icon={Plug}
            tone="green"
          />
        </div>
        <p className="mt-3 text-sm text-slate-600">{t('overview.statsNote')}</p>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section aria-labelledby="quick-title" className={`${card} p-6 sm:p-8 lg:col-span-2`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className={eyebrow}>{t('overview.quick.eyebrow')}</p>
              <h2 id="quick-title" className="mt-2 text-2xl font-medium text-slate-900">
                {t('overview.quick.title')}
              </h2>
              <p className="mt-1 text-slate-600">{t('overview.quick.subtitle')}</p>
            </div>
            <span className={`${pill} border border-slate-200 bg-white text-slate-800`}>
              <Lock aria-hidden="true" className="h-3.5 w-3.5" />
              {t('overview.quick.private')}
            </span>
          </div>

          <form noValidate onSubmit={handleSubmit} className="mt-6">
            <MessageField
              id="quick-message"
              value={message}
              onChange={(value) => {
                setMessage(value);
                setValidationError(null);
              }}
              error={errorText}
              rows={5}
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
              <label className="inline-flex items-center gap-2 text-slate-800">
                <Globe aria-hidden="true" className="h-5 w-5 text-slate-600" />
                <span className="sr-only">{t('analyze.language')}</span>
                <select
                  value={language}
                  onChange={(event) => setLanguage(event.target.value as MessageLanguage)}
                  className={`min-h-12 rounded-lg bg-transparent pr-2 font-medium ${focusRing}`}
                >
                  {LANGUAGES.map((lng) => (
                    <option key={lng} value={lng}>
                      {t(`analyze.lang.${lng}`)}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex flex-wrap items-center gap-4">
                <Link to="/history" className={btnLink}>
                  {t('overview.quick.viewHistory')}
                </Link>
                <button type="submit" className={btnPrimary}>
                  <ScanText aria-hidden="true" className="h-5 w-5" />
                  {t('analyze.button')}
                </button>
              </div>
            </div>
          </form>
        </section>

        <aside className="flex flex-col justify-center rounded-2xl border border-sky-200 bg-sky-50 p-6 sm:p-8">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-sky-100 text-sky-800">
            <ShieldCheck aria-hidden="true" className="h-6 w-6" />
          </span>
          <h2 className="mt-5 text-lg font-semibold text-sky-950">{t('overview.safety.title')}</h2>
          <p className="mt-2 leading-relaxed text-sky-950">{t('overview.safety.text')}</p>
        </aside>
      </div>

      <section aria-labelledby="recent-title" className={card}>
        <div className="flex flex-wrap items-start justify-between gap-4 p-6 sm:p-8">
          <div>
            <h2 id="recent-title" className="text-2xl font-medium text-slate-900">
              {t('overview.recent.title')}
            </h2>
            <p className="mt-1 text-slate-600">{t('overview.recent.subtitle')}</p>
          </div>
          <Link to="/history" className={btnSecondary}>
            {t('overview.recent.viewAll')}
            <ChevronRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>
        {history.length === 0 ? (
          <p className="border-t border-slate-200 px-6 py-8 text-slate-600 sm:px-8">
            {t('overview.recent.empty')}
          </p>
        ) : (
          <HistoryTable entries={history.slice(0, 5)} />
        )}
      </section>
    </div>
  );
}
