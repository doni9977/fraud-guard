import { useTranslation } from 'react-i18next';
import { PERIODS, type Period } from '../../api/stats';
import { focusRing } from '../ui/styles';

interface PeriodSwitchProps {
  value: Period;
  onChange: (value: Period) => void;
}

export function PeriodSwitch({ value, onChange }: PeriodSwitchProps) {
  const { t } = useTranslation();
  return (
    <div role="group" aria-label={t('stats.period')} className="flex flex-wrap gap-2">
      {PERIODS.map((days) => (
        <button
          key={days}
          type="button"
          aria-pressed={value === days}
          onClick={() => onChange(days)}
          className={`min-h-12 rounded-xl border px-4 font-semibold ${focusRing} ${
            value === days
              ? 'border-blue-300 bg-blue-50 text-blue-800'
              : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
          }`}
        >
          {t('stats.days', { count: days })}
        </button>
      ))}
    </div>
  );
}
