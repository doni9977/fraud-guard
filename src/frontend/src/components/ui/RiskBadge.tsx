import { AlertTriangle, Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Classification } from '../../api/types';
import { pill } from './styles';

const STYLES: Record<Classification, string> = {
  safe: 'bg-green-100 text-green-800',
  suspicious: 'bg-amber-100 text-amber-900',
  fraudulent: 'bg-red-100 text-red-800',
};

export function RiskBadge({ classification }: { classification: Classification }) {
  const { t } = useTranslation();
  const Icon = classification === 'safe' ? Check : AlertTriangle;
  return (
    <span className={`${pill} ${STYLES[classification]}`}>
      <Icon aria-hidden="true" className="h-3.5 w-3.5" />
      {t(`classification.${classification}`)}
    </span>
  );
}
