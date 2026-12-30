<script>
  // Section 1, and its return in section 7. A paragraph of modern English whose
  // marked words are popularly "attributed" to Shakespeare. In `recolour` mode
  // each word flips to its real status as the paragraph comes into view, and a
  // ledger underneath says why.
  import { onMount } from 'svelte';
  import Scrolly from './Scrolly.svelte';
  import StatusChip from './StatusChip.svelte';
  import { copy, marked } from '$lib/copy';
  import core from '$data/core.json';
  import works from '$data/works.json';

  let { recolour = false } = $props();

  const byTerm = new Map();
  for (const e of core) if (!byTerm.has(e.term.toLowerCase())) byTerm.set(e.term.toLowerCase(), e);
  const workBy = Object.fromEntries(works.map((w) => [w.code, w]));

  const parts = marked(copy.hook.paragraph).map((p) => ({ ...p, entry: p.term ? byTerm.get(p.term) : null }));
  const marks = parts.filter((p) => p.term);
  const words = (s) => s.split(/\s+/).filter((w) => /[a-z]/i.test(w)).length;
  const totalWords = parts.reduce((n, p) => n + words(p.text), 0);
  const steps = copy.hook.steps;

  let active = $state(0);
  let revealed = $state(!recolour);
  let figure;

  // Recolour mode: when the paragraph is in view, every word flips at once and
  // CSS staggers them (a transition delay per word; none with reduced motion).
  onMount(() => {
    if (!recolour) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          revealed = true;
          io.disconnect();
        }
      },
      { threshold: 0.5 }
    );
    io.observe(figure);
    return () => io.disconnect();
  });

  function revealCount(i) {
    if (recolour) return marks.length;
    const r = steps[i]?.reveal ?? 0;
    return r === 'all' ? marks.length : Number(r);
  }

  function shown(active, revealed) {
    let k = -1;
    return parts.map((p) => {
      if (!p.term) return { ...p, lit: false };
      k += 1;
      return { ...p, lit: k < revealCount(active), flip: revealed, k };
    });
  }

  function litWords(list) {
    return list.filter((p) => p.lit).reduce((n, p) => n + words(p.text), 0);
  }

  const KIND = {
    first_in_shakespeare: 'first',
    antedated: 'earlier',
    possible_antedating: 'earlier',
    disputed_dating: 'unsure',
    disputed_sense: 'unsure',
    unresolved: 'none'
  };
  const cls = (p) => {
    if (!p.lit) return '';
    if (!recolour || !p.flip) return 'lit first';
    return `lit ${KIND[p.entry?.status] ?? 'none'}`;
  };

  // One line per word: what the record says, in plain terms.
  const who = (o) => (o?.author ? o.author.split(',')[0] : 'another writer');
  function reason(e) {
    if (!e) return 'Not in our sample.';
    const o = e.oed;
    const w = workBy[e.play];
    switch (e.status) {
      case 'first_in_shakespeare':
        return `The OED’s earliest evidence is still Shakespeare, in ${e.playTitle}.`;
      case 'antedated':
        if (e.eebo) return `In print by ${e.eebo.year}: ${e.eebo.who}. ${e.playTitle} was written ${w?.dates}.`;
        return `The OED’s earliest evidence is now ${who(o)}, ${o.earliest}.`;
      case 'possible_antedating':
        return `We found it in ${e.eebo.year} (${e.eebo.who}); the OED still says Shakespeare. Unconfirmed.`;
      case 'disputed_dating':
        return `The OED has ${who(o)}, ${o.earliest}. ${e.playTitle} was written ${w?.dates}, but the OED dates it by the edition it quotes.`;
      case 'disputed_sense':
        return `The OED has ${who(o)}, ${o.earliest}, perhaps in another sense: the claim for Shakespeare is a new sense.`;
      default:
        return e.kind === 'phrase'
          ? 'Not settled: our search found no earlier use, but it misses some old spellings, and the OED’s entries for phrases aren’t public.'
          : 'Not settled: no matching OED entry.';
    }
  }
  const firstCount = marks.filter((m) => m.entry?.status === 'first_in_shakespeare').length;
</script>

