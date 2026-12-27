import { useTranslation } from 'react-i18next';

export function RiskBar({ position }: { position: number }) {
  const { t } = useTranslation();
  return (
    <div className="mt-12">
      <div
        role="meter"
        aria-label={t('result.scale.label')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={position}
        aria-valuetext={`${position}%`}
        className="relative h-2 rounded-full bg-gradient-to-r from-green-500 via-yellow-500 to-red-600"
      >
        <div
          className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${position}%` }}
        >
          <span className="absolute bottom-6 left-1/2 -translate-x-1/2 rounded-md bg-slate-900 px-1.5 py-0.5 text-[11px] font-semibold text-white">
            {position}%
          </span>
          <span className="block h-5 w-5 rounded-full border-4 border-slate-900 bg-white" />
        </div>
      </div>
      <div className="mt-3 flex justify-between text-xs text-slate-600">
        <span>{t('result.scale.low')}</span>
        <span>{t('result.scale.elevated')}</span>
        <span>{t('result.scale.high')}</span>
      </div>
    </div>
  );
}
