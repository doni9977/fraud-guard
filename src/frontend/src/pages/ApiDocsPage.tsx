import { useState } from 'react';
import { Check, ChevronRight, Copy, Download, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { API_BASE_URL } from '../api/client';
import { PageHeader } from '../components/ui/PageHeader';
import { btnSecondary, card, eyebrow, focusRing, innerRing, pill } from '../components/ui/styles';
import { USE_MOCK } from '../config';

type EndpointId =
  | 'analyze'
  | 'analyses'
  | 'feedback'
  | 'stats'
  | 'register'
  | 'login'
  | 'refresh'
  | 'connections'
  | 'ingest';

interface Endpoint {
  id: EndpointId;
  method: 'GET' | 'POST';
  path: string;
  headers: { name: string; value: string; required: boolean }[];
  request: string;
  response: string;
  status?: string;
}

const API_KEY = { name: 'X-API-Key', value: 'API_KEY', required: true };
const TOKEN = { name: 'Authorization', value: 'Bearer ACCESS_TOKEN', required: true };
const SESSION = { name: 'X-Session-ID', value: 'UUID', required: false };
/** An account, or a browser session when nobody is signed in. */
const OWNER = [{ ...TOKEN, required: false }, SESSION];
const JSON_TYPE = { name: 'Content-Type', value: 'application/json', required: true };

const SIGNED_IN = JSON.stringify(
  {
    access_token: 'eyJhbGciOiJIUzI1NiIs…',
    token_type: 'Bearer',
    expires_in: 900,
    user: {
      id: '6f1c2b7e-0d4a-4f0e-9a58-2f8d1c3b5a70',
      email: 'user@example.com',
      name: 'Aigerim',
      role: 'user',
      created_at: '2026-12-27T09:00:00Z',
    },
  },
  null,
  2,
);

const ENDPOINTS: Endpoint[] = [
  {
    id: 'analyze',
    method: 'POST',
    path: '/api/v1/analyze',
    headers: [...OWNER, JSON_TYPE],
    request: JSON.stringify(
      {
        message:
          "Congratulations! You've won a $1000 gift card. Click here to claim: http://suspicious-link.example",
        language: 'en',
        source: 'web',
      },
      null,
      2,
    ),
    response: JSON.stringify(
      {
        id: 'a1b2c3d4',
        classification: 'fraudulent',
        confidence: 0.94,
        risk_level: 'high',
        indicators: [
          {
            type: 'suspicious_url',
            title: 'Suspicious link',
            evidence: 'http://suspicious-link.example',
            severity: 'high',
          },
        ],
        warning: {
          show: true,
          title: 'High-risk message detected',
          text: 'Do not open links or share personal information.',
        },
        source: 'web',
        top_terms: [{ term: 'gift', weight: 0.41 }],
        language_supported: true,
        model_version: 'baseline-0.1',
        processing_time_ms: 120,
      },
      null,
      2,
    ),
  },
  {
    id: 'analyses',
    method: 'GET',
    path: '/api/v1/analyses',
    headers: OWNER,
    request: 'GET /api/v1/analyses?limit=20&classification=fraudulent',
    response: JSON.stringify(
      {
        items: [
          {
            id: 'a1b2c3d4',
            created_at: '2026-10-22T14:32:00Z',
            source: 'web',
            classification: 'fraudulent',
            confidence: 0.94,
            risk_level: 'high',
          },
        ],
        total: 1,
      },
      null,
      2,
    ),
  },
  {
    id: 'feedback',
    method: 'POST',
    path: '/api/v1/feedback',
    headers: [...OWNER, JSON_TYPE],
    request: JSON.stringify(
      {
        analysis_id: 'a1b2c3d4',
        correct_label: 'safe',
        comment: "This is my bank's real notification.",
      },
      null,
      2,
    ),
    response: JSON.stringify({ status: 'recorded' }, null, 2),
  },
  {
    id: 'stats',
    method: 'GET',
    path: '/api/v1/stats',
    headers: OWNER,
    request: 'GET /api/v1/stats?days=30&tz_offset=300',
    response: JSON.stringify(
      {
        total: 12,
        by_class: { safe: 7, suspicious: 2, fraudulent: 3 },
        by_source: { web: 10, telegram: 2, sms: 0 },
        fraud_rate: 0.25,
        average_confidence: 0.91,
        average_risk: 0.34,
        trend: [{ date: '2026-12-27', safe: 1, suspicious: 0, fraudulent: 1 }],
      },
      null,
      2,
    ),
  },
  {
    id: 'register',
    method: 'POST',
    path: '/api/v1/auth/register',
    headers: [SESSION, JSON_TYPE],
    request: JSON.stringify(
      { email: 'user@example.com', password: 'PASSWORD', name: 'Aigerim' },
      null,
      2,
    ),
    response: SIGNED_IN,
    status: '201 Created',
  },
  {
    id: 'login',
    method: 'POST',
    path: '/api/v1/auth/login',
    headers: [SESSION, JSON_TYPE],
    request: JSON.stringify({ email: 'user@example.com', password: 'PASSWORD' }, null, 2),
    response: SIGNED_IN,
  },
  {
    id: 'refresh',
    method: 'POST',
    path: '/api/v1/auth/refresh',
    headers: [{ name: 'Cookie', value: 'fg_refresh=REFRESH_TOKEN', required: true }],
    request: 'POST /api/v1/auth/refresh',
    response: SIGNED_IN,
  },
  {
    id: 'connections',
    method: 'POST',
    path: '/api/v1/connections',
    headers: [TOKEN, JSON_TYPE],
    request: JSON.stringify({ channel_type: 'telegram', name: 'My bot' }, null, 2),
    response: JSON.stringify(
      {
        connection: {
          id: '0b7a2f5c-93d1-4c6e-8f1a-5d2e7c9b4a10',
          channel_type: 'telegram',
          name: 'My bot',
          status: 'active',
          created_at: '2026-12-27T09:00:00Z',
          last_seen_at: null,
          messages: 0,
        },
        api_key: 'API_KEY',
      },
      null,
      2,
    ),
    status: '201 Created',
  },
  {
    id: 'ingest',
    method: 'POST',
    path: '/api/v1/messages/ingest',
    headers: [API_KEY, JSON_TYPE],
    request: JSON.stringify(
      {
        message_id: 'tg-000123',
        source: 'telegram',
        message: 'Your account will be blocked today. Send the code from SMS.',
        language: 'en',
        received_at: '2026-10-22T12:00:00Z',
      },
      null,
      2,
    ),
    response: JSON.stringify(
      {
        id: 'e5f6a7b8',
        classification: 'fraudulent',
        confidence: 0.91,
        risk_level: 'high',
        warning: { show: true },
        source: 'telegram',
      },
      null,
      2,
    ),
  },
];

function MethodBadge({ method }: { method: Endpoint['method'] }) {
  return (
    <span
      className={`inline-flex w-16 justify-center rounded-md px-2 py-1 text-xs font-bold ${
        method === 'GET' ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-800'
      }`}
    >
      {method}
    </span>
  );
}

function CodeBlock({ title, code, badge }: { title: string; code: string; badge?: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard?.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="overflow-hidden rounded-2xl bg-slate-900 text-slate-100 shadow-sm">
      <div className="flex items-center justify-between gap-3 border-b border-slate-700 px-5 py-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        <div className="flex items-center gap-2">
          {badge && (
            <span className={`${pill} bg-green-100 text-green-800`}>
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-green-700" />
              {badge}
            </span>
          )}
          <button
            type="button"
            onClick={() => void copy()}
            aria-label={`${t('api.copy')}: ${title}`}
            className={`inline-flex h-12 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 ${innerRing} focus-visible:outline-sky-300`}
          >
            {copied ? (
              <Check aria-hidden="true" className="h-4 w-4" />
            ) : (
              <Copy aria-hidden="true" className="h-4 w-4" />
            )}
            {copied ? t('api.copied') : t('api.copy')}
          </button>
        </div>
      </div>
      <pre
        role="region"
        aria-label={title}
        tabIndex={0} // scrolling with the keyboard
        className={`overflow-x-auto p-5 text-[13px] leading-relaxed ${innerRing} focus-visible:outline-sky-300`}
      >
        <code>{code}</code>
      </pre>
    </section>
  );
}

export function ApiDocsPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const selectedId = (params.get('endpoint') as EndpointId) ?? 'analyze';
  const selected = ENDPOINTS.find((e) => e.id === selectedId) ?? ENDPOINTS[0]!;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('api.title')}
        subtitle={t('api.subtitle')}
        actions={
          <div className="flex flex-wrap items-center gap-4">
            <span className={`${pill} bg-blue-50 text-blue-800`}>
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-blue-700" />
              {t('api.version')}
            </span>
            {!USE_MOCK && (
              <a
                href={`${API_BASE_URL}/api/v1/openapi.yaml`}
                download="fraudguard-openapi.yaml"
                className={btnSecondary}
              >
                <Download aria-hidden="true" className="h-5 w-5" />
                {t('api.spec')}
              </a>
            )}
          </div>
        }
      />

      <div className="flex gap-4 rounded-2xl border border-sky-200 bg-sky-50 p-6">
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-800">
          <ShieldCheck aria-hidden="true" className="h-5 w-5" />
        </span>
        <div>
          <p className="font-semibold text-sky-950">{t('api.previewTitle')}</p>
          <p className="mt-1 text-sky-950">{t('api.previewText')}</p>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-5">
        <div className="min-w-0 space-y-6 xl:col-span-3">
          <section aria-labelledby="endpoints-title" className={`${card} p-6 sm:p-8`}>
            <h2 id="endpoints-title" className="text-2xl font-medium text-slate-900">
              {t('api.endpoints')}
            </h2>
            <p className="mt-1 text-slate-600">{t('api.endpointsSubtitle')}</p>
            <ul className="mt-6 divide-y divide-slate-100 border-t border-slate-200">
              {ENDPOINTS.map((endpoint) => {
                const active = endpoint.id === selected.id;
                return (
                  <li key={endpoint.id}>
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() => setParams({ endpoint: endpoint.id })}
                      className={`flex min-h-14 w-full flex-wrap items-center gap-x-4 gap-y-1 rounded-lg px-2 py-3 text-left ${focusRing} ${
                        active ? 'bg-blue-50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <MethodBadge method={endpoint.method} />
                      <code className="font-mono font-semibold text-slate-900">
                        {endpoint.path}
                      </code>
                      <span className="flex-1 text-sm text-slate-600">
                        {t(`api.ep.${endpoint.id}.summary`)}
                      </span>
                      <ChevronRight aria-hidden="true" className="h-4 w-4 text-slate-500" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <section aria-labelledby="endpoint-title" className={`${card} p-6 sm:p-8`}>
            <p className={eyebrow}>{t(`api.ep.${selected.id}.eyebrow`)}</p>
            <h2
              id="endpoint-title"
              className="mt-2 break-all font-mono text-2xl font-bold text-slate-900"
            >
              {selected.method} {selected.path}
            </h2>
            <p className="mt-3 text-slate-700">{t(`api.ep.${selected.id}.description`)}</p>
            <h3 className="mt-6 font-semibold text-slate-900">{t('api.headers')}</h3>
            <div
              role="region"
              aria-label={t('api.headers')}
              tabIndex={0} // scrolling with the keyboard
              className={`relative mt-2 overflow-x-auto ${innerRing} focus-visible:outline-blue-700`}
            >
              <table className="w-full text-sm">
                <tbody>
                  {selected.headers.map((header) => (
                    <tr key={header.name} className="border-t border-slate-200">
                      <th
                        scope="row"
                        className="py-3 pr-4 text-left font-mono font-medium text-blue-800"
                      >
                        {header.name}
                      </th>
                      <td className="py-3 pr-4 text-slate-800">{header.value}</td>
                      <td className="py-3 text-right">
                        <span className={`${pill} bg-slate-100 text-slate-800`}>
                          {header.required ? t('api.required') : t('api.optional')}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <div className="min-w-0 space-y-6 xl:col-span-2">
          <CodeBlock title={t('api.request')} code={selected.request} />
          <CodeBlock
            title={t('api.response', { status: selected.status ?? '200 OK' })}
            code={selected.response}
            badge={t('api.success')}
          />
        </div>
      </div>
    </div>
  );
}
