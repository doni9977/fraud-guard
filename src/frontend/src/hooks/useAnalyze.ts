import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { analyzeMessage } from '../api/analyze';
import { ApiError, type ApiErrorKind } from '../api/client';
import type { Analysis, MessageLanguage } from '../api/types';
import { addToHistory, makePreview } from '../lib/history';
import { addNotification } from '../lib/notifications';
import { rememberMessage } from '../lib/session';
import { settingsStore } from '../lib/settings';

interface AnalyzeInput {
  message: string;
  language: MessageLanguage;
}

function notifyHighRisk(analysis: Analysis, title: string, body: string) {
  const settings = settingsStore.get();
  if (settings.highRiskWarnings) {
    addNotification({
      analysisId: analysis.id,
      classification: analysis.classification,
      source: analysis.source,
      confidence: analysis.confidence,
    });
  }
  if (
    settings.browserNotifications &&
    typeof window !== 'undefined' &&
    'Notification' in window &&
    Notification.permission === 'granted'
  ) {
    new Notification(title, { body });
  }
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
      if (analysis.classification === 'fraudulent') {
        notifyHighRisk(analysis, t('notifications.browserTitle'), t('notifications.browserBody'));
      }
      navigate(`/result/${analysis.id}`);
    },
  });

  const errorKind: ApiErrorKind | null = mutation.isError
    ? mutation.error instanceof ApiError
      ? mutation.error.kind
      : 'network'
    : null;

  return {
    analyze: mutation.mutate,
    isPending: mutation.isPending,
    errorKind,
    reset: mutation.reset,
  };
}
