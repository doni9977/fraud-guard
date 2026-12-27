import { useState } from 'react';
import { AlertTriangle, ChevronRight, Info, Lock, ShieldCheck } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getAnalysis } from '../api/analyses';
import type { Classification } from '../api/types';
import { DeleteAnalysisDialog } from '../components/analysis/DeleteAnalysisDialog';
import { FeedbackDialog } from '../components/analysis/FeedbackDialog';
import { HighlightedMessage } from '../components/analysis/HighlightedMessage';
import { IndicatorCard } from '../components/analysis/IndicatorCard';
import { ResultWarning } from '../components/analysis/ResultWarning';
import { RiskBar } from '../components/analysis/RiskBar';
import { TopTerms } from '../components/analysis/TopTerms';
import { SourceLabel } from '../components/ui/SourceLabel';
import { btnLink, btnPrimary, btnSecondary, card, eyebrow, pill } from '../components/ui/styles';
import { useAuth } from '../lib/auth';
import { errorText } from '../lib/errors';
import { formatDate, formatNumber, formatTime, percent, riskPercent } from '../lib/format';
import { toHistoryEntry, useHistory } from '../lib/history';
import { getSessionMessage } from '../lib/session';

const TONE: Record<Classification, { border: string; chip: string; text: string }> = {
  fraudulent: { border: 'border-l-red-600', chip: 'bg-red-100 text-red-700', text: 'text-red-700' },
  suspicious: {
    border: 'border-l-amber-500',
    chip: 'bg-amber-100 text-amber-800',
    text: 'text-amber-800',
  },
  safe: {
    border: 'border-l-green-600',
    chip: 'bg-green-100 text-green-700',
    text: 'text-green-800',
  },
};

