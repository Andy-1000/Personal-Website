<script lang="ts">
	import '$lib/styles/theme.css';
	// The display face sets the headline, so fetch it before the CSS asks for it.
	import fraunces from '$lib/fonts/fraunces-story.woff2?url';
	import { copy } from '$lib/copy';
	import Quiz from '$lib/components/Quiz.svelte';
	import SlangRiver from '$lib/components/SlangRiver.svelte';
	import Anatomy from '$lib/components/Anatomy.svelte';
	import Origins from '$lib/components/Origins.svelte';
	import CringePipeline from '$lib/components/CringePipeline.svelte';
	import DyingFaster from '$lib/components/DyingFaster.svelte';
	import Immortals from '$lib/components/Immortals.svelte';
	import LinguisticAge from '$lib/components/LinguisticAge.svelte';
	import Explorer from '$lib/components/Explorer.svelte';
	import Methodology from '$lib/components/Methodology.svelte';
</script>

<svelte:head>
	<title>{copy.title}</title>
	<meta name="description" content={copy.dek} />
	<link rel="preload" href={fraunces} as="font" type="font/woff2" crossorigin="anonymous" />
</svelte:head>

<a class="home" href="https://andysansness.com/">andysansness.com</a>

<main>
	<SlangRiver />
	<Anatomy />
	<Origins />
	<CringePipeline />
	<DyingFaster />
	<Immortals />
	<Explorer />
	<Quiz />
	<LinguisticAge />
	<Methodology />
</main>

<style>
	.home {
		position: absolute;
		top: 0.75rem;
		left: var(--gutter);
		font-family: var(--font-ui);
		font-size: 0.85rem;
		color: var(--ink-soft);
		z-index: 5;
	}
</style>
