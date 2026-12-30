<script>
  // Section 8: two measures side by side. Left, the dictionary's view (published
  // OED counts). Right, the corpus view: one rule for five writers, with
  // uncertainty. Two charts, two scales; never one axis for both.
  import { scaleLinear } from 'd3-scale';
  import SectionHead from './SectionHead.svelte';
  import Figure from './Figure.svelte';
  import { copy } from '$lib/copy';
  import comparison from '$data/comparison.json';

  const c = copy.compare;
  let measure = $state('taken_up');
  let w1 = $state(400);
  let w2 = $state(400);

  const oedWords = comparison.oed.filter((r) => r.measure === 'first citations (words)').sort((a, b) => b.value - a.value);
  const corpus = $derived(
    comparison.corpus.filter((r) => r.measure === measure).sort((a, b) => b.adjusted_per_20k - a.adjusted_per_20k)
  );
  const fmt = (n) => n.toLocaleString('en-AU');
  const NAME = {
    Nashe: 'Thomas Nashe',
    Spenser: 'Edmund Spenser',
    Jonson: 'Ben Jonson',
    Marlowe: 'Christopher Marlowe',
    Shakespeare: 'Shakespeare',
    'Shakespeare (composition dates)': 'Shakespeare, by date written'
  };
  const L1 = 118;
  // On narrow screens the writer's name sits above its line, so the scale gets the full width.
  const stacked = $derived(w2 < 480);
  const L2 = $derived(stacked ? 4 : 192);
  const RH = $derived(stacked ? 44 : 32);
  const x1 = $derived(scaleLinear().domain([0, 2100]).range([0, Math.max(60, w1 - L1 - 52)]));
  const top = $derived(measure === 'taken_up' ? 45 : 12);
  const ticks2 = $derived(measure === 'taken_up' ? [0, 10, 20, 30, 40] : [0, 3, 6, 9, 12]);
  const x2 = $derived(scaleLinear().domain([0, top]).range([0, Math.max(60, w2 - L2 - 16)]));
</script>

