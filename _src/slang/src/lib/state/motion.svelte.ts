import { browser } from '$app/environment';

/**
 * Whether the reader prefers reduced motion. Every chart transition reads
 * `motion.duration(ms)`, which returns 0 when motion is reduced, so animated
 * changes become instant state changes rather than being removed.
 */
export const motion = $state({ reduced: false });

if (browser) {
	const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
	motion.reduced = mq.matches;
	mq.addEventListener('change', (e) => (motion.reduced = e.matches));
}

export function duration(ms: number): number {
	return motion.reduced ? 0 : ms;
}
