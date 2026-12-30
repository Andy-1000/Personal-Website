<script lang="ts">
	import SectionHead from './SectionHead.svelte';
	import Legend from './charts/Legend.svelte';
	import { copy, ids } from '$lib/copy';
	import { terms, termById, genColour, genById, genLegend, ORIGINS, type Term } from '$lib/data';

	interface Story {
		title: string;
		text: string;
		ids: string;
		sources: string;
	}
	const stories = (copy.origins.stories as Story[]).map((s) => ({
		...s,
		links: s.sources
			.split(';')
			.map((x) => x.trim().split('|'))
			.filter((x) => x.length === 2)
			.map(([label, url]) => ({ label: label.trim(), url: url.trim() }))
	}));

	// A word with more than one source community sits under the first one its
	// source gives. Words no source ties to one community are general slang,
	// listed last.
	const groups = Object.entries(
		terms.reduce<Record<string, Term[]>>((acc, t) => {
			const key = t.origin[0] ?? 'general';
			(acc[key] ??= []).push(t);
			return acc;
		}, {})
	)
		.map(([key, list]) => ({
			key,
			label: key === 'general' ? copy.origins.unknownRow : (ORIGINS[key] ?? key),
			list: list.sort((a, b) => a.att - b.att),
			documented: list.filter((t) => t.originConf === 'documented').length
		}))
		.sort((a, b) =>
			a.key === 'general' ? 1 : b.key === 'general' ? -1 : b.list.length - a.list.length
		);

	let open = $state<Record<string, boolean>>({});
	let tip = $state<{ t: Term; x: number; y: number; left: boolean } | null>(null);
	let fig = $state<HTMLElement>();

	function onpointerover(e: PointerEvent) {
		const el = (e.target as HTMLElement).closest<HTMLElement>('[data-id]');
		const t = el && termById.get(el.dataset.id!);
		if (!el || !t || !fig) return;
		const f = fig.getBoundingClientRect();
		const r = el.getBoundingClientRect();
		const x = r.left + r.width / 2 - f.left;
		tip = { t, x, y: r.top - f.top, left: x > f.width * 0.6 };
	}
	const meta = (t: Term) =>
		`${t.att} · ${genById.get(t.gen)?.name}${t.originConf === 'likely' ? ' · origin likely' : ''}`;
</script>

