<script lang="ts">
	import { base } from '$app/paths';
	import SectionHead from './SectionHead.svelte';
	import { copy } from '$lib/copy';
	import { terms, built } from '$lib/data';

	const bySource = terms.reduce<Record<string, number>>((acc, t) => {
		const k = t.curve ?? 'none';
		acc[k] = (acc[k] ?? 0) + 1;
		return acc;
	}, {});
	const stats = [
		{ n: terms.length, label: 'words, each with a dated, sourced first record' },
		{ n: bySource.ngram ?? 0, label: 'with a curve from books' },
		{
			n: (bySource.trends ?? 0) + (bySource.wiktionary ?? 0),
			label: 'with a curve from searches or lookups'
		},
		{ n: bySource.none ?? 0, label: 'with no reliable curve' }
	];
</script>

<section class="chapter method" id="method" aria-labelledby="method-title">
	<SectionHead id="method-title" label={copy.method.label} title={copy.method.title} />
	<div class="prose">
		<ul class="stats">
			{#each stats as s (s.label)}
				<li><span class="n">{s.n}</span> {s.label}</li>
			{/each}
		</ul>
		{#each copy.method.paras as p (p)}<p>{p}</p>{/each}
		<p class="more">
			<a href="{base}/methodology/">Read the full methodology</a>
		</p>
		<p class="built">Data built {built}. No tracking, no cookies, no analytics.</p>
	</div>
</section>

<style>
	.method {
		border-top: 1px solid var(--rule);
		font-size: 0.98rem;
	}
	.stats {
		list-style: none;
		padding: 0;
		margin: 0 0 1.5rem;
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		gap: 0.75rem 1rem;
		font-family: var(--font-ui);
		font-size: 0.85rem;
		color: var(--ink-soft);
		line-height: 1.3;
	}
	.n {
		display: block;
		font-family: var(--font-display);
		font-weight: 800;
		font-size: var(--step-2);
		line-height: 1;
		color: var(--ink);
		margin-bottom: 0.2rem;
		font-variant-numeric: lining-nums;
	}
	.more a {
		font-family: var(--font-ui);
		font-weight: 600;
		min-height: 44px;
		display: inline-flex;
		align-items: center;
	}
	.built {
		font-family: var(--font-ui);
		font-size: 0.8rem;
		color: var(--ink-muted);
	}
</style>
