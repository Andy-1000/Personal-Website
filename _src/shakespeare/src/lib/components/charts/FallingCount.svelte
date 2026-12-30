<script>
  // How many words the OED credits to Shakespeare, plotted only where someone
  // counted. OED2 stood unchanged until the revision began in 2000, so that
  // stretch is a solid line; nobody published a count between 2000 and 2019, so
  // that stretch is dashed and says so. Brewer's projection sits in its own
  // column: the revision has no finish date.
  import { scaleLinear } from 'd3-scale';
  import Figure from '../Figure.svelte';
  import counts from '$data/counts.json';

  let { level = 1 } = $props();
  let width = $state(560);

  const by = Object.fromEntries(counts.map((c) => [c.id, c]));
  const oed2 = by.oed2_clean;
  const now = by.eto_2019;
  const proj = by.brewer_projection;
  const sampleA = by.brewer_sample_oed2;
  const sampleB = by.brewer_sample_oed3;
  const fmt = (n) => n.toLocaleString('en-AU');

  const H = 280;
  const M = { top: 34, right: 12, bottom: 26, left: 40 };
  const COL = 74; // the projection column
  const narrow = $derived(width < 480);
  const plotRight = $derived(width - M.right - COL);
  const x = $derived(scaleLinear().domain([1986, 2022]).range([M.left, plotRight]));
  const y = scaleLinear().domain([0, 2200]).range([H - M.bottom, M.top]);
  const projX = $derived(plotRight + COL / 2 + 6);
</script>

<Figure
  bind:width
  title="Words the OED credits to Shakespeare as first user"
  subtitle="Counted only when someone counted. The revised third edition began in 2000 and is still unfinished."
  source="Crystal (2004) for OED2, via Brewer, <em>Shakespeare Survey</em> 64 (2011), pp. 348–52; Brewer, <em>Examining the OED</em> (June 2019)."
>
  <svg width={width} height={H} role="img"
    aria-label="The count falls from {fmt(oed2.value)} words in the second edition (1989) to {fmt(now.value)} by 2019, with about {fmt(proj.value)} projected once the revision is finished.">
    {#each [0, 500, 1000, 1500, 2000] as t}
      <line x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} stroke="var(--grid)" />
      <text class="chart-label num" x={M.left - 6} y={y(t) + 4} text-anchor="end">{fmt(t)}</text>
    {/each}
    {#each [1990, 2000, 2010, 2020] as t}
      <text class="chart-label num" x={x(t)} y={H - 6} text-anchor="middle">{t}</text>
    {/each}

    <!-- the projection column -->
    <line x1={plotRight + 8} x2={plotRight + 8} y1={M.top - 8} y2={H - M.bottom} stroke="var(--axis)" stroke-dasharray="2 3" />
    <text class="chart-label" x={projX} y={H - 6} text-anchor="middle">finished?</text>

    <!-- OED2: 1989 until the revision began -->
    <g class="stage" class:on={level >= 1}>
      <line x1={x(1989)} x2={x(2000)} y1={y(oed2.value)} y2={y(oed2.value)} stroke="var(--shakespeare)" stroke-width="2.5" />
      <circle cx={x(1989)} cy={y(oed2.value)} r="6" class="mark-shakespeare" />
      <text class="chart-label strong num" x={x(1989) - 4} y={y(oed2.value) - 14}>{fmt(oed2.value)}</text>
      <text class="chart-label" x={x(1989) - 4} y={y(oed2.value) - 27}>Second edition, 1989</text>
    </g>

    <!-- the revision -->
    <g class="stage" class:on={level >= 2}>
      <line x1={x(2000)} x2={x(2019)} y1={y(oed2.value)} y2={y(now.value)} stroke="var(--shakespeare)" stroke-width="2" stroke-dasharray="5 4" />
      <circle cx={x(2019)} cy={y(now.value)} r="6" class="mark-shakespeare" />
      <text class="chart-label strong num" x={x(2019) + (narrow ? -8 : 10)} y={y(now.value) + (narrow ? 22 : 4)} text-anchor={narrow ? 'end' : 'start'}>{fmt(now.value)}</text>
      {#if !narrow}
        <text class="anno" x={x(2008)} y={y((oed2.value + now.value) / 2) + 44} text-anchor="middle">no counts in between</text>
      {/if}
      <line x1={x(2000)} x2={x(2000)} y1={y(oed2.value) + 4} y2={y(oed2.value) + 10} stroke="var(--ink-3)" />
      <text class="chart-label" x={x(2000) + 3} y={y(oed2.value) + 22} text-anchor="end">revision begins</text>
    </g>

    <!-- Brewer's projection -->
    <g class="stage" class:on={level >= 3}>
      <line x1={x(2019) + 8} x2={projX - 8} y1={y(now.value)} y2={y(proj.value)} stroke="var(--disputed)" stroke-width="1.5" stroke-dasharray="1 3" />
      <circle cx={projX} cy={y(proj.value)} r="6" class="mark-disputed" stroke-width="2" />
      <text class="chart-label strong num" x={projX} y={y(proj.value) + 22} text-anchor="middle">~{fmt(proj.value)}</text>
      <text class="chart-label" x={projX} y={y(proj.value) + 36} text-anchor="middle">projected</text>
    </g>
  </svg>

  <div class="sample sans" class:on={level >= 3}>
    <p class="sample-head">Like for like: the same stretch of the alphabet (<em>M</em> to <em>rotness</em>)</p>
    <div class="bar-row"><span class="lab">Second edition</span><span class="bar" style:width="{(sampleA.value / sampleA.value) * 100}%"></span><span class="val num">{sampleA.value}</span></div>
    <div class="bar-row"><span class="lab">Revised (2010)</span><span class="bar" style:width="{(sampleB.value / sampleA.value) * 100}%"></span><span class="val num">{sampleB.value}</span></div>
    <p class="sample-note">{Math.round((1 - sampleB.value / sampleA.value) * 100)}% fewer once revised (Brewer, p. 352)</p>
  </div>
</Figure>

<style>
  svg {
    display: block;
    overflow: visible;
  }
  .stage {
    opacity: 0;
    transition: opacity 500ms ease;
  }
  .stage.on {
    opacity: 1;
  }
  .strong {
    font-weight: 600;
    fill: var(--ink);
    font-size: 0.85rem;
  }
  .sample {
    margin-top: 0.75rem;
    font-size: 0.78rem;
    color: var(--ink-2);
    opacity: 0;
    transition: opacity 500ms ease;
    max-width: 22rem;
  }
  .sample.on {
    opacity: 1;
  }
  .sample-head,
  .sample-note {
    margin: 0 0 0.35rem;
  }
  .sample-note {
    margin-top: 0.3rem;
    color: var(--ink-3);
  }
  .bar-row {
    display: grid;
    grid-template-columns: 6.5rem 1fr 2.2rem;
    align-items: center;
    gap: 0.5rem;
    margin: 0.2rem 0;
  }
  .bar-row .bar {
    height: 9px;
    background: var(--shakespeare);
    border-radius: 0 3px 3px 0;
  }
  .val {
    text-align: right;
  }
</style>
