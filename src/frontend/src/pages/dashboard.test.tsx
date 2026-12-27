import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { restoreSession } from '../api/client';
import type { Stats, StoredAnalysis } from '../api/types';
import { syncedStore } from '../lib/auth';
import { historyStore } from '../lib/history';
import { notificationsStore } from '../lib/notifications';
import { renderApp } from '../test/render';
import { server } from '../test/server';
import { historyEntry, signInAs } from '../test/session';

const stored = (id: string, over: Partial<StoredAnalysis> = {}): StoredAnalysis => ({
  ...historyEntry(id).analysis,
  created_at: new Date().toISOString(),
  preview: `Masked ${id}`,
  ...over,
});

const serveHistory = (...items: StoredAnalysis[]) =>
  server.use(
    http.get('*/api/v1/analyses', () => HttpResponse.json({ items, total: items.length })),
  );

describe('Overview of an account (UC-03)', () => {
  it('takes the numbers from the server', async () => {
    signInAs();
    await restoreSession();
    const stats: Stats = {
      total: 1240,
      by_class: { safe: 1000, suspicious: 40, fraudulent: 200 },
      by_source: { web: 1240, telegram: 0, sms: 0 },
      fraud_rate: 0.1613,
      average_confidence: 0.9,
      average_risk: 0.247,
      trend: [
        { date: '2026-12-26', safe: 3, suspicious: 1, fraudulent: 2 },
        { date: '2026-12-27', safe: 4, suspicious: 0, fraudulent: 5 },
      ],
    };
    server.use(http.get('*/api/v1/stats', () => HttpResponse.json(stats)));
    renderApp('/');
    expect(await screen.findByText('24.7%')).toBeInTheDocument();
    const summary = within(screen.getByRole('region', { name: /all analyses of your account/ }));
    expect(summary.getByText('15')).toBeInTheDocument();
    expect(summary.getByText('7')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Analyses by day' })).toBeInTheDocument();
  });
});

/** A server with 25 analyses that answers with the requested page and remembers the requests. */
function serveManyAnalyses() {
  const requests: URLSearchParams[] = [];
  let items = Array.from({ length: 25 }, (_, i) => stored(`n${i + 1}`));
  server.use(
    http.get('*/api/v1/analyses', ({ request }) => {
      const params = new URL(request.url).searchParams;
      if (Number(params.get('limit')) === 50) return HttpResponse.json({ items: [], total: 0 });
      requests.push(params);
      const found = items.filter((item) => item.preview.includes(params.get('q') ?? ''));
      const offset = Number(params.get('offset'));
      return HttpResponse.json({
        items: found.slice(offset, offset + Number(params.get('limit'))),
        total: found.length,
      });
    }),
    http.delete('*/api/v1/analyses/:id', ({ params }) => {
      items = items.filter((item) => item.id !== params.id);
      return HttpResponse.json({ deleted: 1 });
    }),
  );
  return requests;
}

describe('History of an account (FR-04)', () => {
  it('gets every page and the filters from the server', async () => {
    signInAs();
    await restoreSession();
    const requests = serveManyAnalyses();
    const user = userEvent.setup();
    renderApp('/history');
    expect(await screen.findByText('Showing 1–10 of 25 analyses')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Showing 21–25 of 25 analyses')).toBeInTheDocument();
    expect(await screen.findByText('Masked n25')).toBeInTheDocument();

    requests.length = 0;
    await user.type(screen.getByLabelText('Search messages'), 'n2');
    expect(await screen.findByText('Showing 1–7 of 7 analyses')).toBeInTheDocument();
    expect(requests.filter((r) => r.get('q') === 'n')).toHaveLength(0); // not for every letter
    await user.selectOptions(screen.getByLabelText('Filter by classification'), 'safe');
    await user.selectOptions(screen.getByLabelText('Filter by source'), 'telegram');
    fireEvent.change(screen.getByLabelText('Filter by date'), { target: { value: '2026-12-27' } });
    await waitFor(() =>
      expect(Object.fromEntries(requests[requests.length - 1]!)).toEqual({
        limit: '10',
        offset: '0',
        q: 'n2',
        classification: 'safe',
        source: 'telegram',
        from: new Date(2026, 11, 27).toISOString(),
        to: new Date(2026, 11, 28).toISOString(),
      }),
    );
  });

  it('exports all matching analyses and not only the open page', async () => {
    signInAs();
    await restoreSession();
    serveManyAnalyses();
    const files: Blob[] = [];
    URL.createObjectURL = (file) => `blob:${files.push(file as Blob)}`;
    URL.revokeObjectURL = () => undefined;
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const user = userEvent.setup();
    renderApp('/history');
    await screen.findByText('Showing 1–10 of 25 analyses');
    await user.click(screen.getByRole('button', { name: 'Export' }));
    await waitFor(() => expect(files).toHaveLength(1));
    expect(files[0]!.size).toBeGreaterThan(25 * 40);
    vi.restoreAllMocks();
  });

  it('goes back when the last entry of the last page was deleted', async () => {
    signInAs();
    await restoreSession();
    serveManyAnalyses();
    const user = userEvent.setup();
    renderApp('/history');
    await user.type(await screen.findByLabelText('Search messages'), 'n1');
    expect(await screen.findByText('Showing 1–10 of 11 analyses')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.click(await screen.findByRole('button', { name: 'Delete: Masked n19' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Showing 1–10 of 10 analyses')).toBeInTheDocument();
  });

  it('drops an analysis that was deleted on another device and keeps a new one', async () => {
    signInAs();
    await restoreSession();
    const old = new Date(Date.now() - 60_000).toISOString();
    const later = new Date(Date.now() + 60_000).toISOString();
    historyStore.set([
      historyEntry('just-made', { createdAt: later }),
      historyEntry('deleted-elsewhere', { createdAt: old }),
      historyEntry('known', { createdAt: old }),
    ]);
    serveHistory(stored('known'), stored('from-phone'));
    renderApp('/');
    expect(await screen.findByText('Masked from-phone')).toBeInTheDocument();
    expect(screen.getByText('Preview known')).toBeInTheDocument();
    expect(screen.getByText('Preview just-made')).toBeInTheDocument();
    expect(screen.queryByText('Preview deleted-elsewhere')).not.toBeInTheDocument();
  });

  it('warns about a high-risk message from a connected source (FR-12)', async () => {
    const user = signInAs();
    syncedStore.set(user.id);
    await restoreSession();
    const fraud = { classification: 'fraudulent', confidence: 0.98 } as const;
    serveHistory(
      stored('bot', { ...fraud, source: 'telegram' }),
      stored('own', { ...fraud, source: 'web' }),
      stored('harmless', { source: 'sms' }),
    );
    renderApp('/sources');
    expect(await screen.findByText('1 unread notification')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    expect(screen.getByText('Telegram · risk 98%')).toBeInTheDocument();
    expect(screen.getByText('Message received from Telegram')).toBeInTheDocument();
  });

  it('does not warn about old messages after the first sign-in on a device', async () => {
    signInAs();
    await restoreSession();
    serveHistory(stored('bot', { classification: 'fraudulent', source: 'telegram' }));
    renderApp('/history');
    expect(await screen.findByText('Masked bot')).toBeInTheDocument();
    expect(notificationsStore.get()).toHaveLength(0);
  });
});

describe('Connected sources (UC-10)', () => {
  it('asks a guest to sign in', () => {
    renderApp('/sources');
    expect(screen.queryByRole('button', { name: 'Connect: Telegram' })).not.toBeInTheDocument();
    expect(screen.getByText(/Sources belong to an account/)).toBeInTheDocument();
  });

  it('connects, renames and disconnects a source', async () => {
    signInAs();
    await restoreSession();
    const user = userEvent.setup();
    renderApp('/sources');
    expect(await screen.findByText(/No sources yet/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Connect: Telegram' }));
    let dialog = within(screen.getByRole('dialog', { name: 'Connect Telegram' }));
    await user.clear(dialog.getByLabelText('Name of the source'));
    await user.type(dialog.getByLabelText('Name of the source'), 'My bot');
    await user.click(dialog.getByRole('button', { name: 'Create API key' }));
    expect(await dialog.findByLabelText('API key')).toHaveValue('fg_demo-key');
    await user.click(dialog.getByRole('button', { name: 'Close' }));
    expect(screen.queryByText('fg_demo-key')).not.toBeInTheDocument();
    expect(await screen.findByText('My bot')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Rename: My bot' }));
    dialog = within(screen.getByRole('dialog'));
    await user.clear(dialog.getByLabelText('Name of the source'));
    await user.type(dialog.getByLabelText('Name of the source'), 'Family bot');
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Family bot')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Disconnect: Family bot' }));
    dialog = within(screen.getByRole('dialog', { name: 'Disconnect “Family bot”?' }));
    await user.click(dialog.getByRole('button', { name: 'Disconnect' }));
    expect(await screen.findByText('Disconnected')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Rename/ })).not.toBeInTheDocument();
  });
});

describe('Administrator dashboard (UC-08, FR-08)', () => {
  it('is closed for users and invisible in their navigation', async () => {
    signInAs();
    await restoreSession();
    renderApp('/admin');
    expect(screen.getByText('This page is only for an administrator.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Admin Dashboard' })).not.toBeInTheDocument();
  });

  it('shows totals, the trend, the models and the reports', async () => {
    signInAs({ role: 'admin', name: 'Boss' });
    await restoreSession();
    const periods: (string | null)[] = [];
    server.events.on('request:start', ({ request }) => {
      const url = new URL(request.url);
      if (url.pathname.endsWith('/admin/stats')) periods.push(url.searchParams.get('days'));
    });
    const user = userEvent.setup();
    renderApp('/admin');
    expect(screen.getByRole('link', { name: 'Admin Dashboard' })).toBeInTheDocument();
    expect(await screen.findByText('Active sources: 2')).toBeInTheDocument();
    expect(screen.getByText('91.3%')).toBeInTheDocument();
    expect(screen.getByText('False alarms: 1 · missed: 1')).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /demo-mock.*96%.*94%.*95%.*3%/ })).toBeInTheDocument();
    expect(
      await screen.findByText('It is a real message from the delivery service.'),
    ).toBeInTheDocument();
    expect(screen.getAllByTestId('trend-day')).toHaveLength(30);

    await user.click(screen.getByRole('button', { name: '7 days' }));
    await waitFor(() => expect(screen.getAllByTestId('trend-day')).toHaveLength(7));
    expect(periods).toEqual(['30', '7']);
    server.events.removeAllListeners();
  });

  it('gives the numbers of a day with the mouse, the keyboard and in a table', async () => {
    signInAs({ role: 'admin' });
    await restoreSession();
    server.use(
      http.get('*/api/v1/stats', () =>
        HttpResponse.json({
          total: 9,
          by_class: { safe: 0, suspicious: 0, fraudulent: 0 },
          by_source: { web: 0, telegram: 0, sms: 0 },
          fraud_rate: null,
          average_confidence: null,
          average_risk: null,
          trend: [
            { date: '2026-12-26', safe: 0, suspicious: 0, fraudulent: 0 },
            { date: '2026-12-27', safe: 4, suspicious: 0, fraudulent: 5 },
          ],
        } satisfies Stats),
      ),
    );
    renderApp('/');
    const chart = await screen.findByRole('group', { name: /Chart of analyses by day/ });
    const [, busy] = within(chart).getAllByTestId('trend-day');
    fireEvent.pointerEnter(busy!);
    expect(within(chart).getByRole('status')).toHaveTextContent('December 27, 20269 analyses');
    fireEvent.keyDown(chart, { key: 'ArrowLeft' });
    expect(within(chart).getByRole('status')).toHaveTextContent('December 26, 20260 analyses');
    fireEvent.keyDown(chart, { key: 'Escape' });
    expect(within(chart).queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByRole('row', { name: 'December 27, 2026 4 0 5 9' })).toBeInTheDocument();
  });
});
