<script>
  // The OED dates a quotation by the edition it comes from, so a play written
  // in 1595 but first printed in 1600 competes as "1600". Two cases from our
  // sample, each on its own small timeline: written (range), first printed, and
  // the other writer the OED now puts first.
  import { scaleLinear } from 'd3-scale';
  import Figure from '../Figure.svelte';
  import core from '$data/core.json';
  import works from '$data/works.json';

  let width = $state(520);
  const byCode = Object.fromEntries(works.map((w) => [w.code, w]));
  const year = (s) => Number(String(s ?? '').match(/\d{4}/)?.[0]);

  const CASES = [
    { id: 'k234', who: 'Thomas Nashe' },
    { id: 'k040', who: '' } // the public factsheet gives the year but no author
  ];
  const cases = CASES.map((c) => {
    const e = core.find((x) => x.id === c.id);
    const w = byCode[e.play];
    return { ...c, term: e.term, play: w.title, written: [w.start, w.end ?? w.start], dates: w.dates, printed: w.printed, other: year(e.oed.earliest) };
  });
  const disputed = core.filter((e) => e.status === 'disputed_dating').length;

  const M = { left: 8, right: 14 };
  const x = $derived(scaleLinear().domain([1592, 1625]).range([M.left, width - M.right]));
  const ROW = 104;
</script>

<Figure
  bind:width
  title="Two ways to date a play"
  subtitle="The OED dates Shakespeare by the edition it quotes. Plays first printed in the 1623 Folio count as “before 1616”, the year he died."
  source="Play dates: Crystal, <em>Shakespeare’s Words</em>. First printings: EEBO-TCP catalogue (A11989, A11954). Earliest evidence: OED Online factsheets, October 2026."
>
  <svg width={width} height={cases.length * ROW + 24} role="img"
    aria-label="{cases.map((c) => `${c.term}: ${c.play} written ${c.dates}, first printed ${c.printed}; the OED's earliest evidence is ${c.other}${c.who ? ` (${c.who})` : ''}`).join('. ')}.">
    {#each [1595, 1600, 1605, 1610, 1615, 1620, 1625] as t}
      <text class="chart-label num" x={x(t)} y={cases.length * ROW + 16} text-anchor="middle">{t}</text>
    {/each}
    {#each cases as c, i}
      {@const top = i * ROW}
      {#each [1595, 1600, 1605, 1610, 1615, 1620, 1625] as t}
        <line x1={x(t)} x2={x(t)} y1={top + 38} y2={top + ROW} stroke="var(--grid)" />
      {/each}
      <text class="term" x={M.left} y={top + 16}>{c.term}</text>
      <text class="chart-label" x={M.left} y={top + 31}>{c.play}</text>

      <!-- written: Crystal's range -->
      <rect x={x(c.written[0])} y={top + 44} width={Math.max(6, x(c.written[1] + 1) - x(c.written[0]))} height="12" rx="2" fill="var(--shakespeare-soft)" stroke="var(--shakespeare)" />
      <text class="chart-label" x={x(c.written[1] + 1) + 6} y={top + 54}>written {c.dates}</text>

      <!-- first printed -->
      <circle cx={x(c.printed)} cy={top + 76} r="5.5" class="mark-shakespeare" />
      <text class="chart-label" x={x(c.printed) + (c.printed > 1618 ? -9 : 9)} y={top + 80} text-anchor={c.printed > 1618 ? 'end' : 'start'}>first printed {c.printed}</text>

      <!-- the other writer -->
      {@const label = `OED’s earliest: ${c.other}${c.who ? `, ${c.who}` : ''}`}
      {@const flip = x(c.other) + 9 + label.length * 6.3 > width}
      <rect x={x(c.other) - 5} y={top + 87} width="10" height="10" class="mark-antedated" />
      <text class="chart-label" x={x(c.other) + (flip ? -9 : 9)} y={top + 96} text-anchor={flip ? 'end' : 'start'}>{label}</text>
    {/each}
  </svg>
  <p class="sans tally"><span class="num">{disputed}</span> entries in our sample are disputed this way: someone else printed the word after Shakespeare wrote it, but before the edition of his work that the OED quotes.</p>
</Figure>

<style>
  svg {
    display: block;
    overflow: visible;
  }
  .term {
    font-family: var(--serif);
    font-weight: 600;
    font-size: 1.05rem;
    fill: var(--ink);
  }
  .tally {
    font-size: 0.8rem;
    color: var(--ink-2);
    margin: 0.75rem 0 0;
  }
</style>
