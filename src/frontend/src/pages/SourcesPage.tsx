import { useState } from 'react';
import { Bell, Plug, Send, ShieldCheck, Smartphone, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { listConnections } from '../api/connections';
import type { ChannelType } from '../api/types';
import { AccountRequired } from '../components/account/AccountRequired';
import { ResultWarning } from '../components/analysis/ResultWarning';
import { ConnectionList } from '../components/sources/ConnectionList';
import { ConnectDialog } from '../components/sources/SourceDialogs';
import { FormMessage } from '../components/ui/FormMessage';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { RiskBadge } from '../components/ui/RiskBadge';
import { Switch } from '../components/ui/Switch';
import { btnLink, btnPrimary, card, pill } from '../components/ui/styles';
import { useAccountQuery } from '../hooks/useAccountQuery';
import { useAuth } from '../lib/auth';
import { formatMoment } from '../lib/format';
import { useHistory } from '../lib/history';
import { updateSettings, useSettings } from '../lib/settings';

const CHANNELS: { type: ChannelType; icon: LucideIcon }[] = [
  { type: 'sms', icon: Smartphone },
  { type: 'telegram', icon: Send },
];

export function SourcesPage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const settings = useSettings();
  const history = useHistory();
  const connections = useAccountQuery(['connections'], listConnections);
  const [connecting, setConnecting] = useState<ChannelType | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const locale = i18n.resolvedLanguage ?? 'en';
  const external = history.filter((e) => e.source !== 'web').slice(0, 5);
  const reload = () => void connections.refetch();

  return (
    <div className="space-y-6">
      <PageHeader title={t('sources.title')} subtitle={t('sources.subtitle')} />

      <div className="grid gap-6 md:grid-cols-2">
        {CHANNELS.map(({ type, icon: Icon }) => (
          <article key={type} className={`${card} flex flex-col p-6 sm:p-8`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <span className="inline-flex h-14 w-14 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                <Icon aria-hidden="true" className="h-7 w-7" />
              </span>
              <span className={`${pill} bg-slate-100 text-slate-800`}>
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-slate-600" />
                {t('sources.inDevelopment')}
              </span>
            </div>
            <h2 className="mt-6 text-2xl font-medium text-slate-900">
              {t(`sources.${type}.title`)}
            </h2>
            <p className="mt-2 flex-1 text-slate-700">{t(`sources.${type}.text`)}</p>
            {user && (
              <button
                type="button"
                onClick={() => setConnecting(type)}
                aria-label={`${t('sources.connect.button')}: ${t(`source.${type}`)}`}
                className={`${btnPrimary} mt-6 w-full`}
              >
                <Plug aria-hidden="true" className="h-5 w-5" />
                {t('sources.connect.button')}
              </button>
            )}
          </article>
        ))}
      </div>

      <section aria-labelledby="connections-title" className={`${card} p-6 sm:p-8`}>
        <h2 id="connections-title" className="text-2xl font-medium text-slate-900">
          {t('sources.list.title')}
        </h2>
        <p className="mt-1 text-slate-600">{t('sources.list.subtitle')}</p>
        <div className="mt-6 border-t border-slate-200 pt-6">
          <AccountRequired reason={t('sources.list.guest')}>
            {connections.data ? (
              <ConnectionList connections={connections.data.items} onChanged={reload} />
            ) : connections.isError ? (
              <FormMessage error={connections.error} />
            ) : (
              <p className="text-slate-600">{t('account.loading')}</p>
            )}
          </AccountRequired>
        </div>
      </section>

      <div className="flex gap-4 rounded-2xl border border-sky-200 bg-sky-50 p-6">
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-800">
          <ShieldCheck aria-hidden="true" className="h-5 w-5" />
        </span>
        <div>
          <p className="font-semibold text-sky-950">{t('sources.permissionTitle')}</p>
          <p className="mt-1 text-sky-950">{t('sources.permissionText')}</p>
        </div>
      </div>

      <section className={`${card} flex flex-wrap items-center gap-4 p-6`}>
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
          <Bell aria-hidden="true" className="h-6 w-6" />
        </span>
        <div className="min-w-0 flex-1 basis-48">
          <h2 className="text-lg font-medium text-slate-900">{t('sources.warnings.title')}</h2>
          <p className="text-sm text-slate-600">{t('sources.warnings.text')}</p>
        </div>
        <Switch
          checked={settings.highRiskWarnings}
          onChange={(checked) => updateSettings({ highRiskWarnings: checked })}
          label={t('sources.warnings.title')}
        />
        <button type="button" onClick={() => setPreviewOpen(true)} className={btnLink}>
          {t('sources.warnings.preview')}
        </button>
      </section>

      <section aria-labelledby="activity-title" className={`${card} p-6 sm:p-8`}>
        <h2 id="activity-title" className="text-2xl font-medium text-slate-900">
          {t('sources.activity.title')}
        </h2>
        <p className="mt-1 text-slate-600">{t('sources.activity.subtitle')}</p>
        {external.length === 0 ? (
          <p className="mt-6 border-t border-slate-200 pt-6 text-slate-700">
            {t('sources.activity.empty')}
          </p>
        ) : (
          <ul className="mt-6 divide-y divide-slate-100 border-t border-slate-200">
            {external.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-center gap-4 py-4">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                  {entry.source === 'sms' ? (
                    <Smartphone aria-hidden="true" className="h-5 w-5" />
                  ) : (
                    <Send aria-hidden="true" className="h-5 w-5" />
                  )}
                </span>
                <div className="min-w-0 flex-1 basis-48">
                  <p className="font-semibold text-slate-900">
                    {t('sources.activity.received', { source: t(`source.${entry.source}`) })}
                  </p>
                  <p className="text-sm text-slate-600">{formatMoment(entry.createdAt, locale)}</p>
                </div>
                <RiskBadge classification={entry.classification} />
                <Link to={`/result/${entry.id}`} className={btnLink}>
                  {t('sources.activity.view')}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {connecting && (
        <ConnectDialog
          channel={connecting}
          onClose={() => setConnecting(null)}
          onChanged={reload}
        />
      )}
      {previewOpen && (
        <Modal title={t('sources.previewTitle')} onClose={() => setPreviewOpen(false)}>
          <ResultWarning classification="fraudulent" />
          <p className="mt-4 text-sm text-slate-600">{t('sources.previewNote')}</p>
          <div className="mt-6 flex justify-end">
            <button type="button" onClick={() => setPreviewOpen(false)} className={btnPrimary}>
              {t('common.close')}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
