import type { Analysis, Classification, Indicator, Severity } from '../api/types';

interface Rule {
  type: string;
  title: string;
  severity: Severity;
  pattern: RegExp;
  evidence?: string;
}

const RULES: Rule[] = [
  {
    type: 'urgency',
    title: 'Urgency language',
    severity: 'high',
    pattern:
      /(will be (?:blocked|suspended|closed)(?: today)?|blocked today|act now|urgent(?:ly)?|immediately|within 24 hours|last chance|срочно|немедленно|заблокирован\w*)/i,
  },
  {
    type: 'suspicious_url',
    title: 'Suspicious link',
    severity: 'high',
    pattern: /(https?:\/\/[^\s]+|www\.[^\s]+)/i,
  },
  {
    type: 'reward_or_prize',
    title: 'Prize or reward offer',
    severity: 'high',
    pattern: /(you(?:'ve| have)? won|gift card|prize|congratulations|выиграли|приз|подарок)/i,
  },
  {
    type: 'sensitive_info',
    title: 'Sensitive information',
    severity: 'medium',
    pattern:
      /(verification code|password|\bpin\b|cvv|card (?:number|details)|bank details|sms code|код подтверждения|пароль|данные карты)/i,
  },
  {
    type: 'impersonation',
    title: 'Impersonation indicator',
    severity: 'medium',
    pattern:
      /(your account|your bank|support team|security (?:team|department)|customer service|delivery service|служба безопасности|ваш банк|ваш аккаунт)/i,
    evidence: 'Sender identity is not verified.',
  },
];

const WEIGHT: Record<Severity, number> = { high: 0.35, medium: 0.15, low: 0.05 };

export function detectIndicators(message: string): Indicator[] {
  const found: Indicator[] = [];
  for (const rule of RULES) {
    const match = message.match(rule.pattern);
    if (!match) continue;
    found.push({
      type: rule.type,
      title: rule.title,
      severity: rule.severity,
      evidence: rule.evidence ?? match[0].replace(/[.,;:!?)]+$/, ''),
    });
  }
  return found;
}

export function buildMockAnalysis(message: string): Analysis {
  const indicators = detectIndicators(message);
  const probability = Math.min(
    0.97,
    0.05 + indicators.reduce((sum, i) => sum + WEIGHT[i.severity], 0),
  );

  const classification: Classification =
    probability >= 0.7 ? 'fraudulent' : probability >= 0.3 ? 'suspicious' : 'safe';
  const confidence = classification === 'safe' ? 1 - probability : Number(probability.toFixed(2));

  return {
    id: crypto.randomUUID(),
    classification,
    confidence: Number(confidence.toFixed(2)),
    risk_level:
      classification === 'fraudulent' ? 'high' : classification === 'suspicious' ? 'medium' : 'low',
    indicators,
    warning: {
      show: classification === 'fraudulent',
      title: 'High-risk message detected',
      text: 'Do not open links or share personal information.',
    },
    source: 'web',
    model_version: 'demo-mock',
    processing_time_ms: 80 + (message.length % 120),
  };
}

export const EXAMPLE_MESSAGES: Record<Classification, string> = {
  safe: 'Hi! The meeting is moved to 3 pm tomorrow in room 204. See you there.',
  suspicious: 'Your parcel is waiting. Please reply within 24 hours to confirm your address.',
  fraudulent:
    'Your account will be blocked today. Confirm your verification code at http://suspicious-link.example',
};
