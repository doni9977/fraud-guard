import { describe, expect, it } from 'vitest';
import { MAX_MESSAGE_LENGTH, validateMessage } from './validation';

describe('validateMessage (FR-01)', () => {
  it('rejects empty and whitespace-only input', () => {
    expect(validateMessage('')).toBe('empty');
    expect(validateMessage('   \n\t ')).toBe('empty');
  });

  it('accepts a single character', () => {
    expect(validateMessage('a')).toBeNull();
  });

  it('accepts exactly 10,000 characters', () => {
    expect(validateMessage('x'.repeat(MAX_MESSAGE_LENGTH))).toBeNull();
  });

  it('rejects 10,001 characters', () => {
    expect(validateMessage('x'.repeat(MAX_MESSAGE_LENGTH + 1))).toBe('too_long');
  });

  it('counts length after trimming surrounding whitespace', () => {
    expect(validateMessage(`  ${'x'.repeat(MAX_MESSAGE_LENGTH)}  `)).toBeNull();
  });
});
