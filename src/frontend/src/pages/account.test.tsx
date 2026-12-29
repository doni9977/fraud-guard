import { beforeEach, describe, expect, it } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useLocation } from 'react-router-dom';
import { restoreSession } from '../api/client';
import { accountStore } from '../lib/auth';
import { historyStore } from '../lib/history';
import { getSessionId } from '../lib/sessionId';
import { WRONG_PASSWORD } from '../mocks/account';
import { renderApp } from '../test/render';
import { server } from '../test/server';
import { historyEntry, signInAs } from '../test/session';

const sidebarName = () => screen.findByTestId('sidebar-user-name');

async function fillAndSend(user: UserEvent, values: Record<string, string>, button: string) {
  for (const [label, value] of Object.entries(values)) {
    await user.clear(screen.getByLabelText(label));
    await user.type(screen.getByLabelText(label), value);
  }
  await user.click(within(screen.getByRole('main')).getByRole('button', { name: button }));
}

describe('Registration and sign-in (FR-06)', () => {
  it('creates an account, moves the browser history to it and keeps the token out of storage', async () => {
    const session = getSessionId();
    const sent: (string | null)[] = [];
    server.events.on('request:start', ({ request }) => {
      if (request.url.endsWith('/auth/register')) sent.push(request.headers.get('X-Session-ID'));
    });
    const user = userEvent.setup();
    renderApp('/register');
    await fillAndSend(
      user,
      {
        'Name (optional)': 'Aigerim',
        'Email address': 'Aigerim@Example.com',
        Password: 'korova-derevo-7',
      },
      'Create account',
    );
    expect(await sidebarName()).toHaveTextContent('Aigerim');
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(
      'Message Security Overview',
    );
    expect(sent).toEqual([session]);
    expect(JSON.stringify({ ...localStorage })).not.toMatch(/Bearer|access_token|korova/);
    server.events.removeAllListeners();
  });

  it('explains why an account could not be created', async () => {
    signInAs({ email: 'taken@example.com' }, { signedIn: false });
    const user = userEvent.setup();
    renderApp('/register');
    const password = { Password: 'korova-derevo-7' };
    await fillAndSend(user, { 'Email address': 'nobody', ...password }, 'Create account');
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter a valid email address.');
    await fillAndSend(
      user,
      { 'Email address': 'taken@example.com', ...password },
      'Create account',
    );
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(/account with this email already exists/),
    );
    await fillAndSend(
      user,
      { 'Email address': 'new@example.com', Password: 'short' },
      'Create account',
    );
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(/must have 8 to 128 characters/),
    );
  });

  it('rejects a wrong password and then returns to the page that asked for an account', async () => {
    signInAs({ email: 'user@example.com', name: 'User' }, { signedIn: false });
    const user = userEvent.setup();
    renderApp('/sources');
    const main = within(screen.getByRole('main'));
    await user.click(main.getByRole('link', { name: 'Sign in' }));
    const email = { 'Email address': 'user@example.com' };
    await fillAndSend(user, { ...email, Password: WRONG_PASSWORD }, 'Sign in');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The email or the password is wrong.',
    );
    await fillAndSend(user, { ...email, Password: 'right-password' }, 'Sign in');
    expect(await sidebarName()).toHaveTextContent('User');
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Connected Sources');
  });

  it('tells how long to wait after too many attempts', async () => {
    server.use(
      http.post('*/api/v1/auth/login', () =>
        HttpResponse.json(
          { error: 'rate_limited' },
          { status: 429, headers: { 'Retry-After': '840' } },
        ),
      ),
    );
    const user = userEvent.setup();
    renderApp('/login');
    await fillAndSend(user, { 'Email address': 'a@example.com', Password: 'x' }, 'Sign in');
    expect(await screen.findByText(/Please wait 14 minutes/)).toBeInTheDocument();
  });

  it('shows and hides the password', async () => {
    const user = userEvent.setup();
    renderApp('/login');
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text');
  });
});

describe('Session', () => {
  it('continues after a reload and removes the local history at sign-out', async () => {
    signInAs({ name: 'Reloaded' });
    historyStore.set([historyEntry('private')]);
    const session = getSessionId();
    const user = userEvent.setup();
    renderApp('/settings');
    expect(screen.getAllByText('Loading…').length).toBeGreaterThan(0);
    await act(restoreSession);
    expect(await sidebarName()).toHaveTextContent('Reloaded');

    await user.click(screen.getAllByRole('button', { name: 'Sign out' })[0]!);
    expect(await screen.findByText('Not signed in')).toBeInTheDocument();
    expect(historyStore.get()).toHaveLength(0);
    expect(accountStore.get()).toBe('');
    expect(getSessionId()).not.toBe(session);
  });

  it('stays signed in when the server could not end the session', async () => {
    signInAs({ name: 'User' });
    await restoreSession();
    server.use(http.post('*/api/v1/auth/logout', () => HttpResponse.error()));
    const user = userEvent.setup();
    renderApp('/');
    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(await screen.findByText(/^Could not reach the server/)).toBeInTheDocument();
    expect(await sidebarName()).toHaveTextContent('User');
  });

  it('explains an ended session on the sign-in page and hides the history of the account', async () => {
    signInAs();
    historyStore.set([historyEntry('private')]);
    server.use(
      http.post('*/api/v1/auth/refresh', () =>
        HttpResponse.json({ error: 'session_expired' }, { status: 401 }),
      ),
    );
    await restoreSession();
    renderApp('/login');
    expect(screen.getByText(/Your session has ended/)).toBeInTheDocument();
    expect(historyStore.get()).toHaveLength(0);
  });

  it('keeps the account when the server is not available and tries again', async () => {
    signInAs({ name: 'User' });
    historyStore.set([historyEntry('private')]);
    server.use(http.post('*/api/v1/auth/refresh', () => HttpResponse.error(), { once: true }));
    await restoreSession();
    const user = userEvent.setup();
    renderApp('/');
    expect(screen.getByText(/The server is not responding/)).toBeInTheDocument();
    expect(historyStore.get()).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await sidebarName()).toHaveTextContent('User');
  });
});

