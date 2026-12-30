<script>
  // Section 4: how the words were built, grouped by a rule on each word's spelling.
  import Scrolly from './Scrolly.svelte';
  import SectionHead from './SectionHead.svelte';
  import Figure from './Figure.svelte';
  import { copy } from '$lib/copy';
  import formation from '$data/formation.json';

  const c = copy.how;
  const LABEL = {
    suffix: 'Ending added (-less, -ful, -ment…)',
    prefix: 'Beginning added (un-, dis-, be-, out-…)',
    'prefix+suffix': 'Both added',
    compound: 'Two words joined',
    conversion: 'Old word, new job (as a verb)',
    'new sense': 'Old word, new sense',
    other: 'None of these by spelling'
  };
  // Counts and examples come precomputed (14_export.py): five entries per group
  // that show the pattern the copy names, spread through the list.
  const groups = formation.groups.map((g) => ({ ...g, label: LABEL[g.key] }));
  const max = Math.max(...groups.map((g) => g.n));
  const steps = c.steps;
  let active = $state(0);
  const isOn = (g, row) =>
    g === 'all' || row.key === g || (g === 'prefix' && row.key === 'prefix+suffix') || (g === 'conversion' && row.key === 'new sense');
</script>

<section class="section-break" aria-labelledby="how-h">
  <SectionHead id="how-h" kicker={c.kicker} title={c.title} />
  <Scrolly {steps} bind:active>
    {#snippet graphic(i)}
      {@const g = steps[i]?.group ?? 'all'}
      <Figure
        title="How each word was formed"
        subtitle="All {formation.total.toLocaleString('en-AU')} entries, grouped by a rule on spelling"
        source="Crystal’s 2017 list; groups assigned automatically, so treat them as approximate."
      >
        <ol class="bars sans">
          {#each groups as row}
            {@const on = isOn(g, row)}
            <li class:on>
              <span class="lab">{row.label}</span>
              <span class="track"><span class="bar" style:width="{(row.n / max) * 100}%"></span></span>
              <span class="val num">{row.n.toLocaleString('en-AU')}</span>
              {#if on && g !== 'all'}<span class="ex serif">{row.examples.join(', ')}</span>{/if}
            </li>
          {/each}
        </ol>
        <p class="visually-hidden" aria-live="polite">{g === 'all' ? 'All groups' : LABEL[g]}</p>
      </Figure>
    {/snippet}
    {#snippet step(s)}<p>{@html s.text}</p>{/snippet}
  </Scrolly>
  <p class="prose sans note">{@html c.note}</p>
</section>

<style>
  .bars {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    gap: 0.6rem;
  }
  li {
    display: grid;
    grid-template-columns: 1fr 3.2rem;
    gap: 0.2rem 0.75rem;
    align-items: center;
    font-size: 0.82rem;
    color: var(--ink-2);
    opacity: 0.4;
    transition: opacity 300ms ease;
  }
  li.on {
    opacity: 1;
    color: var(--ink);
  }
  .lab {
    grid-column: 1 / -1;
  }
  .bar {
    display: block;
    height: 10px;
    background: var(--shakespeare);
    border-radius: 0 3px 3px 0;
  }
  .val {
    text-align: right;
    font-weight: 600;
  }
  .ex {
    grid-column: 1 / -1;
    font-family: var(--serif);
    font-style: italic;
    font-size: 0.95rem;
    color: var(--ink-2);
  }
  .note {
    font-size: 0.8rem;
    color: var(--ink-3);
    padding: 0 var(--gutter);
  }
</style>
