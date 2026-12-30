<script lang="ts">
	import '$lib/styles/theme.css';
	import { base } from '$app/paths';

	let { data } = $props();
</script>

<svelte:head>
	<title>{data.title}: Bussin' to Groovy</title>
	<meta
		name="description"
		content="How the data behind Bussin' to Groovy were made: sources, methods and limitations."
	/>
</svelte:head>

<main class="prose doc">
	<p class="back"><a href="{base}/">← Back to the story</a></p>
	<!-- Our own markdown file, rendered at build time. -->
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html data.html}
</main>

<style>
	.doc {
		padding-block: 3rem 5rem;
		max-width: 42rem;
	}
	.back {
		font-family: var(--font-ui);
		font-size: 0.9rem;
	}
	.doc :global(h1) {
		font-size: var(--step-3);
		font-weight: 800;
		font-variation-settings:
			'SOFT' 50,
			'WONK' 1;
	}
	.doc :global(h2) {
		font-size: var(--step-2);
		margin-top: 2.5rem;
	}
	.doc :global(h3) {
		font-size: var(--step-1);
		margin-top: 1.75rem;
	}
	.doc :global(li) {
		margin-bottom: 0.5rem;
	}
	.doc :global(code) {
		font-size: 0.85em;
		background: var(--surface);
		border: 1px solid var(--rule);
		border-radius: 3px;
		padding: 0 0.25em;
		overflow-wrap: anywhere;
	}
</style>
