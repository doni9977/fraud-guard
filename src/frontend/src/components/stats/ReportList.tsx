import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { listReports } from '../../api/stats';
import { useAccountQuery } from '../../hooks/useAccountQuery';
import { formatMoment } from '../../lib/format';
import { FormMessage } from '../ui/FormMessage';
import { RiskBadge } from '../ui/RiskBadge';
import { btnSecondary } from '../ui/styles';

const PAGE_SIZE = 10;

/** Results that users called wrong: the material for the next training. */
export function ReportList() {
  const { t, i18n } = useTranslation();
  const [page, setPage] = useState(0);
  const { data, error } = useAccountQuery(['reports', page], () =>
    listReports(PAGE_SIZE, page * PAGE_SIZE),
  );
  const locale = i18n.resolvedLanguage ?? 'en';

  if (!data) {
    return (
      <div className="p-6 sm:px-8">
        {error ? (
          <FormMessage error={error} />
        ) : (
          <p className="text-slate-600">{t('account.loading')}</p>
        )}
      </div>
    );
  }
  if (data.total === 0) {
    return <p className="p-6 text-slate-700 sm:px-8">{t('admin.reports.empty')}</p>;
  }
  return (
    <>
      <ul className="divide-y divide-slate-100">
        {data.items.map((report) => (
          <li key={report.id} className="space-y-2 px-6 py-5 sm:px-8">
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
              <RiskBadge classification={report.analysis.classification} />
              <ArrowRight aria-label={t('admin.reports.corrected')} className="h-4 w-4" />
              <RiskBadge classification={report.correct_label} />
              <span className="ml-auto">{formatMoment(report.created_at, locale)}</span>
            </div>
            <p className="break-words text-slate-900">{report.analysis.preview}</p>
            {report.comment && (
              <p className="break-words border-l-2 border-slate-300 pl-3 text-slate-700">
                {report.comment}
              </p>
            )}
            <p className="text-sm text-slate-600">
              {t(`source.${report.analysis.source}`)} · {report.analysis.model_version}
            </p>
          </li>
        ))}
      </ul>
      {data.total > PAGE_SIZE && (
        <div className="flex justify-end gap-2 border-t border-slate-200 px-6 py-4">
          <button
            type="button"
            onClick={() => setPage(page - 1)}
            disabled={page === 0}
            className={btnSecondary}
          >
            {t('history.previous')}
          </button>
          <button
            type="button"
            onClick={() => setPage(page + 1)}
            disabled={(page + 1) * PAGE_SIZE >= data.total}
            className={btnSecondary}
          >
            {t('history.next')}
          </button>
        </div>
      )}
    </>
  );
}
