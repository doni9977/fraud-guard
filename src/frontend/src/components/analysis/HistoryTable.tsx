import { useState } from 'react';
import { Check, ChevronRight, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { formatDate, formatTime, percent, riskPercent } from '../../lib/format';
import type { HistoryEntry } from '../../lib/history';
import { RiskBadge } from '../ui/RiskBadge';
import { SourceLabel } from '../ui/SourceLabel';
import { focusRing } from '../ui/styles';
import { DeleteAnalysisDialog } from './DeleteAnalysisDialog';

interface HistoryTableProps {
  entries: HistoryEntry[];
  detailed?: boolean;
}

export function HistoryTable({ entries, detailed = false }: HistoryTableProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState<HistoryEntry | null>(null);
  const locale = i18n.resolvedLanguage ?? 'en';
  const th = 'px-6 py-3 text-xs font-semibold uppercase tracking-wider text-slate-600';
  const action = `inline-flex h-12 w-12 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 ${focusRing}`;

  return (
    <div className="relative overflow-x-auto">
      {deleting && (
        <DeleteAnalysisDialog
          id={deleting.id}
          preview={deleting.preview}
          onClose={() => setDeleting(null)}
        />
      )}
      <table className="w-full min-w-[46rem] border-collapse text-left text-sm">
        <thead className="border-y border-slate-200 bg-slate-50">
          <tr>
            <th scope="col" className={th}>
              {t('history.columns.date')}
            </th>
            <th scope="col" className={th}>
              {t('history.columns.source')}
            </th>
            <th scope="col" className={th}>
              {t('history.columns.message')}
            </th>
            <th scope="col" className={th}>
              {t('history.columns.classification')}
            </th>
            <th scope="col" className={th}>
              {t('history.columns.risk')}
            </th>
            {detailed && (
              <th scope="col" className={`max-2xl:hidden ${th}`}>
                {t('history.columns.status')}
              </th>
            )}
            <th scope="col" className={th}>
              <span className="sr-only">{t('history.columns.open')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr
              key={entry.id}
              onClick={() => navigate(`/result/${entry.id}`)}
              className="cursor-pointer border-b border-slate-100 last:border-b-0 hover:bg-slate-50"
            >
              <td className="whitespace-nowrap px-6 py-4">
                <time dateTime={entry.createdAt} className="font-semibold text-slate-900">
                  {formatDate(entry.createdAt, locale)}
                </time>
                {detailed && (
                  <span className="block text-xs text-slate-600">
                    {formatTime(entry.createdAt, locale)}
                  </span>
                )}
              </td>
              <td className="whitespace-nowrap px-6 py-4">
                <SourceLabel source={entry.source} />
              </td>
              <td className="max-w-xs truncate px-6 py-4 text-slate-800">{entry.preview}</td>
              <td className="px-6 py-4">
                <RiskBadge classification={entry.classification} />
              </td>
              <td className="px-6 py-4 font-semibold text-slate-900">
                {riskPercent(entry)}%
                {detailed && entry.analysis.language_supported !== false && (
                  <span className="block whitespace-nowrap text-xs font-normal text-slate-600">
                    {t('history.confidence', { value: percent(entry.confidence) })}
                  </span>
                )}
              </td>
              {detailed && (
                <td className="whitespace-nowrap px-6 py-4 max-2xl:hidden">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-green-800">
                    <Check aria-hidden="true" className="h-4 w-4" />
                    {t('history.status')}
                  </span>
                </td>
              )}
              <td className="whitespace-nowrap px-4 py-2 text-right">
                {detailed && (
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      setDeleting(entry);
                    }}
                    aria-label={`${t('history.delete.confirm')}: ${entry.preview}`}
                    title={t('history.delete.confirm')}
                    className={action}
                  >
                    <Trash2 aria-hidden="true" className="h-5 w-5" />
                  </button>
                )}
                <Link
                  to={`/result/${entry.id}`}
                  onClick={(event) => event.stopPropagation()}
                  aria-label={`${t('history.open')}: ${entry.preview}`}
                  className={action}
                >
                  <ChevronRight aria-hidden="true" className="h-5 w-5" />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