<section class="lazy-section section section-break" aria-labelledby="cmp-h">
  <SectionHead id="cmp-h" kicker={c.kicker} title={c.title} dek={c.intro} />
  <div class="two">
    <Figure
      bind:width={w1}
      title="The dictionary’s view"
      subtitle="Words whose earliest OED quotation is from each writer (second edition)"
      source="Crystal (2004) for Shakespeare; Brewer, <em>Shakespeare Survey</em> 64 (2011), p. 348, for the others, which are approximate."
    >
      <svg width={w1} height={oedWords.length * 28 + 4} role="img"
        aria-label="OED first citations: {oedWords.map((r) => `${r.author} ${r.approx ? 'about ' : ''}${fmt(r.value)}`).join(', ')}">
        {#each oedWords as r, i}
          {@const shak = r.author === 'Shakespeare'}
          <text class="chart-label" class:strong={shak} x={L1 - 8} y={i * 28 + 15} text-anchor="end">{r.author}</text>
          <rect x={L1} y={i * 28 + 5} width={x1(r.value)} height="13" rx="2" fill={shak ? 'var(--shakespeare)' : 'var(--ink-3)'} />
          <text class="chart-label num" x={L1 + x1(r.value) + 5} y={i * 28 + 15}>{r.approx ? 'c. ' : ''}{fmt(r.value)}</text>
        {/each}
      </svg>
    </Figure>

    <Figure
      bind:width={w2}
      title="Our view: the same rule for everyone"
      subtitle="New words per 20,000 words of each writer’s own printed text, adjusted for misprints and foreign words, with a 95% range"
      source="EEBO-TCP, texts to 1640 for first uses and to 1700 for later uses; each writer’s books chosen by hand. Shakespeare’s plays dated by when they were written are an upper bound: everyone else is dated by print."
    >
      <div class="toggle sans" role="radiogroup" aria-label="Which new words count">
        <label class:on={measure === 'taken_up'}><input type="radio" bind:group={measure} value="taken_up" /> Taken up by other writers</label>
        <label class:on={measure === 'still_english'}><input type="radio" bind:group={measure} value="still_english" /> Still English today</label>
      </div>
      <svg width={w2} height={corpus.length * RH + 26} role="img"
        aria-label="Adjusted rates: {corpus.map((r) => `${NAME[r.writer]} ${r.adjusted_per_20k} (range ${r.adjusted_lo} to ${r.adjusted_hi})`).join('; ')}">
        {#each ticks2 as t}
          <line x1={L2 + x2(t)} x2={L2 + x2(t)} y1="0" y2={corpus.length * RH} stroke="var(--grid)" />
          <text class="chart-label num" x={L2 + x2(t)} y={corpus.length * RH + 16} text-anchor="middle">{t}</text>
        {/each}
        {#each corpus as r, i (r.writer)}
          {@const cy = i * RH + (stacked ? 30 : 15)}
          {@const shak = r.writer.startsWith('Shakespeare')}
          {@const comp = r.writer.includes('composition')}
          {#if stacked}
            <text class="chart-label" class:strong={shak} x={L2} y={cy - 11}>{NAME[r.writer]}</text>
          {:else}
            <text class="chart-label" class:strong={shak} x={L2 - 10} y={cy + 4} text-anchor="end">{NAME[r.writer]}</text>
          {/if}
          <line x1={L2 + x2(r.adjusted_lo)} x2={L2 + x2(r.adjusted_hi)} y1={cy} y2={cy} stroke={shak ? 'var(--shakespeare)' : 'var(--ink-3)'} stroke-width="2" stroke-linecap="round" opacity="0.55" />
          {#if comp}
            <circle cx={L2 + x2(r.adjusted_per_20k)} {cy} r="5.5" fill="var(--page)" stroke="var(--shakespeare)" stroke-width="2" />
          {:else}
            <circle cx={L2 + x2(r.adjusted_per_20k)} {cy} r="5.5" fill={shak ? 'var(--shakespeare)' : 'var(--ink-2)'} />
          {/if}
        {/each}
      </svg>
    </Figure>
  </div>
  <div class="prose after">
    {#each c.paras as p}<p>{@html p}</p>{/each}
  </div>
  <details class="summary">
    <summary>The numbers</summary>
    <table class="sans">
      <thead><tr><th scope="col">Writer</th><th scope="col">Taken up</th><th scope="col">Still English</th></tr></thead>
      <tbody>
        {#each Object.keys(NAME) as w}
          {@const a = comparison.corpus.find((r) => r.writer === w && r.measure === 'taken_up')}
          {@const b = comparison.corpus.find((r) => r.writer === w && r.measure === 'still_english')}
          <tr>
            <th scope="row">{NAME[w]}</th>
            <td>{a?.adjusted_per_20k} ({a?.adjusted_lo}–{a?.adjusted_hi})</td>
            <td>{b?.adjusted_per_20k} ({b?.adjusted_lo}–{b?.adjusted_hi})</td>
          </tr>
        {/each}
      </tbody>
    </table>
    <p>Per 20,000 words, adjusted, with 95% ranges. Samples of 40 new words per writer were sorted by hand (9 for Marlowe’s “still English”, all there were).</p>
  </details>
</section>

<style>
  .two {
    display: grid;
    grid-template-columns: 1fr;
    gap: 2.5rem;
    max-width: 72rem;
    margin: 0 auto;
  }
  @media (min-width: 900px) {
    .two {
      grid-template-columns: 1fr 1.25fr;
      gap: 3rem;
    }
  }
  .toggle {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    font-size: 0.8rem;
    margin: 0 0 0.75rem;
  }
  .toggle label {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.3rem 0.65rem;
    border: 1px solid var(--axis);
    border-radius: 999px;
    cursor: pointer;
    color: var(--ink-2);
  }
  .toggle label.on {
    border-color: var(--ink);
    color: var(--ink);
    background: var(--surface-2);
  }
  .toggle input {
    accent-color: var(--ink);
    margin: 0;
  }
  svg {
    display: block;
    overflow: visible;
  }
  .strong {
    font-weight: 600;
    fill: var(--ink);
  }
  .after {
    margin-top: 2.5rem;
  }
  table {
    border-collapse: collapse;
    margin: 0.5rem 0;
    font-size: 0.8rem;
  }
  th,
  td {
    text-align: left;
    padding: 0.3rem 0.75rem 0.3rem 0;
    border-bottom: 1px solid var(--rule);
  }
</style>
