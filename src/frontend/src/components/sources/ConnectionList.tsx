import { useState } from 'react';
import { Pencil, Send, Smartphone, Unplug } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Connection } from '../../api/types';
import { formatMoment } from '../../lib/format';
import { focusRing, pill } from '../ui/styles';
import { DisconnectDialog, RenameDialog } from './SourceDialogs';

const iconAction = `inline-flex h-12 w-12 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 ${focusRing}`;

interface ConnectionListProps {
  connections: Connection[];
  onChanged: () => void;
}

export function ConnectionList({ connections, onChanged }: ConnectionListProps) {
  const { t, i18n } = useTranslation();
  const [dialog, setDialog] = useState<{ type: 'rename' | 'disconnect'; id: string } | null>(null);
  const locale = i18n.resolvedLanguage ?? 'en';
  const selected = connections.find((c) => c.id === dialog?.id);

  if (connections.length === 0) {
    return <p className="text-slate-700">{t('sources.list.empty')}</p>;
  }

  return (
    <>
      <ul className="divide-y divide-slate-100">
        {connections.map((connection) => {
          const active = connection.status === 'active';
          const Icon = connection.channel_type === 'sms' ? Smartphone : Send;
          return (
            <li key={connection.id} className="flex flex-wrap items-center gap-4 py-4">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                <Icon aria-hidden="true" className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1 basis-48">
                <p className="break-words font-semibold text-slate-900">{connection.name}</p>
                <p className="text-sm text-slate-600">
                  {t(`source.${connection.channel_type}`)} ·{' '}
                  {t('sources.list.messages', { count: connection.messages })} ·{' '}
                  {connection.last_seen_at
                    ? t('sources.list.lastSeen', {
                        time: formatMoment(connection.last_seen_at, locale),
                      })
                    : t('sources.list.neverSeen')}
                </p>
              </div>
              <span
                className={`${pill} ${active ? 'bg-green-100 text-green-800' : 'bg-slate-100 text-slate-700'}`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-green-700' : 'bg-slate-500'}`}
                />
                {t(`sources.list.${connection.status}`)}
              </span>
              {active && (
                <div className="flex">
                  <button
                    type="button"
                    onClick={() => setDialog({ type: 'rename', id: connection.id })}
                    aria-label={`${t('sources.list.rename')}: ${connection.name}`}
                    title={t('sources.list.rename')}
                    className={iconAction}
                  >
                    <Pencil aria-hidden="true" className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDialog({ type: 'disconnect', id: connection.id })}
                    aria-label={`${t('sources.list.disconnect')}: ${connection.name}`}
                    title={t('sources.list.disconnect')}
                    className={iconAction}
                  >
                    <Unplug aria-hidden="true" className="h-5 w-5" />
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {selected && dialog?.type === 'rename' && (
        <RenameDialog connection={selected} onClose={() => setDialog(null)} onChanged={onChanged} />
      )}
      {selected && dialog?.type === 'disconnect' && (
        <DisconnectDialog
          connection={selected}
          onClose={() => setDialog(null)}
          onChanged={onChanged}
        />
      )}
    </>
  );
}
