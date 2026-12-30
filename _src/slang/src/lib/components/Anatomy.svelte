<script lang="ts">
	import Scrolly from './Scrolly.svelte';
	import SectionHead from './SectionHead.svelte';
	import TableView from './TableView.svelte';
	import LineChart from './charts/LineChart.svelte';
	import type { Line, Note } from './charts/types';
	import { copy, fill } from '$lib/copy';
	import { termById, genColour } from '$lib/data';
	import extras from '$data/extras.json';

	interface Step {
		text: string;
		phase: 'origin' | 'quiet' | 'peak' | 'decline' | 'revival' | 'trap';
	}
	const steps = copy.anatomy.steps as Step[];
	const groovy = termById.get('groovy')!;

	const toPoints = (vals: (number | null)[], start: number) =>
		vals
			.map((v, i) => [start + i, v] as [number, number | null])
			.filter((p): p is [number, number] => p[1] != null);
	const fiction = toPoints(extras.groovy.perMillion['en-fiction'], extras.groovy.start);
	const all = toPoints(extras.groovy.perMillion['en'], extras.groovy.start);
	const at = (pts: [number, number][], year: number) => pts.find((p) => p[0] === year)?.[1] ?? 0;
	const maxOf = (pts: [number, number][]) => pts.reduce((a, b) => (b[1] > a[1] ? b : a));
	const minOf = (pts: [number, number][]) => pts.reduce((a, b) => (b[1] < a[1] ? b : a));

	// Every number in this section's text is computed here, from the data.
	const peak = maxOf(fiction);
	const FALL_YEAR = 1980;
	const low = minOf(fiction.filter((p) => p[0] > peak[0] && p[0] <= 2000));
	const revive = maxOf(fiction.filter((p) => p[0] > low[0]));
	const allPeak = maxOf(all);
	const values = {
		peakYear: peak[0],
		fallYear: FALL_YEAR,
		fallPct: Math.round((1 - at(fiction, FALL_YEAR) / peak[1]) * 100),
		reviveYear: revive[0],
		reviveX: (revive[1] / low[1]).toFixed(1),
		reviveShare: Math.round((revive[1] / peak[1]) * 100),
		allPeak: allPeak[0]
	};

	let active = $state(0);
	const phase = $derived(steps[active].phase);
	const reveal = $derived(
		{
			origin: groovy.att + 1,
			quiet: 1960,
			peak: peak[0] + 3,
			decline: FALL_YEAR,
			revival: revive[0] + 2,
			trap: 2022
		}[phase]
	);

	const lines = $derived<Line[]>([
		{
			id: 'fiction',
			points: fiction,
			colour: genColour(groovy.gen),
			label: 'In novels',
			area: phase !== 'trap',
			width: 2.5
		},
		...(phase === 'trap'
			? [
					{
						id: 'all',
						points: all,
						colour: 'var(--ink-soft)',
						dashed: true,
						label: 'In all books'
					}
				]
			: [])
	]);
	const notes = $derived.by(() => {
		const out: Note[] = [];
		if (phase === 'origin' || phase === 'quiet')
			out.push({
				x: groovy.att,
				y: at(fiction, groovy.att),
				text: `First citation, ${groovy.att}`,
				lift: 46
			});
		if (phase === 'peak' || phase === 'decline')
			out.push({ x: peak[0], y: peak[1], text: `Peak, ${peak[0]}`, lift: 18, align: 'middle' });
		if (phase === 'decline')
			out.push({
				x: FALL_YEAR,
				y: at(fiction, FALL_YEAR),
				text: `−${values.fallPct}% by ${FALL_YEAR}`,
				lift: 44
			});
		if (phase === 'revival')
			out.push({
				x: revive[0],
				y: revive[1],
				text: `Back up, ${revive[0]}`,
				lift: 40,
				align: 'middle'
			});
		if (phase === 'trap')
			out.push({
				x: allPeak[0],
				y: allPeak[1],
				text: `All books peak, ${allPeak[0]}`,
				lift: 40,
				align: 'end'
			});
		return out;
	});
	// Exact limits with headroom for the peak label; ticks every 0.5.
	const yMax = Math.ceil(Math.max(peak[1], allPeak[1]) * 1.1 * 10) / 10;
	const perMillion = (v: number) => `${v.toFixed(2)} per million words`;

	const describe = (i: number) => {
		const ph = steps[i].phase;
		const base = `Line chart: how often groovy appears in English-language novels, per million words, 1900 to 2022. First citation ${groovy.att}; peak ${peak[0]} at ${peak[1].toFixed(2)} per million; down ${values.fallPct}% by ${FALL_YEAR}; back up to ${revive[1].toFixed(2)} by ${revive[0]}.`;
		return ph === 'trap'
			? `${base} Also showing all English books, where groovy climbs until ${allPeak[0]}.`
			: base;
	};

	// Table view: decade means in both corpora.
	const decades = Array.from({ length: 13 }, (_, i) => 1900 + i * 10).map((d) => {
		const mean = (pts: [number, number][]) => {
			const v = pts.filter((p) => p[0] >= d && p[0] < d + 10).map((p) => p[1]);
			return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
		};
		return { d, fiction: mean(fiction), all: mean(all) };
	});
	// Phones pin the chart in a panel ~60% of the screen tall (Scrolly.svelte);
	// size the chart to fit it.
	let vw = $state(1280);
	let vh = $state(800);
	const phone = $derived(vw < 960);
	const panelH = $derived(Math.round(vh * 0.6) - 16);
</script>

<svelte:window bind:innerWidth={vw} bind:innerHeight={vh} />

<section class="chapter" id="anatomy" aria-labelledby="anatomy-title">
	<SectionHead
		id="anatomy-title"
		label={copy.anatomy.label}
		title={copy.anatomy.title}
		dek={copy.anatomy.dek}
	/>
	<Scrolly {steps} bind:active label="Line chart of how often groovy appears in books" {describe}>
		{#snippet graphic()}
			<div class="frame">
				<LineChart
					{lines}
					{notes}
					{reveal}
					xDomain={[1900, 2022]}
					yDomain={[0, yMax]}
					nice={false}
					yLabel="Uses per million words"
					yFormat={(v) => v.toFixed(1)}
					tipY={perMillion}
					height={phone ? Math.max(240, panelH - 34) : 380}
					title="Groovy in books, 1900 to 2022"
				/>
				<p class="src">Google Books Ngram Viewer, English Fiction and English, 5-year average.</p>
			</div>
		{/snippet}
		{#snippet step(s)}
			<p>{fill(s.text, values)}</p>
		{/snippet}
	</Scrolly>

	<TableView summary={copy.anatomy.tableToggle}>
		<table>
			<caption class="visually-hidden">Groovy per million words, by decade</caption>
			<thead>
				<tr
					><th scope="col">Decade</th><th scope="col" class="num">In novels</th><th
						scope="col"
						class="num">In all books</th
					></tr
				>
			</thead>
			<tbody>
				{#each decades as r (r.d)}
					<tr>
						<th scope="row">{r.d}s</th>
						<td class="num">{r.fiction?.toFixed(3) ?? '–'}</td>
						<td class="num">{r.all?.toFixed(3) ?? '–'}</td>
					</tr>
				{/each}
			</tbody>
		</table>
		<p class="note">Uses per million words, averaged over each decade.</p>
	</TableView>
</section>

<style>
	.frame {
		width: 100%;
		max-width: 52rem;
	}
	.src {
		font-family: var(--font-ui);
		font-size: 0.75rem;
		color: var(--ink-muted);
		margin: 0.4rem 0 0;
	}
</style>
