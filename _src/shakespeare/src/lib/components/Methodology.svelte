<script>
  import SectionHead from './SectionHead.svelte';
  import { copy } from '$lib/copy';
  import core from '$data/core.json';

  const c = copy.method;
  const possible = core.filter((e) => e.status === 'possible_antedating').length;
  const phrases = core.filter((e) => e.kind === 'phrase');
  const openPhrases = phrases.filter((e) => e.status === 'unresolved').length;
  const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
</script>

<section class="lazy-section section method" aria-labelledby="method-h">
  <SectionHead id="method-h" kicker={c.kicker} title={c.title} />
  <div class="prose">
    {#each c.paras as p}<p>{@html p}</p>{/each}
    <h3 class="sans">Sources</h3>
    <ul class="sans sources">
      <li>David Crystal, “<a href="https://www.cambridge.org/core/services/aop-file-manager/file/5bd85f54a207ec54085fe864/65-Complete-FRU-lists.pdf">Entries in the OED where Shakespeare is the first recorded user</a>” (Cambridge University Press, 2018; OED as of July 2017), and <em>Shakespeare’s Words</em> for play dates.</li>
      <li><a href="https://www.oed.com/">Oxford English Dictionary</a> Online, public factsheets for 400 entries, read October 2026.</li>
      <li>Charlotte Brewer, “Shakespeare, Word-Coining and the OED”, <em>Shakespeare Survey</em> 64 (2011), pp. 345–57, and <em>Examining the OED</em> (2019 figures).</li>
      <li>Early English Books Online, <a href="https://textcreationpartnership.org/">Text Creation Partnership</a> (EEBO-TCP), Phases I and II: 60,326 texts. Public domain.</li>
      <li>Folger Shakespeare Library, <a href="https://www.folgerdigitaltexts.org/">Folger Digital Texts</a> (2016 release, CC BY-NC 3.0). Line references are act.scene.line in this edition.</li>
      <li><a href="https://books.google.com/ngrams">Google Books Ngram Viewer</a> (English, 2024 dataset); Robyn Speer, <a href="https://github.com/rspeer/wordfreq">wordfreq</a>; <a href="https://en.wiktionary.org/">Wiktionary</a> (CC BY-SA 4.0).</li>
    </ul>
    <h3 class="sans">What’s still open</h3>
    <ul class="sans sources">
      <li>The OED’s full entries (beyond the public factsheets) haven’t been checked, so claims about senses, and the {WORDS[possible] ?? possible} possible earlier uses we found, are marked as unconfirmed.</li>
      <li>Phrases need the full entries too: {openPhrases} of our {phrases.length} phrases are marked “not yet settled”.</li>
      <li>Some plays were written with other playwrights. Where a word comes from a collaborative play, we haven’t checked which writer wrote that scene.</li>
    </ul>
    <p class="sans small">No tracking, no cookies. The checker runs in your browser and sends nothing anywhere.</p>
  </div>
</section>

<style>
  .method {
    background: var(--surface-2);
    margin-top: 4rem;
  }
  .method :global(.section-head) {
    padding-top: 1rem;
  }
  .prose :global(p) {
    font-size: 1rem;
  }
  h3 {
    font-size: 0.95rem;
    margin: 2rem 0 0.5rem;
  }
  .sources {
    font-size: 0.85rem;
    color: var(--ink-2);
    padding-left: 1.1rem;
  }
  .sources li {
    margin: 0.4rem 0;
  }
  .sources a {
    color: inherit;
  }
  .small {
    font-size: 0.8rem;
    color: var(--ink-3);
    margin-top: 2rem;
  }
</style>
