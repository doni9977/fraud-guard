import { Globe, Send, Smartphone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { MessageSource } from '../../api/types';

const ICONS = { web: Globe, telegram: Send, sms: Smartphone } as const;

export function SourceLabel({ source }: { source: MessageSource }) {
  const { t } = useTranslation();
  const Icon = ICONS[source] ?? Globe;
  return (
    <span className="inline-flex items-center gap-2 text-slate-800">
      <Icon aria-hidden="true" className="h-4 w-4 text-slate-600" />
      {t(`source.${source}`)}
    </span>
  );
}
