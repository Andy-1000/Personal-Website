<script>
  // Section opener used by every section: kicker, serif headline, optional dek.
  let { id, kicker, title, dek = '', children } = $props();
</script>

<header class="section-head">
  <p class="kicker">{kicker}</p>
  <h2 {id}>{title}</h2>
  {#if dek}<p class="dek">{@html dek}</p>{/if}
  {@render children?.()}
</header>
