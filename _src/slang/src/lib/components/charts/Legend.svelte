<script lang="ts">
	import type { LegendItem } from './types';

	interface Props {
		items: LegendItem[];
		label: string;
	}
	let { items, label }: Props = $props();
</script>

<ul class="legend" aria-label={label}>
	{#each items as it (it.label)}
		<li>
			<span class="key {it.kind ?? 'dot'}" style:--c={it.colour} aria-hidden="true"
			></span>{it.label}
		</li>
	{/each}
</ul>

<style>
	.legend {
		list-style: none;
		margin: 0 0 0.5rem;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 0.9rem;
		font-family: var(--font-ui);
		font-size: 0.75rem;
		color: var(--ink-soft);
	}
	li {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
	}
	.key {
		display: inline-block;
		flex: none;
	}
	.dot {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: var(--c);
		border: 1px solid color-mix(in oklab, var(--c), var(--ink) var(--edge-mix));
	}
	.hollow {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: var(--bg);
		border: 1.5px solid color-mix(in oklab, var(--c), var(--ink) var(--edge-mix));
	}
	.line,
	.dashed {
		width: 18px;
		height: 0;
		border-top: 2.5px solid color-mix(in oklab, var(--c), var(--ink) var(--edge-mix));
		border-radius: 2px;
	}
	.dashed {
		border-top-style: dashed;
	}
</style>
