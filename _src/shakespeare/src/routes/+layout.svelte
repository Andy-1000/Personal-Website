<script>
  // Fonts are self-hosted. Metric-matched fallbacks (tokens.css) keep the page
  // from reflowing when they arrive, so they aren't preloaded ahead of the text.
  import '@fontsource-variable/newsreader';
  import '@fontsource-variable/newsreader/wght-italic.css';
  import '@fontsource/ibm-plex-sans/400.css';
  import '@fontsource/ibm-plex-sans/600.css';
  import '$lib/styles/tokens.css';
  import '$lib/styles/global.css';

  let { children } = $props();
</script>

{@render children()}
