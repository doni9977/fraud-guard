import { useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { submitFeedback } from '../../api/feedback';
import type { Classification } from '../../api/types';
import { CLASSIFICATIONS } from '../../lib/format';
import { Modal } from '../ui/Modal';
import { btnPrimary, btnSecondary, label as labelClass } from '../ui/styles';

interface FeedbackDialogProps {
  analysisId: string;
  onClose: () => void;
}

export function FeedbackDialog({ analysisId, onClose }: FeedbackDialogProps) {
  const { t } = useTranslation();
  const [correct, setCorrect] = useState<Classification | null>(null);
  const [comment, setComment] = useState('');

  const mutation = useMutation({
    mutationFn: (label: Classification) =>
      submitFeedback({
        analysis_id: analysisId,
        correct_label: label,
        comment: comment.trim() || undefined,
      }),
  });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (correct) mutation.mutate(correct);
  };

  return (
    <Modal title={t('feedback.title')} onClose={onClose}>
      {mutation.isSuccess ? (
        <div className="space-y-5">
          <p role="status" className="text-slate-900">
            {t('feedback.success')}
          </p>
          <button type="button" onClick={onClose} className={btnPrimary}>
            {t('feedback.close')}
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <fieldset>
            <legend className={labelClass}>{t('feedback.correctLabel')}</legend>
            <div className="flex flex-col gap-1">
              {CLASSIFICATIONS.map((value, index) => (
                <label
                  key={value}
                  className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg px-2 text-slate-900 hover:bg-slate-100"
                >
                  <input
                    type="radio"
                    name="correct-label"
                    value={value}
                    checked={correct === value}
                    onChange={() => setCorrect(value)}
                    data-autofocus={index === 0 ? true : undefined}
                    className="h-5 w-5 accent-blue-700"
                  />
                  {t(`classification.${value}`)}
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <label htmlFor="feedback-comment" className={labelClass}>
              {t('feedback.comment')}
            </label>
            <textarea
              id="feedback-comment"
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              rows={3}
              maxLength={500}
              className="w-full rounded-xl border border-slate-300 p-3 text-slate-900"
            />
          </div>

          {mutation.isError && (
            <p role="alert" className="text-sm font-medium text-red-700">
              {t('feedback.error')}
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" onClick={onClose} className={btnSecondary}>
              {t('feedback.cancel')}
            </button>
            <button type="submit" disabled={!correct || mutation.isPending} className={btnPrimary}>
              {t('feedback.submit')}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
