import { useMemo, useState } from 'react';
import { Download, Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Classification, MessageSource } from '../api/types';
import { HistoryTable } from '../components/analysis/HistoryTable';
import { PageHeader } from '../components/ui/PageHeader';
import { btnLink, btnSecondary, card, input } from '../components/ui/styles';
import { CLASSIFICATIONS, localDateKey, percent } from '../lib/format';
import { useHistory, type HistoryEntry } from '../lib/history';

export const PAGE_SIZE = 10;
const SOURCES: MessageSource[] = ['web', 'sms', 'telegram'];

function toCsv(entries: HistoryEntry[]): string {
  const escape = (value: string) => `"${value.replace(/"/g, '""')}"`;
  const rows = entries.map((e) =>
    [e.createdAt, e.source, escape(e.preview), e.classification, `${percent(e.confidence)}%`].join(
      ',',
    ),
  );
  return ['date,source,preview,classification,confidence', ...rows].join('\n');
}

function downloadCsv(entries: HistoryEntry[]) {
  if (typeof URL.createObjectURL !== 'function') return;
  const blob = new Blob([toCsv(entries)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `fraudguard-history-${localDateKey(new Date().toISOString())}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function HistoryPage() {
  const { t } = useTranslation();
  const history = useHistory();
  const [query, setQuery] = useState('');
  const [classification, setClassification] = useState<Classification | ''>('');
  const [source, setSource] = useState<MessageSource | ''>('');
  const [date, setDate] = useState('');
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return history.filter(
      (e) =>
        (!q || e.preview.toLowerCase().includes(q)) &&
        (!classification || e.classification === classification) &&
        (!source || e.source === source) &&
        (!date || localDateKey(e.createdAt) === date),
    );
  }, [history, query, classification, source, date]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pageCount - 1);
  const visible = filtered.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);
  const hasFilters = Boolean(query || classification || source || date);

  const resetPage =
    <T,>(setter: (v: T) => void) =>
    (value: T) => {
      setter(value);
      setPage(0);
    };

  return (
    <div>
      <PageHeader
        title={t('history.title')}
        subtitle={t('history.subtitle')}
        actions={
          <button
            type="button"
            onClick={() => downloadCsv(filtered)}
            disabled={filtered.length === 0}
            className={btnSecondary}
          >
            <Download aria-hidden="true" className="h-5 w-5" />
            {t('history.export')}
          </button>
        }
      />

      <section className={card} aria-label={t('history.title')}>
        <div className="grid gap-3 p-6 md:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_1fr_auto]">
          <div className="relative md:col-span-2 xl:col-span-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => resetPage(setQuery)(event.target.value)}
              placeholder={t('history.search')}
              aria-label={t('history.searchLabel')}
              className={`${input} pl-12`}
            />
          </div>
          <select
            value={classification}
            onChange={(event) =>
              resetPage(setClassification)(event.target.value as Classification | '')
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
            value={source}
            onChange={(event) => resetPage(setSource)(event.target.value as MessageSource | '')}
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
            value={date}
            onChange={(event) => resetPage(setDate)(event.target.value)}
            aria-label={t('history.dateLabel')}
            className={input}
          />
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setClassification('');
                setSource('');
                setDate('');
                setPage(0);
              }}
              className={btnLink}
            >
              <X aria-hidden="true" className="h-4 w-4" />
              {t('history.clearFilters')}
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <p className="border-t border-slate-200 px-6 py-10 text-slate-700">
            {t('history.empty')}
          </p>
        ) : filtered.length === 0 ? (
          <p className="border-t border-slate-200 px-6 py-10 text-slate-700">
            {t('history.noMatches')}
          </p>
        ) : (
          <>
            <HistoryTable entries={visible} detailed />
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-6 py-4">
              <p className="text-sm text-slate-700" aria-live="polite">
                {t('history.showing', {
                  from: current * PAGE_SIZE + 1,
                  to: current * PAGE_SIZE + visible.length,
                  total: filtered.length,
                })}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPage(current - 1)}
                  disabled={current === 0}
                  className={btnSecondary}
                >
                  {t('history.previous')}
                </button>
                <button
                  type="button"
                  onClick={() => setPage(current + 1)}
                  disabled={current >= pageCount - 1}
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
