<script lang="ts">
	import { scaleLinear } from 'd3-scale';
	import { termById, genColour, type Term } from '$lib/data';
	import type { Life, LifeGroup as Group } from './types';

	interface Props {
		lives: Life[];
		groups: Group[];
		xDomain: [number, number];
		/** The group to bring forward; the others recede. */
		focus?: string | null;
		/** Words to label directly. */
		named?: string[];
		monthly?: boolean;
		title: string;
		height?: number;
	}
	let {
		lives,
		groups,
		xDomain,
		focus = null,
		named = [],
		monthly = false,
		title,
		height = 520
	}: Props = $props();

	let width = $state(640);
	const narrow = $derived(width < 520);
	const m = $derived({ top: 4, right: narrow ? 12 : 96, bottom: 26, left: narrow ? 8 : 16 });
	// Each group gets a header row for its label and note, above its lines.
	const HEAD = 20;
	const x = $derived(
		scaleLinear()
			.domain(xDomain)
			.range([m.left, width - m.right])
	);
	const groupIndex = $derived(
		lives.map((l) => groups.findIndex((g) => l.pop >= g.from && l.pop <= g.to))
	);
	const usedGroups = $derived([...new Set(groupIndex)].sort((a, b) => a - b));
	const rowH = $derived(
		(height - m.top - m.bottom - usedGroups.length * HEAD) / Math.max(1, lives.length)
	);
	const yOf = (i: number) =>
		m.top + (usedGroups.indexOf(groupIndex[i]) + 1) * HEAD + (i + 0.5) * rowH;
	const ticks = $derived(x.ticks(narrow ? 4 : 6));
	const end = $derived(xDomain[1]);

	const inGroup = (l: Life, g: Group) => l.pop >= g.from && l.pop <= g.to;
	const groupOf = (l: Life) => groups.find((g) => inGroup(l, g));
	const bands = $derived(
		groups
			.map((g) => {
				const idx = lives.map((l, i) => (inGroup(l, g) ? i : -1)).filter((i) => i >= 0);
				return idx.length
					? { g, y0: yOf(idx[0]) - rowH / 2 - HEAD, y1: yOf(idx[idx.length - 1]) + rowH / 2 }
					: null;
			})
			.filter((b): b is { g: Group; y0: number; y1: number } => !!b)
	);
	const dim = (l: Life) => focus != null && groupOf(l)?.label !== focus;
	const term = (id: string) => termById.get(id) as Term;
	const stroke = $derived(Math.max(1.5, Math.min(4, rowH * 0.62)));

	const fmt = (v: number) => {
		if (!monthly) return String(Math.round(v));
		const y = Math.floor(v + 1e-6);
		const mo = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[
			Math.round((v - y) * 12) % 12
		];
		return `${mo} ${y}`;
	};
	const span = (l: Life) => {
		const d = (l.fall ?? end) - l.pop;
		return d < 1 ? `${Math.max(1, Math.round(d * 12))} months` : `${Math.round(d)} years`;
	};
	const describe = (l: Life) =>
		`${term(l.id)?.term}: took off ${fmt(l.pop)}, ` +
		(l.fall != null ? `faded ${fmt(l.fall)} (${span(l)})` : `still going (${span(l)} so far)`);

	// Hover and arrow keys pick a word.
	let active = $state(-1);
	function onpointermove(e: PointerEvent) {
		const r = (e.currentTarget as Element).getBoundingClientRect();
		const py = ((e.clientY - r.top) / r.height) * height;
		let best = -1;
		let bestD = rowH;
		lives.forEach((_, i) => {
			const d = Math.abs(yOf(i) - py);
			if (d < bestD) {
				bestD = d;
				best = i;
			}
		});
		active = best;
	}
	function onkeydown(e: KeyboardEvent) {
		const n = lives.length;
		if (!n) return;
		if (e.key === 'ArrowDown' || e.key === 'ArrowRight') active = Math.min(n - 1, active + 1);
		else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') active = Math.max(0, active - 1);
		else if (e.key === 'Home') active = 0;
		else if (e.key === 'End') active = n - 1;
		else if (e.key === 'Escape') active = -1;
		else return;
		e.preventDefault();
	}
	const hot = $derived(active >= 0 ? lives[active] : null);
	const labels = $derived(
		lives
			.map((l, i) => ({ l, i }))
			.filter(({ l }) => named.includes(l.id))
			.map(({ l, i }) => {
				const xe = x(l.fall ?? end);
				// Flip to the left of the line's end where the name wouldn't fit.
				const fits = xe + 10 + (term(l.id)?.term.length ?? 0) * 7.5 < width;
				return { l, y: yOf(i), x: fits ? xe + 6 : xe - 8, anchor: fits ? 'start' : 'end' };
			})
	);
</script>

