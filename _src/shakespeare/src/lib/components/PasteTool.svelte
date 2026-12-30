<script>
  // Section 10: how much Shakespeare do you speak? Runs entirely in the browser.
  // Nothing typed here is stored or sent anywhere. It only matches entries whose
  // claim a spelling can stand for (lexicon.json), so a modern "critic" or "cow"
  // never counts as Shakespeare's new sense or new part of speech.
  import SectionHead from './SectionHead.svelte';
  import StatusChip from './StatusChip.svelte';
  import { copy } from '$lib/copy';
  import core from '$data/core.json';
  import lexicon from '$data/lexicon.json';

  const c = copy.paste;
  const byId = Object.fromEntries(core.map((e) => [e.id, e]));
  const SAMPLE =
    'I was lonely and a little uncomfortable after the move, so I put my luggage down, watched my excitement dwindle, and laughed at the laughable state of my inbox. An invitation arrived: a dinner, with every manager in one room.';

  let text = $state('');
  const norm = (t) => t.toLowerCase().replace(/[’']/g, '');
  const tokens = $derived(text.split(/([^\p{L}'’-]+)/u));
  const hits = $derived.by(() => {
    const found = new Map();
    for (const t of tokens) {
      const id = lexicon.words[norm(t)];
      if (id) found.set(id, (found.get(id) ?? 0) + 1);
    }
    const plain = ' ' + text.toLowerCase().replace(/[’]/g, "'").replace(/[^a-z' ]+/g, ' ').replace(/\s+/g, ' ') + ' ';
    for (const [p, id] of Object.entries(lexicon.phrases)) if (plain.includes(' ' + p + ' ')) found.set(id, 1);
    return [...found.entries()].map(([id, n]) => ({ e: byId[id], n }));
  });
  const wordCount = $derived(text.split(/\s+/).filter((w) => /\p{L}/u.test(w)).length);
  const firsts = $derived(hits.filter((h) => h.e.status === 'first_in_shakespeare').length);
  const kindOf = (id) => (byId[id]?.status === 'first_in_shakespeare' ? 'k-first' : 'k-earlier');

  function earlier(e) {
    if (e.eebo) return `In print by ${e.eebo.year}: ${e.eebo.who}.${e.status === 'possible_antedating' ? ' Unconfirmed.' : ''}`;
    if (e.oed && !e.oed.shakespeare) return `The OED’s earliest evidence: ${e.oed.author ? e.oed.author.split(',')[0] + ', ' : ''}${e.oed.earliest}.`;
    if (e.oed) return `The OED’s earliest evidence is still Shakespeare (${e.oed.earliest}).`;
    return 'No earlier use found in EEBO-TCP.';
  }

  let canvas;
  function downloadCard() {
    const cv = canvas;
    const ctx = cv.getContext('2d');
    const css = getComputedStyle(document.documentElement);
    const v = (name, fb) => css.getPropertyValue(name).trim() || fb;
    cv.width = 1200;
    cv.height = 630;
    ctx.fillStyle = v('--page', '#faf8f4');
    ctx.fillRect(0, 0, 1200, 630);
    ctx.fillStyle = v('--ink', '#1d1b18');
    ctx.font = '600 58px "Newsreader Variable", Georgia, serif';
    ctx.fillText(`I speak ${hits.length} bit${hits.length === 1 ? '' : 's'} of “Shakespeare”`, 60, 130);
    ctx.font = '28px "IBM Plex Sans", sans-serif';
    ctx.fillStyle = v('--ink-2', '#4f4c46');
    ctx.fillText(`${firsts} still first recorded in him; ${hits.length - firsts} in use before, or disputed`, 60, 185);
    ctx.font = 'italic 40px "Newsreader Variable", Georgia, serif';
    hits.slice(0, 8).forEach((h, i) => {
      ctx.fillStyle = h.e.status === 'first_in_shakespeare' ? v('--shakespeare', '#2a78d6') : v('--antedated', '#eb6834');
      ctx.fillText(h.e.term, 60 + (i % 2) * 540, 280 + Math.floor(i / 2) * 64);
    });
    ctx.font = '22px "IBM Plex Sans", sans-serif';
    ctx.fillStyle = v('--ink-3', '#6b6862');
    ctx.fillText('Did Shakespeare Really Invent That?  andysansness.com/shakespeare', 60, 585);
    cv.toBlob((blob) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'my-shakespeare.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
  }
</script>

<section class="lazy-section section section-break" aria-labelledby="paste-h">
  <SectionHead id="paste-h" kicker={c.kicker} title={c.title} dek={c.intro} />
  <div class="tool">
    <label class="sans lab" for="paste">Your writing</label>
    <textarea id="paste" rows="6" bind:value={text} placeholder="Paste or type a paragraph…" spellcheck="false"></textarea>
    <p class="sans actions">
      <button type="button" onclick={() => (text = SAMPLE)}>Try an example</button>
      <button type="button" onclick={() => (text = '')} disabled={!text}>Clear</button>
    </p>

    {#if text.trim()}
      <div class="preview" aria-hidden="true">
        {#each tokens as t}{#if lexicon.words[norm(t)]}<span class={kindOf(lexicon.words[norm(t)])}>{t}</span>{:else}{t}{/if}{/each}
      </div>
    {/if}

    <p aria-live="polite" class="sans result">
      {#if text.trim()}
        {#if hits.length}
          <strong>{hits.length}</strong> of the words and phrases in your {wordCount} words are credited to Shakespeare.
          <strong>{firsts}</strong> {firsts === 1 ? 'is' : 'are'} still first recorded in him.
        {:else}
          Nothing from our list in these {wordCount} words. The checker knows {Object.keys(lexicon.words).length} word forms and {Object.keys(lexicon.phrases).length} phrases.
        {/if}
      {/if}
    </p>

    {#if hits.length}
      <ul class="hits">
        {#each hits as h (h.e.id)}
          <li>
            <span class="term">{h.e.term}</span>
            <StatusChip status={h.e.status} />
            <span class="sans where">{h.e.playTitle}{h.e.ref ? ` ${h.e.ref}` : ''}. {earlier(h.e)}</span>
          </li>
        {/each}
      </ul>
      <button type="button" class="sans dl" onclick={downloadCard}>Download a card (PNG)</button>
    {/if}
    <canvas bind:this={canvas} hidden></canvas>
    <p class="sans privacy">Your text is checked on this device. It isn’t stored or sent anywhere.</p>
  </div>
</section>

<style>
  .tool {
    max-width: var(--measure);
    margin: 0 auto;
  }
  .lab {
    display: block;
    font-size: 0.85rem;
    font-weight: 600;
    margin-bottom: 0.35rem;
  }
  textarea {
    width: 100%;
    font-family: var(--serif);
    font-size: 1.05rem;
    line-height: 1.5;
    padding: 0.75rem 0.85rem;
    background: var(--surface-2);
    color: var(--ink);
    border: 1px solid var(--axis);
    border-radius: 4px;
    resize: vertical;
  }
  button {
    font-family: var(--sans);
    font-size: 0.85rem;
    padding: 0.45rem 0.85rem;
    border: 1px solid var(--axis);
    background: var(--surface-2);
    color: var(--ink);
    border-radius: 4px;
    cursor: pointer;
  }
  button:disabled {
    opacity: 0.5;
    cursor: default;
  }
  .actions {
    display: flex;
    gap: 0.5rem;
  }
  .preview {
    font-size: 1.05rem;
    line-height: 1.75;
    padding: 0.75rem 0.9rem;
    border-left: 3px solid var(--rule);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .result {
    font-size: 0.9rem;
    color: var(--ink-2);
    min-height: 1.5em;
  }
  .hits {
    list-style: none;
    padding: 0;
    margin: 0 0 1rem;
    border-top: 1px solid var(--rule);
  }
  .hits li {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.2rem 0.6rem;
    padding: 0.55rem 0;
    border-bottom: 1px solid var(--rule);
  }
  .term {
    font-weight: 600;
    font-size: 1.05rem;
  }
  .where {
    flex-basis: 100%;
    font-size: 0.78rem;
    color: var(--ink-2);
  }
  .dl {
    border-color: var(--ink);
  }
  .privacy {
    font-size: 0.78rem;
    color: var(--ink-3);
    margin-top: 1.25rem;
  }
</style>
