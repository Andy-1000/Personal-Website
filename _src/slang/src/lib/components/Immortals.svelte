<script lang="ts">
	import { onMount } from 'svelte';
	import SectionHead from './SectionHead.svelte';
	import LineChart from './charts/LineChart.svelte';
	import { copy } from '$lib/copy';
	import { termById, genColour, loadSeries, curvePoints, type Series, type Term } from '$lib/data';

	const list = (copy.immortals.ids as string[])
		.map((id) => termById.get(id))
		.filter((t): t is Term => !!t);

	let series = $state<Series | null>(null);
	let el: HTMLElement;
	onMount(() => {
		const io = new IntersectionObserver(
			(e) => {
				if (e.some((x) => x.isIntersecting)) {
					loadSeries().then((s) => (series = s));
					io.disconnect();
				}
			},
			{ rootMargin: '800px' }
		);
		io.observe(el);
		return () => io.disconnect();
	});
	const valueAt = (s: Series, t: Term, year: number) =>
		curvePoints(s, t).find((p) => p[0] === year)?.[1] ?? 0;
	// Shared axes, so the panels can be compared at a glance.
	const X: [number, number] = [1850, 2022];
</script>

<section class="chapter" id="immortals" aria-labelledby="immortals-title" bind:this={el}>
	<SectionHead
		id="immortals-title"
		label={copy.immortals.label}
		title={copy.immortals.title}
		dek={copy.immortals.intro}
	/>
	<ol class="habits">
		{#each copy.immortals.habits as h, i (h)}
			<li><span class="n" aria-hidden="true">{i + 1}</span>{h}</li>
		{/each}
	</ol>

	<p class="axis-note">
		Each panel: how often the word appears in novels, 1850 to 2022, as a share of its own peak.
	</p>
	<div class="grid">
		{#each list as t (t.id)}
			<figure>
				<h3>
					<span class="sw" style:background={genColour(t.gen)} aria-hidden="true"></span>{t.term}
				</h3>
				<p class="meta">
					First recorded {t.att} · went mainstream {Math.round(t.pop ?? t.att)}
				</p>
				{#if t.curve === 'ngram' && series}
					<LineChart
						lines={[
							{ id: t.id, points: curvePoints(series, t), colour: genColour(t.gen), area: true }
						]}
						xDomain={X}
						xTicks={[1850, 1900, 1950, 2000]}
						notes={t.att >= X[0]
							? [
									{
										x: t.att,
										y: valueAt(series, t, t.att),
										text: `first recorded`,
										lift: 22,
										align: t.att > 1990 ? 'end' : 'start'
									}
								]
							: []}
						height={160}
						tipY={(v) => `${Math.round(v * 100)}% of peak`}
						title="{t.term} in novels, 1850 to 2022, as a share of its peak"
					/>
				{:else if t.curve === 'ngram'}
					<div class="ph">Loading curve…</div>
				{:else}
					<div class="ph">No reliable curve from books for “{t.term}”.</div>
				{/if}
				<figcaption>
					{t.def}{t.query ? `. Counted as “${t.query}”` : ''}.
				</figcaption>
			</figure>
		{/each}
	</div>
</section>

<style>
	.habits {
		list-style: none;
		max-width: 60rem;
		margin: 0 auto 2rem;
		padding: 0 var(--gutter);
		display: grid;
		gap: 0.75rem;
	}
	@media (min-width: 760px) {
		.habits {
			grid-template-columns: repeat(3, 1fr);
		}
	}
	.habits li {
		background: var(--surface);
		border: 1px solid var(--rule);
		border-radius: 10px;
		padding: 0.9rem 1rem;
		font-size: 1rem;
		line-height: 1.45;
	}
	.habits .n {
		display: block;
		font-family: var(--font-display);
		font-weight: 800;
		font-size: var(--step-2);
		line-height: 1;
		color: var(--accent);
		margin-bottom: 0.3rem;
	}
	.axis-note {
		max-width: 64rem;
		margin: 0 auto 0.75rem;
		padding-inline: var(--gutter);
		font-family: var(--font-ui);
		font-size: 0.8rem;
		color: var(--ink-soft);
	}
	.grid {
		max-width: 64rem;
		margin: 0 auto;
		padding-inline: var(--gutter);
		display: grid;
		gap: 1.75rem 1.5rem;
		grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr));
	}
	figure {
		margin: 0;
		min-width: 0;
	}
	h3 {
		font-size: var(--step-1);
		display: flex;
		align-items: center;
		gap: 0.4rem;
		margin: 0;
	}
	.sw {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		flex: none;
	}
	.meta {
		font-family: var(--font-ui);
		font-size: 0.75rem;
		color: var(--ink-muted);
		margin: 0.15rem 0 0.25rem;
	}
	.ph {
		height: 160px;
		display: grid;
		place-items: center;
		text-align: center;
		font-family: var(--font-ui);
		font-size: 0.85rem;
		color: var(--ink-soft);
		border: 1px dashed var(--rule);
		border-radius: 6px;
		padding: 1rem;
	}
	figcaption {
		font-size: 0.85rem;
		line-height: 1.4;
		color: var(--ink-soft);
		margin-top: 0.25rem;
	}
</style>
