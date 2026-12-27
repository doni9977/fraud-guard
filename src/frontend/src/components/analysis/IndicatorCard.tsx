import {
  AlertTriangle,
  Banknote,
  Gift,
  Info,
  Link2,
  Lock,
  Phone,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Indicator } from '../../api/types';

const ICONS: Record<string, LucideIcon> = {
  urgency: AlertTriangle,
  suspicious_url: Link2,
  sensitive_info: Lock,
  impersonation: UserRound,
  reward_or_prize: Gift,
  payment_request: Banknote,
  contact_number: Phone,
};

const TONE = {
  high: 'bg-red-50 text-red-700',
  medium: 'bg-red-50 text-red-700',
  low: 'bg-amber-50 text-amber-800',
};

export function IndicatorCard({ indicator }: { indicator: Indicator }) {
  const { t } = useTranslation();
  const Icon = ICONS[indicator.type] ?? Info;
  const title = t(`indicator.${indicator.type}.title`, { defaultValue: indicator.title });
  const description = t(`indicator.${indicator.type}.description`, { defaultValue: '' });

  return (
    <li className="rounded-2xl border border-slate-200 p-5">
      <div className="flex items-start justify-between gap-3">
        <span
          className={`inline-flex h-10 w-10 items-center justify-center rounded-lg ${TONE[indicator.severity]}`}
        >
          <Icon aria-hidden="true" className="h-5 w-5" />
        </span>
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-600">
          {t(`result.signal.${indicator.severity}`)}
        </span>
      </div>
      <h3 className="mt-4 text-lg font-medium text-slate-900">{title}</h3>
      {description && <p className="mt-1 text-sm text-slate-600">{description}</p>}
      <blockquote className="mt-4 break-words border-l-2 border-slate-300 bg-slate-50 px-4 py-2.5 text-sm text-slate-800">
        “{indicator.evidence}”
      </blockquote>
    </li>
  );
}
