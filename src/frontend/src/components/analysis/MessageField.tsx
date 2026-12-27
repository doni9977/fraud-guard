import { useTranslation } from 'react-i18next';
import { formatNumber } from '../../lib/format';
import { MAX_MESSAGE_LENGTH } from '../../lib/validation';
import { focusRing, label as labelClass } from '../ui/styles';

interface MessageFieldProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  error: string | null;
  rows?: number;
}

export function MessageField({ id, value, onChange, error, rows = 6 }: MessageFieldProps) {
  const { t, i18n } = useTranslation();
  const length = value.trim().length;
  const overLimit = length > MAX_MESSAGE_LENGTH;
  const fmt = (n: number) => formatNumber(n, i18n.resolvedLanguage ?? 'en');

  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {t('analyze.content')}
      </label>
      <div className="relative">
        <textarea
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={t('analyze.placeholder')}
          rows={rows}
          aria-invalid={error !== null}
          aria-describedby={`${id}-counter ${id}-error`}
          className={`block w-full resize-y rounded-xl border bg-white px-4 pb-8 pt-3 text-base text-slate-900 placeholder:text-slate-500 ${focusRing} ${
            error ? 'border-red-600' : 'border-slate-300'
          }`}
        />
        <span
          id={`${id}-counter`}
          className={`pointer-events-none absolute bottom-2 right-4 text-xs ${
            overLimit ? 'font-semibold text-red-700' : 'text-slate-600'
          }`}
        >
          {t('analyze.counter', { value: fmt(length), max: fmt(MAX_MESSAGE_LENGTH) })}
        </span>
      </div>
      <p id={`${id}-error`} role="alert" className="mt-2 min-h-5 text-sm font-medium text-red-700">
        {error ?? ''}
      </p>
    </div>
  );
}
