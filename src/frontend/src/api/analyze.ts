import { postJson } from './client';
import type { Analysis, AnalyzeRequest } from './types';

export function analyzeMessage(request: AnalyzeRequest): Promise<Analysis> {
  return postJson<AnalyzeRequest, Analysis>('/api/v1/analyze', request);
}
