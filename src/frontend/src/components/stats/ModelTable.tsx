import { useTranslation } from 'react-i18next';
import type { ModelInfo } from '../../api/types';
import { formatDate, formatNumber, formatShare } from '../../lib/format';
import { innerRing } from '../ui/styles';

const METRICS = ['precision', 'recall', 'f1_macro', 'fpr'] as const;

/** Versions of the model with the quality measured before the release and the reports of the users since then. */
export function ModelTable({ models }: { models: ModelInfo[] }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? 'en';
  const head = 'px-6 py-3 text-xs font-semibold uppercase tracking-wider text-slate-600';
  const number = 'px-6 py-4 text-right tabular-nums text-slate-900';

  return (
    <div
      role="region"
      aria-label={t('admin.models.title')}
      tabIndex={0} // scrolling with the keyboard
      className={`relative overflow-x-auto ${innerRing} focus-visible:outline-blue-700`}
    >
      <table className="w-full min-w-[52rem] text-left text-sm">
        <thead className="border-y border-slate-200 bg-slate-50">
          <tr>
            <th scope="col" className={head}>
              {t('admin.models.version')}
            </th>
            <th scope="col" className={head}>
              {t('admin.models.registered')}
            </th>
            <th scope="col" className={`${head} text-right`}>
              {t('admin.models.analyses')}
            </th>
            {METRICS.map((metric) => (
              <th key={metric} scope="col" className={`${head} text-right`}>
                {t(`admin.models.${metric}`)}
              </th>
            ))}
            <th scope="col" className={`${head} text-right`}>
              {t('admin.models.reports')}
            </th>
          </tr>
        </thead>
        <tbody>
          {models.map((model) => (
            <tr key={model.version} className="border-b border-slate-100 last:border-b-0">
              <th scope="row" className="px-6 py-4 font-semibold text-slate-900">
                {model.version}
                <span className="block font-normal text-slate-600">{model.algorithm}</span>
              </th>
              <td className="whitespace-nowrap px-6 py-4 text-slate-800">
                {formatDate(model.registered_at, locale)}
              </td>
              <td className={number}>{formatNumber(model.analyses, locale)}</td>
              {METRICS.map((metric) => (
                <td key={metric} className={number}>
                  {formatShare(model.test_metrics?.[metric] ?? null, locale)}
                </td>
              ))}
              <td className={number}>{formatNumber(model.feedback.total, locale)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
