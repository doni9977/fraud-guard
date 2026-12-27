import { useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { Classification, DayCounts } from '../../api/types';
import { CLASSIFICATIONS, formatDay, formatNumber } from '../../lib/format';
import { focusRing, innerRing } from '../ui/styles';
import { axisTicks, CLASS_FILL, countAll } from './counts';

/** From the axis upwards: the heights of the lowest class are the easiest to compare. */
const STACK: Classification[] = ['fraudulent', 'suspicious', 'safe'];
const LABELS = 6;

/** Dates come as YYYY-MM-DD in the time zone of the viewer, so they must not be read as UTC. */
function parseDay(date: string): Date {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year!, month! - 1, day);
}

export function TrendChart({ days }: { days: DayCounts[] }) {
  const { t, i18n } = useTranslation();
  const [active, setActive] = useState<number | null>(null);
  const locale = i18n.resolvedLanguage ?? 'en';
  const ticks = axisTicks(Math.max(...days.map(countAll)));
  const top = ticks[ticks.length - 1]!;
  const labelStep = Math.ceil(days.length / LABELS);
  const selected = active === null ? undefined : days[active];
  const center = (index: number) => ((index + 0.5) / days.length) * 100;

  const shortDate = (date: string) => formatDay(parseDay(date), locale, 'short');
  const longDate = (date: string) => formatDay(parseDay(date), locale, 'long');

  const handleKey = (event: KeyboardEvent) => {
    const last = days.length - 1;
    const moves: Record<string, number | null> = {
      ArrowLeft: Math.max(0, (active ?? last + 1) - 1),
      ArrowRight: Math.min(last, (active ?? -1) + 1),
      Home: 0,
      End: last,
      Escape: null,
    };
    if (!(event.key in moves)) return;
    event.preventDefault();
    setActive(moves[event.key]!);
  };

  return (
    <div>
      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-700">
        {CLASSIFICATIONS.map((c) => (
          <li key={c} className="flex items-center gap-2">
            <span aria-hidden="true" className={`h-3 w-3 rounded-sm ${CLASS_FILL[c]}`} />
            {t(`classification.${c}`)}
          </li>
        ))}
      </ul>

      <div
        role="group"
        tabIndex={0}
        aria-label={t('stats.trend.chart')}
        onKeyDown={handleKey}
        onBlur={() => setActive(null)}
        onPointerLeave={(event) => {
          if (event.pointerType === 'mouse') setActive(null);
        }}
        className={`relative mt-6 rounded-lg pl-10 ${focusRing}`}
      >
        <div className="relative h-56">
          {ticks.map((tick) => (
            <div
              key={tick}
              aria-hidden="true"
              className={`absolute inset-x-0 border-t ${tick === 0 ? 'border-slate-400' : 'border-slate-200'}`}
              style={{ bottom: `${(tick / top) * 100}%` }}
            >
              <span className="absolute right-full -translate-y-1/2 pr-2 text-xs tabular-nums text-slate-600">
                {formatNumber(tick, locale)}
              </span>
            </div>
          ))}
          <div aria-hidden="true" className="absolute inset-0 flex">
            {days.map((day, index) => {
              const total = countAll(day);
              return (
                <div
                  key={day.date}
                  data-testid="trend-day"
                  onPointerEnter={() => setActive(index)}
                  onPointerDown={() => setActive(index)}
                  className={`flex min-w-0 flex-1 flex-col items-center justify-end ${
                    index === active ? 'bg-slate-900/5' : ''
                  }`}
                >
                  {total > 0 && (
                    <div
                      style={{ height: `${(total / top) * 100}%` }}
                      className="flex min-h-1 w-3/4 max-w-6 flex-col-reverse gap-0.5 overflow-hidden rounded-t"
                    >
                      {STACK.filter((c) => day[c] > 0).map((c) => (
                        <span
                          key={c}
                          style={{ flexGrow: day[c] }}
                          className={`min-h-0.5 ${CLASS_FILL[c]}`}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {selected && (
            <div
              role="status"
              style={{ left: `${center(active!)}%`, transform: `translateX(-${center(active!)}%)` }}
              className="pointer-events-none absolute bottom-full z-10 mb-2 w-max rounded-xl border border-slate-200 bg-white p-3 text-sm shadow-lg"
            >
              <p className="text-slate-600">{longDate(selected.date)}</p>
              <p className="mt-1 font-semibold text-slate-900">
                {t('stats.analyses', { count: countAll(selected) })}
              </p>
              <ul className="mt-2 space-y-1">
                {CLASSIFICATIONS.map((c) => (
                  <li key={c} className="flex items-center gap-2 text-slate-600">
                    <span aria-hidden="true" className={`h-0.5 w-3 ${CLASS_FILL[c]}`} />
                    <span className="font-semibold tabular-nums text-slate-900">{selected[c]}</span>
                    {t(`classification.${c}`)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <div aria-hidden="true" className="relative mt-2 h-5 text-xs text-slate-600">
          {days.map((day, index) => {
            const fromEnd = days.length - 1 - index;
            if (fromEnd % labelStep !== 0) return null;
            return (
              <span
                key={day.date}
                style={{ left: `${center(index)}%` }}
                // A phone has room for every second label only.
                className={`absolute -translate-x-1/2 whitespace-nowrap ${(fromEnd / labelStep) % 2 ? 'max-sm:hidden' : ''}`}
              >
                {shortDate(day.date)}
              </span>
            );
          })}
        </div>
      </div>

      <details className="mt-4">
        <summary
          className={`inline-flex min-h-12 cursor-pointer items-center rounded-md font-semibold text-blue-700 hover:underline ${focusRing}`}
        >
          {t('stats.trend.table')}
        </summary>
        <div
          role="region"
          aria-label={t('stats.trend.table')}
          tabIndex={0} // scrolling with the keyboard
          className={`mt-2 max-h-80 overflow-auto rounded-xl border border-slate-200 ${innerRing} focus-visible:outline-blue-700`}
        >
          <table className="w-full text-left text-sm tabular-nums">
            <thead className="sticky top-0 bg-slate-50 text-slate-700">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">
                  {t('history.columns.date')}
                </th>
                {CLASSIFICATIONS.map((c) => (
                  <th key={c} scope="col" className="px-4 py-3 text-right font-semibold">
                    {t(`classification.${c}`)}
                  </th>
                ))}
                <th scope="col" className="px-4 py-3 text-right font-semibold">
                  {t('stats.total')}
                </th>
              </tr>
            </thead>
            <tbody>
              {[...days].reverse().map((day) => (
                <tr key={day.date} className="border-t border-slate-100">
                  <th
                    scope="row"
                    className="whitespace-nowrap px-4 py-2 font-normal text-slate-800"
                  >
                    {longDate(day.date)}
                  </th>
                  {CLASSIFICATIONS.map((c) => (
                    <td key={c} className="px-4 py-2 text-right text-slate-800">
                      {day[c]}
                    </td>
                  ))}
                  <td className="px-4 py-2 text-right font-semibold text-slate-900">
                    {countAll(day)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
