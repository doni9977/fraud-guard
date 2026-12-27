export type Classification = 'safe' | 'suspicious' | 'fraudulent';
export type Severity = 'low' | 'medium' | 'high';
export type MessageLanguage = 'auto' | 'en' | 'ru' | 'kk';
export type MessageSource = 'web' | 'sms' | 'telegram';

export type IndicatorType =
  | 'urgency'
  | 'suspicious_url'
  | 'reward_or_prize'
  | 'sensitive_info'
  | 'impersonation'
  | (string & {});

export interface Indicator {
  type: IndicatorType;
  title: string;
  evidence: string;
  severity: Severity;
}

/** A word or word pair that pushed the model towards fraud. */
export interface TopTerm {
  term: string;
  weight: number;
}

export interface Warning {
  show: boolean;
  title: string;
  text: string;
}

export interface AnalyzeRequest {
  message: string;
  language?: Exclude<MessageLanguage, 'auto'>;
  source: 'web';
}

export interface Analysis {
  id: string;
  classification: Classification;
  confidence: number;
  risk_level: Severity;
  indicators: Indicator[];
  warning: Warning;
  source: MessageSource;
  model_version: string;
  processing_time_ms: number;
  top_terms?: TopTerm[];
  /** false when the model does not know the language and only the indicator rules were used */
  language_supported?: boolean;
}

/** Conditions of the history, empty ones match everything. */
export interface AnalysisFilter {
  classification?: Classification | '';
  source?: MessageSource | '';
  /** Part of the masked preview. */
  q?: string;
  /** Moments in RFC 3339: at or after `from` and before `to`. */
  from?: string;
  to?: string;
}

/** An analysis from the server history. The message text itself is never returned. */
export interface StoredAnalysis extends Analysis {
  created_at: string;
  preview: string;
  language?: Exclude<MessageLanguage, 'auto'>;
}

export interface FeedbackRequest {
  analysis_id: string;
  correct_label: Classification;
  comment?: string;
}

export interface FeedbackResponse {
  status: 'recorded';
}

export interface User {
  id: string;
  email: string;
  /** May be empty: the name is optional. */
  name: string;
  role: 'user' | 'admin';
  created_at: string;
}

/** The answer that opens or continues a session. The refresh token comes in a cookie. */
export interface SignedIn {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  user: User;
}

export type ChannelType = Exclude<MessageSource, 'web'>;

export interface Connection {
  id: string;
  channel_type: ChannelType;
  name: string;
  status: 'active' | 'revoked';
  created_at: string;
  last_seen_at: string | null;
  messages: number;
}

/** Number of analyses of each class on one day of the viewer. */
export interface DayCounts extends Record<Classification, number> {
  date: string;
}

export interface Stats {
  total: number;
  by_class: Record<Classification, number>;
  by_source: Record<MessageSource, number>;
  /** null while there are no analyses */
  fraud_rate: number | null;
  average_confidence: number | null;
  average_risk: number | null;
  /** The requested days, oldest first. The totals above cover all time. */
  trend: DayCounts[];
}

export interface FeedbackStats {
  total: number;
  confirmed: number;
  false_positives: number;
  false_negatives: number;
  wrong_level: number;
}

export interface ModelInfo {
  version: string;
  algorithm: string;
  thresholds: { suspicious: number; fraudulent: number };
  /** null for the rules, which are not trained */
  test_metrics: Partial<
    Record<'precision' | 'recall' | 'f1_macro' | 'f1_fraud' | 'fpr', number>
  > | null;
  registered_at: string;
  analyses: number;
  feedback: FeedbackStats;
}

export interface AdminStats extends Stats {
  users: number;
  active_connections: number;
  feedback: FeedbackStats;
  models: ModelInfo[];
}

export interface Report {
  id: string;
  correct_label: Classification;
  comment: string | null;
  created_at: string;
  analysis: Pick<
    StoredAnalysis,
    'id' | 'classification' | 'confidence' | 'source' | 'model_version' | 'preview' | 'created_at'
  >;
}
