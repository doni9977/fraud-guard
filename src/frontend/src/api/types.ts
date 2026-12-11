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
}

export interface FeedbackRequest {
  analysis_id: string;
  correct_label: Classification;
  comment?: string;
}

export interface FeedbackResponse {
  status: 'recorded';
}
