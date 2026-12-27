import { describe, expect, it } from 'vitest';
import { historyEntry } from '../test/session';
import { toCsv } from './csv';

describe('toCsv', () => {
  it('writes the risk and the confidence', () => {
    const rows = toCsv([historyEntry('a', { createdAt: '2026-12-27T10:00:00Z' })]).split('\n');
    expect(rows[1]).toBe('2026-12-27T10:00:00Z,web,"Preview a",safe,10%,90%');
  });

  it('does not let a message become a formula or break the row', () => {
    const [, row] = toCsv([historyEntry('a', { preview: '=HYPERLINK("http://x")' })]).split('\n');
    expect(row).toContain(`"'=HYPERLINK(""http://x"")"`);
  });
});