export function ResultPage() {
  const { t, i18n } = useTranslation();
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const history = useHistory();
  const [reportOpen, setReportOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const local = history.find((e) => e.id === id);
  // The history keeps the last 50 analyses; an older one is opened by its address.
  const remote = useQuery({
    queryKey: ['analysis', user?.id, id],
    queryFn: () => getAnalysis(id),
    enabled: !local,
  });
  const entry = local ?? (remote.data && toHistoryEntry(remote.data));
  const locale = i18n.resolvedLanguage ?? 'en';

  if (!entry) {
    return (
      <div className={`${card} p-8`}>
        <h1 className="text-2xl font-semibold text-slate-900">{t('result.title')}</h1>
        <p role="status" className="mt-2 text-slate-700">
          {remote.isPending ? t('account.loading') : errorText(t, remote.error)}
        </p>
        <Link to="/" className={`${btnLink} mt-4`}>
          {t('result.back')}
        </Link>
      </div>
    );
  }

  const { analysis } = entry;
  const tone = TONE[analysis.classification];
  const risk = riskPercent(analysis);
  const fullText = getSessionMessage(entry.id);
  const isSafe = analysis.classification === 'safe';
  const HeaderIcon = isSafe ? ShieldCheck : AlertTriangle;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <nav aria-label={t('nav.breadcrumb')}>
          <ol className="flex items-center gap-2">
            <li>
              <Link
                to="/"
                className="-my-4 inline-block py-4 font-medium text-blue-700 hover:underline"
              >
                {t('nav.overview')}
              </Link>
            </li>
            <li aria-hidden="true">
              <ChevronRight className="h-4 w-4 text-slate-500" />
            </li>
            <li aria-current="page" className="text-slate-600">
              {t('result.title')}
            </li>
          </ol>
        </nav>
        <div className="flex flex-wrap items-center gap-3 text-slate-700">
          <span>
            {t('result.analyzedAt', {
              date: formatDate(entry.createdAt, locale),
              time: formatTime(entry.createdAt, locale),
            })}
          </span>
          <span className={`${pill} bg-blue-50 text-blue-800`}>
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-blue-700" />
            {t(`source.${entry.source}`)}
          </span>
        </div>
      </div>

      <section className={`${card} border-l-4 ${tone.border} p-6 sm:p-8`}>
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="flex min-w-0 flex-1 gap-5">
            <span
              className={`inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-xl ${tone.chip}`}
            >
              <HeaderIcon aria-hidden="true" className="h-7 w-7" />
            </span>
            <div className="min-w-0">
              <p className={`text-sm font-bold uppercase tracking-[0.14em] ${tone.text}`}>
                {t(`classification.${analysis.classification}`)}
              </p>
              <h1 className="mt-1 text-2xl font-medium text-slate-900 sm:text-3xl">
                {t(`result.headline.${analysis.classification}`)}
              </h1>
              <p className="mt-2 text-slate-600">{t('result.sub')}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-5xl font-bold tracking-tight text-slate-900">{risk}%</p>
            <p className={`font-semibold ${tone.text}`}>
              {t(`result.risk.${analysis.risk_level}`)}
            </p>
            <p className="mt-1 text-sm text-slate-600">{t('result.fraudRisk')}</p>
          </div>
        </div>
        <RiskBar position={risk} />
      </section>

      <ResultWarning classification={analysis.classification} />

      {analysis.language_supported === false && (
        <div className="flex gap-4 rounded-2xl border border-sky-200 bg-sky-50 p-5 text-sky-950">
          <Info aria-hidden="true" className="h-6 w-6 shrink-0" />
          <div>
            <p className="font-semibold">{t('result.unsupported.title')}</p>
            <p className="mt-1 text-sm">{t('result.unsupported.text')}</p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section aria-labelledby="explanation-title" className={`${card} p-6 sm:p-8`}>
            <p className={eyebrow}>{t('result.explanation.eyebrow')}</p>
            <h2 id="explanation-title" className="mt-2 text-2xl font-medium text-slate-900">
              {isSafe ? t('result.explanation.titleSafe') : t('result.explanation.title')}
            </h2>
            {analysis.indicators.length === 0 ? (
              <p className="mt-2 text-slate-700">{t('result.explanation.none')}</p>
            ) : (
              <>
                <p className="mt-1 text-slate-600">
                  {t('result.explanation.count', { count: analysis.indicators.length })}
                </p>
                <ul className="mt-6 grid gap-4 md:grid-cols-2">
                  {analysis.indicators.map((indicator, index) => (
                    <IndicatorCard key={`${indicator.type}-${index}`} indicator={indicator} />
                  ))}
                </ul>
              </>
            )}
            {!isSafe && analysis.top_terms && analysis.top_terms.length > 0 && (
              <TopTerms terms={analysis.top_terms} />
            )}
          </section>

          <section aria-labelledby="original-title" className={`${card} p-6 sm:p-8`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className={eyebrow}>{t('result.original.eyebrow')}</p>
                <h2 id="original-title" className="mt-2 text-2xl font-medium text-slate-900">
                  {t('result.original.title')}
                </h2>
              </div>
              <span className={`${pill} border border-slate-200 bg-white text-slate-800`}>
                <Lock aria-hidden="true" className="h-3.5 w-3.5" />
                {t('result.original.retention')}
              </span>
            </div>
            <p
              data-testid="message-preview"
              className="mt-6 whitespace-pre-wrap break-words rounded-xl border border-slate-200 bg-slate-50 p-5 leading-relaxed text-slate-900"
            >
              <HighlightedMessage
                text={fullText ?? entry.preview}
                fragments={analysis.indicators.map((i) => i.evidence)}
              />
            </p>
            {!fullText && (
              <p className="mt-3 text-sm text-slate-600">{t('result.original.notStored')}</p>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <section aria-labelledby="summary-title" className={`${card} p-6`}>
            <h2 id="summary-title" className="text-xl font-medium text-slate-900">
              {t('result.summary.title')}
            </h2>
            <dl className="mt-4 divide-y divide-slate-100 text-sm">
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-slate-600">{t('result.summary.source')}</dt>
                <dd className="font-semibold">
                  <SourceLabel source={entry.source} />
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-slate-600">{t('result.summary.language')}</dt>
                <dd className="font-semibold text-slate-900">
                  {t(`analyze.lang.${entry.language ?? 'auto'}`)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-slate-600">{t('result.summary.time')}</dt>
                <dd className="font-semibold text-slate-900">
                  {t('result.summary.timeValue', {
                    value: formatNumber(analysis.processing_time_ms / 1000, locale, {
                      maximumFractionDigits: 2,
                    }),
                  })}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-slate-600">{t('result.summary.model')}</dt>
                <dd className="font-semibold text-slate-900">{analysis.model_version}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-slate-600">{t('result.summary.confidence')}</dt>
                <dd className="text-right font-semibold text-slate-900">
                  {analysis.language_supported === false
                    ? t('result.summary.rulesOnly')
                    : `${percent(analysis.confidence)}%`}
                </dd>
              </div>
            </dl>
          </section>

          <section aria-labelledby="actions-title" className={`${card} p-6`}>
            <h2 id="actions-title" className="text-xl font-medium text-slate-900">
              {t('result.actions.title')}
            </h2>
            <div className="mt-4 flex flex-col gap-3">
              <Link to="/analyze" className={btnPrimary}>
                {t('result.actions.another')}
              </Link>
              <button type="button" onClick={() => setReportOpen(true)} className={btnSecondary}>
                {t('result.actions.report')}
              </button>
              <Link to="/history" className={`${btnLink} justify-center`}>
                {t('result.actions.history')}
              </Link>
              <button
                type="button"
                onClick={() => setDeleteOpen(true)}
                className={`${btnLink} justify-center text-red-700 hover:text-red-900`}
              >
                {t('result.actions.delete')}
              </button>
            </div>
          </section>
        </div>
      </div>

      <p className="flex items-center justify-center gap-2 text-center text-sm text-slate-600">
        <AlertTriangle aria-hidden="true" className="h-4 w-4 shrink-0" />
        {t('result.disclaimer')}
      </p>

      {reportOpen && (
        <FeedbackDialog analysisId={analysis.id} onClose={() => setReportOpen(false)} />
      )}
      {deleteOpen && (
        <DeleteAnalysisDialog
          id={entry.id}
          preview={entry.preview}
          onClose={() => setDeleteOpen(false)}
          onDeleted={() => navigate('/history')}
        />
      )}
    </div>
  );
}
