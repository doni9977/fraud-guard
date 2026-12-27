import { useTranslation } from 'react-i18next';
import type { TopTerm } from '../../api/types';

export function TopTerms({ terms }: { terms: TopTerm[] }) {
  const { t } = useTranslation();
  return (
    <div className="mt-6 border-t border-slate-200 pt-6">
      <h3 className="font-semibold text-slate-900">{t('result.terms.title')}</h3>
      <p className="mt-1 text-sm text-slate-600">{t('result.terms.text')}</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {terms.map(({ term, weight }) => (
          <li
            key={term}
            className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-sm text-red-900"
          >
            <span className="font-semibold">{term}</span>
            <span>+{weight.toFixed(2)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
