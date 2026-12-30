<script lang="ts">
	import { onMount } from 'svelte';
	import SectionHead from './SectionHead.svelte';
	import LineChart from './charts/LineChart.svelte';
	import { copy } from '$lib/copy';
	import {
		events,
		termById,
		genColour,
		genById,
		loadSeries,
		curvePoints,
		SOURCE_LABEL,
		type Series,
		type Term
	} from '$lib/data';

	// Each dated event is filed under one stage of the pipeline above it.
	const STAGE: Record<string, number> = {
		coined: 1,
		viral: 2,
		mainstream: 3,
		brand: 4,
		dictionary: 4,
		backlash: 5
	};
	const featured = ['on-fleek', 'bae', 'ok-boomer', 'rizz', 'skibidi', 'six-seven']
		.map((id) => termById.get(id))
		.filter((t): t is Term => !!t && !!t.curve);

	let series = $state<Series | null>(null);
	let el: HTMLElement;

	onMount(() => {
		const io = new IntersectionObserver(
			(entries) => {
				if (entries.some((e) => e.isIntersecting)) {
					loadSeries().then((s) => (series = s));
					io.disconnect();
				}
			},
			{ rootMargin: '800px' }
		);
		io.observe(el);
		return () => io.disconnect();
	});

	const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
	const toYear = (d: string) => {
		const [y, m] = d.split('-').map(Number);
		return y + ((m || 1) - 1) / 12;
	};
	const monthLabel = (v: number) => {
		const y = Math.floor(v + 1e-6);
		return `${MONTHS[Math.round((v - y) * 12) % 12]} ${y}`;
	};
	const dateLabel = (d: string) => {
		const [y, m, day] = d.split('-').map(Number);
		return m ? `${day ? `${day} ` : ''}${MONTHS[m - 1]} ${y}` : String(y);
	};
	// End each event with one full stop, whatever punctuation the data carries.
	const sentence = (s: string) => (/[.!?]["”']?$/.test(s) ? s : `${s}.`);
	const eventsFor = (t: Term) =>
		events
			.filter((e) => e.term_id === t.id)
			.sort((a, b) => a.date.localeCompare(b.date))
			.map((e) => ({ ...e, n: STAGE[e.stage] ?? 0 }));
	const summary = (t: Term) =>
		`${t.term}: ${SOURCE_LABEL[t.curve!]}, as a share of its peak. Took off ${monthLabel(t.pop!)}, peaked ${monthLabel(t.peak!)}${t.fall ? `, fell below a quarter of its peak by ${monthLabel(t.fall)}` : ', still above a quarter of its peak'}.`;
</script>

<section class="chapter" id="cringe" aria-labelledby="cringe-title" bind:this={el}>
	<SectionHead
		id="cringe-title"
		label={copy.cringe.label}
		title={copy.cringe.title}
		dek={copy.cringe.intro}
	/>

	<ol class="pipeline">
		{#each copy.cringe.stages as s, i (s)}
			<li><span class="badge" aria-hidden="true">{i + 1}</span><span class="stage">{s}</span></li>
		{/each}
	</ol>
	<div class="prose"><p>{copy.cringe.lookups}</p></div>

	<div class="grid">
		{#each featured as t (t.id)}
			{@const evs = eventsFor(t)}
			<figure>
				<h3>
					<span class="sw" style:background={genColour(t.gen)} aria-hidden="true"></span>{t.term}
					<small>{genById.get(t.gen)?.name}</small>
				</h3>
				{#if series}
					<LineChart
						lines={[
							{
								id: t.id,
								points: curvePoints(series, t),
								colour: genColour(t.gen),
								area: true
							}
						]}
						xDomain={[2010, 2026.8]}
						xTicks={[2010, 2014, 2018, 2022, 2026]}
						marks={evs.map((e) => ({
							x: toYear(e.date),
							badge: String(e.n),
							label: `${dateLabel(e.date)}: ${e.event}`
						}))}
						height={190}
						tipX={monthLabel}
						tipY={(v) => `${Math.round(v * 100)}% of peak`}
						title={summary(t)}
					/>
				{:else}
					<div class="loading" style:height="190px">Loading curve…</div>
				{/if}
				<figcaption>
					<p class="src">
						{SOURCE_LABEL[t.curve!]}, monthly, as a share of its own peak.
					</p>
					<ol class="events">
						{#each evs as e (e.date + e.stage)}
							<li>
								<span class="badge"><span class="visually-hidden">Stage </span>{e.n}</span>
								<span
									><time datetime={e.date}>{dateLabel(e.date)}</time>
									{sentence(e.event)} <a href={e.source_url} rel="noopener">Source</a></span
								>
							</li>
						{/each}
					</ol>
				</figcaption>
			</figure>
		{/each}
	</div>
</section>

<style>
	.pipeline {
		list-style: none;
		padding: 0 var(--gutter);
		margin: 0 auto 1.5rem;
		max-width: 60rem;
		display: grid;
		gap: 0;
		font-family: var(--font-ui);
		counter-reset: stage;
	}
	.pipeline li {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0.45rem 0;
	}
	/* The pipe: a rule joining the badges. */
	.pipeline li:not(:last-child)::after {
		content: '';
		position: absolute;
		left: 11px;
		top: calc(50% + 12px);
		height: calc(100% - 24px);
		border-left: 2px solid var(--axis);
	}
	.stage {
		font-weight: 600;
		font-size: 0.95rem;
	}
	@media (min-width: 760px) {
		.pipeline {
			grid-template-columns: repeat(5, 1fr);
		}
		.pipeline li {
			flex-direction: column;
			align-items: center;
			text-align: center;
			padding: 0 0.25rem;
		}
		.pipeline li:not(:last-child)::after {
			left: calc(50% + 16px);
			top: 12px;
			height: 0;
			width: calc(100% - 32px);
			border-left: 0;
			border-top: 2px solid var(--axis);
		}
	}
	.badge {
		flex: none;
		display: inline-grid;
		place-items: center;
		width: 24px;
		height: 24px;
		border-radius: 50%;
		background: var(--ink);
		color: var(--bg);
		font-family: var(--font-ui);
		font-size: 0.75rem;
		font-weight: 700;
	}
	.grid {
		max-width: 64rem;
		margin: 2rem auto 0;
		padding-inline: var(--gutter);
		display: grid;
		gap: 2.25rem 2rem;
	}
	@media (min-width: 800px) {
		.grid {
			grid-template-columns: 1fr 1fr;
		}
	}
	figure {
		margin: 0;
		min-width: 0;
	}
	h3 {
		font-family: var(--font-ui);
		font-size: 1.15rem;
		font-weight: 700;
		display: flex;
		align-items: baseline;
		gap: 0.4rem;
		margin-bottom: 0.25rem;
	}
	h3 small {
		font-weight: 400;
		font-size: 0.8rem;
		color: var(--ink-muted);
	}
	.sw {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		display: inline-block;
		flex: none;
	}
	figcaption {
		font-size: 0.9rem;
	}
	.src {
		font-family: var(--font-ui);
		font-size: 0.75rem;
		color: var(--ink-muted);
		margin: 0.25rem 0 0.5rem;
	}
	.events {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 0.4rem;
		line-height: 1.4;
	}
	.events li {
		display: flex;
		gap: 0.5rem;
		align-items: baseline;
	}
	.events .badge {
		width: 18px;
		height: 18px;
		font-size: 0.65rem;
		transform: translateY(-1px);
	}
	time {
		font-family: var(--font-ui);
		font-weight: 600;
		font-size: 0.85rem;
	}
	.loading {
		display: grid;
		place-items: center;
		color: var(--ink-soft);
		font-family: var(--font-ui);
		font-size: 0.85rem;
	}
</style>
