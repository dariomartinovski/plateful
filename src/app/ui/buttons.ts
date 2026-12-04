/** Shared Tailwind classes for buttons and button-like links. */
const base =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 font-medium whitespace-nowrap transition focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50';

export const primaryButton = `${base} bg-green-700 text-on-accent hover:bg-green-800`;
export const secondaryButton = `${base} border border-stone-300 bg-white text-stone-700 hover:bg-stone-100`;
export const dangerButton = `${base} border border-red-200 bg-white text-red-700 hover:bg-red-50`;
export const iconButton =
  'inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-stone-500 transition hover:bg-stone-100 hover:text-stone-800 focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:outline-none disabled:opacity-30 disabled:hover:bg-transparent';
