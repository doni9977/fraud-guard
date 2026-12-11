import { postJson } from './client';
import type { FeedbackRequest, FeedbackResponse } from './types';

export function submitFeedback(request: FeedbackRequest): Promise<FeedbackResponse> {
  return postJson<FeedbackRequest, FeedbackResponse>('/api/v1/feedback', request);
}
