import { http, HttpResponse, type HttpResponseResolver } from 'msw';
import type {
  AdminStats,
  ChannelType,
  Connection,
  DayCounts,
  Report,
  SignedIn,
  Stats,
  User,
} from '../api/types';
import { createPersistentStore } from '../lib/storage';

/** The mock never keeps a password: it accepts any except this one. */
export const WRONG_PASSWORD = 'wrong-password';

interface MockState {
  user: User | null;
  signedIn: boolean;
  connections: Connection[];
}

/** One demo account in the browser. A registered e-mail that starts with "admin" gets the administrator role. */
export const mockState = createPersistentStore<MockState>('fraudguard.mock.v1', {
  user: null,
  signedIn: false,
  connections: [],
});

const patch = (change: Partial<MockState>) => mockState.set((prev) => ({ ...prev, ...change }));
const fail = (status: number, error: string) =>
  HttpResponse.json({ error, message: error }, { status });

function session(user: User): SignedIn {
  return { access_token: `mock-${user.id}`, token_type: 'Bearer', expires_in: 900, user };
}

type Resolver = HttpResponseResolver<Record<string, string>>;

/** Answers 401 without the access token, as the backend does. */
const forUser =
  (answer: (user: User, info: Parameters<Resolver>[0]) => ReturnType<Resolver>): Resolver =>
  (info) => {
    const { user, signedIn } = mockState.get();
    const token = info.request.headers.get('Authorization');
    if (!user || !signedIn || token !== `Bearer mock-${user.id}`) return fail(401, 'unauthorized');
    return answer(user, info);
  };

const forAdmin = (answer: (info: Parameters<Resolver>[0]) => ReturnType<Resolver>) =>
  forUser((user, info) => (user.role === 'admin' ? answer(info) : fail(403, 'admin_only')));

/** Invented numbers for the demo mode: the same for every start of the page. */
function demoTrend(request: Request): DayCounts[] {
  const days = Number(new URL(request.url).searchParams.get('days') ?? 30);
  return Array.from({ length: days }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - days + 1 + index);
    const pad = (n: number) => String(n).padStart(2, '0');
    return {
      date: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
      safe: 4 + ((index * 5) % 9),
      suspicious: (index * 3) % 4,
      fraudulent: (index * 7) % 5,
    };
  });
}

function demoStats(request: Request): Stats {
  return {
    total: 420,
    by_class: { safe: 270, suspicious: 58, fraudulent: 92 },
    by_source: { web: 350, telegram: 64, sms: 6 },
    fraud_rate: 0.219,
    average_confidence: 0.913,
    average_risk: 0.298,
    trend: demoTrend(request),
  };
}

const DEMO_FEEDBACK = {
  total: 3,
  confirmed: 1,
  false_positives: 1,
  false_negatives: 1,
  wrong_level: 0,
};

const DEMO_REPORT: Report = {
  id: 'demo-report',
  correct_label: 'safe',
  comment: 'It is a real message from the delivery service.',
  created_at: '2026-12-20T10:00:00Z',
  analysis: {
    id: 'demo-analysis',
    classification: 'suspicious',
    confidence: 0.52,
    source: 'web',
    model_version: 'demo-mock',
    preview: 'Your parcel #### is waiting. Reply within ## hours',
    created_at: '2026-12-20T09:58:00Z',
  },
};

