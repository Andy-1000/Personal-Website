<script>
  // Earlier uses, each as printed (original spelling), beside Shakespeare's line.
  // Every passage was read in context in the EEBO-TCP transcription; dates and
  // ESTC numbers come from the TCP catalogue record.
  import StatusChip from '../StatusChip.svelte';
  import examples from '$data/antedating.json';

  let { terms = [] } = $props();
  const items = $derived(terms.map((t) => examples.find((e) => e.term === t)).filter(Boolean));

  // Trim the context to whole words: about 80 characters before and 60 after,
  // less on a phone so two cards fit on screen with the step text.
  let width = $state(600);
  const compact = $derived(width < 520);
  const before = (s) => s.slice(compact ? -52 : -80).replace(/^\S*\s/, '');
  const after = (s) => s.slice(0, compact ? 38 : 60).replace(/\s\S*$/, '');
  const yearOf = (s) => Number(String(s ?? '').match(/\d{4}/)?.[0]) || null;
  const tight = (s) => /^\s*[,.;:!?)]/.test(s);

  // Shakespeare's line: if it runs over several sentences of prose, keep the
  // sentence with the word in it.
  function sentence(line, term) {
    const open = (t) => (/^[a-z]/.test(t) ? '…' + t : t); // starts mid-sentence
    const key = term.split(/[\s-]/)[0].toLowerCase().slice(0, 5);
    const parts = line.split(/(?<=[.!?])\s+/);
    if (parts.length < 2 || line.length < 60) return open(line);
    const i = parts.findIndex((p) => p.toLowerCase().includes(key));
    if (i < 0) return open(line);
    return (i > 0 ? '… ' : open('')) + (i > 0 ? parts[i] : open(parts[i])) + (i < parts.length - 1 ? ' …' : '');
  }
</script>

<div class="cards" class:compact bind:clientWidth={width}>
  {#each items as ex (ex.id)}
    {@const oedYear = yearOf(ex.oedEarliest)}
    <article class="card">
      <header class="top">
        <h3 class="term">{ex.term}</h3>
        <StatusChip status={ex.status} />
      </header>
      <p class="sans when"><strong class="num">{ex.year}</strong>, {ex.playStart - ex.year} years before <em>{ex.playTitle}</em></p>
      <blockquote class="quote earlier">…{before(ex.left)} <mark>{ex.match}</mark>{tight(ex.right) ? '' : ' '}{after(ex.right).trimStart()}…</blockquote>
      <p class="cite">
        {ex.who}, <em>{ex.work}</em>, {ex.imprint}. ESTC {ex.estc}. Original spelling.
        {#if oedYear && oedYear < ex.year}
          <span class="oed">The OED’s own record now goes back further: {ex.oedEarliest}.</span>
        {:else if ex.status === 'possible_antedating'}
          <span class="oed">The OED’s earliest evidence is still Shakespeare ({ex.oedEarliest}).</span>
        {/if}
      </p>
      {#if ex.line}
        <p class="shak">
          <span class="sans shak-label">Shakespeare, {ex.playTitle} {ex.ref}</span>
          <span class="quote shakespeare">{sentence(ex.line, ex.term)}</span>
        </p>
      {/if}
    </article>
  {/each}
</div>

<style>
  .cards {
    display: grid;
    gap: 0.9rem;
  }
  .card {
    background: var(--surface-2);
    border-left: 3px solid var(--antedated);
    padding: 0.8rem 0.95rem 0.85rem;
    border-radius: 0 4px 4px 0;
  }
  .top {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5rem;
    flex-wrap: wrap;
  }
  .term {
    margin: 0;
    font-size: 1.2rem;
  }
  .when {
    margin: 0.15rem 0 0.4rem;
    font-size: 0.8rem;
    color: var(--ink-2);
  }
  .quote {
    font-size: 0.98rem;
    line-height: 1.45;
  }
  .cite {
    margin: 0.35rem 0 0;
  }
  .oed {
    display: block;
    color: var(--ink-2);
    margin-top: 0.2rem;
  }
  .shak {
    margin: 0.55rem 0 0;
  }
  .shak-label {
    display: block;
    margin-bottom: 0.1rem;
    font-size: 0.7rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--ink-3);
  }
  .shakespeare {
    font-size: 0.9rem;
    color: var(--ink-2);
  }
  .compact .card {
    padding: 0.6rem 0.75rem 0.65rem;
  }
  .compact .quote {
    font-size: 0.92rem;
  }
  .compact .oed {
    display: inline;
  }
  .compact .shak-label {
    display: inline;
    margin-right: 0.3rem;
  }
  .compact .shakespeare {
    font-size: 0.85rem;
  }
</style>
