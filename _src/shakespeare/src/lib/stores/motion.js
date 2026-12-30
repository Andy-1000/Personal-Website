import { readable } from 'svelte/store';

/** True when the reader has asked for reduced motion: transitions become instant. */
export const reducedMotion = readable(false, (set) => {
  if (typeof window === 'undefined') return;
  const q = window.matchMedia('(prefers-reduced-motion: reduce)');
  set(q.matches);
  const on = (e) => set(e.matches);
  q.addEventListener('change', on);
  return () => q.removeEventListener('change', on);
});
