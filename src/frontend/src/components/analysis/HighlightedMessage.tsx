import type { ReactNode } from 'react';

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function HighlightedMessage({ text, fragments }: { text: string; fragments: string[] }) {
  const present = fragments
    .filter((f) => f.length > 1 && text.toLowerCase().includes(f.toLowerCase()))
    .sort((a, b) => b.length - a.length);

  if (present.length === 0) return <>{text}</>;

  const pattern = new RegExp(`(${present.map(escapeRegExp).join('|')})`, 'gi');
  const parts: ReactNode[] = text.split(pattern).map((part, index) =>
    index % 2 === 1 ? (
      <mark key={index} className="rounded bg-red-100 px-1 text-red-800">
        {part}
      </mark>
    ) : (
      part
    ),
  );
  return <>{parts}</>;
}
