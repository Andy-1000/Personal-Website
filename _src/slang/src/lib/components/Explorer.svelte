<script lang="ts">
	import { onMount } from 'svelte';
	import SectionHead from './SectionHead.svelte';
	import LineChart from './charts/LineChart.svelte';
	import { copy, fill } from '$lib/copy';
	import { explore } from '$lib/state/explore.svelte';
	import {
		terms,
		termById,
		genById,
		genColour,
		eraClass,
		ORIGINS,
		SOURCE_LABEL,
		STATUS_LABEL,
		BASIS_LABEL,
		loadSeries,
		curvePoints,
		type Series,
		type Term
	} from '$lib/data';

	const norm = (s: string) =>
		s
			.toLowerCase()
			.normalize('NFKD')
			.replace(/[^a-z0-9 ]/g, '');

	let query = $state('');
	let open = $state(false);
	let activeIndex = $state(-1);
	let selected = $state<Term | null>(null);
	let series = $state<Series | null>(null);
	let el: HTMLElement;
	const SUGGEST = ['groovy', 'rizz', 'swell', 'bae'].map((id) => termById.get(id)!).filter(Boolean);

	const matches = $derived.by(() => {
		const q = norm(query.trim());
		if (!q) return [];
		return terms
			.filter((t) => norm(t.term).includes(q) || norm(t.id).includes(q))
			.sort((a, b) => Number(!norm(a.term).startsWith(q)) - Number(!norm(b.term).startsWith(q)))
			.slice(0, 8);
	});

	function pick(t: Term) {
		selected = t;
		query = t.term;
		open = false;
		activeIndex = -1;
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'ArrowDown') {
			e.preventDefault();
			open = true;
			activeIndex = Math.min(matches.length - 1, activeIndex + 1);
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			activeIndex = Math.max(0, activeIndex - 1);
		} else if (e.key === 'Enter') {
			const t = matches[activeIndex] ?? matches[0];
			if (t) {
				e.preventDefault();
				pick(t);
			}
		} else if (e.key === 'Escape') {
			open = false;
			activeIndex = -1;
		}
	}

	// A word clicked elsewhere in the story opens here.
	$effect(() => {
		if (!explore.nonce || !explore.id) return;
		const t = termById.get(explore.id);
		if (!t) return;
		pick(t);
		loadSeries().then((s) => (series = s));
	});

	onMount(() => {
		const io = new IntersectionObserver(
			(e) => {
				if (e.some((x) => x.isIntersecting)) {
					loadSeries().then((s) => (series = s));
					io.disconnect();
				}
			},
			{ rootMargin: '600px' }
		);
		io.observe(el);
		return () => io.disconnect();
	});

	const xDomain = (t: Term): [number, number] =>
		t.curve === 'ngram'
			? [1850, 2022]
			: t.curve === 'wiktionary'
				? [2015.5, 2026.8]
				: [2004, 2026.8];
	const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
	const monthLabel = (v: number) => {
		const y = Math.floor(v + 1e-6);
		return `${MONTHS[Math.round((v - y) * 12) % 12]} ${y}`;
	};
	const mainstream = (t: Term) => (t.pop == null ? 'Unknown' : String(Math.round(t.pop)));
</script>

