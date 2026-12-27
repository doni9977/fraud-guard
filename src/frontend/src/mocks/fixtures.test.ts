import { describe, expect, it } from 'vitest';
import { buildMockAnalysis, detectIndicators, EXAMPLE_MESSAGES } from './fixtures';

describe('demo mock heuristic', () => {
  it('maps each example to its class using the FR-02 thresholds', () => {
    expect(buildMockAnalysis(EXAMPLE_MESSAGES.safe).classification).toBe('safe');
    expect(buildMockAnalysis(EXAMPLE_MESSAGES.suspicious).classification).toBe('suspicious');
    expect(buildMockAnalysis(EXAMPLE_MESSAGES.fraudulent).classification).toBe('fraudulent');
  });

  it('takes evidence from the message itself so it can be highlighted', () => {
    const indicators = detectIndicators(EXAMPLE_MESSAGES.fraudulent);
    const url = indicators.find((i) => i.type === 'suspicious_url');
    expect(url?.evidence).toBe('http://suspicious-link.example');
    expect(EXAMPLE_MESSAGES.fraudulent).toContain(url!.evidence);
  });

  it('returns no indicators and no warning for a neutral message', () => {
    const analysis = buildMockAnalysis('See you at lunch.');
    expect(analysis.indicators).toEqual([]);
    expect(analysis.warning.show).toBe(false);
    expect(analysis.model_version).toBe('demo-mock');
  });
});
