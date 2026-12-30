<script lang="ts">
	import { tick } from 'svelte';
	import SectionHead from './SectionHead.svelte';
	import { copy } from '$lib/copy';
	import { termById, eraClass, type Term } from '$lib/data';
	import { quiz, answer, type Answer } from '$lib/state/quiz.svelte';

	const cards = (copy.quiz.ids as string[])
		.map((id) => termById.get(id))
		.filter((t): t is Term => !!t);

	let index = $state(0);
	let finished = $state(false);
	let legends: HTMLElement[] = [];
	let doneEl = $state<HTMLElement>();
	let deck = $state<HTMLElement>();

	const options: { value: Answer; label: string; key: string }[] = [
		{ value: 'use', label: copy.quiz.use, key: '1' },
		{ value: 'ironic', label: copy.quiz.ironic, key: '2' },
		{ value: 'never', label: copy.quiz.never, key: '3' }
	];
	const tally = $derived(
		options.map((o) => ({
			...o,
			n: cards.filter((t) => quiz.answers[t.id] === o.value).length
		}))
	);

	async function choose(t: Term, value: Answer) {
		answer(t.id, value);
		if (index < cards.length - 1) {
			index += 1;
			await tick();
			legends[index]?.focus();
		} else {
			finished = true;
			await tick();
			doneEl?.focus();
		}
	}

	// Number keys 1-3 answer the current card, but only while focus is in the quiz.
	function onkeydown(e: KeyboardEvent) {
		if (finished || !deck?.contains(document.activeElement)) return;
		const opt = options.find((o) => o.key === e.key);
		if (opt && !e.altKey && !e.ctrlKey && !e.metaKey) {
			e.preventDefault();
			choose(cards[index], opt.value);
		}
	}
</script>

<svelte:window {onkeydown} />