describe('Password recovery (FR-06)', () => {
  it('sends the link in the language of the interface', async () => {
    let body: unknown;
    server.use(
      http.post('*/api/v1/auth/password/forgot', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ status: 'accepted' }, { status: 202 });
      }),
    );
    const user = userEvent.setup();
    renderApp('/forgot-password');
    await fillAndSend(user, { 'Email address': 'user@example.com' }, 'Send the link');
    expect(await screen.findByText(/If such an account exists/)).toBeInTheDocument();
    expect(body).toEqual({ email: 'user@example.com', language: 'en' });
  });

  it('takes the token from the link, hides it from the address and sets the password', async () => {
    let body: unknown;
    server.use(
      http.post('*/api/v1/auth/password/reset', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ status: 'password_changed' });
      }),
    );
    let address = '';
    const Address = () => {
      const { pathname, hash } = useLocation();
      address = pathname + hash;
      return null;
    };
    const user = userEvent.setup();
    renderApp('/reset-password#token=SECRET', <Address />);
    await waitFor(() => expect(address).toBe('/reset-password'));
    await fillAndSend(user, { 'New password': 'korova-derevo-8' }, 'Save password');
    expect(await screen.findByText(/The password was changed/)).toBeInTheDocument();
    expect(body).toEqual({ token: 'SECRET', password: 'korova-derevo-8' });
  });

  it('asks for a new link when the old one does not work', async () => {
    const user = userEvent.setup();
    const { unmount } = renderApp('/reset-password#token=expired');
    await fillAndSend(user, { 'New password': 'korova-derevo-8' }, 'Save password');
    expect(await screen.findByRole('alert')).toHaveTextContent('Request a new one.');
    unmount();
    renderApp('/reset-password');
    expect(screen.getByText('The link is incomplete. Request a new one.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Request a new link' })).toBeInTheDocument();
  });
});

describe('Profile and security (FR-06)', () => {
  beforeEach(async () => {
    signInAs({ name: 'Old Name', email: 'old@example.com' });
    await restoreSession();
  });

  it('changes the name', async () => {
    const user = userEvent.setup();
    renderApp('/settings');
    await fillAndSend(user, { Name: 'New Name' }, 'Save changes');
    expect(await screen.findByText('Changes saved.')).toBeInTheDocument();
    expect(await sidebarName()).toHaveTextContent('New Name');
  });

  it('changes the email only with the current password', async () => {
    const user = userEvent.setup();
    renderApp('/settings');
    const profile = within(screen.getByRole('region', { name: 'Profile' }));
    expect(profile.queryByLabelText('Current password')).not.toBeInTheDocument();
    await user.clear(profile.getByLabelText('Email address'));
    await user.type(profile.getByLabelText('Email address'), 'new@example.com');
    const save = profile.getByRole('button', { name: 'Save changes' });
    expect(save).toBeDisabled();

    await user.type(profile.getByLabelText('Current password'), WRONG_PASSWORD);
    await user.click(save);
    expect(await profile.findByRole('alert')).toHaveTextContent('The current password is wrong.');

    await user.clear(profile.getByLabelText('Current password'));
    await user.type(profile.getByLabelText('Current password'), 'right-password');
    await user.click(save);
    expect(await profile.findByText('Changes saved.')).toBeInTheDocument();
    expect(screen.getByText('new@example.com')).toBeInTheDocument();
  });

  it('changes the password', async () => {
    const user = userEvent.setup();
    renderApp('/settings');
    const security = within(screen.getByRole('region', { name: 'Security' }));
    await user.type(security.getByLabelText('Current password'), 'right-password');
    await user.type(security.getByLabelText('New password'), 'korova-derevo-9');
    await user.click(security.getByRole('button', { name: 'Change password' }));
    expect(await security.findByText(/Other devices were signed out/)).toBeInTheDocument();
    expect(security.getByLabelText('New password')).toHaveValue('');
  });

  it('deletes the account after the password was confirmed', async () => {
    const user = userEvent.setup();
    renderApp('/settings');
    await user.click(screen.getByRole('button', { name: 'Delete account' }));
    const dialog = within(screen.getByRole('dialog'));
    const confirm = dialog.getByRole('button', { name: 'Delete account' });
    expect(confirm).toBeDisabled();
    await user.type(dialog.getByLabelText('Current password'), 'right-password');
    await user.click(confirm);
    expect(await screen.findByText('Not signed in')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