<section class="chapter" id="explorer" aria-labelledby="explorer-title" bind:this={el}>
	<SectionHead
		id="explorer-title"
		label={copy.explorer.label}
		title={copy.explorer.title}
		dek={fill(copy.explorer.intro, { count: terms.length })}
	/>
	<div class="prose">
		<div class="combo">
			<label for="explorer-input" class="visually-hidden">Search for a slang word</label>
			<input
				id="explorer-input"
				type="text"
				role="combobox"
				autocomplete="off"
				spellcheck="false"
				aria-autocomplete="list"
				aria-expanded={open && matches.length > 0}
				aria-controls="explorer-list"
				aria-activedescendant={activeIndex >= 0 ? `opt-${matches[activeIndex]?.id}` : undefined}
				placeholder={copy.explorer.placeholder}
				bind:value={query}
				oninput={() => {
					open = true;
					activeIndex = -1;
				}}
				{onkeydown}
				onblur={() => setTimeout(() => (open = false), 150)}
			/>
			{#if open && matches.length}
				<ul id="explorer-list" role="listbox" aria-label="Matching words">
					{#each matches as t, i (t.id)}
						<li
							id="opt-{t.id}"
							role="option"
							aria-selected={i === activeIndex}
							class:active={i === activeIndex}
							onmousedown={(e) => {
								e.preventDefault();
								pick(t);
							}}
						>
							<span class="sw" style:background={genColour(t.gen)}></span>{t.term}
							<small>{t.att}</small>
						</li>
					{/each}
				</ul>
			{/if}
			<p class="visually-hidden" aria-live="polite">
				{query.trim() && open ? `${matches.length} matching words` : ''}
			</p>
		</div>
		<p class="suggest">
			Try:
			{#each SUGGEST as t (t.id)}
				<button type="button" onclick={() => pick(t)}>{t.term}</button>
			{/each}
		</p>

		{#if query.trim() && !matches.length && (!selected || selected.term !== query)}
			<p class="empty">{copy.explorer.empty}</p>
		{/if}

		{#if selected}
			{@const t = selected}
			<article class="card" aria-live="polite">
				<h3 class="era {eraClass(t.pop ?? t.att)}">{t.term}</h3>
				<p class="def">{t.def}</p>
				<p class="ex">“{t.ex}”</p>
				<dl>
					<dt>First recorded</dt>
					<dd>
						{t.att}, <a href={t.attSrc} rel="noopener">{BASIS_LABEL[t.attBasis] ?? t.attBasis}</a>
					</dd>
					<dt>Went mainstream</dt>
					<dd>{mainstream(t)}</dd>
					<dt>Generation</dt>
					<dd>
						<span class="sw" style:background={genColour(t.gen)}></span>{genById.get(t.gen)?.name}
						{#if t.genSrc}<span class="aside"
								>(described as Gen Alpha slang: <a href={t.genSrc} rel="noopener">source</a>)</span
							>{/if}
					</dd>
					<dt>Origin</dt>
					<dd>
						{t.origin.length ? t.origin.map((o) => ORIGINS[o] ?? o).join(', ') : ORIGINS.general}
						{#if t.originConf === 'likely'}<span class="aside">(likely)</span>{/if}
						{#if t.originSrc}<a href={t.originSrc} rel="noopener">Source</a>{/if}
					</dd>
					<dt>Status</dt>
					<dd>
						<strong>{STATUS_LABEL[t.status].short}</strong>{t.curve &&
						t.curve !== 'ngram' &&
						t.status !== 'ironic' &&
						t.status !== 'unknown'
							? ' in searches and lookups'
							: t.curve === 'ngram' && t.status !== 'ironic'
								? ' in books'
								: ''}: {STATUS_LABEL[t.status].detail}.
					</dd>
				</dl>
				{#if t.curve && series}
					<LineChart
						lines={[
							{ id: t.id, points: curvePoints(series, t), colour: genColour(t.gen), area: true }
						]}
						xDomain={xDomain(t)}
						height={200}
						tipX={t.curve === 'ngram' ? undefined : monthLabel}
						tipY={(v) => `${Math.round(v * 100)}% of peak`}
						title="{t.term}: {SOURCE_LABEL[t.curve]}, share of peak"
					/>
					<p class="src">
						{SOURCE_LABEL[t.curve]}, as a share of its own peak{t.query
							? `, counted as “${t.query}”`
							: ''}{t.q === 'low' ? '. Few uses in books, so this curve is noisy.' : '.'}
					</p>
				{:else if !t.curve}
					<p class="src">
						No reliable frequency curve: the word is too rare in books, or shares its spelling with
						an ordinary word.
					</p>
				{/if}
			</article>
		{/if}
	</div>
</section>

<style>
	.combo {
		position: relative;
	}
	input {
		font: inherit;
		width: 100%;
		padding: 0.8rem 1rem;
		border: 2px solid var(--ink);
		border-radius: 10px;
		background: var(--surface);
		color: var(--ink);
	}
	input::placeholder {
		color: var(--ink-muted);
	}
	ul[role='listbox'] {
		position: absolute;
		z-index: 5;
		left: 0;
		right: 0;
		margin: 0.25rem 0 0;
		padding: 0.25rem;
		list-style: none;
		background: var(--surface);
		border: 1px solid var(--rule);
		border-radius: 10px;
		box-shadow: 0 6px 20px rgb(0 0 0 / 0.12);
	}
	li[role='option'] {
		padding: 0.55rem 0.6rem;
		border-radius: 6px;
		cursor: pointer;
		display: flex;
		gap: 0.5rem;
		align-items: center;
		min-height: 44px;
	}
	li.active,
	li[role='option']:hover {
		background: var(--bg);
		outline: 2px solid var(--focus);
	}
	.sw {
		display: inline-block;
		width: 10px;
		height: 10px;
		border-radius: 50%;
		margin-right: 0.35rem;
		flex: none;
	}
	small {
		margin-left: auto;
		font-family: var(--font-ui);
		color: var(--ink-muted);
	}
	.suggest {
		font-family: var(--font-ui);
		font-size: 0.85rem;
		color: var(--ink-soft);
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem;
	}
	.suggest button {
		font: inherit;
		color: var(--ink);
		background: var(--surface);
		border: 1px solid var(--axis);
		border-radius: 999px;
		padding: 0.3rem 0.8rem;
		min-height: 36px;
		cursor: pointer;
	}
	.suggest button:hover {
		border-color: var(--ink);
	}
	.card {
		margin-top: 1.25rem;
		border: 1px solid var(--rule);
		border-radius: 12px;
		background: var(--surface);
		padding: 1.25rem;
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.05);
	}
	h3 {
		font-size: var(--step-3);
		margin: 0 0 0.25rem;
		overflow-wrap: anywhere;
	}
	.def {
		font-size: var(--step-1);
		line-height: 1.35;
		margin: 0 0 0.5rem;
	}
	.ex {
		font-style: italic;
		color: var(--ink-soft);
	}
	dl {
		display: grid;
		grid-template-columns: 8.5rem 1fr;
		gap: 0.4rem 0.75rem;
		font-size: 0.95rem;
		margin: 1rem 0;
		padding-top: 0.75rem;
		border-top: 1px solid var(--rule);
	}
	@media (max-width: 420px) {
		dl {
			grid-template-columns: 1fr;
			gap: 0.1rem;
		}
		dd {
			margin-bottom: 0.5rem !important;
		}
	}
	dt {
		font-family: var(--font-ui);
		font-size: 0.8rem;
		color: var(--ink-muted);
		padding-top: 0.15rem;
	}
	dd {
		margin: 0;
	}
	.aside {
		color: var(--ink-soft);
		font-size: 0.9em;
	}
	.src,
	.empty {
		font-family: var(--font-ui);
		font-size: 0.8rem;
		color: var(--ink-soft);
	}
</style>
