import { describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import type { StoredAnalysis } from '../api/types';
import { addToHistory, historyStore } from '../lib/history';
import { clearSessionMessages } from '../lib/session';
import { settingsStore } from '../lib/settings';
import { EXAMPLE_MESSAGES } from '../mocks/fixtures';
import { renderApp } from '../test/render';
import { server } from '../test/server';
import { historyEntry as entry } from '../test/session';

const FRAUD = EXAMPLE_MESSAGES.fraudulent;
const SAFE = EXAMPLE_MESSAGES.safe;

async function analyzeOnAnalyzePage(user: UserEvent, text: string, consent = true) {
  fireEvent.change(screen.getByLabelText('Message content'), { target: { value: text } });
  if (consent) await user.click(screen.getByLabelText(/I confirm that I have permission/));
  await user.click(screen.getByRole('button', { name: 'Run analysis' }));
}

describe('Overview', () => {
  it('shows empty statistics and an empty recent list without fake numbers', () => {
    renderApp('/');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Message Security Overview' }),
    ).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(
      screen.getByText('No analyses yet. Paste a message above to get started.'),
    ).toBeInTheDocument();
  });

  it('runs a quick analysis and opens the result page', async () => {
    const user = userEvent.setup();
    renderApp('/');
    fireEvent.change(screen.getByLabelText('Message content'), { target: { value: FRAUD } });
    await user.click(screen.getByRole('button', { name: 'Analyze message' }));
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'This message has a high probability of being fraudulent.',
      }),
    ).toBeInTheDocument();
  });

  it('shows the risk and not the confidence: 90 % and 100 % - 70 % give 60 % on average', () => {
    addToHistory(entry('a', { classification: 'fraudulent', confidence: 0.9 }));
    addToHistory(entry('b', { classification: 'safe', confidence: 0.7 }));
    renderApp('/');
    expect(screen.getByText('60%')).toBeInTheDocument();
    expect(screen.getByText('30%')).toBeInTheDocument();
    expect(screen.getAllByText('Preview a').length).toBeGreaterThan(0);
  });
});

