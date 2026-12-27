import type { Classification } from '../../api/types';

/**
 * Colors of the classes in charts. Checked with the palette validator: neighbours differ enough also with color
 * blindness, but amber on white has a low contrast, so every chart names the classes and offers the numbers.
 */
export const CLASS_FILL: Record<Classification, string> = {
  safe: 'bg-green-700',
  suspicious: 'bg-amber-500',
  fraudulent: 'bg-red-600',
};

export function sumClasses(days: Record<Classification, number>[]): Record<Classification, number> {
  return days.reduce(
    (sum, day) => ({
      safe: sum.safe + day.safe,
      suspicious: sum.suspicious + day.suspicious,
      fraudulent: sum.fraudulent + day.fraudulent,
    }),
    { safe: 0, suspicious: 0, fraudulent: 0 },
  );
}

export function countAll(counts: Record<Classification, number>): number {
  return counts.safe + counts.suspicious + counts.fraudulent;
}

/** Whole numbers for the axis: at most four steps of 1, 2 or 5 times a power of ten. */
export function axisTicks(max: number): number[] {
  const rough = Math.max(1, max / 4);
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].find((n) => n * power >= rough)! * power;
  const count = Math.max(1, Math.ceil(max / step));
  return Array.from({ length: count + 1 }, (_, i) => i * step);
}