<section class="chapter" id="origins" aria-labelledby="origins-title">
	<SectionHead
		id="origins-title"
		label={copy.origins.label}
		title={copy.origins.title}
		dek={copy.origins.intro}
	/>
	<div class="prose">
		<p class="callout">{copy.origins.note}</p>
	</div>

	<figure class="units" bind:this={fig} onpointerleave={() => (tip = null)}>
		<figcaption class="visually-hidden">
			Words grouped by the community that dictionaries document as their source, each dot a word
			coloured by generation:
			{groups.map((g) => `${g.label}, ${g.list.length} words`).join('; ')}. Use the buttons to list
			each group's words.
		</figcaption>
		<Legend
			label="Dot colours and styles"
			items={[
				...genLegend(),
				{ label: copy.origins.legendLikely, colour: 'var(--ink-muted)', kind: 'hollow' }
			]}
		/>
		{#each groups as g (g.key)}
			<div class="row">
				<div class="label">
					<span class="name">{g.label}</span>
					<span class="n">{g.list.length}</span>
				</div>
				<!-- Pointer-only preview; every word is also listed by the button below. -->
				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<div class="dots" aria-hidden="true" {onpointerover}>
					{#each g.list as t (t.id)}
						<span
							class="dot"
							class:likely={t.originConf === 'likely'}
							data-id={t.id}
							style:--c={genColour(t.gen)}
						></span>
					{/each}
				</div>
				<button
					type="button"
					class="more"
					aria-expanded={!!open[g.key]}
					aria-controls="words-{g.key}"
					onclick={() => (open[g.key] = !open[g.key])}
				>
					{open[g.key] ? 'Hide' : 'Show'}
					{g.list.length === 1 ? 'the word' : 'words'}<span class="visually-hidden">
						from {g.label}</span
					>
				</button>
				{#if open[g.key]}
					<ul class="chips" id="words-{g.key}">
						{#each g.list as t (t.id)}
							<li style:--c={genColour(t.gen)}>
								{t.term} <small>{t.att}{t.originConf === 'likely' ? ', likely' : ''}</small>
							</li>
						{/each}
					</ul>
				{/if}
			</div>
		{/each}

		{#if tip}
			<div
				class="tip"
				class:left={tip.left}
				style:left="{tip.x}px"
				style:top="{tip.y}px"
				aria-hidden="true"
			>
				<strong>{tip.t.term}</strong>
				<span class="meta">{meta(tip.t)}</span>
				<span class="def">{tip.t.def}</span>
			</div>
		{/if}
	</figure>

	<div class="stories">
		{#each stories as s (s.title)}
			<article>
				<h3>{s.title}</h3>
				<p>{s.text}</p>
				<ul class="chips">
					{#each ids(s.ids) as id (id)}
						{@const t = termById.get(id)}
						{#if t}<li style:--c={genColour(t.gen)}>{t.term} <small>{t.att}</small></li>{/if}
					{/each}
				</ul>
				<p class="sources">
					Sources:
					{#each s.links as l, i (l.url)}<a href={l.url} rel="noopener">{l.label}</a>{i <
						s.links.length - 1
							? '; '
							: ''}{/each}
				</p>
			</article>
		{/each}
	</div>
</section>

<style>
	.callout {
		font-size: 1rem;
		line-height: 1.5;
		border-left: 3px solid var(--accent);
		padding: 0.25rem 0 0.25rem 0.9rem;
		margin: 0;
	}
	.units {
		position: relative;
		max-width: 60rem;
		margin: 2rem auto;
		padding-inline: var(--gutter);
	}
	.row {
		display: grid;
		grid-template-columns: 1fr;
		gap: 0.35rem;
		padding-block: 0.6rem;
		border-top: 1px solid var(--rule);
	}
	@media (min-width: 720px) {
		.row {
			grid-template-columns: 15rem 1fr auto;
			column-gap: 1.25rem;
			align-items: center;
			padding-block: 0.35rem;
		}
		.row .chips {
			grid-column: 2 / 4;
			padding-bottom: 0.4rem;
		}
	}
	.label {
		font-family: var(--font-ui);
		font-size: 0.9rem;
		font-weight: 600;
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
	}
	.n {
		font-weight: 400;
		color: var(--ink-muted);
		font-variant-numeric: tabular-nums;
	}
	.dots {
		display: flex;
		flex-wrap: wrap;
		gap: 3px;
	}
	.dot {
		width: 12px;
		height: 12px;
		border-radius: 50%;
		background: var(--c);
		border: 1.5px solid color-mix(in oklab, var(--c), var(--ink) var(--edge-mix));
		cursor: default;
	}
	.dot.likely {
		background: var(--bg);
	}
	.dot:hover {
		outline: 2px solid var(--ink);
		outline-offset: 1px;
	}
	.more {
		justify-self: start;
		font: inherit;
		font-family: var(--font-ui);
		font-size: 0.8rem;
		color: var(--ink-soft);
		background: none;
		border: 0;
		padding: 0.35rem 0;
		min-height: 32px;
		text-decoration: underline;
		text-underline-offset: 0.2em;
		cursor: pointer;
	}
	.chips {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
	}
	.chips li {
		font-family: var(--font-ui);
		font-size: 0.82rem;
		border-left: 4px solid var(--c);
		padding: 0.1rem 0.45rem;
		background: var(--surface);
		border-radius: 0 3px 3px 0;
	}
	.chips small {
		color: var(--ink-muted);
	}
	.tip {
		position: absolute;
		transform: translate(-50%, calc(-100% - 8px));
		max-width: 16rem;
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
		transform: translate(calc(-100% + 12px), calc(-100% - 8px));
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
	.stories {
		max-width: 64rem;
		margin: 0 auto;
		padding-inline: var(--gutter);
		display: grid;
		gap: 1rem;
	}
	@media (min-width: 860px) {
		.stories {
			grid-template-columns: repeat(3, 1fr);
		}
	}
	article {
		background: var(--surface);
		border: 1px solid var(--rule);
		border-radius: 10px;
		padding: 1.1rem 1.15rem;
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
	}
	article h3 {
		font-size: var(--step-1);
		font-variation-settings:
			'SOFT' 50,
			'WONK' 1;
		margin: 0;
	}
	article p {
		margin: 0;
		font-size: 1rem;
		line-height: 1.5;
	}
	.sources {
		margin-top: auto !important;
		font-family: var(--font-ui);
		font-size: 0.78rem !important;
		color: var(--ink-muted);
	}
</style>
