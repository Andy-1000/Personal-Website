<script>
  // Section 2: the famous number, then the chain of counts behind it.
  import Scrolly from './Scrolly.svelte';
  import SectionHead from './SectionHead.svelte';
  import Figure from './Figure.svelte';
  import { copy } from '$lib/copy';
  import counts from '$data/counts.json';

  const c = copy.famous;
  const byId = Object.fromEntries(counts.map((x) => [x.id, x]));
  const chain = ['oed2_raw', 'oed2_clean', 'crystal_estimate'].map((id) => byId[id]);
  const LABEL = {
    oed2_raw: 'OED2 words whose earliest quotation is Shakespeare’s',
    oed2_clean: 'minus malapropisms and nonsense words',
    crystal_estimate: 'Crystal’s estimate of genuine coinages'
  };
  const max = Math.max(...chain.map((x) => x.value));
  const steps = c.steps;
  let active = $state(0);
  const fmt = (n) => n.toLocaleString('en-AU');
</script>

<section class="section-break" aria-labelledby="famous-h">
  <SectionHead id="famous-h" kicker={c.kicker} title={c.title} />
  <Scrolly {steps} bind:active>
    {#snippet graphic(i)}
      {@const current = steps[i]?.show ?? 'crystal_estimate'}
      {@const traced = i > 0}
      <div class="famous">
        <p class="hero" aria-live="polite">
          <span class="big num">{current === 'crystal_estimate' ? '~' : ''}{fmt(byId[current].value)}</span>
          <span class="sans unit">{traced ? LABEL[current] : 'words Shakespeare is said to have invented'}</span>
        </p>
        <div class="chain" class:on={traced}>
          <Figure
            title="How the count was made"
            source="Crystal, <em>The Stories of English</em> (2004), as reported by Brewer, <em>Shakespeare Survey</em> 64 (2011), pp. 347–9."
          >
            <ol class="bars sans">
              {#each chain as row}
                <li class:current={row.id === current}>
                  <span class="lab">{LABEL[row.id]}</span>
                  <span class="track"><span class="bar" style:width="{(row.value / max) * 100}%"></span></span>
                  <span class="val num">{row.id === 'crystal_estimate' ? '~' : ''}{fmt(row.value)}</span>
                </li>
              {/each}
            </ol>
          </Figure>
        </div>
      </div>
    {/snippet}
    {#snippet step(s)}<p>{@html s.text}</p>{/snippet}
  </Scrolly>
</section>

<style>
  .famous {
    max-width: 34rem;
    margin: 0 auto;
  }
  .hero {
    display: flex;
    flex-direction: column;
    margin: 0 0 1.75rem;
  }
  .big {
    font-family: var(--serif);
    font-size: clamp(4.5rem, 18vw, 8.5rem);
    line-height: 0.95;
    font-weight: 600;
    letter-spacing: -0.03em;
    color: var(--shakespeare);
  }
  .unit {
    font-size: 0.95rem;
    color: var(--ink-2);
    margin-top: 0.4rem;
  }
  .chain {
    opacity: 0;
    transition: opacity 500ms ease;
  }
  .chain.on {
    opacity: 1;
  }
  .bars {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    gap: 0.75rem;
  }
  .bars li {
    display: grid;
    grid-template-columns: 1fr 3.5rem;
    gap: 0.2rem 0.75rem;
    align-items: center;
    font-size: 0.82rem;
    color: var(--ink-2);
    opacity: 0.5;
    transition: opacity 300ms ease;
  }
  .bars li.current {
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
</style>
