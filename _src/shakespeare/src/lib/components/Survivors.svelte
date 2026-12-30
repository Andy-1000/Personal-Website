<script>
  // Section 5: small multiples. Each word has two separate panels, never joined:
  // EEBO-TCP by decade (1550-1700, unreviewed matches) and Google Books (1820-2022).
  // Only words whose claim is the word itself, and new around his time (the OED's
  // earliest evidence is 1550 or later), so the curves are about the word he's
  // credited with and not an older one spelt the same.
  import { onMount } from 'svelte';
  import { scaleLinear } from 'd3-scale';
  import { line, area } from 'd3-shape';
  import SectionHead from './SectionHead.svelte';
  import StatusChip from './StatusChip.svelte';
  import { copy } from '$lib/copy';
  import core from '$data/core.json';

  const c = copy.survivors;
  const CLASSES = [
    { key: 'thriving', label: 'The survivors', note: 'still at least three-quarters as common as at their peak' },
    { key: 'faded', label: 'The dead', note: 'below a quarter of their peak, and rare today' },
    { key: 'revived', label: 'The zombies', note: 'dropped below a quarter of their peak, with highs above half before and after' }
  ];
  const counts = Object.fromEntries(CLASSES.map((k) => [k.key, core.filter((e) => e.kind === 'word' && e.trajectory === k.key).length]));
  const words = core.filter((e) => e.kind === 'word').length;

  let curves = $state(null);
  let el;
  onMount(() => {
    // Load the curves (about 340 KB) only when the section is close.
    const io = new IntersectionObserver(
      async ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        curves = (await import('$data/curves.json')).default;
      },
      { rootMargin: '600px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  });

  const oedYear = (e) => Number((e.oed?.earliest ?? '').match(/\d{4}/)?.[0] ?? 0);
  function pick(key, n = 4) {
    return core
      .filter((e) => e.formClaim && e.trajectory === key && oedYear(e) >= 1550 && curves?.series[e.id]?.ngram)
      .sort((a, b) => (b.zipf ?? 0) - (a.zipf ?? 0))
      .slice(0, n);
  }

  const W = 150;
  const H = 52;
  function ngramPath(series) {
    const [y0, y1, step] = curves.ngramYears;
    const pts = series.map((v, i) => [y0 + i * step, v ?? 0]);
    const x = scaleLinear().domain([y0, y1]).range([0, W]);
    const y = scaleLinear().domain([0, Math.max(...pts.map((p) => p[1])) || 1]).range([H, 3]);
    return {
      line: line().x((d) => x(d[0])).y((d) => y(d[1]))(pts),
      area: area().x((d) => x(d[0])).y0(H).y1((d) => y(d[1]))(pts)
    };
  }
  // Decades wholly before the play are grey: matches there can't be uptake of his
  // word, and are often an older word spelt the same (lonely = "alonely", only).
  function eeboBars(eebo, start) {
    const decades = [];
    for (let d = 1550; d <= 1700; d += 10) decades.push([d, eebo?.[d] ?? 0]);
    const max = Math.max(...decades.map((d) => d[1])) || 1;
    return decades.map(([d, v], i) => ({ d, v, x: i * 4, h: (v / max) * (H - 3), before: d + 10 <= start }));
  }
</script>

<section class="lazy-section section section-break" aria-labelledby="surv-h" bind:this={el}>
  <SectionHead id="surv-h" kicker={c.kicker} title={c.title} dek={c.intro} />

  <div class="key sans" aria-hidden="true">
    <span><svg width="16" height="12"><rect x="2" y="6" width="3" height="6" fill="var(--axis)" /><rect x="7" y="2" width="3" height="10" class="mark-shakespeare" /><rect x="12" y="5" width="3" height="7" class="mark-shakespeare" /></svg> Books printed 1550–1700, by decade (grey: before the play)</span>
    <span><svg width="22" height="12"><path d="M1 10 L7 4 L13 7 L21 2" fill="none" stroke="var(--shakespeare)" stroke-width="2" /></svg> Google Books, 1820–2022</span>
  </div>

  {#if !curves}
    <p class="prose sans loading">Loading frequency curves…</p>
  {:else}
    {#each CLASSES as k}
      <div class="group">
        <h3 class="sans glabel">{k.label} <span class="gnote">{k.note}. {counts[k.key]} of the {words} words in our sample.</span></h3>
        <div class="grid">
          {#each pick(k.key) as e (e.id)}
            {@const s = curves.series[e.id]}
            {@const p = ngramPath(s.ngram)}
            <figure class="card">
              <figcaption>
                <span class="term">{e.term}</span>
                <span class="sans play">{e.playTitle}</span>
                <StatusChip status={e.status} />
              </figcaption>
              <div class="panels">
                <div class="panel">
                  <svg width="62" height={H} role="img" aria-label="{e.term}: matches per million words in books printed 1550 to 1700, by decade">
                    <line x1="0" x2="62" y1={H} y2={H} stroke="var(--axis)" />
                    {#each eeboBars(s.eebo, e.playStart) as b}
                      <rect x={b.x} y={H - b.h} width="3" height={b.h} fill={b.before ? 'var(--axis)' : 'var(--shakespeare)'} />
                    {/each}
                  </svg>
                  <span class="sans tick">1550–1700</span>
                </div>
                <div class="gap sans" aria-hidden="true">1700s</div>
                <div class="panel">
                  <svg width={W} height={H} role="img" aria-label="{e.term}: Google Books frequency, 1820 to 2022">
                    <path d={p.area} fill="var(--shakespeare-soft)" />
                    <path d={p.line} fill="none" stroke="var(--shakespeare)" stroke-width="2" />
                    <line x1="0" x2={W} y1={H} y2={H} stroke="var(--axis)" />
                  </svg>
                  <span class="sans tick">1820–2022</span>
                </div>
              </div>
            </figure>
          {/each}
        </div>
      </div>
    {/each}
    <details class="summary">
      <summary>About these curves</summary>
      <p>
        Left: matches per million words in EEBO-TCP by decade, using the strict spelling key. These matches haven’t
        been read by hand, so an older word with the same spelling would be counted too; decades before the play are
        grey for that reason. Right: Google Books Ngram
        (English, 2024 dataset), base form, any capitalisation, three-year average. Each panel has its own scale, so
        the two can’t be compared directly. Groups are set by the Google Books curve: how today’s level compares with
        the word’s peak since 1820, smoothed over 11 years.
      </p>
    </details>
  {/if}
</section>

<style>
  .key {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem 1.25rem;
    justify-content: center;
    font-size: 0.78rem;
    color: var(--ink-2);
    margin-bottom: 0.5rem;
  }
  .key span {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
  }
  .group {
    max-width: 72rem;
    margin: 2.25rem auto 0;
  }
  .glabel {
    font-size: 1rem;
    margin: 0 0 0.6rem;
  }
  .gnote {
    display: block;
    font-weight: 400;
    font-size: 0.8rem;
    color: var(--ink-3);
    margin-top: 0.15rem;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(16.5rem, 1fr));
    gap: 0.75rem;
  }
  .card {
    margin: 0;
    padding: 0.75rem 0.85rem 0.6rem;
    background: var(--surface-2);
    border-radius: 4px;
  }
  figcaption {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.15rem 0.6rem;
  }
  .term {
    font-size: 1.2rem;
    font-weight: 600;
  }
  .play {
    font-size: 0.75rem;
    color: var(--ink-3);
    flex: 1;
  }
  .panels {
    display: flex;
    align-items: flex-end;
    gap: 0.4rem;
    margin-top: 0.5rem;
  }
  .panel {
    display: flex;
    flex-direction: column;
  }
  .tick {
    font-size: 0.65rem;
    color: var(--ink-3);
    margin-top: 0.15rem;
  }
  .gap {
    font-size: 0.6rem;
    color: var(--ink-3);
    writing-mode: vertical-rl;
    transform: rotate(180deg);
    border-left: 1px dashed var(--axis);
    padding: 0 0.15rem;
    align-self: stretch;
    text-align: center;
    margin-bottom: 1.1rem;
  }
  .loading {
    color: var(--ink-3);
    text-align: center;
  }
  svg {
    display: block;
  }
</style>
