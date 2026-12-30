<script>
  // Section 11: every entry in the sample. Native inputs and a real table, so it
  // works by keyboard and with a screen reader.
  import SectionHead from './SectionHead.svelte';
  import StatusChip, { LABELS } from './StatusChip.svelte';
  import { copy } from '$lib/copy';
  import core from '$data/core.json';

  const c = copy.explore;
  const plays = [...new Map(core.filter((e) => e.play).map((e) => [e.play, e.playTitle])).entries()].sort((a, b) =>
    a[1].localeCompare(b[1])
  );
  const STATUS = Object.keys(LABELS);
  const TODAY = { common: 'Common', uncommon: 'Uncommon', archaic: 'Rare', extinct: 'Gone', unrated: 'Not rated', '': '—' };

  let q = $state('');
  let play = $state('');
  let status = $state('');
  let today = $state('');
  let kind = $state('');
  let limit = $state(40);

  const rows = $derived(
    core.filter(
      (e) =>
        (!q || e.term.toLowerCase().includes(q.trim().toLowerCase())) &&
        (!play || e.play === play) &&
        (!status || e.status === status) &&
        (!today || e.statusToday === today) &&
        (!kind || e.kind === kind)
    )
  );

  function evidence(e) {
    const bits = [];
    if (e.oed) bits.push(`OED: ${e.oed.earliest}${e.oed.author ? `, ${e.oed.author.split(',')[0]}` : ''}`);
    if (e.eebo) bits.push(`EEBO-TCP: ${e.eebo.year}, ${e.eebo.who}`);
    return bits.join('. ') || '—';
  }
</script>

<section class="lazy-section section section-break" aria-labelledby="exp-h">
  <SectionHead id="exp-h" kicker={c.kicker} title={c.title} dek={c.intro} />
  <div class="wrap">
    <form class="filters sans" role="search" onsubmit={(e) => e.preventDefault()}>
      <label class="grow">Search <input type="search" bind:value={q} placeholder="e.g. swagger" /></label>
      <label>Play or poem
        <select bind:value={play}>
          <option value="">All</option>
          {#each plays as [code, t]}<option value={code}>{t}</option>{/each}
        </select>
      </label>
      <label>What the evidence says
        <select bind:value={status}>
          <option value="">All</option>
          {#each STATUS as s}<option value={s}>{LABELS[s]}</option>{/each}
        </select>
      </label>
      <label>Today
        <select bind:value={today}>
          <option value="">All</option>
          {#each ['common', 'uncommon', 'archaic', 'extinct', 'unrated'] as s}<option value={s}>{TODAY[s]}</option>{/each}
        </select>
      </label>
      <label>Kind
        <select bind:value={kind}>
          <option value="">Both</option>
          <option value="word">Words</option>
          <option value="phrase">Phrases</option>
        </select>
      </label>
    </form>
    <p class="sans n" aria-live="polite">Showing {Math.min(limit, rows.length)} of {rows.length} matching entries ({core.length} in all)</p>
    <div class="scroll" tabindex="0" role="region" aria-label="Entries table">
      <table class="sans">
        <thead>
          <tr>
            <th scope="col">Word or phrase</th>
            <th scope="col">Where</th>
            <th scope="col">What the evidence says</th>
            <th scope="col">Earliest evidence</th>
            <th scope="col">Today</th>
          </tr>
        </thead>
        <tbody>
          {#each rows.slice(0, limit) as e (e.id)}
            <tr>
              <th scope="row" class="w">{e.term}</th>
              <td>{e.playTitle}{e.ref ? ` ${e.ref}` : ''}</td>
              <td><StatusChip status={e.status} /></td>
              <td class="ev">{evidence(e)}</td>
              <td>{TODAY[e.statusToday] ?? e.statusToday}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    {#if rows.length > limit}
      <button class="sans more" onclick={() => (limit += 40)}>Show 40 more</button>
    {/if}
  </div>
</section>

<style>
  .wrap {
    max-width: 72rem;
    margin: 0 auto;
  }
  .filters {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem 1rem;
    font-size: 0.8rem;
    color: var(--ink-2);
    margin-bottom: 0.75rem;
  }
  .filters label {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }
  .grow {
    flex: 1 1 12rem;
  }
  input,
  select {
    font-size: 0.9rem;
    padding: 0.4rem 0.55rem;
    background: var(--surface-2);
    color: var(--ink);
    border: 1px solid var(--axis);
    border-radius: 4px;
    min-height: 2.4rem;
  }
  .n {
    font-size: 0.8rem;
    color: var(--ink-3);
  }
  .scroll {
    overflow-x: auto;
  }
  table {
    border-collapse: collapse;
    width: 100%;
    min-width: 44rem;
    font-size: 0.82rem;
  }
  th,
  td {
    text-align: left;
    padding: 0.5rem 0.6rem 0.5rem 0;
    border-bottom: 1px solid var(--rule);
    vertical-align: top;
  }
  thead th {
    font-weight: 600;
    color: var(--ink-2);
    border-bottom-color: var(--axis);
  }
  .w {
    font-family: var(--serif);
    font-size: 1rem;
    font-weight: 600;
  }
  .ev {
    color: var(--ink-2);
    max-width: 18rem;
  }
  .more {
    margin-top: 1rem;
    font-size: 0.85rem;
    padding: 0.45rem 0.85rem;
    border: 1px solid var(--axis);
    background: var(--surface-2);
    color: var(--ink);
    border-radius: 4px;
    cursor: pointer;
  }
</style>
