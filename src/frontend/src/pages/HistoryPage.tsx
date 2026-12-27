import { useState } from 'react';
import { Download, Search, X } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { Classification, MessageSource } from '../api/types';
import { HistoryTable } from '../components/analysis/HistoryTable';
import { FormMessage } from '../components/ui/FormMessage';
import { PageHeader } from '../components/ui/PageHeader';
import { btnLink, btnSecondary, card, input } from '../components/ui/styles';
import { PAGE_SIZE, useHistoryPage, type HistoryFilters } from '../hooks/useHistoryPage';
import { toCsv } from '../lib/csv';
import { CLASSIFICATIONS, formatNumber, localDateKey } from '../lib/format';
import type { HistoryEntry } from '../lib/history';

const SOURCES: MessageSource[] = ['web', 'sms', 'telegram'];
const NO_FILTERS: HistoryFilters = { query: '', classification: '', source: '', date: '' };

function downloadCsv(entries: HistoryEntry[]) {
  if (typeof URL.createObjectURL !== 'function') return;
  // Without the byte order mark Excel shows Russian and Kazakh letters wrong.
  const blob = new Blob(['\uFEFF', toCsv(entries)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `fraudguard-history-${localDateKey(new Date().toISOString())}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function HistoryPage() {
  const { t, i18n } = useTranslation();
  const [filters, setFilters] = useState(NO_FILTERS);
  const [page, setPage] = useState(0);
  const { entries, total, error, loadAll } = useHistoryPage(filters, page);
  const download = useMutation({ mutationFn: loadAll, onSuccess: downloadCsv });

  const lastPage = Math.max(0, Math.ceil(total / PAGE_SIZE) - 1);
  // The last entry of the last page was deleted.
  if (entries && page > lastPage) setPage(lastPage);

  const hasFilters = Object.values(filters).some(Boolean);
  const change = (next: Partial<HistoryFilters>) => {
    setFilters({ ...filters, ...next });
    setPage(0);
  };
  const number = (value: number) => formatNumber(value, i18n.resolvedLanguage ?? 'en');

  return (
    <div>
      <PageHeader
        title={t('history.title')}
        subtitle={t('history.subtitle')}
        actions={
          <button
            type="button"
            onClick={() => download.mutate()}
            disabled={total === 0 || download.isPending}
            className={btnSecondary}
          >
            <Download aria-hidden="true" className="h-5 w-5" />
            {t('history.export')}
          </button>
        }
      />
      {download.isError && (
        <div className="mb-4">
          <FormMessage error={download.error} />
        </div>
      )}

      <section className={card} aria-label={t('history.title')}>
        <div className="grid gap-3 p-6 md:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_1fr_auto]">
          <div className="relative md:col-span-2 xl:col-span-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500"
            />
            <input
              type="search"
              value={filters.query}
              maxLength={100}
              onChange={(event) => change({ query: event.target.value })}
              placeholder={t('history.search')}
              aria-label={t('history.searchLabel')}
              className={`${input} pl-12`}
            />
          </div>
          <select
            value={filters.classification}
            onChange={(event) =>
              change({ classification: event.target.value as Classification | '' })
            }
            aria-label={t('history.classificationLabel')}
            className={input}
          >
            <option value="">{t('history.allClassifications')}</option>
            {CLASSIFICATIONS.map((c) => (
              <option key={c} value={c}>
                {t(`classification.${c}`)}
              </option>
            ))}
          </select>
          <select
            value={filters.source}
            onChange={(event) => change({ source: event.target.value as MessageSource | '' })}
            aria-label={t('history.sourceLabel')}
            className={input}
          >
            <option value="">{t('history.allSources')}</option>
            {SOURCES.map((s) => (
              <option key={s} value={s}>
                {t(`source.${s}`)}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={filters.date}
            onChange={(event) => change({ date: event.target.value })}
            aria-label={t('history.dateLabel')}
            className={input}
          />
          {hasFilters && (
            <button type="button" onClick={() => change(NO_FILTERS)} className={btnLink}>
              <X aria-hidden="true" className="h-4 w-4" />
              {t('history.clearFilters')}
            </button>
          )}
        </div>

        {error && (
          <div className="px-6 pb-6">
            <FormMessage error={error} />
          </div>
        )}
        {!entries ? (
          !error && (
            <p className="border-t border-slate-200 px-6 py-10 text-slate-600">
              {t('account.loading')}
            </p>
          )
        ) : total === 0 ? (
          <p className="border-t border-slate-200 px-6 py-10 text-slate-700">
            {t(hasFilters ? 'history.noMatches' : 'history.empty')}
          </p>
        ) : (
          <>
            <HistoryTable entries={entries} detailed />
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-6 py-4">
              <p className="text-sm text-slate-700" aria-live="polite">
                {t('history.showing', {
                  from: number(page * PAGE_SIZE + 1),
                  to: number(page * PAGE_SIZE + entries.length),
                  total: number(total),
                })}
              </p>
              <div className="flex gap-2">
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
                  disabled={page >= lastPage}
                  className={btnSecondary}
                >
                  {t('history.next')}
                </button>
              </div>
            </div>
          </>
        )}
      </section>
      <p className="mt-3 text-sm text-slate-600">{t('history.hint')}</p>
    </div>
  );
}
