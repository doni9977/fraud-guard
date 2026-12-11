import { AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Classification } from '../../api/types';

export function ResultWarning({ classification }: { classification: Classification }) {
  const { t } = useTranslation();
  if (classification === 'safe') return null;

  const isFraud = classification === 'fraudulent';
  return (
    <div
      role={isFraud ? 'alert' : 'status'}
      className={`flex gap-4 rounded-2xl border p-5 ${
        isFraud
          ? 'border-red-200 bg-red-50 text-red-900'
          : 'border-amber-200 bg-amber-50 text-amber-950'
      }`}
    >
      <span
        className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${
          isFraud ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'
        }`}
      >
        <AlertTriangle aria-hidden="true" className="h-5 w-5" />
      </span>
      <div>
        <p className="font-semibold">{t(`result.warning.${classification}.title`)}</p>
        <p className="mt-1 text-sm">{t(`result.warning.${classification}.text`)}</p>
      </div>
    </div>
  );
}
