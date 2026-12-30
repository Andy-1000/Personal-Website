<script lang="ts">
	import { scaleLinear } from 'd3-scale';
	import { line, area, curveMonotoneX, curveStepAfter, curveLinear } from 'd3-shape';
	import Legend from './Legend.svelte';
	import { duration } from '$lib/state/motion.svelte';
	import type { Line, Note, Mark } from './types';

	interface Props {
		lines: Line[];
		xDomain: [number, number];
		yDomain?: [number, number];
		/** Only draw each line up to this x (lines that draw themselves on scroll). */
		reveal?: number;
		notes?: Note[];
		marks?: Mark[];
		height?: number;
		yLabel?: string;
		xLabel?: string;
		yFormat?: (v: number) => string;
		xFormat?: (v: number) => string;
		/** The tooltip's heading for an x value (defaults to xFormat). */
		tipX?: (v: number) => string;
		tipY?: (v: number) => string;
		xTicks?: number[];
		title: string;
		/** Defaults to on for two or more lines. */
		legend?: boolean;
		/** Crosshair, tooltip and arrow-key reading. */
		interactive?: boolean;
		/** Round the y domain out to tidy ticks (off when the caller sets exact limits). */
		nice?: boolean;
	}

	let {
		lines,
		xDomain,
		yDomain = [0, 1],
		reveal = Infinity,
		notes = [],
		marks = [],
		height = 360,
		yLabel = '',
		xLabel = '',
		yFormat = (v) => `${Math.round(v * 100)}%`,
		xFormat = (v) => String(Math.round(v)),
		tipX,
		tipY,
		xTicks,
		title,
		legend,
		interactive = true,
		nice = true
	}: Props = $props();

	const uid = $props.id();
	let width = $state(600);
	const narrow = $derived(width < 480);

	// Direct labels sit right of each line's end on wide screens; on phones the
	// legend carries identity instead, so the plot keeps its width.
	const labelled = $derived(!narrow && lines.length <= 4 && lines.some((l) => l.label));
	const labelRoom = $derived(
		labelled
			? Math.min(width * 0.3, 22 + Math.max(...lines.map((l) => (l.label ?? '').length)) * 6.6)
			: 0
	);
	const m = $derived({
		top: marks.length ? 34 : yLabel ? 30 : 14,
		right: 14 + labelRoom,
		bottom: xLabel ? 44 : 28,
		left: 40
	});

	const x = $derived(
		scaleLinear()
			.domain(xDomain)
			.range([m.left, width - m.right])
	);
	const y = $derived.by(() => {
		const sc = scaleLinear()
			.domain(yDomain)
			.range([height - m.bottom, m.top]);
		return nice ? sc.nice(height < 220 ? 2 : 4) : sc;
	});
	const curves = { smooth: curveMonotoneX, step: curveStepAfter, linear: curveLinear };
	const pathFor = (l: Line) =>
		line<[number, number]>()
			.digits(1)
			.x((d) => x(d[0]))
			.y((d) => y(d[1]))
			.curve(curves[l.curve ?? 'smooth']);
	const areaFor = (l: Line) =>
		area<[number, number]>()
			.digits(1)
			.x((d) => x(d[0]))
			.y0(y(y.domain()[0]))
			.y1((d) => y(d[1]))
			.curve(curves[l.curve ?? 'smooth']);

	const inDomain = (p: [number, number]) => p[0] >= xDomain[0] && p[0] <= xDomain[1];
	const full = $derived(lines.map((l) => ({ l, pts: l.points.filter(inDomain) })));
	const shown = $derived(full.map(({ l, pts }) => ({ l, pts: pts.filter((p) => p[0] <= reveal) })));
	const revealX = $derived(
		Math.max(0, Math.min(x(Math.min(reveal, xDomain[1])), width - m.right) + 6)
	);

	const xTickValues = $derived(xTicks ?? x.ticks(narrow ? 4 : 7));
	const yTickValues = $derived(y.ticks(height < 220 ? 2 : 4));

	// Direct labels, nudged apart so they never overlap.
	const endLabels = $derived.by(() => {
		if (!labelled) return [];
		const out = shown
			.filter(({ l, pts }) => l.label && pts.length)
			.map(({ l, pts }) => {
				const last = pts[pts.length - 1];
				return { l, x: x(last[0]), y: y(last[1]) };
			})
			.sort((a, b) => a.y - b.y);
		for (let i = 1; i < out.length; i++) out[i].y = Math.max(out[i].y, out[i - 1].y + 15);
		const overflow = out.length ? out[out.length - 1].y - (height - m.bottom) : 0;
		if (overflow > 0) out.forEach((o) => (o.y -= overflow));
		return out;
	});

	// Hover and keyboard reading snap to the x values of the longest line.
	const grid = $derived.by(() => {
		if (!shown.length) return [];
		const longest = shown.reduce((a, b) => (b.pts.length > a.pts.length ? b : a));
		return longest.pts.map((p) => p[0]);
	});
	let hx = $state<number | null>(null);
	const nearestIndex = (xs: number[], v: number) => {
		let best = 0;
		for (let i = 1; i < xs.length; i++) if (Math.abs(xs[i] - v) < Math.abs(xs[best] - v)) best = i;
		return best;
	};
	const readout = $derived.by(() => {
		if (hx == null) return null;
		const v = hx;
		const spacing = grid.length > 1 ? (grid[grid.length - 1] - grid[0]) / (grid.length - 1) : 1;
		const rows = shown
			.filter(
				({ pts }) =>
					pts.length && v >= pts[0][0] - spacing / 2 && v <= pts[pts.length - 1][0] + spacing / 2
			)
			.map(({ l, pts }) => ({
				l,
				p: pts[
					nearestIndex(
						pts.map((q) => q[0]),
						v
					)
				]
			}));
		const near = marks.filter((mk) => Math.abs(mk.x - v) <= spacing * 1.5);
		return { v, rows, near };
	});
	const fmtY = $derived(tipY ?? yFormat);
	const fmtX = $derived(tipX ?? xFormat);
	const readoutText = $derived(
		readout
			? `${fmtX(readout.v)}: ` +
					readout.rows.map((r) => `${r.l.label ?? title} ${fmtY(r.p[1])}`).join('; ') +
					(readout.near.length ? '. ' + readout.near.map((n) => n.label).join('; ') : '')
			: ''
	);

	function onpointermove(e: PointerEvent) {
		if (!grid.length) return;
		const rect = (e.currentTarget as Element).getBoundingClientRect();
		const px = ((e.clientX - rect.left) / rect.width) * width;
		if (px < m.left - 8 || px > width - m.right + 8) {
			hx = null;
			return;
		}
		hx = grid[nearestIndex(grid, x.invert(px))];
	}

	function onkeydown(e: KeyboardEvent) {
		if (!grid.length) return;
		const i = hx == null ? -1 : nearestIndex(grid, hx);
		const big = Math.max(1, Math.round(grid.length / 10));
		let j: number;
		if (e.key === 'ArrowRight' || e.key === 'ArrowUp') j = Math.min(grid.length - 1, i + 1);
		else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') j = Math.max(0, i - 1);
		else if (e.key === 'PageUp') j = Math.min(grid.length - 1, i + big);
		else if (e.key === 'PageDown') j = Math.max(0, i - big);
		else if (e.key === 'Home') j = 0;
		else if (e.key === 'End') j = grid.length - 1;
		else if (e.key === 'Escape') {
			hx = null;
			return;
		} else return;
		e.preventDefault();
		hx = grid[j];
	}

	// Event badges sit in a row above the plot, nudged apart where events are
	// close in time, each joined to its own date rule.
	const badges = $derived.by(() => {
		const out = marks
			.filter((mk) => mk.x >= xDomain[0] && mk.x <= xDomain[1])
			.sort((a, b) => a.x - b.x)
			.map((mk) => ({ mk, x: x(mk.x), bx: x(mk.x) }));
		for (let i = 1; i < out.length; i++) out[i].bx = Math.max(out[i].bx, out[i - 1].bx + 18);
		const over = out.length ? out[out.length - 1].bx - (width - 8) : 0;
		if (over > 0) out.forEach((b) => (b.bx -= over));
		return out;
	});

	const tipLeft = $derived(
		readout ? x(readout.v) > m.left + (width - m.left - m.right) * 0.55 : false
	);
	const showLegend = $derived(legend ?? lines.length >= 2);
	const legendItems = $derived(
		lines.map((l) => ({
			label: l.label ?? l.id,
			colour: l.colour,
			kind: (l.dashed ? 'dashed' : 'line') as 'dashed' | 'line'
		}))
	);
