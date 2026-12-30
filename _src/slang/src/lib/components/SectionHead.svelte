<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		/** The heading's id, for aria-labelledby on the section. */
		id: string;
		title: string;
		/** A small number or kicker above the title ("01"). */
		label?: string;
		dek?: string;
		children?: Snippet;
	}
	let { id, title, label, dek, children }: Props = $props();
</script>

<header class="prose head">
	{#if label}<p class="label">{label}</p>{/if}
	<h2 {id}>{title}</h2>
	{#if dek}<p class="dek">{dek}</p>{/if}
	{@render children?.()}
</header>

<style>
	.head {
		margin-bottom: 1.5rem;
	}
	.label {
		font-family: var(--font-ui);
		font-size: var(--step--1);
		font-weight: 600;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--accent);
		margin: 0 0 0.25rem;
	}
	h2 {
		font-size: var(--step-3);
		font-variation-settings:
			'SOFT' 50,
			'WONK' 1;
		font-weight: 800;
		letter-spacing: -0.01em;
	}
	.dek {
		font-size: var(--step-1);
		line-height: 1.4;
		color: var(--ink-soft);
	}
</style>
