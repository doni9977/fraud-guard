import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { analyzeMessage } from '../api/analyze';
import type { MessageLanguage } from '../api/types';
import { errorText } from '../lib/errors';
import { addToHistory, makePreview } from '../lib/history';
import { notifyHighRisk } from '../lib/notifications';
import { rememberMessage } from '../lib/session';

interface AnalyzeInput {
  message: string;
  language: MessageLanguage;
}

export function useAnalyze() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  const mutation = useMutation({
    mutationFn: (input: AnalyzeInput) =>
      analyzeMessage({
        message: input.message,
        language: input.language === 'auto' ? undefined : input.language,
        source: 'web',
      }),
    onSuccess: (analysis, input) => {
      addToHistory({
        id: analysis.id,
        createdAt: new Date().toISOString(),
        preview: makePreview(input.message),
        classification: analysis.classification,
        confidence: analysis.confidence,
        source: analysis.source,
        language: input.language,
        analysis,
      });
      rememberMessage(analysis.id, input.message);
      if (analysis.classification === 'fraudulent') notifyHighRisk(analysis, t);
      navigate(`/result/${analysis.id}`);
    },
  });

  return {
    analyze: mutation.mutate,
    isPending: mutation.isPending,
    /** Why the last attempt failed, in the language of the interface. */
    failure: mutation.isError ? errorText(t, mutation.error) : null,
  };
}
