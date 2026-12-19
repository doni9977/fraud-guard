import { useState } from 'react';
import { Bell, ChevronRight, Send, ShieldCheck, Smartphone, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ResultWarning } from '../components/analysis/ResultWarning';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { RiskBadge } from '../components/ui/RiskBadge';
import { Switch } from '../components/ui/Switch';
import { btnLink, btnPrimary, btnSecondary, card, pill } from '../components/ui/styles';
import { formatDate, formatTime } from '../lib/format';
import { useHistory } from '../lib/history';
import { updateSettings, useSettings } from '../lib/settings';

interface SourceCardProps {
  icon: LucideIcon;
  title: string;
  text: string;
}

function SourceCard({ icon: Icon, title, text }: SourceCardProps) {
  const { t } = useTranslation();
  return (
    <article className={`${card} flex flex-col p-6 sm:p-8`}>
      <div className="flex items-start justify-between gap-3">
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
          <Icon aria-hidden="true" className="h-7 w-7" />
        </span>
        <span className={`${pill} bg-slate-100 text-slate-800`}>
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-slate-600" />
          {t('sources.planned')}
        </span>
      </div>
      <h2 className="mt-6 text-2xl font-medium text-slate-900">{title}</h2>
      <p className="mt-2 flex-1 text-slate-700">{text}</p>
      <div className="mt-6 flex items-center gap-3 rounded-xl bg-slate-50 p-4">
        <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-slate-400" />
        <div>
          <p className="text-sm font-semibold text-slate-900">{t('sources.plannedIntegration')}</p>
          <p className="text-xs text-slate-600">{t('sources.notAvailable')}</p>
        </div>
      </div>
      <Link to="/api-docs?endpoint=ingest" className={`${btnSecondary} mt-4 w-full`}>
        {t('sources.viewContract')}
        <ChevronRight aria-hidden="true" className="h-4 w-4" />
      </Link>
    </article>
  );
}

export function SourcesPage() {
  const { t, i18n } = useTranslation();
  const settings = useSettings();
  const history = useHistory();
  const [previewOpen, setPreviewOpen] = useState(false);
  const locale = i18n.resolvedLanguage ?? 'en';
  const external = history.filter((e) => e.source !== 'web').slice(0, 5);

  return (
    <div className="space-y-6">
      <PageHeader title={t('sources.title')} subtitle={t('sources.subtitle')} />

      <div className="grid gap-6 md:grid-cols-2">
        <SourceCard icon={Smartphone} title={t('sources.sms.title')} text={t('sources.sms.text')} />
        <SourceCard
          icon={Send}
          title={t('sources.telegram.title')}
          text={t('sources.telegram.text')}
        />
      </div>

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
        <div className="min-w-0 flex-1">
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
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900">
                    {t('sources.activity.received', { source: t(`source.${entry.source}`) })}
                  </p>
                  <p className="text-sm text-slate-600">
                    {formatDate(entry.createdAt, locale)} · {formatTime(entry.createdAt, locale)}
                  </p>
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
