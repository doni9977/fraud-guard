import type { LucideIcon } from 'lucide-react';
import { card } from './styles';

const TONES = {
  blue: { chip: 'bg-blue-50 text-blue-700', dot: 'bg-blue-700' },
  red: { chip: 'bg-red-50 text-red-700', dot: 'bg-red-600' },
  sky: { chip: 'bg-sky-50 text-sky-700', dot: 'bg-sky-700' },
  green: { chip: 'bg-green-50 text-green-700', dot: 'bg-green-600' },
};

interface StatCardProps {
  label: string;
  value: string;
  hint: string;
  icon: LucideIcon;
  tone: keyof typeof TONES;
}

export function StatCard({ label, value, hint, icon: Icon, tone }: StatCardProps) {
  return (
    <div className={`${card} p-6`}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-700">{label}</p>
        <span
          className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${TONES[tone].chip}`}
        >
          <Icon aria-hidden="true" className="h-5 w-5" />
        </span>
      </div>
      <p className="mt-2 text-4xl font-bold tracking-tight text-slate-900">{value}</p>
      <p className="mt-4 flex items-center gap-2 text-sm text-slate-700">
        <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${TONES[tone].dot}`} />
        {hint}
      </p>
    </div>
  );
}