<section class="chapter quiz" id="quiz" aria-labelledby="quiz-title">
	<SectionHead
		id="quiz-title"
		label={copy.quiz.label}
		title={copy.quiz.title}
		dek={copy.quiz.intro}
	>
		<p class="privacy">{copy.quiz.privacy}</p>
	</SectionHead>

	<div class="deck" bind:this={deck}>
		<ol class="progress" aria-hidden="true">
			{#each cards as t, i (t.id)}
				<li
					class:answered={quiz.answers[t.id] != null}
					class:current={!finished && i === index}
				></li>
			{/each}
		</ol>
		{#if !finished}
			{@const t = cards[index]}
			<fieldset class="card">
				<legend tabindex="-1" bind:this={legends[index]}>
					<span class="count">Word {index + 1} of {cards.length}</span>
					<span class="term era {eraClass(t.pop ?? t.att)}">{t.term}</span>
				</legend>
				<p class="ex">“{t.ex}”</p>
				<div class="options" role="group" aria-label="Do you use {t.term}?">
					{#each options as o (o.value)}
						<button
							type="button"
							class:chosen={quiz.answers[t.id] === o.value}
							aria-pressed={quiz.answers[t.id] === o.value}
							onclick={() => choose(t, o.value)}
						>
							<kbd aria-hidden="true">{o.key}</kbd>
							{o.label}
						</button>
					{/each}
				</div>
				<div class="nav">
					<button
						type="button"
						class="link"
						disabled={index === 0}
						onclick={async () => {
							index -= 1;
							await tick();
							legends[index]?.focus();
						}}><span aria-hidden="true">←</span> Back</button
					>
					<a class="link" href="#method">{copy.quiz.skip}</a>
				</div>
			</fieldset>
		{:else}
			<div class="card done" tabindex="-1" bind:this={doneEl}>
				<p class="done-text">{copy.quiz.done}</p>
				<ul class="tally">
					{#each tally as o (o.value)}
						<li>{o.label} <span class="n">{o.n}</span></li>
					{/each}
				</ul>
				<button
					type="button"
					class="link"
					onclick={async () => {
						finished = false;
						index = 0;
						await tick();
						legends[0]?.focus();
					}}>Change my answers</button
				>
			</div>
		{/if}
		<p class="visually-hidden" aria-live="polite">
			{finished ? copy.quiz.done : `Word ${index + 1} of ${cards.length}: ${cards[index]?.term}`}
		</p>
	</div>
</section>

<style>
	.privacy {
		font-family: var(--font-ui);
		font-size: 0.85rem;
		color: var(--ink-muted);
		margin: 0;
	}
	.deck {
		max-width: 30rem;
		margin: 0 auto;
		padding-inline: var(--gutter);
	}
	.progress {
		list-style: none;
		padding: 0;
		margin: 0 0 0.6rem;
		display: grid;
		grid-auto-flow: column;
		gap: 4px;
	}
	.progress li {
		height: 4px;
		border-radius: 2px;
		background: var(--rule);
	}
	.progress li.answered {
		background: var(--ink-soft);
	}
	.progress li.current {
		background: var(--accent);
	}
	.card {
		border: 1px solid var(--rule);
		border-radius: 10px;
		background: var(--surface);
		padding: 1.25rem 1.25rem 0.75rem;
		margin: 0;
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.05);
		min-height: 22rem;
	}
	legend {
		display: flex;
		flex-direction: column;
		padding: 0;
		float: left;
		width: 100%;
	}
	legend:focus {
		outline: none;
	}
	legend:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 4px;
	}
	legend + * {
		clear: both;
	}
	.count {
		font-family: var(--font-ui);
		font-size: 0.8rem;
		color: var(--ink-muted);
	}
	.term {
		font-size: var(--step-3);
		line-height: 1.1;
		margin-top: 0.25rem;
		overflow-wrap: anywhere;
	}
	.ex {
		color: var(--ink-soft);
		font-style: italic;
		margin: 0.75rem 0 1rem;
	}
	.options {
		display: grid;
		gap: 0.5rem;
	}
	.options button {
		font: inherit;
		font-family: var(--font-ui);
		font-size: 1rem;
		text-align: left;
		padding: 0.7rem 0.9rem;
		border-radius: 8px;
		border: 1px solid var(--axis);
		background: var(--bg);
		color: var(--ink);
		cursor: pointer;
		min-height: 48px;
		display: flex;
		align-items: center;
	}
	.options button:hover {
		border-color: var(--ink);
	}
	.options button.chosen {
		background: var(--ink);
		border-color: var(--ink);
		color: var(--bg);
	}
	kbd {
		font-family: var(--font-ui);
		font-size: 0.75rem;
		border: 1px solid currentColor;
		border-radius: 3px;
		padding: 0 0.3rem;
		margin-right: 0.6rem;
		opacity: 0.7;
	}
	@media (hover: none) {
		kbd {
			display: none;
		}
	}
	.nav {
		display: flex;
		justify-content: space-between;
		margin-top: 0.5rem;
	}
	.link {
		font: inherit;
		font-family: var(--font-ui);
		font-size: 0.85rem;
		background: none;
		border: 0;
		padding: 0.5rem 0;
		min-height: 44px;
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		color: var(--ink-soft);
		text-decoration: underline;
		text-underline-offset: 0.2em;
		cursor: pointer;
	}
	.link:disabled {
		opacity: 0.4;
		cursor: default;
	}
	.done {
		display: flex;
		flex-direction: column;
		justify-content: center;
	}
	.done-text {
		font-family: var(--font-display);
		font-size: var(--step-1);
		line-height: 1.3;
	}
	.tally {
		list-style: none;
		padding: 0;
		margin: 0 0 1rem;
		font-family: var(--font-ui);
		color: var(--ink-soft);
		max-width: 16rem;
	}
	.tally li {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		border-bottom: 1px solid var(--rule);
		padding-block: 0.25rem;
	}
	.tally .n {
		font-family: var(--font-display);
		font-weight: 800;
		font-size: var(--step-1);
		color: var(--ink);
		font-variant-numeric: lining-nums;
	}
</style>