{#snippet paragraph(active, revealed)}
  {@const list = shown(active, revealed)}
  <figure class="hook" bind:this={figure}>
    <p class="para">
      {#each list as p}
        {#if p.term}<span class={cls(p)} style:--d="{recolour ? 200 + p.k * 130 : 0}ms">{p.text}</span>{:else}{p.text}{/if}
      {/each}
    </p>
    <figcaption class="sans tally">
      <span aria-live="polite">
        {#if recolour}
          Of {marks.length} attributed words and phrases here, <strong>{firstCount}</strong> are still first recorded in Shakespeare.
        {:else}
          <strong class="num">{litWords(list)}</strong> of {totalWords} words lit
        {/if}
      </span>
    </figcaption>
  </figure>
{/snippet}

{#if recolour}
  <div class="recolour">
    {@render paragraph(0, revealed)}
    <div class="legend sans" aria-hidden="true">
      <StatusChip status="first_in_shakespeare" />
      <StatusChip status="antedated" />
      <StatusChip status="disputed_dating" label="Disputed" />
      <StatusChip status="unresolved" label="Not yet settled" />
    </div>
    <ol class="ledger sans">
      {#each marks as m}
        <li>
          <span class="w">{m.text}</span>
          <StatusChip status={m.entry?.status ?? 'unresolved'} />
          <span class="why">{reason(m.entry)}</span>
        </li>
      {/each}
    </ol>
  </div>
{:else}
  <section aria-labelledby="hook-h">
    <h2 id="hook-h" class="visually-hidden">{copy.hook.kicker}</h2>
    <Scrolly {steps} bind:active>
      {#snippet graphic(i)}{@render paragraph(i, true)}{/snippet}
      {#snippet step(s)}<p>{@html s.text}</p>{/snippet}
    </Scrolly>
  </section>
{/if}

<style>
  .hook {
    margin: 0 auto;
    max-width: 36rem;
  }
  .para {
    font-size: clamp(1.3rem, 3.8vw, 1.8rem);
    line-height: 1.65;
    margin: 0;
  }
  .para span {
    border-radius: 2px;
    padding: 0 0.08em;
    margin: 0 -0.08em; /* the highlight bleeds a little without moving the text */
    -webkit-box-decoration-break: clone;
    box-decoration-break: clone;
    text-decoration-line: underline;
    text-decoration-style: dashed;
    text-decoration-color: transparent;
    text-decoration-thickness: 1.5px;
    text-underline-offset: 0.28em;
    transition:
      background-color 400ms ease var(--d, 0ms),
      box-shadow 400ms ease var(--d, 0ms),
      text-decoration-color 400ms ease var(--d, 0ms);
  }
  .lit.first {
    background: var(--shakespeare-soft);
    box-shadow: inset 0 -2px 0 var(--shakespeare);
  }
  .lit.earlier {
    background: var(--antedated-soft);
    box-shadow: inset 0 -2px 0 var(--antedated);
  }
  .lit.unsure,
  .lit.none {
    background: transparent;
    box-shadow: inset 0 -2px 0 transparent;
    text-decoration-color: var(--disputed);
  }
  .lit.none {
    text-decoration-style: dotted;
  }
  .tally {
    font-size: 0.9rem;
    color: var(--ink-2);
    margin-top: 1rem;
  }
  .recolour {
    max-width: 36rem;
    margin: 0 auto;
    padding: 0 var(--gutter);
  }
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem 1rem;
    margin: 0.75rem 0 1.5rem;
  }
  .ledger {
    list-style: none;
    padding: 0;
    margin: 0;
    border-top: 1px solid var(--rule);
    font-size: 0.82rem;
  }
  .ledger li {
    display: grid;
    grid-template-columns: minmax(7.5rem, auto) 1fr;
    gap: 0.15rem 0.75rem;
    padding: 0.55rem 0;
    border-bottom: 1px solid var(--rule);
    align-items: baseline;
  }
  .w {
    font-family: var(--serif);
    font-weight: 600;
    font-size: 1rem;
  }
  .why {
    grid-column: 1 / -1;
    color: var(--ink-2);
  }
  @media (min-width: 560px) {
    .ledger li {
      grid-template-columns: 9rem 11rem 1fr;
    }
    .why {
      grid-column: auto;
    }
  }
</style>
