import { percent, riskPercent } from './format';
import type { HistoryEntry } from './history';

export function toCsv(entries: HistoryEntry[]): string {
  // The text comes from strangers: Excel would run a cell that starts like a formula.
  const escape = (value: string) =>
    `"${value.replace(/^(?=[=+\-@\t\r])/, "'").replace(/"/g, '""')}"`;
  const rows = entries.map((e) =>
    [
      e.createdAt,
      e.source,
      escape(e.preview),
      e.classification,
      `${riskPercent(e)}%`,
      `${percent(e.confidence)}%`,
    ].join(','),
  );
  return ['date,source,preview,classification,risk,confidence', ...rows].join('\n');
}
