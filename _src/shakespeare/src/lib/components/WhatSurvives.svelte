<script>
  // Section 9: what's left. Words in our sample whose claim is the word itself,
  // still first recorded in Shakespeare (OED today, nothing earlier found), and in
  // everyday use; plus the phrases with no earlier use found.
  import SectionHead from './SectionHead.svelte';
  import { copy } from '$lib/copy';
  import core from '$data/core.json';

  const c = copy.survives;
  const byZipf = (a, b) => (b.zipf ?? 0) - (a.zipf ?? 0);
  const still = (today) =>
    core.filter((e) => e.formClaim && e.status === 'first_in_shakespeare' && e.statusToday === today).sort(byZipf);
  const words = still('common');
  const rarer = still('uncommon');
  const phrases = core.filter((e) => e.kind === 'phrase' && e.status === 'first_in_shakespeare');
  let open = $state(null);
  const toggle = (id) => (open = open === id ? null : id);
</script>

{#snippet chips(list)}
  <ul class="chips">
    {#each list as e (e.id)}
      <li>
        <button class="chip" aria-expanded={open === e.id} onclick={() => toggle(e.id)}>{e.term}</button>
      </li>
    {/each}
  </ul>
  {#each list as e (e.id)}
    {#if open === e.id}
      <div class="pop" role="region" aria-label={e.term}>
        <p class="quote shakespeare">{e.line}</p>
        <p class="cite">
          {e.playTitle} {e.ref}.
          {e.oed ? `The OED’s earliest evidence: Shakespeare, ${e.oed.earliest}. No confirmed earlier use in EEBO-TCP.` : 'No earlier use found in EEBO-TCP; the OED’s entries for phrases weren’t checked.'}
        </p>
      </div>
    {/if}
  {/each}
{/snippet}

<section class="lazy-section section section-break" aria-labelledby="surv2-h">
  <SectionHead id="surv2-h" kicker={c.kicker} title={c.title} dek={c.intro} />
  <div class="wrap">
    <h3 class="sans sub"><span class="num">{words.length}</span> everyday words</h3>
    {@render chips(words)}
    <h3 class="sans sub"><span class="num">{rarer.length}</span> less common, still in use</h3>
    {@render chips(rarer)}
    <h3 class="sans sub"><span class="num">{phrases.length}</span> phrases with no earlier use found</h3>
    {@render chips(phrases)}
    <p class="sans note">Tap one to see the line. Our sample is 400 entries out of Crystal’s 2,531, so this is a taste, not the full list.</p>
  </div>
</section>

<style>
  .wrap {
    max-width: 44rem;
    margin: 0 auto;
  }
  .sub {
    font-size: 0.85rem;
    color: var(--ink-2);
    margin: 1.75rem 0 0.6rem;
  }
  .chips {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  .chip {
    font-family: var(--serif);
    font-size: 1.1rem;
    color: var(--ink);
    background: var(--shakespeare-soft);
    border: 0;
    box-shadow: inset 0 -2px 0 var(--shakespeare);
    padding: 0.3rem 0.7rem;
    border-radius: 3px;
    cursor: pointer;
  }
  .chip[aria-expanded='true'] {
    background: var(--shakespeare);
    color: #fff;
  }
  .pop {
    margin-top: 0.75rem;
    padding: 0.75rem 0.9rem;
    background: var(--surface-2);
    border-left: 3px solid var(--shakespeare);
    border-radius: 0 4px 4px 0;
  }
  .pop p {
    margin: 0;
  }
  .pop .cite {
    margin-top: 0.3rem;
  }
  .note {
    font-size: 0.78rem;
    color: var(--ink-3);
    margin-top: 1.5rem;
  }
</style>
