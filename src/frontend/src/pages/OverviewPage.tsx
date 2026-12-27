import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ChevronRight,
  Gauge,
  Globe,
  Lock,
  Plug,
  ScanText,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { listConnections } from '../api/connections';
import { getStats } from '../api/stats';
import type { DayCounts, MessageLanguage } from '../api/types';
import { AnalyzingCard } from '../components/analysis/AnalyzingCard';
import { HistoryTable } from '../components/analysis/HistoryTable';
import { MessageField } from '../components/analysis/MessageField';
import { countAll, sumClasses } from '../components/stats/counts';
import { TrendChart } from '../components/stats/TrendChart';
import { PageHeader } from '../components/ui/PageHeader';
import { StatCard } from '../components/ui/StatCard';
import {
  btnLink,
  btnPrimary,
  btnSecondary,
  card,
  eyebrow,
  focusRing,
  pill,
} from '../components/ui/styles';
import { useAccountQuery } from '../hooks/useAccountQuery';
import { useAnalyze } from '../hooks/useAnalyze';
import { useAuth } from '../lib/auth';
import { formatNumber, formatShare, riskPercent } from '../lib/format';
import { useHistory } from '../lib/history';
import { validateMessage, type MessageError } from '../lib/validation';

const LANGUAGES: MessageLanguage[] = ['auto', 'en', 'ru', 'kk'];
const DAYS = 30;

interface Summary {
  /** In the last 30 days. */
  checked: number;
  fraudulent: number;
  /** Average of all stored analyses, null when there are none. */
  risk: number | null;
  sources: number;
  trend?: DayCounts[];
}

/** An account is counted on the server, a guest from the history of this browser. null: not loaded. */
function useSummary(): Summary | null {
  const { status } = useAuth();
  const history = useHistory();
  const stats = useAccountQuery(['stats', DAYS], () => getStats(DAYS));
  const connections = useAccountQuery(['connections'], listConnections);

  if (status === 'guest') {
    const since = new Date();
    since.setHours(0, 0, 0, 0);
    since.setDate(since.getDate() - DAYS + 1);
    const recent = history.filter((e) => Date.parse(e.createdAt) >= since.getTime());
    return {
      checked: recent.length,
      fraudulent: recent.filter((e) => e.classification === 'fraudulent').length,
      risk: history.length
        ? history.reduce((sum, e) => sum + riskPercent(e), 0) / history.length / 100
        : null,
      sources: 0,
    };
  }
  if (!stats.data || !connections.data) return null;
  const counts = sumClasses(stats.data.trend);
  return {
    checked: countAll(counts),
    fraudulent: counts.fraudulent,
    risk: stats.data.average_risk,
    sources: connections.data.items.filter((c) => c.status === 'active').length,
    trend: stats.data.trend,
  };
}

export function OverviewPage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const history = useHistory();
  const summary = useSummary();
  const { analyze, isPending, failure } = useAnalyze();
  const [message, setMessage] = useState('');
  const [language, setLanguage] = useState<MessageLanguage>('auto');
  const [validationError, setValidationError] = useState<MessageError | null>(null);

  if (isPending) return <AnalyzingCard />;

  const locale = i18n.resolvedLanguage ?? 'en';
  const show = (value: number | undefined) =>
    value === undefined ? '…' : formatNumber(value, locale);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const error = validateMessage(message);
    setValidationError(error);
    if (!error) analyze({ message: message.trim(), language });
  };

  const errorText = validationError ? t(`errors.${validationError}`) : failure;
  const note = t(user ? 'overview.statsNoteAccount' : 'overview.statsNote');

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

      <section aria-label={note}>
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label={t('overview.stats.analyzed')}
            value={show(summary?.checked)}
            hint={t('overview.stats.period')}
            icon={ScanText}
            tone="blue"
          />
          <StatCard
            label={t('overview.stats.highRisk')}
            value={show(summary?.fraudulent)}
            hint={t('overview.stats.period')}
            icon={AlertTriangle}
            tone="red"
          />
          <StatCard
            label={t('overview.stats.avgRisk')}
            value={summary ? formatShare(summary.risk, locale) : '…'}
            hint={t('overview.stats.avgRiskHint')}
            icon={Gauge}
            tone="sky"
          />
          <StatCard
            label={t('overview.stats.sources')}
            value={show(summary?.sources)}
            hint={t(user ? 'overview.stats.sourcesHint' : 'overview.stats.sourcesGuest')}
            icon={Plug}
            tone="green"
          />
        </div>
        <p className="mt-3 text-sm text-slate-600">{note}</p>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section
          aria-labelledby="quick-title"
          className={`${card} min-w-0 p-6 sm:p-8 lg:col-span-2`}
        >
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
              <label className="inline-flex max-w-full items-center gap-2 text-slate-800">
                <Globe aria-hidden="true" className="h-5 w-5 text-slate-600" />
                <span className="sr-only">{t('analyze.language')}</span>
                <select
                  value={language}
                  onChange={(event) => setLanguage(event.target.value as MessageLanguage)}
                  className={`min-h-12 min-w-0 rounded-lg bg-transparent pr-2 font-medium ${focusRing}`}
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

      {summary?.trend && summary.checked > 0 && (
        <section aria-labelledby="trend-title" className={`${card} p-6 sm:p-8`}>
          <h2 id="trend-title" className="mb-5 text-2xl font-medium text-slate-900">
            {t('stats.trend.title')}
          </h2>
          <TrendChart days={summary.trend} />
        </section>
      )}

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
