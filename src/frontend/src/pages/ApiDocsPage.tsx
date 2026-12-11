import { useState } from 'react';
import { Check, ChevronRight, Copy, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '../components/ui/PageHeader';
import { card, eyebrow, focusRing, pill } from '../components/ui/styles';

type EndpointId = 'analyze' | 'ingest' | 'analyses' | 'feedback';

interface Endpoint {
  id: EndpointId;
  method: 'GET' | 'POST';
  path: string;
  planned?: boolean;
  headers: { name: string; value: string; required: boolean }[];
  request: string;
  response: string;
}

const AUTH = { name: 'Authorization', value: 'Bearer API_KEY', required: true };
const JSON_TYPE = { name: 'Content-Type', value: 'application/json', required: true };

const ENDPOINTS: Endpoint[] = [
  {
    id: 'analyze',
    method: 'POST',
    path: '/api/v1/analyze',
    headers: [AUTH, JSON_TYPE],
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
        model_version: 'baseline-0.1',
        processing_time_ms: 120,
      },
      null,
      2,
    ),
  },
  {
    id: 'ingest',
    method: 'POST',
    path: '/api/v1/messages/ingest',
    headers: [AUTH, JSON_TYPE],
    request: JSON.stringify(
      {
        message_id: 'tg-000123',
        source: 'telegram',
        text: 'Your account will be blocked today. Send the code from SMS.',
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
  {
    id: 'analyses',
    method: 'GET',
    path: '/api/v1/analyses',
    planned: true,
    headers: [AUTH],
    request: 'GET /api/v1/analyses?limit=20',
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
    headers: [AUTH, JSON_TYPE],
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
      <div className="flex items-center justify-between gap-3 border-b border-slate-700 px-5 py-3">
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
            className={`inline-flex h-10 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 ${focusRing}`}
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
      <pre className="overflow-x-auto p-5 text-[13px] leading-relaxed">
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
          <span className={`${pill} bg-blue-50 text-blue-800`}>
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-blue-700" />
            {t('api.version')}
          </span>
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
        <div className="space-y-6 xl:col-span-3">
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
                      {endpoint.planned && (
                        <span className={`${pill} bg-slate-100 text-slate-700`}>
                          {t('api.planned')}
                        </span>
                      )}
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
            <table className="mt-2 w-full text-sm">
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
          </section>
        </div>

        <div className="space-y-6 xl:col-span-2">
          <CodeBlock title={t('api.request')} code={selected.request} />
          <CodeBlock title={t('api.response')} code={selected.response} badge={t('api.success')} />
        </div>
      </div>
    </div>
  );
}
