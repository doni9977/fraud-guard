import { delay, http, HttpResponse } from 'msw';
import type { AnalyzeRequest, FeedbackRequest } from '../api/types';
import { accountHandlers } from './account';
import { buildMockAnalysis } from './fixtures';

const simulateLatency = () => (import.meta.env.MODE === 'test' ? Promise.resolve() : delay(1200));

export const handlers = [
  ...accountHandlers,
  http.post('*/api/v1/analyze', async ({ request }) => {
    const body = (await request.json()) as AnalyzeRequest;
    if (!body.message || body.message.trim().length === 0) {
      return HttpResponse.json({ error: 'empty_message' }, { status: 400 });
    }
    await simulateLatency();
    return HttpResponse.json({ ...buildMockAnalysis(body.message), source: body.source });
  }),
  http.get('*/api/v1/analyses', () => HttpResponse.json({ items: [], total: 0 })),
  http.delete('*/api/v1/analyses', () => HttpResponse.json({ deleted: 0 })),
  http.get('*/api/v1/analyses/:id', () =>
    HttpResponse.json({ error: 'analysis_not_found' }, { status: 404 }),
  ),
  http.delete('*/api/v1/analyses/:id', () => HttpResponse.json({ deleted: 1 })),
  http.post('*/api/v1/feedback', async ({ request }) => {
    const body = (await request.json()) as FeedbackRequest;
    if (!body.analysis_id) {
      return HttpResponse.json({ error: 'missing_analysis_id' }, { status: 400 });
    }
    return HttpResponse.json({ status: 'recorded' });
  }),
];
