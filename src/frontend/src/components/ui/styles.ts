const focus =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700';

export const btnPrimary = `inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 font-semibold text-white shadow-sm transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-400 ${focus}`;

export const btnSecondary = `inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 font-semibold text-slate-900 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-400 ${focus}`;

export const btnDanger = `inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-red-700 px-5 font-semibold text-white shadow-sm transition hover:bg-red-800 disabled:cursor-not-allowed disabled:bg-slate-400 ${focus}`;

export const btnLink = `inline-flex min-h-12 items-center gap-1 rounded-md px-1 font-semibold text-blue-700 hover:text-blue-900 hover:underline underline-offset-4 ${focus}`;

export const iconButton = `inline-flex h-12 w-12 min-w-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 ${focus}`;

export const card = 'rounded-2xl border border-slate-200 bg-white shadow-sm';

export const eyebrow = 'text-xs font-semibold uppercase tracking-[0.14em] text-blue-700';

export const input = `min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 placeholder:text-slate-500 ${focus}`;

export const label = 'mb-2 block text-sm font-semibold text-slate-900';

export const pill =
  'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap';

export const focusRing = focus;

/** For scroll areas and dark blocks, where an outline outside of the element is cut off. The color is added there. */
export const innerRing = 'focus-visible:outline-2 focus-visible:-outline-offset-2';
