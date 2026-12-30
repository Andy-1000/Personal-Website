<script lang="ts" generics="S">
	import { onMount, type Snippet } from 'svelte';
	import scrollama from 'scrollama';

	interface Props {
		steps: S[];
		/** The index of the step in view; -1 while an opening (hero) is shown. */
		active?: number;
		/** Viewport position (0 top, 1 bottom) at which a step becomes active. */
		offset?: number;
		graphic: Snippet<[number]>;
		step: Snippet<[S, number]>;
		/**
		 * An opening screen. The graphic starts full width beneath it and moves
		 * into its scrollytelling place when the first step arrives: one chart,
		 * not two.
		 */
		hero?: Snippet;
		/** A short description of the chart's current state, announced to screen readers. */
		describe?: (index: number) => string;
		/**
		 * Called just before the active step changes, while the page still shows
		 * the old step, so a chart can note where everything is and animate from it.
		 */
		onbeforestep?: (next: number, prev: number) => void;
		label: string;
	}

	let {
		steps,
		active = $bindable(0),
		offset = 0.6,
		graphic,
		step,
		hero,
		describe,
		onbeforestep,
		label
	}: Props = $props();

	const HANDOVER = 0.97;
	let container: HTMLElement;
	const heroOn = $derived(!!hero && active < 0);

	onMount(() => {
		const scroller = scrollama();
		// Phones: the chart is pinned to the top ~60% of the screen and cards
		// arrive in the band below it, so a step becomes active lower down.
		const phone = window.matchMedia('(max-width: 959px)').matches;
		scroller
			// scrollama types offset as a union of literal decimals; any 0-1 number works.
			.setup({
				step: Array.from(container.querySelectorAll<HTMLElement>('.step')),
				offset: (phone ? 0.8 : offset) as Parameters<typeof scroller.setup>[0]['offset']
			})
			.onStepEnter(({ index }) => {
				const next = hero ? index - 1 : index;
				if (next === active) return;
				onbeforestep?.(next, active);
				active = next;
			});
		const resize = () => scroller.resize();
		window.addEventListener('resize', resize);
		return () => {
			window.removeEventListener('resize', resize);
			scroller.destroy();
		};
	});
</script>