<div
	class="lifelines"
	bind:clientWidth={width}
	tabindex="0"
	role="slider"
	aria-label="{title}. Use the arrow keys to read each word."
	aria-valuemin={lives.length ? 1 : 0}
	aria-valuemax={lives.length}
	aria-valuenow={Math.max(1, active + 1)}
	aria-valuetext={hot ? describe(hot) : title}
	{onkeydown}
	onblur={() => (active = -1)}
>
	<svg
		viewBox="0 0 {width} {height}"
		width="100%"
		{height}
		aria-hidden="true"
		{onpointermove}
		onpointerleave={() => (active = -1)}
	>
		{#each bands as b, i (b.g.label)}
			<rect
				class="band"
				class:odd={i % 2}
				x="0"
				y={b.y0}
				width={width - (narrow ? 0 : m.right - 8)}
				height={b.y1 - b.y0}
			/>
			<text
				class="band-label"
				class:faint={focus && focus !== b.g.label}
				x={m.left + 2}
				y={b.y0 + 14}>{b.g.label}<tspan class="band-note" dx="8">{b.g.note}</tspan></text
			>
		{/each}

		{#each ticks as t (t)}
			<line class="grid" x1={x(t)} x2={x(t)} y1={m.top} y2={height - m.bottom} />
			<text class="tick" x={x(t)} y={height - 8} text-anchor="middle">{t}</text>
		{/each}

		{#each lives as l, i (l.id)}
			{@const y = yOf(i)}
			{@const x1 = x(l.fall ?? end)}
			<g
				class="life"
				class:dim={dim(l)}
				class:hot={hot?.id === l.id}
				style:--c={genColour(term(l.id)?.gen)}
			>
				<line x1={x(l.pop)} x2={x1} y1={y} y2={y} stroke-width={stroke} />
				{#if l.fall != null}
					<circle class="end" cx={x1} cy={y} r={stroke * 0.9 + 0.6} />
				{:else}
					<path class="arrow" d="M{x1 - 5},{y - 3.5} L{x1},{y} L{x1 - 5},{y + 3.5}" />
				{/if}
			</g>
		{/each}

		{#each labels as lb (lb.l.id)}
			<text class="name" x={lb.x} y={lb.y} dy="0.32em" text-anchor={lb.anchor}
				>{term(lb.l.id)?.term}</text
			>
		{/each}
	</svg>
	{#if hot}
		{@const i = lives.indexOf(hot)}
		<div class="tip" style:top="{yOf(i)}px" style:left="{x(hot.pop)}px" aria-hidden="true">
			<strong>{term(hot.id)?.term}</strong>
			<span>{describe(hot).split(': ')[1]}</span>
		</div>
	{/if}
</div>

<style>
	.lifelines {
		position: relative;
		width: 100%;
		min-width: 0;
		border-radius: 4px;
	}
	.lifelines:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 4px;
	}
	svg {
		display: block;
		overflow: visible;
		font-family: var(--font-ui);
		touch-action: pan-y;
	}
	.band {
		fill: var(--ink);
		opacity: 0;
	}
	.band.odd {
		opacity: 0.035;
	}
	.band-label {
		font-size: 11px;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		fill: var(--ink-soft);
	}
	.band-note {
		font-size: 11.5px;
		font-weight: 600;
		letter-spacing: 0;
		text-transform: none;
		fill: var(--ink);
	}
	.faint .band-note {
		fill: var(--ink-muted);
		font-weight: 500;
	}
	.faint {
		fill: var(--ink-muted);
		font-weight: 500;
	}
	.grid {
		stroke: var(--rule);
	}
	.tick {
		font-size: 11px;
		fill: var(--ink-muted);
		font-variant-numeric: tabular-nums;
	}
	.life line {
		stroke: color-mix(in oklab, var(--c), var(--ink) var(--edge-mix));
		stroke-linecap: round;
		transition: opacity 300ms;
	}
	.life .end {
		fill: var(--ink);
		stroke: var(--bg);
		stroke-width: 1;
	}
	.life .arrow {
		fill: none;
		stroke: var(--ink-soft);
		stroke-width: 1.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.life {
		transition: opacity 300ms;
	}
	.life.dim {
		opacity: 0.18;
	}
	.life.hot line {
		stroke: var(--ink);
	}
	.name {
		font-family: var(--font-display);
		font-size: 13px;
		font-weight: 700;
		fill: var(--ink);
		paint-order: stroke;
		stroke: var(--bg);
		stroke-width: 4px;
		stroke-linejoin: round;
	}
	.tip {
		position: absolute;
		transform: translate(0, calc(-100% - 10px));
		max-width: 15rem;
		background: var(--surface);
		border: 1px solid var(--rule);
		border-radius: 6px;
		box-shadow: 0 4px 16px rgb(0 0 0 / 0.12);
		padding: 0.4rem 0.6rem;
		pointer-events: none;
		display: grid;
		gap: 0.1rem;
		z-index: 3;
		font-family: var(--font-ui);
		font-size: 0.78rem;
		white-space: nowrap;
	}
	.tip strong {
		font-family: var(--font-display);
		font-size: 1rem;
	}
</style>