export const accountHandlers = [
  http.post('*/api/v1/auth/register', async ({ request }) => {
    const body = (await request.json()) as { email: string; password: string; name?: string };
    const email = body.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(400, 'invalid_email');
    if (body.password.length < 8) return fail(400, 'invalid_password');
    if (mockState.get().user?.email === email) return fail(409, 'email_taken');
    const user: User = {
      id: crypto.randomUUID(),
      email,
      name: body.name?.trim() ?? '',
      role: email.startsWith('admin') ? 'admin' : 'user',
      created_at: new Date().toISOString(),
    };
    patch({ user, signedIn: true, connections: [] });
    return HttpResponse.json(session(user), { status: 201 });
  }),
  http.post('*/api/v1/auth/login', async ({ request }) => {
    const body = (await request.json()) as { email: string; password: string };
    const { user } = mockState.get();
    if (user?.email !== body.email.trim().toLowerCase() || body.password === WRONG_PASSWORD) {
      return fail(401, 'invalid_credentials');
    }
    patch({ signedIn: true });
    return HttpResponse.json(session(user));
  }),
  http.post('*/api/v1/auth/refresh', () => {
    const { user, signedIn } = mockState.get();
    return user && signedIn ? HttpResponse.json(session(user)) : fail(401, 'session_expired');
  }),
  http.post('*/api/v1/auth/logout', () => {
    patch({ signedIn: false });
    return HttpResponse.json({ status: 'signed_out' });
  }),
  http.post('*/api/v1/auth/password/forgot', () =>
    HttpResponse.json({ status: 'accepted' }, { status: 202 }),
  ),
  http.post('*/api/v1/auth/password/reset', async ({ request }) => {
    const body = (await request.json()) as { token: string; password: string };
    if (body.password.length < 8) return fail(400, 'invalid_password');
    if (body.token === 'expired') return fail(400, 'invalid_token');
    patch({ signedIn: false });
    return HttpResponse.json({ status: 'password_changed' });
  }),

  http.patch(
    '*/api/v1/users/me',
    forUser(async (user, { request }) => {
      const body = (await request.json()) as Partial<User> & { current_password?: string };
      const email = body.email?.trim().toLowerCase() ?? user.email;
      if (
        email !== user.email &&
        (!body.current_password || body.current_password === WRONG_PASSWORD)
      ) {
        return fail(403, 'wrong_password');
      }
      const changed = { ...user, email, name: body.name?.trim() ?? user.name };
      patch({ user: changed });
      return HttpResponse.json(changed);
    }),
  ),
  http.post(
    '*/api/v1/users/me/password',
    forUser(async (_, { request }) => {
      const body = (await request.json()) as { current_password: string; new_password: string };
      if (body.new_password.length < 8) return fail(400, 'invalid_password');
      if (body.current_password === WRONG_PASSWORD) return fail(403, 'wrong_password');
      return HttpResponse.json({ status: 'password_changed' });
    }),
  ),
  http.post(
    '*/api/v1/users/me/delete',
    forUser(async (_, { request }) => {
      const body = (await request.json()) as { current_password: string };
      if (body.current_password === WRONG_PASSWORD) return fail(403, 'wrong_password');
      mockState.reset();
      return HttpResponse.json({ status: 'deleted' });
    }),
  ),

  http.get(
    '*/api/v1/connections',
    forUser(() => HttpResponse.json({ items: mockState.get().connections })),
  ),
  http.post(
    '*/api/v1/connections',
    forUser(async (_, { request }) => {
      const body = (await request.json()) as { channel_type: ChannelType; name: string };
      const connection: Connection = {
        id: crypto.randomUUID(),
        channel_type: body.channel_type,
        name: body.name.trim(),
        status: 'active',
        created_at: new Date().toISOString(),
        last_seen_at: null,
        messages: 0,
      };
      patch({ connections: [connection, ...mockState.get().connections] });
      return HttpResponse.json({ connection, api_key: 'fg_demo-key' }, { status: 201 });
    }),
  ),
  http.patch(
    '*/api/v1/connections/:id',
    forUser(async (_, { request, params }) => {
      const { name } = (await request.json()) as { name: string };
      const connections = mockState
        .get()
        .connections.map((c) => (c.id === params.id ? { ...c, name: name.trim() } : c));
      patch({ connections });
      return HttpResponse.json(connections.find((c) => c.id === params.id));
    }),
  ),
  http.delete(
    '*/api/v1/connections/:id',
    forUser((_, { params }) => {
      const connections = mockState
        .get()
        .connections.map((c) => (c.id === params.id ? { ...c, status: 'revoked' as const } : c));
      patch({ connections });
      return HttpResponse.json(connections.find((c) => c.id === params.id));
    }),
  ),

  http.get(
    '*/api/v1/stats',
    forUser((_, { request }) => HttpResponse.json(demoStats(request))),
  ),
  http.get(
    '*/api/v1/admin/stats',
    forAdmin(({ request }) => {
      const stats: AdminStats = {
        ...demoStats(request),
        users: 18,
        active_connections: 2,
        feedback: DEMO_FEEDBACK,
        models: [
          {
            version: 'demo-mock',
            algorithm: 'keyword rules of the demo',
            thresholds: { suspicious: 0.3, fraudulent: 0.7 },
            test_metrics: { precision: 0.96, recall: 0.94, f1_macro: 0.95, fpr: 0.03 },
            registered_at: '2026-12-01T09:00:00Z',
            analyses: 420,
            feedback: DEMO_FEEDBACK,
          },
        ],
      };
      return HttpResponse.json(stats);
    }),
  ),
  http.get(
    '*/api/v1/admin/feedback',
    forAdmin(() => HttpResponse.json({ items: [DEMO_REPORT], total: 1 })),
  ),
];