<div class="scrolly" class:has-hero={!!hero} class:hero-on={heroOn} bind:this={container}>
	<div class="graphic">
		{#if hero}
			<div class="hero-slot" aria-hidden={heroOn ? undefined : 'true'} inert={!heroOn}>
				{@render hero()}
			</div>
		{/if}
		<figure class="stage" aria-label={label}>
			{@render graphic(active)}
			{#if describe}
				<figcaption class="visually-hidden" aria-live="polite">
					{describe(Math.max(0, active))}
				</figcaption>
			{/if}
		</figure>
	</div>
	<div class="steps">
		<!-- The opening hands over to the first step as soon as that step's card
		     appears, before the card can rise over the chart. -->
		{#if hero}
			<div class="step hero-step" aria-hidden="true" data-offset={HANDOVER}></div>
		{/if}
		{#each steps as s, i (i)}
			<div
				class="step"
				class:active={i === active}
				data-offset={hero && i === 0 ? HANDOVER : undefined}
			>
				<div class="card">{@render step(s, i)}</div>
			</div>
		{/each}
	</div>
</div>

<style>
	.scrolly {
		position: relative;
		display: grid;
		grid-template-columns: 1fr;
		--panel: 100svh;
	}
	.graphic {
		/* Grid items default to min-width: auto, so a wide chart would widen
		   its column (and the page). Let the column decide. */
		min-width: 0;
		position: sticky;
		top: 0;
		height: var(--panel);
		grid-row: 1;
		grid-column: 1;
		transition: height 600ms ease;
	}
	.stage {
		margin: 0;
		position: absolute;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		display: grid;
		/* Fixed tracks: the chart sizes to the stage, never the stage to the
		   chart (a chart that measured its own width would never shrink). */
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: minmax(0, 1fr);
		align-items: center;
		padding: 1rem var(--gutter);
		min-width: 0;
		/* No size transition: the stage moves in one step and the chart inside
		   animates its own marks from where they were, so nothing is squashed. */
	}
	.hero-slot {
		position: absolute;
		inset: 0 0 auto 0;
		height: 48%;
		display: grid;
		place-items: end center;
		padding: 3rem var(--gutter) 0.5rem;
		transition:
			opacity 400ms ease,
			transform 600ms ease;
		z-index: 1;
	}
	.hero-on .stage {
		top: 48%;
		height: 50%;
	}
	.has-hero:not(.hero-on) .hero-slot {
		opacity: 0;
		transform: translateY(-3rem);
		pointer-events: none;
	}
	.steps {
		min-width: 0;
		grid-row: 1;
		grid-column: 1;
		position: relative;
		z-index: 1;
		pointer-events: none;
	}
	.step {
		min-height: 90svh;
		display: flex;
		/* The card sits at the top of its step, so it is on screen at the moment
		   its step becomes active and the chart changes. */
		align-items: flex-start;
		justify-content: center;
		padding: 0 var(--gutter);
	}
	.step:first-child:not(.hero-step) {
		margin-top: 40svh;
	}
	/* A little over a screen, so the move begins after about a third of a
	   screen of scrolling, just as the first card comes into view. */
	.step.hero-step {
		min-height: 135svh;
	}
	.step:last-child {
		margin-bottom: 40svh;
	}
	.card {
		pointer-events: auto;
		max-width: 26rem;
		background: var(--surface);
		border: 1px solid var(--rule);
		border-radius: 6px;
		padding: 1rem 1.15rem;
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.06);
		/* Inactive cards recede in colour, not opacity, so their text still
		   meets contrast. */
		color: var(--ink-soft);
		transition:
			color 250ms,
			border-color 250ms;
	}
	.step.active .card {
		color: var(--ink);
		border-color: var(--axis);
		box-shadow: 0 2px 10px rgb(0 0 0 / 0.08);
	}

	/* Phones: the chart lives in a solid panel pinned to the top of the screen;
	   cards scroll up through the band beneath it and slide under the panel,
	   so text never covers the chart. */
	@media (max-width: 959px) {
		.scrolly {
			--panel: 60svh;
		}
		.scrolly.hero-on {
			--panel: 100svh;
		}
		.graphic {
			z-index: 2;
			background: var(--bg);
			box-shadow: 0 1px 0 var(--rule);
		}
		.hero-on .graphic {
			box-shadow: none;
		}
		/* Sized in svh, not as a share of the panel, so the panel can shrink
		   smoothly without resizing the chart frame by frame. */
		.stage {
			align-items: start;
			padding: 0.5rem var(--gutter) 0.25rem;
			height: 60svh;
		}
		.hero-slot {
			height: 50%;
			padding-top: 2.5rem;
		}
		.hero-on .stage {
			top: 50svh;
			height: 50svh;
		}
		.step {
			min-height: 55svh;
		}
		.step:first-child:not(.hero-step) {
			margin-top: 62svh;
		}
		.step:last-child {
			margin-bottom: 30svh;
		}
		.card {
			font-size: 1rem;
			line-height: 1.45;
			padding: 0.7rem 0.85rem;
			max-width: 34rem;
			width: 100%;
		}
	}

	@media (min-width: 960px) {
		.scrolly {
			grid-template-columns: minmax(18rem, 2fr) 3fr;
			column-gap: 2rem;
			max-width: 76rem;
			margin-inline: auto;
		}
		.graphic {
			grid-column: 2;
		}
		/* With an opening, the graphic spans the page and its stage moves from
		   below the title (full width) to the right-hand column. */
		.has-hero .graphic {
			grid-column: 1 / -1;
		}
		.has-hero .stage {
			left: calc(40% + 1rem);
			width: calc(60% - 1rem);
			top: 4%;
			height: 92%;
		}
		.has-hero.hero-on .stage {
			left: 0;
			width: 100%;
			top: 48%;
			height: 50%;
		}
		.steps {
			grid-column: 1;
		}
		.has-hero .steps {
			grid-column: 1 / -1;
		}
		.step {
			justify-content: flex-start;
		}
		.has-hero .step .card {
			max-width: min(26rem, 38%);
		}
	}
</style>
