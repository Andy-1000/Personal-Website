<script>
  // Every entry in our sample with an earlier use: the earliest use we know of
  // (the OED's own evidence, or a passage we read in EEBO-TCP) joined to the
  // start of the play's date range. Sorted by the earlier date.
  import { scaleLinear } from 'd3-scale';
  import { median } from 'd3-array';
  import Figure from '../Figure.svelte';
  import StatusChip from '../StatusChip.svelte';
  import core from '$data/core.json';

  let { highlight = [] } = $props();
  let width = $state(520);

  const yearOf = (s) => Number(String(s ?? '').match(/\d{4}/)?.[0]) || null;
  const rows = core
    .filter((e) => e.status === 'antedated' || e.status === 'possible_antedating')
    .map((e) => {
      const ys = [];
      if (e.eebo) ys.push(e.eebo.year);
      if (e.oed && !e.oed.shakespeare && yearOf(e.oed.earliest)) ys.push(yearOf(e.oed.earliest));
      const early = ys.length ? Math.min(...ys) : null;
      return { id: e.id, term: e.term, status: e.status, early, play: e.playStart, title: e.playTitle };
    })
    .filter((r) => r.early && r.play && r.early < r.play)
    .sort((a, b) => a.early - b.early || a.play - b.play);
  const gaps = rows.map((r) => r.play - r.early);
  const med = median(gaps);
  const within50 = rows.filter((r) => r.play - r.early <= 50).length;
  const before1500 = rows.filter((r) => r.early < 1500).length;

  const RH = 5;
  const M = { top: 8, left: 6, right: 6, bottom: 22 };
  const H = rows.length * RH + M.top + M.bottom;
  const x = $derived(scaleLinear().domain([1350, 1615]).range([M.left, width - M.right]));
  const isHi = (r) => highlight.includes(r.term);
</script>

<Figure
  bind:width
  title="How much earlier?"
  subtitle="Each line joins the earliest known use (<span class='k-earlier'>square</span>) to when Shakespeare wrote the play (<span class='k-first'>dot</span>), for the {rows.length} entries in our sample with an earlier use"
  source="OED Online factsheets (October 2026) and EEBO-TCP passages read by hand. Play dates are the start of Crystal’s range."
>
  <svg width={width} height={H} role="img"
    aria-label="{rows.length} entries with an earlier use. The median gap is {med} years; {within50} are within 50 years of the play.">
    {#each [1400, 1450, 1500, 1550, 1600] as t}
      <line x1={x(t)} x2={x(t)} y1={M.top - 4} y2={H - M.bottom} stroke="var(--grid)" />
      <text class="chart-label num" x={x(t)} y={H - 6} text-anchor="middle">{t}</text>
    {/each}
    {#each rows as r, i}
      {@const cy = M.top + i * RH + RH / 2}
      <g opacity={highlight.length && !isHi(r) ? 0.35 : 1}>
        <line x1={x(r.early)} x2={x(r.play)} y1={cy} y2={cy} stroke="var(--axis)" stroke-width="1" />
        <circle cx={x(r.play)} {cy} r="1.9" class="mark-shakespeare" />
        {#if r.status === 'possible_antedating'}
          <rect x={x(r.early) - 2} y={cy - 2} width="4" height="4" fill="var(--page)" stroke="var(--antedated)" stroke-width="1.2" />
        {:else}
          <rect x={x(r.early) - 2} y={cy - 2} width="4" height="4" class="mark-antedated" />
        {/if}
      </g>
    {/each}
    {#each rows as r, i}
      {#if isHi(r)}
        {@const cy = M.top + i * RH + RH / 2}
        <text class="hl" x={x(r.early) - 6} y={cy + 3.5} text-anchor="end">{r.term}</text>
      {/if}
    {/each}
  </svg>
  <p class="sans tally">
    Median gap: <strong class="num">{med} years</strong>. {within50} of {rows.length} turn up within 50 years before
    the play; {before1500} were already in use before 1500.
  </p>
  {#snippet legend()}
    <StatusChip status="antedated" />
    <StatusChip status="possible_antedating" />
  {/snippet}
</Figure>

<style>
  svg {
    display: block;
    overflow: visible;
  }
  .hl {
    font-family: var(--sans);
    font-size: 0.72rem;
    font-weight: 600;
    fill: var(--ink);
    paint-order: stroke;
    stroke: var(--page);
    stroke-width: 3px;
  }
  .tally {
    font-size: 0.8rem;
    color: var(--ink-2);
    margin: 0.6rem 0 0;
  }
</style>
