<script>
  // Section 3: one dot per frame entry, in the play or poem it comes from,
  // works in Crystal's date order. Desktop: a column per work. Mobile: a row per work.
  import { onMount } from 'svelte';
  import Scrolly from './Scrolly.svelte';
  import SectionHead from './SectionHead.svelte';
  import Figure from './Figure.svelte';
  import StatusChip from './StatusChip.svelte';
  import { copy } from '$lib/copy';
  import works from '$data/works.json';
  import formation from '$data/formation.json';

  const c = copy.where;
  const steps = c.steps;
  let active = $state(0);
  let width = $state(800);

  const dated = works.filter((w) => w.start);
  // One dot per entry, ordered by Crystal's group: only Shakespeare (0), used
  // later by others (1), earlier use found (2).
  const entries = dated.map((w) => ({
    ...w,
    dots: [...Array(w.only).fill(0), ...Array(w.later).fill(1), ...Array(w.antedated).fill(2)]
  }));
  const maxDots = Math.max(...entries.map((e) => e.dots.length));
  const placed = entries.reduce((n, e) => n + e.dots.length, 0);
  const fmt = (n) => n.toLocaleString('en-AU');

  function focusSet(i) {
    const f = steps[i]?.focus ?? '';
    return f ? new Set(f.split(/\s+/)) : null;
  }

  const per = 4;
  const gap = 4.6;

  // 2,500 dots: draw them only once the section is within a screen of view.
  let near = $state(false);
  let sec;
  onMount(() => {
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        near = true;
        io.disconnect();
      }
    }, { rootMargin: '100% 0px' });
    io.observe(sec);
    return () => io.disconnect();
  });
</script>

<section class="section-break" aria-labelledby="where-h" bind:this={sec}>
  <SectionHead id="where-h" kicker={c.kicker} title={c.title} />
  <Scrolly {steps} bind:active>
    {#snippet graphic(i)}
      {@const focus = focusSet(i)}
      {@const hiAnte = focus?.has('antedated')}
      {@const dim = (e) => focus && !hiAnte && !focus.has(e.code)}
      <Figure
        bind:width
        title="Entries by play and poem, in the order Shakespeare wrote them"
        subtitle="{fmt(placed)} of Crystal’s {fmt(formation.total)} entries, one dot each"
      >
        {#if !near}
          <div style:height="480px"></div>
        {:else if width >= 700}
          {@const colW = width / entries.length}
          {@const rows = Math.ceil(maxDots / per)}
          {@const h = rows * gap + 66}
          <svg {width} height={h} role="img" aria-label="Dots per play, earliest plays on the left. Hamlet has the most.">
            {#each entries as e, col}
              <g transform="translate({col * colW + colW / 2 - ((per - 1) * gap) / 2}, {rows * gap})" opacity={dim(e) ? 0.18 : 1} class="col">
                {#each e.dots as g, k}
                  <circle cx={(k % per) * gap} cy={-Math.floor(k / per) * gap} r="1.8"
                    class={g === 2 ? 'mark-antedated' : 'mark-shakespeare'} opacity={hiAnte && g !== 2 ? 0.18 : 1} />
                {/each}
                <text class="chart-label code" class:on={focus?.has(e.code)} transform="translate({((per - 1) * gap) / 2}, 14) rotate(-55)" text-anchor="end">{e.code}</text>
              </g>
            {/each}
          </svg>
        {:else}
          {@const sp = 3.5}
          {@const rowPer = Math.max(20, Math.floor((width - 40) / sp))}
          <div class="rows" aria-hidden="true">
            {#each entries as e}
              {@const lines = Math.max(1, Math.ceil(e.dots.length / rowPer))}
              <div class="row" style:opacity={dim(e) ? 0.22 : 1}>
                <span class="sans code" class:on={focus?.has(e.code)}>{e.code}</span>
                <svg width={width - 40} height={lines * sp + 1}>
                  {#each e.dots as g, k}
                    <circle cx={1.8 + (k % rowPer) * sp} cy={1.9 + Math.floor(k / rowPer) * sp} r="1.35"
                      class={g === 2 ? 'mark-antedated' : 'mark-shakespeare'} opacity={hiAnte && g !== 2 ? 0.18 : 1} />
                  {/each}
                </svg>
              </div>
            {/each}
          </div>
        {/if}
        <p class="visually-hidden" aria-live="polite">
          {#if focus && !hiAnte}Highlighting {[...focus].map((code) => entries.find((e) => e.code === code)?.title).join(', ')}.{/if}
          {#if hiAnte}Highlighting the entries with an earlier use found by 2017.{/if}
        </p>
        {#snippet legend()}
          <StatusChip status="first_in_shakespeare" label="First in Shakespeare" />
          <StatusChip status="antedated" label="Earlier use found" />
        {/snippet}
      </Figure>
    {/snippet}
    {#snippet step(s)}<p>{@html s.text}</p>{/snippet}
  </Scrolly>
  <p class="fig-source source-below">
    Source: Crystal, “Entries in the OED where Shakespeare is the first recorded user” (Cambridge University Press,
    2018; OED as of July 2017). Order of writing: Crystal, <em>Shakespeare’s Words</em>.
  </p>
  <details class="summary">
    <summary>Chart summary</summary>
    <p>
      Most entries: {[...entries].sort((a, b) => b.dots.length - a.dots.length).slice(0, 5).map((e) => `${e.title} (${e.dots.length})`).join(', ')}.
      Most per 1,000 lines: {[...entries].filter((e) => e.lines && e.kind === 'play').sort((a, b) => b.dots.length / b.lines - a.dots.length / a.lines).slice(0, 3).map((e) => `${e.title} (${((1000 * e.dots.length) / e.lines).toFixed(1)})`).join(', ')}.
    </p>
  </details>
</section>

<style>
  svg {
    display: block;
    overflow: visible;
  }
  .col {
    transition: opacity 400ms ease;
  }
  .code.on {
    font-weight: 600;
    fill: var(--ink);
  }
  .rows {
    display: grid;
    gap: 1px;
  }
  .row {
    display: grid;
    grid-template-columns: 2.1rem 1fr;
    align-items: start;
    transition: opacity 400ms ease;
  }
  .code {
    font-size: 0.56rem;
    color: var(--ink-2);
    line-height: 1;
  }
  .source-below {
    max-width: var(--measure);
    margin: 1rem auto 0;
    padding: 0 var(--gutter);
  }
  span.code.on {
    font-weight: 600;
    color: var(--ink);
  }
</style>
