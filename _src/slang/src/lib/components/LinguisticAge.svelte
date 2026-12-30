<script lang="ts">
	import SectionHead from './SectionHead.svelte';
	import { copy, fill } from '$lib/copy';
	import { termById, generations, genColour, type Term, type GenId } from '$lib/data';
	import { quiz } from '$lib/state/quiz.svelte';

	const used = $derived(
		Object.entries(quiz.answers)
			.filter(([, a]) => a === 'use')
			.map(([id]) => termById.get(id))
			.filter((t): t is Term => !!t && t.pop != null)
	);
	const ironic = $derived(Object.values(quiz.answers).filter((a) => a === 'ironic').length);

	function median(xs: number[]) {
		const s = [...xs].sort((a, b) => a - b);
		const m = Math.floor(s.length / 2);
		return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
	}
	const year = $derived(used.length ? Math.round(median(used.map((t) => t.pop!))) : null);

	/** How many of each generation's quiz words the reader uses. */
	const overlap = $derived.by(() => {
		const asked = (copy.quiz.ids as string[])
			.map((id) => termById.get(id))
			.filter((t): t is Term => !!t);
		const out: { id: GenId; name: string; yes: number; n: number }[] = [];
		for (const g of generations) {
			const pool = asked.filter((t) => t.gen === g.id);
			if (!pool.length) continue;
			const yes = pool.filter((t) => quiz.answers[t.id] === 'use').length;
			out.push({ id: g.id, name: g.name, yes, n: pool.length });
		}
		return out;
	});
	// The generation whose quiz words you use most. A tie names no winner:
	// with one or two words per generation, a tie is the common case.
	const top = $derived.by(() => {
		const share = Math.max(0, ...overlap.filter((g) => g.yes > 0).map((g) => g.yes / g.n));
		return share > 0 ? overlap.filter((g) => g.yes / g.n === share) : [];
	});
	const best = $derived(top.length === 1 ? top[0] : null);
	const homeLine = $derived(
		best
			? `Most at home with: ${best.name}`
			: top.length > 1
				? `Split across ${top.length} generations`
				: ''
	);

	let canvas = $state<HTMLCanvasElement>();
	function download() {
		if (year == null || !canvas) return;
		const c = canvas;
		const ctx = c.getContext('2d')!;
		const W = 1080,
			H = 1080;
		c.width = W;
		c.height = H;
		const css = getComputedStyle(document.documentElement);
		const v = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
		ctx.fillStyle = v('--surface', '#fffdf8');
		ctx.fillRect(0, 0, W, H);
		ctx.strokeStyle = v('--rule', '#e3dccd');
		ctx.lineWidth = 4;
		ctx.strokeRect(40, 40, W - 80, H - 80);
		ctx.textAlign = 'center';
		ctx.fillStyle = v('--accent', '#a93b1f');
		ctx.font = '600 34px system-ui, sans-serif';
		ctx.fillText('MY SLANG IS ROUGHLY FROM', W / 2, 330);
		ctx.fillStyle = v('--ink', '#1d1b18');
		ctx.font = '800 280px "Fraunces Story", Georgia, serif';
		ctx.fillText(String(year), W / 2, 610);
		if (homeLine) {
			ctx.font = '500 40px system-ui, sans-serif';
			const tw = ctx.measureText(homeLine).width;
			if (best) {
				ctx.fillStyle = v(`--gen-${best.id}`, '#a93b1f');
				ctx.beginPath();
				ctx.arc(W / 2 - tw / 2 - 26, 700, 13, 0, Math.PI * 2);
				ctx.fill();
			}
			ctx.fillStyle = v('--ink', '#1d1b18');
			ctx.fillText(homeLine, W / 2 + (best ? 6 : 0), 714);
		}
		ctx.fillStyle = v('--ink-soft', '#57524a');
		ctx.font = '400 30px system-ui, sans-serif';
		ctx.fillText("Bussin' to Groovy · andysansness.com/slang", W / 2, 960);
		c.toBlob((blob) => {
			if (!blob) return;
			const a = document.createElement('a');
			a.href = URL.createObjectURL(blob);
			a.download = `my-slang-${year}.png`;
			a.click();
			setTimeout(() => URL.revokeObjectURL(a.href), 1000);
		}, 'image/png');
	}
