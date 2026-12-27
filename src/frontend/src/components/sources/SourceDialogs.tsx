import { useState, type FormEvent } from 'react';
import { Check, Copy } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { createConnection, disconnect, renameConnection } from '../../api/connections';
import type { ChannelType, Connection } from '../../api/types';
import { Field } from '../ui/Field';
import { FormMessage } from '../ui/FormMessage';
import { Modal } from '../ui/Modal';
import { btnDanger, btnLink, btnPrimary, btnSecondary } from '../ui/styles';

const MAX_NAME = 100;

function NewKey({ value }: { value: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      setCopied(false); // no permission for the clipboard: the key can still be selected by hand
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-slate-700">{t('sources.connect.keyOnce')}</p>
      <Field label={t('sources.connect.key')} value={value} onChange={() => undefined} readOnly />
      <button type="button" onClick={() => void copy()} className={`${btnSecondary} w-full`}>
        {copied ? (
          <Check aria-hidden="true" className="h-5 w-5" />
        ) : (
          <Copy aria-hidden="true" className="h-5 w-5" />
        )}
        {t(copied ? 'api.copied' : 'sources.connect.copy')}
      </button>
      <p className="text-sm text-slate-600">{t('sources.connect.keyUse')}</p>
      <Link to="/api-docs?endpoint=ingest" className={btnLink}>
        {t('sources.viewContract')}
      </Link>
    </div>
  );
}

interface DialogProps {
  onClose: () => void;
  onChanged: () => void;
}

export function ConnectDialog({
  channel,
  onClose,
  onChanged,
}: DialogProps & { channel: ChannelType }) {
  const { t } = useTranslation();
  const [name, setName] = useState(t(`sources.${channel}.title`));
  const mutation = useMutation({
    mutationFn: () => createConnection(channel, name),
    onSuccess: onChanged,
  });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    mutation.mutate();
  };

  return (
    <Modal
      title={t('sources.connect.title', { source: t(`source.${channel}`) })}
      onClose={onClose}
      closeOnBackdrop={!mutation.isSuccess}
    >
      {mutation.isSuccess ? (
        <NewKey value={mutation.data.api_key} />
      ) : (
        <form noValidate onSubmit={handleSubmit} className="space-y-5">
          <Field
            label={t('sources.connect.name')}
            hint={t('sources.connect.nameHint')}
            maxLength={MAX_NAME}
            data-autofocus
            value={name}
            onChange={setName}
          />
          <FormMessage error={mutation.error} />
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" onClick={onClose} className={btnSecondary}>
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={!name.trim() || mutation.isPending}
              className={btnPrimary}
            >
              {t('sources.connect.submit')}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

export function RenameDialog({
  connection,
  onClose,
  onChanged,
}: DialogProps & { connection: Connection }) {
  const { t } = useTranslation();
  const [name, setName] = useState(connection.name);
  const mutation = useMutation({
    mutationFn: () => renameConnection(connection.id, name),
    onSuccess: () => {
      onChanged();
      onClose();
    },
  });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    mutation.mutate();
  };

  return (
    <Modal title={t('sources.list.rename')} onClose={onClose} size="sm">
      <form noValidate onSubmit={handleSubmit} className="space-y-5">
        <Field
          label={t('sources.connect.name')}
          maxLength={MAX_NAME}
          data-autofocus
          value={name}
          onChange={setName}
        />
        <FormMessage error={mutation.error} />
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" onClick={onClose} className={btnSecondary}>
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            disabled={!name.trim() || mutation.isPending}
            className={btnPrimary}
          >
            {t('common.save')}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function DisconnectDialog({
  connection,
  onClose,
  onChanged,
}: DialogProps & { connection: Connection }) {
  const { t } = useTranslation();
  const mutation = useMutation({
    mutationFn: () => disconnect(connection.id),
    onSuccess: () => {
      onChanged();
      onClose();
    },
  });

  return (
    <Modal
      title={t('sources.list.disconnectTitle', { name: connection.name })}
      onClose={onClose}
      size="sm"
    >
      <div className="space-y-5">
        <p className="text-slate-700">{t('sources.list.disconnectText')}</p>
        <FormMessage error={mutation.error} />
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" onClick={onClose} className={btnSecondary}>
            {t('common.cancel')}
          </button>
          <button
            type="button"
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending}
            className={btnDanger}
          >
            {t('sources.list.disconnect')}
          </button>
        </div>
      </div>
    </Modal>
  );
}
