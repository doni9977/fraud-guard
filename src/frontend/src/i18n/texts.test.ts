import { describe, expect, it } from 'vitest';
import en from './en.json';
import kk from './kk.json';
import ru from './ru.json';

type Texts = { [key: string]: string | Texts };

/** Every text as key → its placeholders. Plural forms differ between languages and count as one text. */
function texts(data: Texts, prefix = ''): Record<string, string> {
  return Object.entries(data).reduce<Record<string, string>>((all, [key, value]) => {
    if (typeof value !== 'string') return { ...all, ...texts(value, `${prefix}${key}.`) };
    const names = [...new Set(value.match(/{{\w+}}/g))].sort().join(' ');
    return { ...all, [prefix + key.replace(/_(one|few|many|other)$/, '')]: names };
  }, {});
}

describe('interface texts', () => {
  it.each([
    ['ru', ru],
    ['kk', kk],
  ])('%s has the same keys and placeholders as en', (_, data) => {
    expect(texts(data)).toEqual(texts(en));
  });
});
