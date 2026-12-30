<script>
  import { copy } from '$lib/copy';
  import Hook from '$lib/components/Hook.svelte';
  import FamousList from '$lib/components/FamousList.svelte';
  import WhereFrom from '$lib/components/WhereFrom.svelte';
  import HowMade from '$lib/components/HowMade.svelte';
  import Survivors from '$lib/components/Survivors.svelte';
  import MeaningShift from '$lib/components/MeaningShift.svelte';
  import Antedating from '$lib/components/Antedating.svelte';
  import Comparison from '$lib/components/Comparison.svelte';
  import WhatSurvives from '$lib/components/WhatSurvives.svelte';
  import PasteTool from '$lib/components/PasteTool.svelte';
  import Explorer from '$lib/components/Explorer.svelte';
  import Methodology from '$lib/components/Methodology.svelte';
  import core from '$data/core.json';

  // A strip of words under the headline, coloured by what the record says now:
  // a preview of the key the story uses.
  const KIND = { first_in_shakespeare: 'k-first', antedated: 'k-earlier', possible_antedating: 'k-earlier' };
  const teaser = copy.teaser.split('|').map((t) => {
    const e = core.find((x) => x.term === t.trim());
    return { term: t.trim().replace('eye-ball', 'eyeball'), cls: KIND[e?.status] ?? 'k-disputed' };
  });
</script>

<svelte:head>
  <title>{copy.title}</title>
  <meta name="description" content={copy.dek} />
  <meta property="og:title" content={copy.title} />
  <meta property="og:description" content={copy.dek} />
  <meta property="og:type" content="article" />
  <meta name="twitter:card" content="summary" />
</svelte:head>

<a class="home sans" href="/" aria-label="Andy Sansness, home"><span class="full">Andy Sansness</span><span class="short">AS</span></a>
<a class="skip sans" href="#paste-h">Skip to the checker</a>

<header class="intro">
  <p class="kicker">A data story</p>
  <h1>{copy.title}</h1>
  <p class="dek">{copy.dek}</p>
  <p class="teaser" aria-hidden="true">
    {#each teaser as w}<span class={w.cls}>{w.term}</span>{' '}{/each}
  </p>
  <p class="sans byline">By {copy.byline} · {copy.dateline}</p>
  <p class="sans cue" aria-hidden="true">Scroll ↓</p>
</header>

<main>
  <Hook />
  <FamousList />
  <WhereFrom />
  <HowMade />
  <Survivors />
  <MeaningShift />
  <Antedating />
  <Comparison />
  <WhatSurvives />
  <PasteTool />
  <Explorer />
  <Methodology />
</main>

<footer class="sans foot">
  <p><a href="https://andysansness.com/">andysansness.com</a></p>
</footer>

<style>
  .home {
    position: absolute;
    top: 0.6rem;
    left: var(--gutter);
    display: inline-flex;
    align-items: center;
    padding: 9px 14px;
    border: 1px solid transparent;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.6;
    letter-spacing: 0.22em;
    text-transform: uppercase;
    white-space: nowrap;
    color: var(--ink-2);
    text-decoration: none;
    z-index: 2;
    transition: color 0.2s ease, border-color 0.2s ease, background 0.2s ease;
  }
  .home:hover {
    color: var(--ink);
    border-color: var(--rule);
    background: var(--surface-2);
  }
  .home .short {
    display: none;
  }
  @media (max-width: 640px) {
    .home .full {
      display: none;
    }
    .home .short {
      display: inline;
    }
  }
  .teaser {
    margin: 1.75rem 0 0;
    font-style: italic;
    font-size: clamp(1rem, 2.6vw, 1.2rem);
    line-height: 2.1;
    color: var(--ink-2);
  }
  .teaser span {
    margin-right: 0.45em;
    white-space: nowrap;
  }
  .skip {
    position: absolute;
    left: var(--gutter);
    top: -3rem;
    padding: 0.5rem 0.75rem;
    background: var(--ink);
    color: var(--page);
    z-index: 10;
    font-size: 0.85rem;
  }
  .skip:focus {
    top: 0.5rem;
  }
  .intro {
    max-width: 44rem;
    margin: 0 auto;
    min-height: 92svh;
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding: 4rem var(--gutter) 3rem;
  }
  h1 {
    font-size: clamp(2.6rem, 9vw, 5rem);
    line-height: 1.02;
    letter-spacing: -0.02em;
    margin: 0.4rem 0 1rem;
    text-wrap: balance;
  }
  .dek {
    font-size: clamp(1.2rem, 3.2vw, 1.5rem);
    color: var(--ink-2);
    margin: 0;
    text-wrap: pretty;
  }
  .byline {
    font-size: 0.85rem;
    color: var(--ink-3);
    margin-top: 1.5rem;
  }
  .cue {
    margin-top: 3rem;
    font-size: 0.8rem;
    color: var(--ink-3);
  }
  .foot {
    padding: 2rem var(--gutter) 3rem;
    text-align: center;
    font-size: 0.85rem;
    border-top: 1px solid var(--rule);
  }
</style>
