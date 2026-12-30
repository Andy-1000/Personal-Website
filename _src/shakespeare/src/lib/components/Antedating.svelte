<script>
  // Section 7: the plot twist. The count falling (only where someone counted),
  // what our own check of 400 entries finds, the dating rule behind many
  // disputes, how much earlier the earlier uses are, then the passages
  // themselves. Last, the opening paragraph comes back recoloured.
  import { fade } from 'svelte/transition';
  import Scrolly from './Scrolly.svelte';
  import SectionHead from './SectionHead.svelte';
  import Hook from './Hook.svelte';
  import FallingCount from './charts/FallingCount.svelte';
  import StatusUnits from './charts/StatusUnits.svelte';
  import DatingTimeline from './charts/DatingTimeline.svelte';
  import GapDumbbell from './charts/GapDumbbell.svelte';
  import Passages from './charts/Passages.svelte';
  import { copy, fill } from '$lib/copy';
  import { reducedMotion } from '$lib/stores/motion';
  import examples from '$data/antedating.json';
  import core from '$data/core.json';

  const c = copy.antedating;
  const count = (...st) => core.filter((e) => st.includes(e.status)).length;
  const vars = {
    n_first: count('first_in_shakespeare'),
    n_earlier: count('antedated', 'possible_antedating')
  };
  const steps = c.steps.map((s) => ({ ...s, text: fill(s.text, vars) }));
  let active = $state(0);
  const split = (s) => (s ? s.split('|').map((t) => t.trim()) : []);
  const dur = $derived($reducedMotion ? 0 : 300);
  const GAP_HIGHLIGHTS = ['laughing stock', 'truth will out', 'eaten out of house and home', 'unbosom'];
</script>

<section class="section-break" aria-labelledby="ant-h">
  <SectionHead id="ant-h" kicker={c.kicker} title={c.title} dek={c.dek} />
  <Scrolly {steps} bind:active>
    {#snippet graphic(i)}
      {@const s = steps[i] ?? steps[0]}
      {@const kind = s.show.startsWith('count') ? 'count' : s.show}
      {#key kind === 'passages' ? s.terms : kind}
        <div class="g" in:fade={{ duration: dur }}>
          {#if kind === 'count'}
            <FallingCount level={Number(s.show.slice(5)) || 1} />
          {:else if kind === 'sample'}
            <StatusUnits />
          {:else if kind === 'dating'}
            <DatingTimeline />
          {:else if kind === 'gaps'}
            <GapDumbbell highlight={GAP_HIGHLIGHTS} />
          {:else if kind === 'passages'}
            <Passages terms={split(s.terms)} />
          {/if}
        </div>
      {/key}
    {/snippet}
    {#snippet step(s)}<p>{@html s.text}</p>{/snippet}
  </Scrolly>

  <div class="back prose">
    <h3 class="sans back-head">{c.backHead}</h3>
    <p>{@html c.back}</p>
  </div>
  <Hook recolour />

  <details class="summary">
    <summary>Every earlier use we read and accepted ({examples.length})</summary>
    <ul>
      {#each examples as ex}
        <li>
          <strong>{ex.term}</strong>: {ex.who}, <em>{ex.work}</em>, {ex.imprint} (ESTC {ex.estc}), before
          {ex.playTitle} ({ex.playStart}).
          {ex.status === 'possible_antedating' ? 'Earlier than the OED’s own evidence; unconfirmed.' : ''}
        </li>
      {/each}
    </ul>
  </details>
</section>

<style>
  .g {
    width: 100%;
  }
  .back {
    padding: 4rem var(--gutter) 1.5rem;
  }
  .back-head {
    font-size: 0.8rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--ink-3);
    font-weight: 600;
    margin: 0 0 0.5rem;
  }
  details.summary {
    padding: 0 var(--gutter);
    margin-top: 2rem;
  }
  details.summary li {
    margin: 0.3rem 0;
  }
</style>
