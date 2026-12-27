import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { deleteAnalysis } from '../../api/analyses';
import { ApiError } from '../../api/client';
import { forgetAnalysis } from '../../lib/localData';
import { FormMessage } from '../ui/FormMessage';
import { Modal } from '../ui/Modal';
import { btnDanger, btnSecondary } from '../ui/styles';

interface DeleteAnalysisDialogProps {
  id: string;
  preview: string;
  onClose: () => void;
  onDeleted?: () => void;
}

export function DeleteAnalysisDialog({
  id,
  preview,
  onClose,
  onDeleted,
}: DeleteAnalysisDialogProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: () =>
      deleteAnalysis(id).catch((error: unknown) => {
        // Already deleted on another device: only the local copy is left.
        if (!(error instanceof ApiError && error.code === 'analysis_not_found')) throw error;
      }),
    onSuccess: () => {
      onClose();
      onDeleted?.();
      forgetAnalysis(id);
      void queryClient.invalidateQueries({ queryKey: ['account'] });
    },
  });

  return (
    <Modal title={t('history.delete.title')} onClose={onClose} size="sm">
      <div className="space-y-5">
        <p className="break-words rounded-xl bg-slate-50 p-3 text-slate-900">{preview}</p>
        <p className="text-slate-700">{t('history.delete.text')}</p>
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
            {t('history.delete.confirm')}
          </button>
        </div>
      </div>
    </Modal>
  );
}
