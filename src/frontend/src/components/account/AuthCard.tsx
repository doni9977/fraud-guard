import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { card } from '../ui/styles';

interface AuthCardProps {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthCard({ icon: Icon, title, subtitle, children }: AuthCardProps) {
  return (
    <section className={`${card} mx-auto max-w-lg p-6 sm:p-10`}>
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
        <Icon aria-hidden="true" className="h-6 w-6" />
      </span>
      <h1 className="mt-5 text-3xl font-semibold tracking-tight text-slate-900">{title}</h1>
      <p className="mt-2 text-slate-600">{subtitle}</p>
      <div className="mt-8">{children}</div>
    </section>
  );
}
