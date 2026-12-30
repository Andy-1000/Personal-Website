/**
 * Beeswarm placement: each point keeps its position on the value axis and is
 * pushed off the baseline just far enough not to overlap points already
 * placed. Points are placed in order of value, alternating sides, so the
 * swarm grows symmetrically. O(n^2), fine for a few hundred points.
 */
export interface Placed<T> {
	datum: T;
	x: number;
	y: number;
}

export function dodge<T>(data: T[], x: (d: T) => number, radius: number, padding = 1): Placed<T>[] {
	const r2 = (radius * 2 + padding) ** 2;
	const placed: Placed<T>[] = [];
	const sorted = [...data].sort((a, b) => x(a) - x(b));
	for (const d of sorted) {
		const xi = x(d);
		const near = placed.filter((p) => Math.abs(p.x - xi) < radius * 2 + padding);
		let y = 0;
		if (near.length) {
			// Candidate offsets: the baseline, then just above/below each neighbour.
			const candidates = [0];
			for (const p of near) {
				const dy = Math.sqrt(Math.max(0, r2 - (p.x - xi) ** 2));
				candidates.push(p.y + dy, p.y - dy);
			}
			candidates.sort((a, b) => Math.abs(a) - Math.abs(b) || a - b);
			y =
				candidates.find((c) => near.every((p) => (p.x - xi) ** 2 + (p.y - c) ** 2 >= r2 - 1e-6)) ??
				0;
		}
		placed.push({ datum: d, x: xi, y });
	}
	return placed;
}
