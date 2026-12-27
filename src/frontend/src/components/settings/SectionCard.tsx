import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { card } from '../ui/styles';

export type SectionId = 'profile' | 'security' | 'notifications' | 'privacy' | 'language';

interface SectionCardProps {
  id: SectionId;
  icon: LucideIcon;
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function SectionCard({ id, icon: Icon, title, subtitle, children }: SectionCardProps) {
  return (
    <section
      id={`settings-${id}`}
      aria-labelledby={`settings-${id}-title`}
      className={`${card} scroll-mt-28 p-6 sm:p-8`}
    >
      <div className="flex items-center gap-4 border-b border-slate-200 pb-6">
        <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
          <Icon aria-hidden="true" className="h-6 w-6" />
        </span>
        <div>
          <h2 id={`settings-${id}-title`} className="text-xl font-medium text-slate-900">
            {title}
          </h2>
          <p className="text-sm text-slate-600">{subtitle}</p>
        </div>
      </div>
      <div className="pt-6">{children}</div>
    </section>
  );
}