</script>

<div class="chart">
	{#if showLegend}
		<Legend items={legendItems} label="Lines in this chart" />
	{/if}
	{#snippet body()}
		<svg
			viewBox="0 0 {width} {height}"
			width="100%"
			{height}
			role={interactive ? undefined : 'img'}
			aria-label={interactive ? undefined : title}
			aria-hidden={interactive ? 'true' : undefined}
			onpointermove={interactive ? onpointermove : undefined}
			onpointerleave={() => (hx = null)}
		>
			<defs>
				<clipPath id="reveal-{uid}">
					<rect
						x="0"
						y="0"
						width={revealX}
						{height}
						style:width="{revealX}px"
						style:transition="width {duration(700)}ms ease-out"
					/>
				</clipPath>
			</defs>

			<g class="y-axis">
				{#each yTickValues as t (t)}
					<line
						class:base={t === y.domain()[0]}
						x1={m.left}
						x2={width - m.right}
						y1={y(t)}
						y2={y(t)}
					/>
					<text x={m.left - 6} y={y(t)} dy="0.32em" text-anchor="end">{yFormat(t)}</text>
				{/each}
				{#if yLabel}
					<text class="axis-label" x={m.left - 36} y={m.top - 14}>{yLabel}</text>
				{/if}
			</g>
			<g class="x-axis">
				{#each xTickValues as t (t)}
					<line x1={x(t)} x2={x(t)} y1={height - m.bottom} y2={height - m.bottom + 4} />
					<text x={x(t)} y={height - m.bottom + 17} text-anchor="middle">{xFormat(t)}</text>
				{/each}
				{#if xLabel}
					<text
						class="axis-label"
						x={(m.left + width - m.right) / 2}
						y={height - 6}
						text-anchor="middle">{xLabel}</text
					>
				{/if}
			</g>

			{#each badges as b (b.mk.label)}
				<g class="mark">
					<line x1={b.x} x2={b.x} y1={m.top} y2={height - m.bottom} />
					{#if Math.abs(b.bx - b.x) > 0.5}
						<line x1={b.x} x2={b.bx} y1={m.top} y2={m.top - 4} />
					{/if}
					<circle cx={b.bx} cy={m.top - 12} r="8" />
					<text x={b.bx} y={m.top - 12} dy="0.35em" text-anchor="middle">{b.mk.badge}</text>
				</g>
			{/each}

			<g clip-path="url(#reveal-{uid})">
				{#each full as { l, pts } (l.id)}
					{#if l.area}
						<path class="area" d={areaFor(l)(pts) ?? ''} style:fill={l.colour} />
					{/if}
					<path
						class="line"
						d={pathFor(l)(pts) ?? ''}
						style:--c={l.colour}
						stroke-width={l.width ?? 2}
						stroke-dasharray={l.dashed ? '5 4' : undefined}
					/>
				{/each}
			</g>

			{#each notes as n (n.text)}
				{@const nx = x(n.x)}
				{@const ny = y(n.y)}
				{#if n.lift}
					<line class="leader" x1={nx} x2={nx} y1={ny - 5} y2={ny - n.lift + 4} />
					<circle class="ring" cx={nx} cy={ny} r="4.5" />
				{/if}
				<text class="note" x={nx} y={n.lift ? ny - n.lift : ny} text-anchor={n.align ?? 'start'}
					>{n.text}</text
				>
			{/each}

			{#each endLabels as el (el.l.id)}
				<g
					class="end-label"
					style:transform="translate({el.x}px, {el.y}px)"
					style:transition="transform {duration(500)}ms"
				>
					<line
						x1="6"
						x2="16"
						y1="0"
						y2="0"
						style:--c={el.l.colour}
						class="key-line"
						stroke-width="2.5"
						stroke-dasharray={el.l.dashed ? '3 2' : undefined}
					/>
					<text x="20" dy="0.32em">{el.l.label}</text>
				</g>
			{/each}

			{#if readout}
				<g class="crosshair">
					<line x1={x(readout.v)} x2={x(readout.v)} y1={m.top} y2={height - m.bottom} />
					{#each readout.rows as r (r.l.id)}
						<circle cx={x(r.p[0])} cy={y(r.p[1])} r="4.5" style:fill={r.l.colour} />
					{/each}
				</g>
			{/if}
		</svg>

		{#if readout && readout.rows.length}
			<div
				class="tip"
				class:left={tipLeft}
				style:left="{x(readout.v)}px"
				style:top="{m.top}px"
				aria-hidden="true"
			>
				<strong>{fmtX(readout.v)}</strong>
				{#each readout.rows as r (r.l.id)}
					<span class="row">
						{#if readout.rows.length > 1}<span class="key" style:background={r.l.colour}></span>{r.l
								.label ?? ''}{/if}
						<span class="val">{fmtY(r.p[1])}</span>
					</span>
				{/each}
				{#each readout.near as n (n.label)}
					<span class="ev"><b>{n.badge}</b> {n.label}</span>
				{/each}
			</div>
		{/if}
	{/snippet}
	{#if interactive}
		<div
			class="plot"
			bind:clientWidth={width}
			tabindex="0"
			role="slider"
			aria-label="{title}. Use the arrow keys to read values."
			aria-valuemin={xDomain[0]}
			aria-valuemax={xDomain[1]}
			aria-valuenow={Math.round(hx ?? xDomain[0])}
			aria-valuetext={readoutText || title}
			{onkeydown}
			onblur={() => (hx = null)}
		>
			{@render body()}
		</div>
	{:else}
		<div class="plot" bind:clientWidth={width}>{@render body()}</div>
	{/if}
</div>

<style>
	.chart,
	.plot {
		width: 100%;
		min-width: 0;
	}
	.plot {
		position: relative;
		border-radius: 4px;
	}
	.plot:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 4px;
	}
	svg {
		display: block;
		overflow: visible;
		font-family: var(--font-ui);
		font-size: 11px;
		touch-action: pan-y;
	}
	text {
		fill: var(--ink-muted);
		font-variant-numeric: tabular-nums;
	}
	.y-axis line {
		stroke: var(--rule);
	}
	.y-axis line.base,
	.x-axis line {
		stroke: var(--axis);
	}
	.axis-label {
		font-weight: 600;
		fill: var(--ink-soft);
	}
	.line,
	.key-line {
		stroke: color-mix(in oklab, var(--c), var(--ink) var(--edge-mix));
	}
	.line {
		fill: none;
		stroke-linejoin: round;
		stroke-linecap: round;
	}
	.area {
		opacity: 0.14;
	}
	.mark line {
		stroke: var(--ink-muted);
		stroke-dasharray: 2 3;
	}
	.mark line + line {
		stroke-dasharray: none;
	}
	.mark circle {
		fill: var(--ink);
	}
	.mark text {
		fill: var(--bg);
		font-weight: 700;
		font-size: 10px;
	}
	.note {
		fill: var(--ink);
		font-size: 12.5px;
		font-weight: 600;
		paint-order: stroke;
		stroke: var(--bg);
		stroke-width: 4px;
		stroke-linejoin: round;
	}
	.leader {
		stroke: var(--ink-soft);
	}
	.ring {
		fill: none;
		stroke: var(--ink);
		stroke-width: 1.5;
	}
	.end-label text {
		fill: var(--ink);
		font-size: 12px;
		font-weight: 600;
	}
	.crosshair line {
		stroke: var(--ink-muted);
	}
	.crosshair circle {
		stroke: var(--bg);
		stroke-width: 2;
	}
	.tip {
		position: absolute;
		transform: translateX(12px);
		min-width: 7rem;
		max-width: 15rem;
		background: var(--surface);
		border: 1px solid var(--rule);
		border-radius: 6px;
		box-shadow: 0 4px 16px rgb(0 0 0 / 0.12);
		padding: 0.45rem 0.6rem;
		pointer-events: none;
		display: grid;
		gap: 0.15rem;
		z-index: 3;
		font-family: var(--font-ui);
		font-size: 0.78rem;
		color: var(--ink);
	}
	.tip.left {
		transform: translateX(calc(-100% - 12px));
	}
	.tip strong {
		font-size: 0.8rem;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 0.35rem;
	}
	.key {
		width: 10px;
		height: 3px;
		border-radius: 2px;
		flex: none;
	}
	.val {
		margin-left: auto;
		font-variant-numeric: tabular-nums;
		font-weight: 600;
	}
	.ev {
		color: var(--ink-soft);
		line-height: 1.3;
	}
</style>