</script>

<section class="chapter" id="age" aria-labelledby="age-title">
	<SectionHead id="age-title" label={copy.age.label} title={copy.age.title} />
	<div class="prose" aria-live="polite">
		{#if year == null}
			<p>{copy.age.none}</p>
			<p><a class="cta" href="#quiz">Take the quiz</a></p>
		{:else}
			<div class="card">
				<p class="pre">My slang is roughly from</p>
				<p class="year">{year}</p>
				{#if homeLine}
					<p class="gen">
						{#if best}<span class="sw" style:background={genColour(best.id)}></span>{/if}{homeLine}
					</p>
				{/if}
				<p class="foot">Bussin' to Groovy · andysansness.com/slang</p>
			</div>
			<p>{copy.age.explain}</p>
			{#if ironic}<p>{fill(copy.age.ironic, { n: ironic })}</p>{/if}

			<h3 class="bars-title">The quiz words you use, by generation</h3>
			<ul class="bars">
				{#each overlap as g (g.id)}
					<li>
						<span class="name"
							><span class="sw" style:background={genColour(g.id)}></span>{g.name}</span
						>
						<span class="bar" aria-hidden="true"
							><span style:width="{(g.yes / g.n) * 100}%" style:background={genColour(g.id)}
							></span></span
						>
						<span class="pct">{g.yes} of {g.n}</span>
					</li>
				{/each}
			</ul>
			<button type="button" class="cta" onclick={download}>{copy.age.share}</button>
			<canvas bind:this={canvas} hidden></canvas>
		{/if}
	</div>
</section>

<style>
	.card {
		background: var(--surface);
		border: 1px solid var(--rule);
		border-radius: 12px;
		box-shadow: 0 2px 12px rgb(0 0 0 / 0.06);
		text-align: center;
		padding: 2rem 1rem 1.25rem;
		margin-bottom: 1.5rem;
	}
	.pre {
		font-family: var(--font-ui);
		font-size: var(--step--1);
		font-weight: 600;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--accent);
		margin: 0;
	}
	.year {
		font-family: var(--font-display);
		font-weight: 800;
		font-variation-settings:
			'SOFT' 100,
			'WONK' 1;
		font-size: var(--step-4);
		line-height: 1;
		margin: 0.25rem 0 0.5rem;
		font-variant-numeric: lining-nums;
	}
	.gen {
		font-family: var(--font-ui);
		margin: 0 0 1.5rem;
	}
	.foot {
		font-family: var(--font-ui);
		font-size: 0.75rem;
		color: var(--ink-muted);
		margin: 0;
	}
	.sw {
		display: inline-block;
		width: 0.65em;
		height: 0.65em;
		border-radius: 50%;
		margin-right: 0.45em;
	}
	.bars-title {
		font-family: var(--font-ui);
		font-size: 0.9rem;
		font-weight: 600;
		margin: 1.5rem 0 0.5rem;
	}
	.bars {
		list-style: none;
		padding: 0;
		margin: 0 0 1.5rem;
		font-family: var(--font-ui);
		font-size: 0.85rem;
	}
	.bars li {
		display: grid;
		grid-template-columns: minmax(8rem, 11rem) 1fr 3.5rem;
		gap: 0.6rem;
		align-items: center;
		margin-block: 0.35rem;
	}
	.bar {
		height: 10px;
		background: var(--rule);
		border-radius: 5px;
		overflow: hidden;
	}
	.bar span {
		display: block;
		height: 100%;
		border-radius: 5px;
	}
	.pct {
		text-align: right;
		color: var(--ink-soft);
		font-variant-numeric: tabular-nums;
	}
	.cta {
		display: inline-flex;
		align-items: center;
		font: inherit;
		font-family: var(--font-ui);
		font-size: 0.95rem;
		padding: 0.7rem 1.1rem;
		border-radius: 8px;
		border: 1px solid var(--ink);
		background: var(--ink);
		color: var(--bg);
		cursor: pointer;
		min-height: 44px;
		text-decoration: none;
	}
</style>
