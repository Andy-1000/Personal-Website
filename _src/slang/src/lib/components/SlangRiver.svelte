<script lang="ts">
	import { onDestroy, tick } from 'svelte';
	import { scaleLinear, type ScaleLinear } from 'd3-scale';
	import Scrolly from './Scrolly.svelte';
	import TableView from './TableView.svelte';
	import { copy, fill, ids } from '$lib/copy';
	import { terms, generations, genColour, genById, type Term, type GenId } from '$lib/data';
	import { dodge, type Placed } from '$lib/utils/dodge';
	import { exploreWord } from '$lib/state/explore.svelte';

	interface Step {
		kicker: string;
		era: string;
		text: string;
		from: string;
		to: string;
		highlight: string;
	}
	const steps = copy.river.steps as Step[];
	const dated = terms.filter((t) => t.pop != null).sort((a, b) => a.pop! - b.pop!);
	const total = dated.filter((t) => t.pop! >= 1900).length;

	// A generation is the cohort aged ~15-24 in the year a word went mainstream,
	// so each generation owns a span of mainstream years: born + 19.5.
	const bands = generations
		.filter((g) => g.id !== 'older')
		.map((g) => ({ id: g.id, name: g.name, from: g.born[0]! + 19.5, to: g.born[1] + 1 + 19.5 }));
	const shortName: Record<string, string> = {
		older: 'Earlier',
		lost: 'Lost',
		greatest: 'Greatest',
		silent: 'Silent',
		boomers: 'Boomers',
		genx: 'Gen X',
		millennials: 'Millennials',
		genz: 'Gen Z',
		genalpha: 'Gen Alpha'
	};

	// -1: the opening screen, where this chart sits full width under the title.
	let active = $state(-1);
	let w = $state(720);
	let h = $state(360);
	// Tall boxes (a phone's pinned panel) run time downwards; wide ones across.
	const vertical = $derived(h > w * 1.15);
	const heroOn = $derived(active < 0);

	const step = $derived(steps[Math.max(0, active)]);
	const from = $derived(Number(step.from));
	const to = $derived(Number(step.to));
	const highlight = $derived(heroOn ? [] : ids(step.highlight));

	const pad = { start: 28, end: 28, cross: 34 };
	const length = $derived(vertical ? h : w);
	const axis = $derived(
		scaleLinear()
			.domain([from, to])
			.range([pad.start, length - pad.end])
	);
	// Radius scales with how many years are on screen, within readable limits,
	// and shrinks if the tallest stack would overflow the frame (a short phone).
	// Every word is laid out at every step, the ones outside the window too,
	// so a step change can move the whole swarm like a camera: zooming in on
	// a span of years and panning along, with words sliding in and out of view.
	const fit = $derived.by(() => {
		const room = vertical ? w / 2 - 44 : h / 2 - 36;
		let radius = Math.max(4.25, Math.min(8, (length / (to - from)) * 0.5));
		for (let tries = 0; ; tries++) {
			const laid = dodge(dated, (t) => axis(t.pop!), radius, 1.5);
			const tallest = Math.max(
				0,
				...laid.filter((p) => p.datum.pop! >= from && p.datum.pop! <= to).map((p) => Math.abs(p.y))
			);
			if (tallest + radius <= room || radius <= 2.5 || tries === 4) return { radius, laid };
			radius = Math.max(2.5, radius * Math.sqrt(room / (tallest + radius)));
		}
	});
	const r = $derived(fit.radius);
	const all = $derived(fit.laid);
	const placed = $derived(all.filter((p) => p.datum.pop! >= from && p.datum.pop! <= to));
	const centre = $derived(vertical ? w / 2 + 10 : h / 2 + 6);
	const tickCount = $derived(vertical ? 6 : Math.min(10, Math.floor(w / 80)));
	const spread = $derived(Math.max(r, ...placed.map((p) => Math.abs(p.y))));

	const pos = (p: { x: number; y: number }) =>
		vertical ? { cx: centre + p.y, cy: p.x } : { cx: p.x, cy: centre + p.y };

	// Where each word sits once the current step has settled, in `dated` order.
	const target = $derived.by(() => {
		const byId = new Map(all.map((p) => [p.datum.id, pos(p)]));
		const xs = new Float64Array(dated.length);
		const ys = new Float64Array(dated.length);
		dated.forEach((t, i) => {
			const c = byId.get(t.id)!;
			xs[i] = c.cx;
			ys[i] = c.cy;
		});
		return { xs, ys };
	});

	/*
	 * Motion. Two kinds of move, both animated from wherever the dots are now
	 * (so a fast scroll that interrupts one move just bends it):
	 * - camera: between steps the frame stays put and the year axis zooms and
	 *   pans, so dots, bands and ticks all move together;
	 * - morph: entering or leaving the opening, the frame itself moves (and on
	 *   a phone turns on end), so each dot flies from its old place on screen
	 *   to its new one, in a wave from the earliest year to the latest.
	 */
	interface Line {
		k: number;
		m: number;
	}
	interface Anim {
		t0: number;
		dur: number;
		stagger: number;
		fx: Float64Array;
		fy: Float64Array;
		fr: number;
		fo: Float64Array;
		/** The year axis at the start, as position = k * year + m; null for a morph. */
		camera: Line | null;
		/** Dots to draw during a morph: those on screen before or after it. */
		show: Uint8Array | null;
	}
	const CAMERA_MS = 1100;
	const MORPH_MS = 850;
	const WAVE_MS = 250;
	let anim = $state.raw<Anim | null>(null);
	let now = $state(0);
	let morphs = $state(0);
	let frameEl = $state<HTMLElement>();
	let legendEl = $state<HTMLElement>();
	let raf = 0;

	const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
	// A camera move eases in and out, like a camera; a morph sets off at once
	// (it answers the scroll) and settles gently.
	const ease = (e: number) => (anim?.camera ? (1 - Math.cos(Math.PI * e)) / 2 : 1 - (1 - e) ** 3);
	const lerp = (a: number, b: number, e: number) => a + (b - a) * e;
	const lineOf = (s: ScaleLinear<number, number>): Line => {
		const [a, b] = s.domain();
		const [r0, r1] = s.range();
		const k = (r1 - r0) / (b - a);
		return { k, m: r0 - k * a };
	};

	// A camera move zooms geometrically about the one year that sits at the
	// same place on screen before and after, as a map does: everything moves
	// at the same relative speed, so words ease out of view, not streak.
	function cameraAt(c: Line, t: Line, e: number): Line {
		const ratio = t.k / c.k;
		if (Math.abs(ratio - 1) < 1e-3) return { k: lerp(c.k, t.k, e), m: lerp(c.m, t.m, e) };
		const fixed = (t.m - c.m) / (c.k - t.k);
		const at = c.k * fixed + c.m;
		const k = c.k * ratio ** e;
		return { k, m: at - k * fixed };
	}
	const cameraNow = $derived(
		anim?.camera
			? cameraAt(anim.camera, lineOf(axis), ease(clamp01((now - anim.t0) / anim.dur)))
			: null
	);

	// The year axis as drawn this frame: mid-zoom during a camera move.
	const axisNow = $derived.by(() => {
		if (!cameraNow) return axis;
		const { k, m } = cameraNow;
		return scaleLinear()
			.domain([(pad.start - m) / k, (length - pad.end - m) / k])
			.range([pad.start, length - pad.end]);
	});
	const ticks = $derived(axisNow.ticks(tickCount));

	// Words outside the step's highlights recede. The fade runs in the same
	// frame loop as the motion: a CSS transition on every dot costs frames.
	const DIM = 0.22;
	const fade = $derived.by(() => {
		const o = new Float64Array(dated.length).fill(1);
		if (highlight.length) dated.forEach((t, i) => (o[i] = highlight.includes(t.id) ? 1 : DIM));
		return o;
	});

	// Each dot as drawn this frame.
	const drawn = $derived.by(() => {
		if (!anim) return { xs: target.xs, ys: target.ys, o: fade, r, show: null };
		const t = now - anim.t0;
		const span = Math.max(1, length - pad.start - pad.end);
		const xs = new Float64Array(dated.length);
		const ys = new Float64Array(dated.length);
		const o = new Float64Array(dated.length);
		const eo = ease(clamp01(t / anim.dur));
		for (let i = 0; i < dated.length; i++) {
			o[i] = lerp(anim.fo[i], fade[i], eo);
			let d = 0;
			if (anim.stagger) {
				const along = vertical ? target.ys[i] : target.xs[i];
				d = anim.stagger * clamp01((along - pad.start) / span);
			}
			const e = ease(clamp01((t - d) / anim.dur));
			xs[i] = lerp(anim.fx[i], target.xs[i], e);
			ys[i] = lerp(anim.fy[i], target.ys[i], e);
			// On a camera move a dot's place along the axis follows the camera.
			if (cameraNow) {
				const along = cameraNow.k * dated[i].pop! + cameraNow.m;
				if (vertical) ys[i] = along;
				else xs[i] = along;
			}
		}
		const e = ease(clamp01(t / anim.dur));
		return { xs, ys, o, r: lerp(anim.fr, r, e), show: anim.show };
	});

	function run() {
		cancelAnimationFrame(raf);
		const frame = () => {
			now = performance.now();
			if (anim && now - anim.t0 < anim.dur + anim.stagger) raf = requestAnimationFrame(frame);
			else anim = null;
		};
		now = performance.now();
		raf = requestAnimationFrame(frame);
	}
	onDestroy(() => typeof cancelAnimationFrame !== 'undefined' && cancelAnimationFrame(raf));

	const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

	function onbeforestep(next: number, prev: number) {
		if (reduced() || !frameEl) {
			anim = null;
			return;
		}
		now = performance.now();
		const cur = drawn;
		const fx = Float64Array.from(cur.xs);
		const fy = Float64Array.from(cur.ys);
		const fr = cur.r;
		const fo = Float64Array.from(cur.o);
		const morphing = !!anim && !anim.camera;
		if (next < 0 === prev < 0 && !morphing) {
			// Camera: same frame, new span of years.
			anim = {
				t0: now,
				dur: CAMERA_MS,
				stagger: 0,
				fx,
				fy,
				fr,
				fo,
				camera: lineOf(axisNow),
				show: null
			};
			run();
			return;
		}
		// Morph: note where the frame and legend are, let the page move them,
		// then fly every dot from its old place on screen to its new one.
		const w0 = w;
		const h0 = h;
		const f0 = frameEl.getBoundingClientRect();
		const l0 = legendEl?.getBoundingClientRect();
		const wasShown = (i: number) =>
			(cur.show ? cur.show[i] === 1 : dated[i].pop! >= from && dated[i].pop! <= to) &&
			fx[i] >= -fr &&
			fx[i] <= w0 + fr &&
			fy[i] >= -fr &&
			fy[i] <= h0 + fr;
		const before = dated.map((_, i) => wasShown(i));
		tick().then(() => {
			if (!frameEl) return;
			const f1 = frameEl.getBoundingClientRect();
			w = frameEl.clientWidth;
			h = frameEl.clientHeight;
			const dx = f0.left - f1.left;
			const dy = f0.top - f1.top;
			const show = new Uint8Array(dated.length);
			dated.forEach((t, i) => {
				show[i] = before[i] || (t.pop! >= from && t.pop! <= to) ? 1 : 0;
				fx[i] += dx;
				fy[i] += dy;
			});
			if (legendEl && l0) {
				const l1 = legendEl.getBoundingClientRect();
				legendEl.animate(
					[
						{ transform: `translate(${l0.left - l1.left}px, ${l0.top - l1.top}px)` },
						{ transform: 'none' }
					],
					{ duration: MORPH_MS, easing: 'cubic-bezier(0.33, 1, 0.68, 1)' }
				);
			}
			morphs += 1;
			anim = {
				t0: performance.now(),
				dur: MORPH_MS,
				stagger: WAVE_MS,
				fx,
				fy,
				fr,
				fo,
				camera: null,
				show
			};
			run();
		});
	}

	const visibleBands = $derived.by(() => {
		const [a, b] = axisNow.domain();
		return bands
			.map((band, i) => ({
				...band,
				odd: i % 2 === 1,
				a: Math.max(band.from, a),
				b: Math.min(band.to, b)
			}))
			.filter((band) => band.b > band.a);
	});

	// Labels for the highlighted words, alternating either side of the swarm.
	const labels = $derived(
		highlight
			.map((id) => placed.find((p) => p.datum.id === id))
			.filter((p): p is Placed<Term> => !!p)
			.map((p, i) => {
				const off = spread + 22 + (i >= 2 ? 16 : 0);
				// Alternate sides, but on the narrow vertical layout move a label
				// that would run off the edge to the other side.
				let side = i % 2 === 0 ? -1 : 1;
				if (vertical) {
					const need = labelWidth(p.datum as Term) + off + 8;
					if (side > 0 && centre + need > w) side = -1;
					else if (side < 0 && centre - need < 0) side = 1;
				}
				return { p, side, off, ...pos(p) };
			})
	);
	// Rough width of a highlight label: display face at 15px, year at 11px.
	const labelWidth = (t: Term) => t.term.length * 8.6 + 34;
	// A band name hides where a highlight label would sit on top of it.
	const bandLabelClear = (y: number) => !labels.some((l) => l.side < 0 && Math.abs(l.cy - y) < 16);

	// Hover (mouse) previews a word; a click or tap pins it, with a way into
	// the word explorer. Touch screens have no hover, so a tap does both.
	let hoverId = $state<string | null>(null);
	let pinnedId = $state<string | null>(null);
	let keyIndex = $state(-1);
	const shownId = $derived(pinnedId ?? hoverId);
	const focused = $derived(placed.find((p) => p.datum.id === shownId) ?? null);

	function nearest(e: PointerEvent | MouseEvent, reach: number) {
		const rect = (e.currentTarget as SVGElement).getBoundingClientRect();
		const mx = e.clientX - rect.left;
		const my = e.clientY - rect.top;
		let best: Placed<Term> | null = null;
		let bestD = (r + reach) ** 2;
		for (const p of placed) {
			const c = pos(p);
			const d = (c.cx - mx) ** 2 + (c.cy - my) ** 2;
			if (d < bestD) {
				bestD = d;
				best = p;
			}
		}
		return best?.datum.id ?? null;
	}
	function onpointermove(e: PointerEvent) {
		if (e.pointerType === 'mouse') hoverId = nearest(e, 12);
	}
	function onclick(e: MouseEvent) {
		const id = nearest(e, 18);
		pinnedId = id && id !== pinnedId ? id : null;
	}
	function openInExplorer(id: string) {
		exploreWord(id);
		pinnedId = null;
		document.getElementById('explorer')?.scrollIntoView({ behavior: 'smooth' });
	}
	// A pinned word that leaves the view (the step changed) is let go.
	$effect(() => {
		if (pinnedId && !placed.some((p) => p.datum.id === pinnedId)) pinnedId = null;
	});

	function onkeydown(e: KeyboardEvent) {
		if (!placed.length) return;
		const order = [...placed].sort((a, b) => a.datum.pop! - b.datum.pop!);
		if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
			keyIndex = Math.min(order.length - 1, keyIndex + 1);
		} else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
			keyIndex = Math.max(0, keyIndex - 1);
		} else if (e.key === 'Home') {
			keyIndex = 0;
		} else if (e.key === 'End') {
			keyIndex = order.length - 1;
		} else if (e.key === 'Escape') {
			keyIndex = -1;
			hoverId = null;
			pinnedId = null;
			return;
		} else if (e.key === 'Enter' && hoverId) {
			e.preventDefault();
			openInExplorer(hoverId);
			return;
		} else return;
		e.preventDefault();
		hoverId = order[keyIndex].datum.id;
	}

	const year = (t: Term) => Math.round(t.pop!);
	// Dots far outside the years in view (or passing through during a zoom)
	// aren't drawn at all.
	const inReach = (t: Term) => {
		const [a, b] = axisNow.domain();
		const margin = (b - a) * 0.1;
		return t.pop! >= Math.min(a, from) - margin && t.pop! <= Math.max(b, to) + margin;
	};
	// Tenths of a pixel are plenty, and keep the prerendered page small.
	const round = (v: number) => Math.round(v * 10) / 10;
	const describe = (i: number) => {
		const s = steps[i];
		const n = dated.filter((t) => t.pop! >= Number(s.from) && t.pop! <= Number(s.to)).length;
		const hl = ids(s.highlight)
			.map((id) => dated.find((t) => t.id === id))
			.filter((t): t is Term => !!t)
			.map((t) => `${t.term} (${year(t)}, ${genById.get(t.gen)?.name})`);
		return `${s.kicker}: ${n} words that went mainstream between ${s.from} and ${s.to}.${hl.length ? ' Highlighted: ' + hl.join('; ') + '.' : ''}`;
	};
	const tip = $derived(
		focused
			? {
					t: focused.datum as Term,
					...pos(focused),
					left: pos(focused).cx > w * 0.62,
					pinned: pinnedId === focused.datum.id,
					// On a narrow screen a pinned card docks at the foot of the chart.
					docked: pinnedId === focused.datum.id && w < 560
				}
			: null
	);
