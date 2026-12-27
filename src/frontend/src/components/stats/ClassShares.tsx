import { useTranslation } from 'react-i18next';
import type { Classification } from '../../api/types';
import { CLASSIFICATIONS, formatNumber, formatShare } from '../../lib/format';
import { CLASS_FILL, countAll } from './counts';

/** How the analyses split into the three classes. */
export function ClassShares({ counts }: { counts: Record<Classification, number> }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? 'en';
  const total = countAll(counts);

  return (
    <div>
      <div
        aria-hidden="true"
        className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-slate-100"
      >
        {CLASSIFICATIONS.filter((c) => counts[c] > 0).map((c) => (
          <span key={c} style={{ flexGrow: counts[c] }} className={CLASS_FILL[c]} />
        ))}
      </div>
      <dl className="mt-5 space-y-3">
        {CLASSIFICATIONS.map((c) => (
          <div key={c} className="flex items-center justify-between gap-3">
            <dt className="flex items-center gap-2 text-slate-700">
              <span aria-hidden="true" className={`h-3 w-3 rounded-sm ${CLASS_FILL[c]}`} />
              {t(`classification.${c}`)}
            </dt>
            <dd className="tabular-nums text-slate-600">
              <span className="font-semibold text-slate-900">
                {formatNumber(counts[c], locale)}
              </span>{' '}
              · {formatShare(total ? counts[c] / total : null, locale)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
