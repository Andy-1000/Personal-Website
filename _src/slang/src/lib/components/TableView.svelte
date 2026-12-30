<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		/** The disclosure's label ("Show the numbers as a table"). */
		summary: string;
		children: Snippet;
		wide?: boolean;
	}
	let { summary, children, wide = false }: Props = $props();
	// Rows are built only when the table is opened: the river's alone would add
	// over a thousand elements to every page load.
	let open = $state(false);
</script>

<details class="table-view" class:wide bind:open>
	<summary>{summary}</summary>
	{#if open}<div class="body">{@render children()}</div>{/if}
</details>

<style>
	.table-view {
		max-width: var(--measure);
		margin: 1rem auto 0;
		padding-inline: var(--gutter);
	}
	.table-view.wide {
		max-width: 52rem;
	}
	summary {
		font-family: var(--font-ui);
		font-size: 0.9rem;
		cursor: pointer;
		color: var(--ink-soft);
		text-decoration: underline;
		text-underline-offset: 0.2em;
		min-height: 44px;
		display: flex;
		align-items: center;
	}
	.body {
		overflow-x: auto;
	}
	.body :global(table) {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.9rem;
		margin-top: 0.5rem;
	}
	.body :global(th),
	.body :global(td) {
		text-align: left;
		padding: 0.3rem 0.4rem;
		border-bottom: 1px solid var(--rule);
		vertical-align: top;
	}
	.body :global(thead th) {
		font-family: var(--font-ui);
		font-size: 0.75rem;
		color: var(--ink-muted);
		font-weight: 600;
	}
	.body :global(tbody th) {
		font-weight: 600;
	}
	.body :global(td) {
		font-variant-numeric: tabular-nums;
	}
	.body :global(.num) {
		text-align: right;
	}
	.body :global(.note) {
		font-family: var(--font-ui);
		font-size: 0.8rem;
		color: var(--ink-muted);
	}
</style>