</script>

<section class="river" id="river" aria-labelledby="title">
	<Scrolly
		{steps}
		bind:active
		{onbeforestep}
		label="Beeswarm of {total} slang words by the year each went mainstream, coloured by generation"
		{describe}
	>
		{#snippet hero()}
			<header class="hero">
				<h1 id="title">
					<span class="w1">bussin'</span>
					<span class="to">to</span>
					<span class="era era-1960 w2">Groovy</span>
				</h1>
				<p class="dek">{copy.dek}</p>
				<p class="byline">By {copy.byline}</p>
				<p class="hint">{copy.river.hint}</p>
			</header>
		{/snippet}
		{#snippet graphic()}
			<div class="chart">
				<ul class="legend" aria-label="Generation colours" bind:this={legendEl}>
					{#each ['lost', 'greatest', 'silent', 'boomers', 'genx', 'millennials', 'genz', 'genalpha'] as id (id)}
						<li>
							<span class="sw" style:--c={genColour(id as GenId)}></span>{shortName[id]}
						</li>
					{/each}
				</ul>
				<div
					class="frame"
					bind:this={frameEl}
					bind:clientWidth={w}
					bind:clientHeight={h}
					tabindex="0"
					role="slider"
					aria-label="Words in view, in time order. Use the arrow keys to step through them."
					aria-valuemin={placed.length ? 1 : 0}
					aria-valuemax={placed.length}
					aria-valuenow={Math.max(keyIndex + 1, placed.length ? 1 : 0)}
					aria-valuetext={focused
						? `${(focused.datum as Term).term}, ${year(focused.datum as Term)}, ${genById.get((focused.datum as Term).gen)?.name}: ${(focused.datum as Term).def}`
						: `${placed.length} words between ${from} and ${to}`}
					{onkeydown}
					onblur={(e) => {
						// Keep a pinned card open when focus moves into it.
						if ((e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) return;
						keyIndex = -1;
						hoverId = null;
					}}
				>
					<svg
						viewBox="0 0 {w} {h}"
						width="100%"
						height={h}
						aria-hidden="true"
						{onpointermove}
						{onclick}
						onpointerleave={() => (hoverId = null)}
					>
						<defs>
							<!-- Dots fade out at the ends of the year axis as they pan out of view. -->
							<linearGradient
								id="river-fade"
								gradientUnits="userSpaceOnUse"
								x1="0"
								y1="0"
								x2={vertical ? 0 : w}
								y2={vertical ? h : 0}
							>
								<stop offset="0" stop-color="#fff" stop-opacity="0" />
								<stop offset={Math.min(0.45, 18 / length)} stop-color="#fff" />
								<stop offset={Math.max(0.55, 1 - 18 / length)} stop-color="#fff" />
								<stop offset="1" stop-color="#fff" stop-opacity="0" />
							</linearGradient>
							<mask id="river-mask" maskUnits="userSpaceOnUse" x="0" y="0" width={w} height={h}>
								<rect width={w} height={h} fill="url(#river-fade)" />
							</mask>
						</defs>
						{#key morphs}
							<g class="axis-layer">
								{#each visibleBands as b, i (b.id)}
									{@const a0 = axisNow(b.a)}
									{@const a1 = axisNow(b.b)}
									{#if vertical}
										<rect class="band" class:odd={b.odd} x={0} width={w} y={a0} height={a1 - a0} />
										{#if a1 - a0 > 24 && bandLabelClear(a0 + 10)}
											<text class="band-label" x={6} y={a0 + 14}>{shortName[b.id]}</text>
										{/if}
									{:else}
										<rect class="band" class:odd={b.odd} y={0} height={h} x={a0} width={a1 - a0} />
										{#if a1 - a0 > 18}
											<!-- Alternate rows so narrow neighbouring bands never collide. -->
											<text class="band-label" x={a0 + 5} y={16 + (i % 2) * 14}
												>{shortName[b.id]}</text
											>
										{/if}
									{/if}
								{/each}

								{#each ticks as t (t)}
									{@const at = round(axisNow(t))}
									<g class="tick-g">
										{#if vertical}
											<text class="tick" x={w - 4} y={at} dy="0.32em" text-anchor="end">{t}</text>
										{:else}
											<line class="tick-line" x1={at} x2={at} y1={h - 26} y2={h - 20} />
											<text class="tick" x={at} y={h - 6} text-anchor="middle">{t}</text>
										{/if}
									</g>
								{/each}
							</g>
						{/key}

						{#each anim ? [] : labels as l (l.p.datum.id)}
							{#if vertical}
								<line class="leader" x1={l.cx} y1={l.cy} x2={centre + l.side * l.off} y2={l.cy} />
							{:else}
								<line class="leader" x1={l.cx} y1={l.cy} x2={l.cx} y2={centre + l.side * l.off} />
							{/if}
						{/each}

						<g mask={drawn.show ? null : 'url(#river-mask)'}>
							{#each dated as t, i (t.id)}
								{@const on = highlight.includes(t.id) || hoverId === t.id}
								<circle
									class="dot"
									class:off={drawn.show ? !drawn.show[i] : !inReach(t)}
									cx={round(drawn.xs[i])}
									cy={round(drawn.ys[i])}
									r={round(on ? drawn.r + 1.5 : drawn.r)}
									style:--c={genColour(t.gen)}
									style:opacity={on ? 1 : Math.round(drawn.o[i] * 100) / 100}
								/>
							{/each}
						</g>

						{#each anim ? [] : labels as l (l.p.datum.id)}
							{@const t = l.p.datum as Term}
							{#if vertical}
								<text
									class="hl"
									x={centre + l.side * (l.off + 4)}
									y={l.cy}
									dy="0.32em"
									text-anchor={l.side < 0 ? 'end' : 'start'}
								>
									{t.term} <tspan class="hl-year">{year(t)}</tspan>
								</text>
							{:else}
								<text
									class="hl"
									x={l.cx}
									y={centre + l.side * (l.off + 6)}
									dy={l.side < 0 ? '0' : '0.8em'}
									text-anchor="middle"
								>
									{t.term} <tspan class="hl-year">{year(t)}</tspan>
								</text>
							{/if}
						{/each}
					</svg>

					{#if tip}
						<div
							class="tip"
							class:left={tip.left}
							class:pinned={tip.pinned}
							class:docked={tip.docked}
							style:left={tip.docked ? null : `${tip.cx}px`}
							style:top={tip.docked ? null : `${tip.cy}px`}
							role={tip.pinned ? 'dialog' : undefined}
							aria-label={tip.pinned ? tip.t.term : undefined}
							aria-hidden={tip.pinned ? undefined : 'true'}
						>
							<strong>{tip.t.term}</strong>
							<span class="meta"
								>{year(tip.t)} · {genById.get(tip.t.gen)?.name}{tip.t.gen === 'genalpha'
									? ' (by cited usage)'
									: ''}</span
							>
							<span class="def">{tip.t.def}</span>
							{#if tip.pinned}
								<span class="actions">
									<button type="button" class="go" onclick={() => openInExplorer(tip.t.id)}
										>See its life story <span aria-hidden="true">→</span></button
									>
									<button
										type="button"
										class="close"
										aria-label="Close"
										onclick={() => (pinnedId = null)}>×</button
									>
								</span>
							{/if}
						</div>
					{/if}
				</div>
			</div>
		{/snippet}
		{#snippet step(s, i)}
			<p class="kicker era {s.era ? `era-${s.era}` : ''}">{s.kicker}</p>
			<p>{fill(s.text, { count: total })}</p>
			<p class="step-n" aria-hidden="true">{i + 1} / {steps.length}</p>
		{/snippet}
	</Scrolly>

	<TableView summary={copy.river.listToggle}>
		<table>
			<caption class="visually-hidden">Every word, by the year it went mainstream</caption>
			<thead>
				<tr
					><th scope="col">Word</th><th scope="col">Mainstream</th><th scope="col">Generation</th
					><th scope="col">First recorded</th></tr
				>
			</thead>
			<tbody>
				{#each dated as t (t.id)}
					<tr>
						<th scope="row">{t.term}</th>
						<td>{year(t)}</td>
						<td>{genById.get(t.gen)?.name}{t.gen === 'genalpha' ? '†' : ''}</td>
						<td>{t.att}</td>
					</tr>
				{/each}
			</tbody>
		</table>
		<p class="note">
			† Gen Alpha's oldest members are 13, too young for the 15-to-24 rule; these words are labelled
			Gen Alpha because cited sources describe them as Gen Alpha slang.
		</p>
	</TableView>
</section>

<style>
	.chart {
		width: 100%;
		height: 100%;
		min-width: 0;
		display: flex;
		flex-direction: column;
	}
	.hero .hint {
		font-family: var(--font-ui);
		font-size: 0.8rem;
		color: var(--ink-muted);
		margin: 0.9rem 0 0;
	}
	.hero {
		text-align: center;
		max-width: 60rem;
	}
	.hero h1 {
		font-size: clamp(3.2rem, 1.4rem + 8.5vw, 8.5rem);
		font-weight: 800;
		font-variation-settings:
			'SOFT' 100,
			'WONK' 1;
		letter-spacing: -0.02em;
		line-height: 0.9;
		margin: 0 0 1rem;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: baseline;
		column-gap: 0.2em;
	}
	/* "bussin'" in a contemporary condensed grotesque, against groovy's 1960s
	   soft serif: the title is itself a century of type. */
	.hero .w1 {
		font-family: 'Bricolage Story', var(--font-ui);
		font-weight: 800;
		letter-spacing: -0.035em;
		font-size: 1.08em;
		text-transform: lowercase;
	}
	.hero .to {
		font-family: var(--font-display);
		font-style: italic;
		font-weight: 300;
		font-size: 0.4em;
		color: var(--accent);
		font-variation-settings:
			'SOFT' 0,
			'WONK' 1;
	}
	.hero .dek {
		font-size: var(--step-1);
		line-height: 1.35;
		max-width: 30rem;
		margin: 0 auto 0.6rem;
		color: var(--ink-soft);
	}
	.hero .byline {
		font-family: var(--font-ui);
		font-size: 0.85rem;
		color: var(--ink-soft);
		margin: 0;
	}
	.legend {
		list-style: none;
		margin: 0 0 0.5rem;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 0.75rem;
		font-family: var(--font-ui);
		font-size: 0.75rem;
		color: var(--ink-soft);
	}
	.legend li {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
	}
	.sw {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		display: inline-block;
		background: var(--c);
		border: 1px solid color-mix(in oklab, var(--c), var(--ink) var(--edge-mix));
	}
	.frame {
		position: relative;
		width: 100%;
		min-width: 0;
		flex: 1;
		min-height: 0;
		border-radius: 4px;
	}
	.frame:focus-visible {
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
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		fill: var(--ink-muted);
	}
	.tick {
		font-size: 11px;
		fill: var(--ink-muted);
		font-variant-numeric: tabular-nums;
	}
	.tick-line {
		stroke: var(--axis);
	}
	/* Position, size and fading are all animated in script (see Motion),
	   which reduced motion skips. */
	.dot {
		fill: var(--c);
		stroke: color-mix(in oklab, var(--c), var(--ink) var(--edge-mix));
		stroke-width: 1;
		cursor: pointer;
	}
	.dot.off {
		display: none;
	}
	/* After a morph the axis fades in under the arriving dots; ticks that
	   appear mid-zoom, and highlight labels once a move lands, fade in too. */
	.axis-layer {
		animation: fade-in 500ms 250ms both;
	}
	.tick-g,
	.hl,
	.leader {
		animation: fade-in 350ms both;
	}
	@keyframes fade-in {
		from {
			opacity: 0;
		}
	}
	.leader {
		stroke: var(--ink-soft);
		stroke-width: 1;
	}
	.hl {
		font-family: var(--font-display);
		font-size: 15px;
		font-weight: 700;
		fill: var(--ink);
		paint-order: stroke;
		stroke: var(--bg);
		stroke-width: 4px;
		stroke-linejoin: round;
	}
	.hl-year {
		font-family: var(--font-ui);
		font-size: 11px;
		font-weight: 500;
		fill: var(--ink-muted);
	}
	.tip {
		position: absolute;
		transform: translate(12px, -50%);
		max-width: 15rem;
		background: var(--surface);
		border: 1px solid var(--rule);
		border-radius: 6px;
		box-shadow: 0 4px 16px rgb(0 0 0 / 0.12);
		padding: 0.5rem 0.65rem;
		pointer-events: none;
		display: grid;
		gap: 0.1rem;
		z-index: 3;
	}
	.tip.left {
		transform: translate(calc(-100% - 12px), -50%);
	}
	.tip.pinned {
		pointer-events: auto;
		border-color: var(--axis);
	}
	.tip.docked {
		left: 0;
		right: 0;
		bottom: 0.25rem;
		max-width: none;
		transform: none;
	}
	.actions {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		margin-top: 0.35rem;
	}
	.actions button {
		font: inherit;
		font-family: var(--font-ui);
		font-size: 0.82rem;
		min-height: 36px;
		cursor: pointer;
		border-radius: 6px;
	}
	.go {
		background: var(--ink);
		color: var(--bg);
		border: 1px solid var(--ink);
		padding: 0.3rem 0.7rem;
	}
	.close {
		background: none;
		border: 1px solid var(--rule);
		color: var(--ink-soft);
		width: 36px;
		font-size: 1.1rem !important;
	}
	.tip strong {
		font-family: var(--font-display);
		font-size: 1.05rem;
	}
	.tip .meta {
		font-family: var(--font-ui);
		font-size: 0.75rem;
		color: var(--ink-muted);
	}
	.tip .def {
		font-size: 0.9rem;
		line-height: 1.3;
	}

	.kicker {
		font-size: 1.2rem;
		margin: 0 0 0.35rem;
		color: var(--accent);
	}
	@media (max-width: 959px) {
		.kicker {
			font-size: 1rem;
		}
	}
	.step-n {
		font-family: var(--font-ui);
		font-size: 0.75rem;
		color: var(--ink-muted);
		margin: 0.5rem 0 0;
	}
</style>
