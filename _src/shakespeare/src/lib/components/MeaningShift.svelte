<script>
  // Section 6: same word, different meaning. Each card shows Shakespeare's line
  // and the sense it uses; turning it over shows the word's main sense today.
  // Both glosses are quoted from Wiktionary at a stored revision (CC BY-SA 4.0).
  import SectionHead from './SectionHead.svelte';
  import { copy } from '$lib/copy';
  import cards from '$data/shifts.json';

  const c = copy.shift;
  let flipped = $state({});
  const wikt = (card) => `https://en.wiktionary.org/w/index.php?title=${encodeURIComponent(card.page)}&oldid=${card.revid}`;
</script>

<section class="lazy-section section section-break" aria-labelledby="shift-h">
  <SectionHead id="shift-h" kicker={c.kicker} title={c.title} dek={c.intro} />
  <ul class="cards">
    {#each cards as card (card.id)}
      {@const now = !!flipped[card.id]}
      <li>
        <button class="card" class:now aria-pressed={now} onclick={() => (flipped[card.id] = !now)}>
          <span class="top">
            <span class="term">{card.term}</span>
            <span class="sans side">{now ? 'Now' : 'Then'}</span>
          </span>
          {#if !now}
            <span class="quote shakespeare line">{card.line}</span>
            <span class="cite">{card.playTitle} {card.ref}</span>
            <span class="sans meaning"><span class="k-first">{card.then}</span></span>
            <span class="sans reading">{card.reading}.</span>
          {:else}
            <span class="meaning-now">{card.now}</span>
          {/if}
          <span class="sans hint">{now ? 'Back to Shakespeare’s sense' : 'What it means now'} ↻</span>
        </button>
      </li>
    {/each}
  </ul>
  <p class="prose sans credit">
    Meanings quoted from Wiktionary (CC BY-SA 4.0), at the revisions linked here:
    {#each cards as card, i}<a href={wikt(card)}>{card.page}</a>{i < cards.length - 1 ? ', ' : '.'}{/each}
    Which sense each line uses is our reading. Lines from the Folger edition.
  </p>
</section>

<style>
  .cards {
    list-style: none;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
    gap: 0.9rem;
    max-width: 72rem;
    margin: 0 auto;
  }
  li {
    display: flex;
  }
  .card {
    flex: 1;
    text-align: left;
    font: inherit;
    color: inherit;
    background: var(--surface-2);
    border: 1px solid var(--rule);
    border-top: 3px solid var(--shakespeare);
    border-radius: 4px;
    padding: 0.9rem 1rem 0.8rem;
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    min-height: 15.5rem;
    cursor: pointer;
    transition: background-color 250ms ease, border-color 250ms ease;
  }
  .card:hover {
    border-color: var(--axis);
    border-top-color: var(--shakespeare);
  }
  .card.now {
    background: var(--page);
    border-top-color: var(--ink);
  }
  .top {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }
  .term {
    font-size: 1.45rem;
    font-weight: 600;
  }
  .side {
    font-size: 0.7rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--ink-3);
  }
  .line {
    font-size: 1.02rem;
  }
  .meaning {
    font-size: 0.88rem;
  }
  .reading {
    font-size: 0.78rem;
    color: var(--ink-2);
  }
  .meaning-now {
    font-size: 1.15rem;
    line-height: 1.45;
  }
  .hint {
    margin-top: auto;
    font-size: 0.72rem;
    color: var(--ink-3);
  }
  .credit {
    font-size: 0.75rem;
    color: var(--ink-3);
    margin-top: 1.5rem;
    padding: 0 var(--gutter);
  }
  .credit a {
    color: inherit;
  }
</style>
