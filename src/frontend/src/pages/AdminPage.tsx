import { useState, type ReactNode } from 'react';
import { Gauge, MessageSquareWarning, ScanText, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getAdminStats, type Period } from '../api/stats';
import { AccountRequired } from '../components/account/AccountRequired';
import { ClassShares } from '../components/stats/ClassShares';
import { countAll, sumClasses } from '../components/stats/counts';
import { ModelTable } from '../components/stats/ModelTable';
import { PeriodSwitch } from '../components/stats/PeriodSwitch';
import { ReportList } from '../components/stats/ReportList';
import { TrendChart } from '../components/stats/TrendChart';
import { FormMessage } from '../components/ui/FormMessage';
import { PageHeader } from '../components/ui/PageHeader';
import { StatCard } from '../components/ui/StatCard';
import { card } from '../components/ui/styles';
import { useAccountQuery } from '../hooks/useAccountQuery';
import { useAuth } from '../lib/auth';
import { formatNumber, formatShare } from '../lib/format';

function Section({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <section className={`${card} overflow-hidden`}>
      <div className="p-6 sm:p-8">
        <h2 className="text-2xl font-medium text-slate-900">{title}</h2>
        <p className="mt-1 text-slate-600">{text}</p>
      </div>
      {children}
    </section>
  );
}

function Dashboard() {
  const { t, i18n } = useTranslation();
  const [days, setDays] = useState<Period>(30);
  const { data, error, isPlaceholderData } = useAccountQuery(['admin-stats', days], () =>
    getAdminStats(days),
  );
  const locale = i18n.resolvedLanguage ?? 'en';

  if (!data) {
    return error ? (
      <FormMessage error={error} />
    ) : (
      <p className="text-slate-600">{t('account.loading')}</p>
    );
  }

  const period = sumClasses(data.trend);
  const checked = countAll(period);
  const { feedback } = data;

  return (
    <div className="space-y-8">
      <PeriodSwitch value={days} onChange={setDays} />

      <div
        className={`grid gap-6 lg:grid-cols-3 ${isPlaceholderData ? 'opacity-60 transition-opacity' : ''}`}
      >
        <section
          aria-labelledby="trend-title"
          className={`${card} min-w-0 p-6 sm:p-8 lg:col-span-2`}
        >
          <h2 id="trend-title" className="mb-5 text-xl font-medium text-slate-900">
            {t('stats.trend.title')}
          </h2>
          {checked > 0 ? (
            <TrendChart days={data.trend} />
          ) : (
            <p className="text-slate-700">{t('stats.trend.empty')}</p>
          )}
        </section>

        <section aria-labelledby="shares-title" className={`${card} p-6 sm:p-8`}>
          <h2 id="shares-title" className="text-xl font-medium text-slate-900">
            {t('stats.shares')}
          </h2>
          <p className="mb-6 mt-4">
            <span className="block text-5xl font-bold tracking-tight text-slate-900">
              {formatShare(checked ? period.fraudulent / checked : null, locale)}
            </span>
            <span className="mt-1 block text-sm text-slate-600">
              {t('stats.fraudShare', { count: checked })}
            </span>
          </p>
          <ClassShares counts={period} />
        </section>
      </div>

      <section aria-labelledby="all-time-title">
        <h2 id="all-time-title" className="mb-4 text-xl font-medium text-slate-900">
          {t('admin.allTime')}
        </h2>
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label={t('overview.stats.analyzed')}
            value={formatNumber(data.total, locale)}
            hint={(['web', 'telegram', 'sms'] as const)
              .map((source) => `${t(`source.${source}`)} ${data.by_source[source]}`)
              .join(' · ')}
            icon={ScanText}
            tone="blue"
          />
          <StatCard
            label={t('admin.users')}
            value={formatNumber(data.users, locale)}
            hint={t('admin.activeSources', { count: data.active_connections })}
            icon={Users}
            tone="green"
          />
          <StatCard
            label={t('admin.confidence')}
            value={formatShare(data.average_confidence, locale)}
            hint={t('admin.risk', { value: formatShare(data.average_risk, locale) })}
            icon={Gauge}
            tone="sky"
          />
          <StatCard
            label={t('admin.reports.title')}
            value={formatNumber(feedback.total, locale)}
            hint={t('admin.reports.errors', {
              alarms: feedback.false_positives,
              missed: feedback.false_negatives,
            })}
            icon={MessageSquareWarning}
            tone="red"
          />
        </div>
      </section>

      <Section title={t('admin.models.title')} text={t('admin.models.text')}>
        <ModelTable models={data.models} />
      </Section>

      <Section title={t('admin.reports.title')} text={t('admin.reports.text')}>
        <div className="border-t border-slate-200">
          <ReportList />
        </div>
      </Section>
    </div>
  );
}

export function AdminPage() {
  const { t } = useTranslation();
  const { user } = useAuth();

  return (
    <div>
      <PageHeader title={t('admin.title')} subtitle={t('admin.subtitle')} />
      {user?.role === 'admin' ? (
        <Dashboard />
      ) : (
        <section className={`${card} p-6 sm:p-8`}>
          <AccountRequired reason={t('admin.only')}>
            <p className="text-slate-800">{t('admin.only')}</p>
          </AccountRequired>
        </section>
      )}
    </div>
  );
}
