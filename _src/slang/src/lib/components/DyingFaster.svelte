<script lang="ts">
	import Scrolly from './Scrolly.svelte';
	import SectionHead from './SectionHead.svelte';
	import TableView from './TableView.svelte';
	import Lifelines from './charts/Lifelines.svelte';
	import type { Life, LifeGroup } from './charts/types';
	import { copy, fill } from '$lib/copy';
	import { termById } from '$lib/data';
	import extras from '$data/extras.json';

	type View = 'books' | 'adjusted' | 'online';
	interface Step {
		text: string;
		view: View;
		focus: string;
	}
	interface Stat {
		n: number;
		faded: number;
		within5: number;
		within20: number;
	}
	const steps = copy.dying.steps as Step[];
	const L = extras.survival.lifespans as unknown as {
		books: Life[];
		booksAdj: Life[];
		online: Life[];
		bookEnd: number;
		onlineEnd: number;
		stats: { books: Record<string, Stat>; booksAdj: Record<string, Stat>; online: Stat };
	};
	const KEYS = ['1900–1939', '1940–1969', '1970–1999'] as const;
	const SHORT: Record<string, string> = {
		'1900–1939': '1900–39',
		'1940–1969': '1940–69',
		'1970–1999': '1970–99'
	};
	const pct = (v: number) => Math.round(v * 100);
	const S = L.stats;

	// Every number in this section's text is computed here, from the data.
	const inf = extras.informality;
	const meanOver = (vals: (number | null)[], from: number, to: number) => {
		const v = vals
			.slice(from - inf.start, to - inf.start + 1)
			.filter((x): x is number => x != null);
		return v.reduce((a, b) => a + b, 0) / v.length;
	};
	const last = inf.start + inf.perMillion.yeah.length - 1;
	const yeahX = (
		meanOver(inf.perMillion.yeah, last - 4, last) / meanOver(inf.perMillion.yeah, 1948, 1952)
	).toFixed(1);
	const life = (id: string) => L.online.find((l) => l.id === id);
	const span = (l: Life | undefined) => {
		if (!l || l.fall == null) return '?';
		const d = l.fall - l.pop;
		return d < 1.5 ? `${Math.round(d * 12)} months` : `${Math.round(d)} years`;
	};
	const alive = (key: string) =>
		L.books.filter((l) => {
			const [lo, hi] = key.split('–').map(Number);
			return l.pop >= lo && l.pop <= hi && l.fall == null;
		}).length;
	const values = {
		old20: pct(S.books[KEYS[0]].within20),
		oldAlive: alive(KEYS[0]),
		oldN: S.books[KEYS[0]].n,
		mid20: pct(S.books[KEYS[1]].within20),
		new20: pct(S.books[KEYS[2]].within20),
		newAlive: alive(KEYS[2]),
		newN: S.books[KEYS[2]].n,
		yeahX,
		adjOld20: pct(S.booksAdj[KEYS[0]].within20),
		adjMid20: pct(S.booksAdj[KEYS[1]].within20),
		adjNew20: pct(S.booksAdj[KEYS[2]].within20),
		okb: span(life('ok-boomer')),
		fleek: span(life('on-fleek'))
	};

	const bookGroups = (set: Record<string, Stat>): LifeGroup[] => [
		...KEYS.map((k) => {
			const [lo, hi] = k.split('–').map(Number);
			return {
				label: SHORT[k],
				from: lo,
				to: hi,
				note: `${pct(set[k].within20)}% faded within 20 years`
			};
		}),
		{ label: '2000–22', from: 2000, to: 2022, note: 'Too new to judge' }
	];
	const onlineGroups: LifeGroup[] = [
		{
			label: 'Internet era',
			from: 2000,
			to: 2030,
			note: `${pct(S.online.within5)}% faded within 5 years`
		}
	];

	// Phones: a shorter chart, so it stays above the step cards.
	let frameWidth = $state(640);
	let active = $state(0);
	const current = $derived(steps[active]);
	const view = $derived(current.view);

	const describe = (i: number) => {
		const s = steps[i];
		if (s.view === 'online')
			return `${L.online.length} internet-era words, each a line from when it took off in searches to when it faded. ${pct(S.online.within5)}% faded within five years.`;
		const set = s.view === 'adjusted' ? S.booksAdj : S.books;
		return (
			`${s.view === 'adjusted' ? 'Adjusted for chattier fiction. ' : ''}Each line is a word in novels, from when it took off to when it faded. ` +
			KEYS.map((k) => `Took off ${SHORT[k]}: ${pct(set[k].within20)}% faded within 20 years`).join(
				'; '
			) +
			'.'
		);
	};

	const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
	const month = (v: number) => {
		const y = Math.floor(v + 1e-6);
		return `${MONTHS[Math.round((v - y) * 12) % 12]} ${y}`;
	};
	// Phones pin the chart in a panel ~60% of the screen tall (Scrolly.svelte);
	// size the chart to fit it.
	let vw = $state(1280);
	let vh = $state(800);
	const phone = $derived(vw < 960);
	const panelH = $derived(Math.round(vh * 0.6) - 16);
