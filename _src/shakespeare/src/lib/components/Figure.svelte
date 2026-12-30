<script>
  // Chart frame: title and subtitle above, legend and source line below. The
  // title doubles as the figure's caption for assistive technology.
  let { title, subtitle = '', source = '', width = $bindable(0), children, legend } = $props();
</script>

<figure class="fig">
  <figcaption>
    <span class="fig-title">{title}</span>
    {#if subtitle}<span class="fig-sub">{@html subtitle}</span>{/if}
  </figcaption>
  <div class="fig-body" bind:clientWidth={width}>{@render children()}</div>
  {#if legend}<div class="fig-legend">{@render legend()}</div>{/if}
  {#if source}<p class="fig-source">Source: {@html source}</p>{/if}
</figure>
