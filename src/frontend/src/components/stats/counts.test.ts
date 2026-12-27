import { describe, expect, it } from 'vitest';
import { axisTicks } from './counts';

describe('axisTicks', () => {
  it.each([
    [1, [0, 1]],
    [3, [0, 1, 2, 3]],
    [9, [0, 5, 10]],
    [17, [0, 5, 10, 15, 20]],
    [41, [0, 20, 40, 60]],
    [1000, [0, 500, 1000]],
  ])('covers %i with whole steps', (max, ticks) => expect(axisTicks(max)).toEqual(ticks));
});
