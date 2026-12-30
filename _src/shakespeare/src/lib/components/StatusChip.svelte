<script module>
  export const LABELS = {
    first_in_shakespeare: 'First in Shakespeare',
    antedated: 'Earlier use found',
    possible_antedating: 'Possible earlier use (unconfirmed)',
    disputed_dating: 'Disputed: dating',
    disputed_sense: 'Disputed: sense',
    unresolved: 'Not yet settled'
  };
</script>

<script>
  // Attribution status as a shape + label, never colour alone.
  let { status, label = '' } = $props();

  const KIND = {
    first_in_shakespeare: 'shakespeare',
    antedated: 'antedated',
    possible_antedating: 'possible',
    disputed_dating: 'disputed',
    disputed_sense: 'disputed',
    unresolved: 'none'
  };
</script>

<span class="chip sans {KIND[status] ?? 'none'}">
  <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
    {#if KIND[status] === 'shakespeare'}
      <circle cx="5" cy="5" r="4" class="mark-shakespeare" />
    {:else if KIND[status] === 'antedated'}
      <rect x="1" y="1" width="8" height="8" class="mark-antedated" />
    {:else if KIND[status] === 'possible'}
      <rect x="1.5" y="1.5" width="7" height="7" fill="none" stroke="var(--antedated)" stroke-width="1.5" />
    {:else if KIND[status] === 'disputed'}
      <circle cx="5" cy="5" r="3.5" class="mark-disputed" stroke-width="1.5" />
    {:else}
      <line x1="2" y1="5" x2="8" y2="5" stroke="var(--ink-3)" stroke-width="1.5" />
    {/if}
  </svg>
  {label || (LABELS[status] ?? status)}
</span>

<style>
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.75rem;
    color: var(--ink-2);
    white-space: nowrap;
  }
</style>
