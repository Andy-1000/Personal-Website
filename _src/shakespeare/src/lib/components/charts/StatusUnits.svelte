<script>
  // The 400 entries we checked, one square each, grouped by what the evidence
  // says today. Shape and fill carry the status as well as colour: filled for an
  // answer, outlined for a possible one, dashed for a dispute, faint for unchecked.
  import Figure from '../Figure.svelte';
  import StatusChip from '../StatusChip.svelte';
  import core from '$data/core.json';

  let { focus = null } = $props();
  let width = $state(520);

  const GROUPS = [
    { key: 'first_in_shakespeare', label: 'Still first recorded in Shakespeare' },
    { key: 'possible_antedating', label: 'Possible earlier use we found (unconfirmed)' },
    { key: 'antedated', label: 'Earlier use found' },
    { key: 'disputed_dating', label: 'Disputed: how his plays are dated' },
    { key: 'disputed_sense', label: 'Disputed: an older word, a new sense' },
    { key: 'unresolved', label: 'Not yet settled' }
  ];
  const groups = GROUPS.map((g) => ({ ...g, n: core.filter((e) => e.status === g.key).length }));
  const S = 8;
  const GAP = 2.5;
  const cols = $derived(Math.max(20, Math.floor((width + GAP) / (S + GAP))));
</script>

<Figure
  bind:width
  title="What the record says now about {core.length} entries we checked"
  subtitle="One square per entry: a sample of Crystal's list, checked against the OED's public pages (October 2026) and searched for in 60,000 early books"
  source="OED Online factsheets, October 2026; EEBO-TCP, matches read by hand. Our sample over-represents famous words, so these shares describe the sample, not the whole list."
>
  <div class="groups" aria-hidden="true">
    {#each groups as g}
      {@const rows = Math.ceil(g.n / cols)}
      <div class="group" class:dim={focus && !focus.includes(g.key)}>
        <p class="sans glabel"><span class="num n">{g.n}</span> {g.label}</p>
        <svg width={cols * (S + GAP)} height={rows * (S + GAP)}>
          {#each Array(g.n) as _, i}
            {@const cx = (i % cols) * (S + GAP)}
            {@const cy = Math.floor(i / cols) * (S + GAP)}
            {#if g.key === 'first_in_shakespeare'}
              <rect x={cx} y={cy} width={S} height={S} rx="1" class="mark-shakespeare" />
            {:else if g.key === 'antedated'}
              <rect x={cx} y={cy} width={S} height={S} rx="1" class="mark-antedated" />
            {:else if g.key === 'possible_antedating'}
              <rect x={cx + 0.75} y={cy + 0.75} width={S - 1.5} height={S - 1.5} fill="none" stroke="var(--antedated)" stroke-width="1.5" />
            {:else if g.key === 'unresolved'}
              <rect x={cx} y={cy} width={S} height={S} rx="1" fill="var(--rule)" />
            {:else}
              <rect x={cx + 0.75} y={cy + 0.75} width={S - 1.5} height={S - 1.5} class="mark-disputed" stroke-width="1.5" />
            {/if}
          {/each}
        </svg>
      </div>
    {/each}
  </div>
  <ul class="visually-hidden">
    {#each groups as g}<li>{g.label}: {g.n}</li>{/each}
  </ul>
</Figure>

<style>
  .groups {
    display: grid;
    gap: 0.55rem;
  }
  .group {
    transition: opacity 400ms ease;
  }
  .group.dim {
    opacity: 0.25;
  }
  .glabel {
    margin: 0 0 0.2rem;
    font-size: 0.78rem;
    color: var(--ink-2);
  }
  .n {
    font-weight: 600;
    color: var(--ink);
  }
  svg {
    display: block;
  }
</style>