describe('Analyze message (FR-01, FR-02, FR-03, FR-12)', () => {
  it('requires a message and then the consent checkbox', async () => {
    const user = userEvent.setup();
    renderApp('/analyze');
    await user.click(screen.getByRole('button', { name: 'Run analysis' }));
    expect(await screen.findByText('Enter a message to analyze.')).toBeInTheDocument();

    await analyzeOnAnalyzePage(user, SAFE, false);
    expect(
      await screen.findByText('Confirm that you have permission to analyze this message.'),
    ).toBeInTheDocument();
  });

  it('rejects messages longer than 10,000 characters', async () => {
    const user = userEvent.setup();
    renderApp('/analyze');
    await analyzeOnAnalyzePage(user, 'x'.repeat(10_001));
    expect(screen.getByText('10,001 / 10,000')).toBeInTheDocument();
    expect(
      await screen.findByText('The message is longer than 10,000 characters.'),
    ).toBeInTheDocument();
  });

  it('fills the field from an example chip', async () => {
    const user = userEvent.setup();
    renderApp('/analyze');
    await user.click(screen.getByRole('button', { name: 'Suspicious' }));
    expect(screen.getByLabelText('Message content')).toHaveValue(EXAMPLE_MESSAGES.suspicious);
  });

  it('shows the analyzing state while the request is in flight', async () => {
    server.use(
      http.post('*/api/v1/analyze', async () => {
        await delay(150);
        return HttpResponse.json({}, { status: 500 });
      }),
    );
    const user = userEvent.setup();
    renderApp('/analyze');
    await analyzeOnAnalyzePage(user, SAFE);
    expect(screen.getByRole('heading', { name: 'Analyzing message' })).toBeInTheDocument();
    expect(
      await screen.findByText('The service is temporarily unavailable. Please try again later.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Message content')).toHaveValue(SAFE);
  });

  it('shows class, confidence, risk scale, indicators, warning and highlighted evidence', async () => {
    const user = userEvent.setup();
    renderApp('/analyze');
    await analyzeOnAnalyzePage(user, FRAUD);

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'This message has a high probability of being fraudulent.',
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('97%')).toHaveLength(3); // the risk, its mark on the scale, the confidence
    expect(screen.getByRole('meter', { name: 'Risk scale' })).toHaveAttribute(
      'aria-valuenow',
      '97',
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Do not open links or share personal information.',
    );
    for (const title of [
      'Urgency language',
      'Suspicious link',
      'Sensitive information',
      'Impersonation indicator',
    ]) {
      expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
    }
    expect(screen.getByText('4 indicators contributed to this assessment.')).toBeInTheDocument();
    const preview = screen.getByTestId('message-preview');
    expect(within(preview).getByText('http://suspicious-link.example').tagName).toBe('MARK');
    expect(screen.getByText('demo-mock')).toBeInTheDocument();
  });

  it('explains a safe result without a warning', async () => {
    const user = userEvent.setup();
    renderApp('/analyze');
    await analyzeOnAnalyzePage(user, SAFE);
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'No strong signs of fraud were found.',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Risk of fraud').parentElement).toHaveTextContent('5%');
    expect(screen.getByText('Model confidence in the class').nextSibling).toHaveTextContent('95%');
    expect(screen.getByText(/No suspicious indicators were found/)).toBeInTheDocument();
    expect(
      screen.queryByText('Do not open links or share personal information.'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Be careful before you act.')).not.toBeInTheDocument();
  });

  it('maps 429 and network failures to clear messages', async () => {
    const user = userEvent.setup();
    server.use(http.post('*/api/v1/analyze', () => HttpResponse.json({}, { status: 429 })));
    renderApp('/analyze');
    await analyzeOnAnalyzePage(user, SAFE);
    expect(
      await screen.findByText('Too many requests. Please wait a minute and try again.'),
    ).toBeInTheDocument();

    server.use(http.post('*/api/v1/analyze', () => HttpResponse.error()));
    await user.click(screen.getByRole('button', { name: 'Run analysis' }));
    expect(
      await screen.findByText('Could not reach the server. Check your connection.'),
    ).toBeInTheDocument();
  });

  it('shows a not-found message for an unknown result id', async () => {
    renderApp('/result/unknown');
    expect(
      await screen.findByText('This analysis was not found. It may have been deleted.'),
    ).toBeInTheDocument();
  });
});

describe('History (FR-04, NFR-06)', () => {
  it('lists an analysis, never stores the full text, filters and reopens it', async () => {
    const user = userEvent.setup();
    renderApp('/analyze');
    await analyzeOnAnalyzePage(user, FRAUD);
    await screen.findByRole('heading', { level: 1, name: /high probability of being fraudulent/ });
    expect(localStorage.getItem('fraudguard.history.v1')).not.toContain(FRAUD);

    await user.click(screen.getByRole('link', { name: 'Analysis History' }));
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(screen.getByText('Complete')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Filter by classification'), 'safe');
    expect(screen.getByText('No analyses match the filters.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));

    clearSessionMessages();
    await user.click(screen.getByRole('link', { name: /Open result/ }));
    expect(await screen.findByText(/Only a short preview is kept in history/)).toBeInTheDocument();
  });

  it('paginates ten analyses per page', async () => {
    for (let i = 0; i < 12; i++) addToHistory(entry(`id-${i}`));
    const user = userEvent.setup();
    renderApp('/history');
    expect(screen.getByText('Showing 1–10 of 12 analyses')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Showing 11–12 of 12 analyses')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });

  it('searches by preview text', async () => {
    addToHistory(entry('one', { preview: 'Parcel delivery update' }));
    addToHistory(entry('two', { preview: 'Bank card blocked' }));
    const user = userEvent.setup();
    renderApp('/history');
    await user.type(screen.getByLabelText('Search messages'), 'parcel');
    expect(screen.getByText('Parcel delivery update')).toBeInTheDocument();
    expect(screen.queryByText('Bank card blocked')).not.toBeInTheDocument();
  });

  it('deletes one analysis on the server and in the browser', async () => {
    addToHistory(entry('keep'));
    addToHistory(entry('drop'));
    const deleted: string[] = [];
    server.use(
      http.delete('*/api/v1/analyses/:id', ({ params }) => {
        deleted.push(String(params.id));
        return HttpResponse.json({ deleted: 1 });
      }),
    );
    const user = userEvent.setup();
    renderApp('/history');
    await user.click(screen.getByRole('button', { name: 'Delete: Preview drop' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByText('Preview drop')).not.toBeInTheDocument());
    expect(screen.getByText('Preview keep')).toBeInTheDocument();
    expect(deleted).toEqual(['drop']);
  });

  it('removes the local copy of an analysis that the server no longer has', async () => {
    addToHistory(entry('gone'));
    server.use(
      http.delete('*/api/v1/analyses/:id', () =>
        HttpResponse.json({ error: 'analysis_not_found' }, { status: 404 }),
      ),
    );
    const user = userEvent.setup();
    renderApp('/result/gone');
    await user.click(screen.getByRole('button', { name: 'Delete this analysis' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByRole('heading', { name: 'Analysis History' })).toBeInTheDocument();
    expect(historyStore.get()).toHaveLength(0);
  });

  it('keeps the analysis when the server could not delete it', async () => {
    addToHistory(entry('x'));
    server.use(http.delete('*/api/v1/analyses/:id', () => HttpResponse.error()));
    const user = userEvent.setup();
    renderApp('/history');
    await user.click(screen.getByRole('button', { name: 'Delete: Preview x' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    expect(
      await screen.findByText('Could not reach the server. Check your connection.'),
    ).toBeInTheDocument();
    expect(historyStore.get()).toHaveLength(1);
  });
});

describe('Report incorrect result (FR-07)', () => {
  it('sends the chosen class and closes with Escape', async () => {
    const user = userEvent.setup();
    renderApp('/analyze');
    await analyzeOnAnalyzePage(user, FRAUD);
    await user.click(await screen.findByRole('button', { name: 'Report incorrect result' }));
    expect(screen.getByRole('dialog', { name: 'Report an incorrect result' })).toBeInTheDocument();
    const send = screen.getByRole('button', { name: 'Send report' });
    expect(send).toBeDisabled();
    await user.click(screen.getByRole('radio', { name: 'Safe' }));
    await user.click(send);
    expect(await screen.findByText('Thank you. Your report was recorded.')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('Notifications', () => {
  it('adds a notification for a high-risk result and marks it read', async () => {
    const user = userEvent.setup();
    renderApp('/analyze');
    await analyzeOnAnalyzePage(user, FRAUD);
    await screen.findByRole('heading', { level: 1, name: /high probability of being fraudulent/ });

    expect(screen.getByText('1 unread notification')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Notifications' }));
    const panel = screen.getByRole('region', { name: 'Notifications' });
    expect(within(panel).getByText('High-risk message detected')).toBeInTheDocument();
    await user.click(within(panel).getByRole('button', { name: 'Mark all as read' }));
    expect(screen.queryByText('1 unread notification')).not.toBeInTheDocument();
  });

  it('does not notify when high-risk warnings are switched off', async () => {
    settingsStore.set((s) => ({ ...s, highRiskWarnings: false }));
    const user = userEvent.setup();
    renderApp('/analyze');
    await analyzeOnAnalyzePage(user, FRAUD);
    await screen.findByRole('heading', { level: 1, name: /high probability of being fraudulent/ });
    expect(screen.queryByText('1 unread notification')).not.toBeInTheDocument();
  });
});

describe('Backend integration', () => {
  const stored = (over: Partial<StoredAnalysis> = {}): StoredAnalysis => ({
    ...entry('srv').analysis,
    created_at: '2026-12-01T10:00:00Z',
    preview: 'Code #### from [link]',
    ...over,
  });

  it('shows the server history of this browser and keeps local previews', async () => {
    addToHistory(entry('known', { preview: 'Local preview' }));
    const sessions: (string | null)[] = [];
    server.use(
      http.get('*/api/v1/analyses', ({ request }) => {
        sessions.push(request.headers.get('X-Session-ID'));
        return HttpResponse.json({
          items: [stored(), stored({ id: 'known', preview: 'Masked preview' })],
          total: 2,
        });
      }),
    );
    renderApp('/history');
    expect(await screen.findByText('Code #### from [link]')).toBeInTheDocument();
    expect(screen.getByText('Local preview')).toBeInTheDocument();
    expect(screen.queryByText('Masked preview')).not.toBeInTheDocument();
    expect(sessions[0]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('shows the terms of the model and the notice about an unsupported language', async () => {
    server.use(
      http.get('*/api/v1/analyses', () =>
        HttpResponse.json({
          items: [
            stored({
              classification: 'suspicious',
              top_terms: [{ term: 'verify account', weight: 0.414 }],
              language_supported: false,
            }),
          ],
          total: 1,
        }),
      ),
    );
    renderApp('/result/srv');
    expect(await screen.findByText('verify account')).toBeInTheDocument();
    expect(screen.getByText('+0.41')).toBeInTheDocument();
    expect(screen.getByText('The model does not know this language yet')).toBeInTheDocument();
    expect(screen.getByText('rules only')).toBeInTheDocument();
  });

  it('opens an analysis that is not in the local history by its address', async () => {
    server.use(
      http.get('*/api/v1/analyses/:id', ({ params }) =>
        HttpResponse.json(stored({ id: String(params.id), preview: 'An old one' })),
      ),
    );
    renderApp('/result/old');
    expect(await screen.findByText('An old one')).toBeInTheDocument();
  });

  it('keeps the local history when the server could not delete the data', async () => {
    addToHistory(entry('x'));
    server.use(http.delete('*/api/v1/analyses', () => HttpResponse.json({}, { status: 500 })));
    const user = userEvent.setup();
    renderApp('/settings');
    await user.click(screen.getByRole('button', { name: 'Delete metadata' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText(/The data could not be deleted/)).toBeInTheDocument();
    expect(historyStore.get()).toHaveLength(1);
  });
});

describe('Interface language', () => {
  it('switches to Russian from the top bar', async () => {
    const user = userEvent.setup();
    renderApp('/');
    await user.click(screen.getByRole('button', { name: 'Interface language: EN' }));
    await user.click(screen.getByRole('menuitemradio', { name: /Русский/ }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Обзор безопасности сообщений' }),
    ).toBeInTheDocument();
    expect(settingsStore.get().uiLanguage).toBe('ru');
  });

  it('switches to Kazakh from settings', async () => {
    const user = userEvent.setup();
    renderApp('/settings');
    await user.click(screen.getByRole('radio', { name: /Қазақша/ }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Баптаулар және құпиялылық' }),
    ).toBeInTheDocument();
  });
});

describe('Settings & privacy', () => {
  it('deletes all analysis metadata after confirmation', async () => {
    addToHistory(entry('x'));
    const user = userEvent.setup();
    renderApp('/settings');
    await user.click(screen.getByRole('button', { name: 'Delete metadata' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('All analysis metadata was deleted.')).toBeInTheDocument();
    expect(historyStore.get()).toHaveLength(0);
  });
});

describe('Connected sources and API docs', () => {
  it('previews the warning and toggles automatic warnings', async () => {
    const user = userEvent.setup();
    renderApp('/sources');
    await user.click(screen.getByRole('button', { name: 'Preview warning' }));
    expect(within(screen.getByRole('dialog')).getByRole('alert')).toHaveTextContent(
      'Do not open links or share personal information.',
    );
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('switch', { name: 'Automatic high-risk warnings' }));
    await waitFor(() => expect(settingsStore.get().highRiskWarnings).toBe(false));
  });

  it('shows details of the selected endpoint', async () => {
    const user = userEvent.setup();
    renderApp('/api-docs');
    expect(screen.getByRole('heading', { name: 'POST /api/v1/analyze' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /\/api\/v1\/messages\/ingest/ }));
    expect(
      await screen.findByRole('heading', { name: 'POST /api/v1/messages/ingest' }),
    ).toBeInTheDocument();
  });
});