</script>

<svelte:window bind:innerWidth={vw} bind:innerHeight={vh} />

<section class="chapter" id="dying" aria-labelledby="dying-title">
	<SectionHead
		id="dying-title"
		label={copy.dying.label}
		title={copy.dying.title}
		dek={copy.dying.intro}
	/>
	<Scrolly {steps} bind:active label="Each word's life, from taking off to fading" {describe}>
		{#snippet graphic()}
			<div class="frame" bind:clientWidth={frameWidth}>
				<p class="chart-title">
					{#if view === 'online'}
						Internet-era words in searches, from taking off to fading
					{:else if view === 'adjusted'}
						Words in novels, adjusted for chattier fiction
					{:else}
						Words in novels, from taking off to fading
					{/if}
				</p>
				<ul class="key" aria-hidden="true">
					<li><span class="k-line"></span>Popular</li>
					<li><span class="k-dot"></span>Faded</li>
					<li><span class="k-arrow">›</span>Still going</li>
				</ul>
				{#if view === 'online'}
					<Lifelines
						lives={L.online}
						groups={onlineGroups}
						xDomain={[2006, L.onlineEnd]}
						named={['yolo', 'on-fleek', 'ok-boomer', 'cheugy', 'rizz']}
						monthly
						height={phone ? Math.max(260, panelH - 58) : 520}
						title="Internet-era words in searches, from taking off to fading"
					/>
				{:else}
					<Lifelines
						lives={view === 'adjusted' ? L.booksAdj : L.books}
						groups={bookGroups(view === 'adjusted' ? S.booksAdj : S.books)}
						xDomain={[1900, L.bookEnd]}
						focus={current.focus || null}
						named={['flapper', 'hooey', 'jitterbug', 'groovy', 'cool', 'awesome', 'dude']}
						height={phone ? Math.max(260, panelH - 58) : 520}
						title="Words in novels, from taking off to fading"
					/>
				{/if}
			</div>
		{/snippet}
		{#snippet step(s)}
			<p>{fill(s.text, values)}</p>
		{/snippet}
	</Scrolly>
	<div class="prose">
		<p class="verdict">{copy.dying.verdict}</p>
	</div>

	<TableView summary={copy.dying.tableToggle} wide>
		<table>
			<caption class="visually-hidden">Each word's life: when it took off and when it faded</caption
			>
			<thead>
				<tr>
					<th scope="col">Word</th>
					<th scope="col">Measured in</th>
					<th scope="col" class="num">Took off</th>
					<th scope="col" class="num">Faded</th>
				</tr>
			</thead>
			<tbody>
				{#each L.books as l (l.id)}
					<tr>
						<th scope="row">{termById.get(l.id)?.term}</th>
						<td>Novels</td>
						<td class="num">{Math.round(l.pop)}</td>
						<td class="num">{l.fall != null ? Math.round(l.fall) : 'Still going'}</td>
					</tr>
				{/each}
				{#each L.online as l (l.id)}
					<tr>
						<th scope="row">{termById.get(l.id)?.term}</th>
						<td>Searches</td>
						<td class="num">{month(l.pop)}</td>
						<td class="num">{l.fall != null ? month(l.fall) : 'Still going'}</td>
					</tr>
				{/each}
			</tbody>
		</table>
		<p class="note">
			"Took off": the first year a word reached a tenth of its peak frequency in novels (a quarter
			of its peak in searches). "Faded": it fell below a quarter of its peak and stayed there for
			three years (six months for searches). Shares that faded are Kaplan–Meier estimates, which
			count words still going as still going rather than dropping them.
		</p>
	</TableView>
</section>

<style>
	.frame {
		width: 100%;
		max-width: 52rem;
	}
	.chart-title {
		font-family: var(--font-ui);
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--ink-soft);
		margin: 0 0 0.25rem;
	}
	.key {
		list-style: none;
		margin: 0 0 0.5rem;
		padding: 0;
		display: flex;
		gap: 1rem;
		font-family: var(--font-ui);
		font-size: 0.75rem;
		color: var(--ink-soft);
	}
	.key li {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
	}
	.k-line {
		width: 18px;
		height: 3px;
		border-radius: 2px;
		background: var(--ink-soft);
	}
	.k-dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--ink);
	}
	.k-arrow {
		font-weight: 700;
		color: var(--ink-soft);
		line-height: 1;
	}
	.verdict {
		font-family: var(--font-display);
		font-size: var(--step-1);
		line-height: 1.35;
		margin-top: 2rem;
	}
</style>
