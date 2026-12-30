<script>
  // Sticky graphic with scrolling text steps.
  //
  // Desktop: steps in a column beside the graphic, triggered at mid-screen.
  //
  // Mobile: nothing scrolls over the chart. The screen is split: the chart at
  // the top (scaled down if it would not fit), and a fixed caption strip at the
  // bottom whose text changes in place as you scroll, with a dot per step. The
  // steps themselves become invisible spacers that set the pace of the scroll;
  // their text stays in the page for screen readers, and the caption strip is
  // hidden from them so nothing is read twice.
  import { onMount } from 'svelte';

  let { steps = [], active = $bindable(0), graphic, step } = $props();
  let root;
  let box;
  let fit;
  let scale = $state(1);

  onMount(() => {
    let scroller;
    let scrollama;
    let cancelled = false;
    let timer;
    const wide = window.matchMedia('(min-width: 900px)');
    const offset = () => (wide.matches ? 0.55 : 0.6);
    // Desktop triggers on the text itself; mobile on the spacer around it.
    const targets = () => root.querySelectorAll(wide.matches ? '.step-inner' : '.step');
    const setup = () => {
      scroller?.destroy();
      scroller = scrollama();
      scroller.setup({ step: targets(), offset: offset() }).onStepEnter(({ index }) => (active = index));
      sync();
      measure();
    };
    // Scrollama reports steps as they cross the line. A jump (reload mid-page,
    // a skip link) can cross several at once and miss them, so after scrolling
    // settles, set the step from where the steps actually are.
    function sync() {
      const r = root.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      const line = innerHeight * offset();
      let idx = 0;
      targets().forEach((el, i) => {
        if (el.getBoundingClientRect().top < line) idx = i;
      });
      active = idx;
    }
    // Mobile: shrink the chart to the space above the caption rather than let
    // either one cover the other.
    function measure() {
      if (wide.matches || !box || !fit) {
        scale = 1;
        return;
      }
      const need = fit.offsetHeight;
      scale = need > 0 ? Math.max(0.6, Math.min(1, box.clientHeight / need)) : 1;
    }
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    ro.observe(fit);
    const onScroll = () => {
      clearTimeout(timer);
      timer = setTimeout(sync, 150);
    };
    const onResize = () => {
      scroller?.resize();
      onScroll();
    };
    import('scrollama').then((m) => {
      if (cancelled) return;
      scrollama = m.default;
      setup();
      window.addEventListener('resize', onResize);
      window.addEventListener('scroll', onScroll, { passive: true });
      wide.addEventListener('change', setup);
    });
    return () => {
      cancelled = true;
      clearTimeout(timer);
      ro.disconnect();
      scroller?.destroy();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll);
      wide.removeEventListener('change', setup);
    };
  });
</script>

<div class="scrolly" bind:this={root}>
  <div class="graphic">
    <div class="graphic-inner" bind:this={box}>
      <div class="fit" bind:this={fit} style:--k={scale}>{@render graphic(active)}</div>
    </div>
    <div class="caption" aria-hidden="true">
      <div class="dots">
        {#each steps as _, i}<span class:on={i === active} class:done={i < active}></span>{/each}
      </div>
      <div class="stack">
        {#each steps as s, i}
          <div class="cap" class:on={i === active}>{@render step(s, i)}</div>
        {/each}
      </div>
    </div>
  </div>
  <div class="steps">
    {#each steps as s, i}
      <div class="step" class:active={i === active}>
        <div class="step-inner">{@render step(s, i)}</div>
      </div>
    {/each}
  </div>
</div>

<style>
  .scrolly {
    position: relative;
  }

  /* ---- mobile: chart on top, caption strip below, nothing overlapping ---- */
  .graphic {
    position: sticky;
    top: 0;
    height: 100svh;
    display: flex;
    flex-direction: column;
    padding: 1rem var(--gutter) 0;
    background: var(--page);
  }
  .graphic-inner {
    flex: 1 1 auto;
    min-height: 0;
    overflow: hidden;
    width: 100%;
    max-width: 60rem;
    margin: 0 auto;
  }
  .fit {
    width: 100%;
    transform: scale(var(--k, 1));
    transform-origin: top center;
  }
  .caption {
    flex: none;
    border-top: 1px solid var(--rule);
    padding: 0.6rem 0 calc(0.9rem + env(safe-area-inset-bottom));
  }
  .dots {
    display: flex;
    gap: 5px;
    margin-bottom: 0.5rem;
  }
  .dots span {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    border: 1px solid var(--ink-3);
    transition: background-color 300ms ease, width 300ms ease;
  }
  .dots span.done {
    background: var(--ink-3);
  }
  .dots span.on {
    width: 16px;
    border-radius: 3px;
    background: var(--ink);
    border-color: var(--ink);
  }
  /* every step's text in one grid cell, so the strip is as tall as the longest
     and the chart above it never jumps; only the current one shows */
  .stack {
    display: grid;
  }
  .cap {
    grid-area: 1 / 1;
    font-size: 0.98rem;
    line-height: 1.45;
    opacity: 0;
    transform: translateY(6px);
    visibility: hidden;
    transition: opacity 280ms ease, transform 280ms ease, visibility 0s linear 280ms;
  }
  .cap.on {
    opacity: 1;
    transform: none;
    visibility: visible;
    transition: opacity 280ms ease 60ms, transform 280ms ease 60ms, visibility 0s;
  }
  .cap :global(p) {
    margin: 0;
  }

  /* the steps are invisible spacers on mobile: their height paces the scroll */
  .steps {
    position: relative;
    margin-top: -100svh;
    pointer-events: none;
  }
  .step {
    min-height: 70svh;
  }
  .step:last-child {
    min-height: 100svh;
  }
  .step-inner {
    /* visually hidden, still read by screen readers */
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }

  /* ---- desktop: text column beside the chart ---- */
  @media (min-width: 900px) {
    .scrolly {
      display: grid;
      grid-template-columns: minmax(18rem, 25rem) 1fr;
      gap: 3rem;
      max-width: 82rem;
      margin: 0 auto;
      padding: 0 var(--gutter);
    }
    .graphic {
      grid-column: 2;
      grid-row: 1;
      flex-direction: row;
      align-items: center;
      justify-content: center;
      padding: 0;
      background: none;
    }
    .graphic-inner {
      flex: 1 1 auto;
      overflow: visible;
    }
    .fit {
      transform: none;
    }
    .caption {
      display: none;
    }
    .steps {
      grid-column: 1;
      grid-row: 1;
      margin-top: 0;
    }
    .step {
      min-height: 85svh;
      display: flex;
      align-items: center;
    }
    .step:first-child {
      padding-top: 30svh;
    }
    .step:last-child {
      min-height: 85svh;
      padding-bottom: 30svh;
    }
    .step-inner {
      position: static;
      width: auto;
      height: auto;
      overflow: visible;
      clip: auto;
      white-space: normal;
      pointer-events: auto;
      margin: 0;
      border-left: 3px solid var(--rule);
      padding: 0.25rem 0 0.25rem 1.25rem;
      font-size: 1.12rem;
      line-height: 1.5;
      color: var(--ink-3);
      transition: color 250ms ease, border-color 250ms ease;
    }
    .step-inner :global(p) {
      margin: 0;
    }
    .step-inner :global(.k-first),
    .step-inner :global(.k-earlier) {
      color: var(--ink);
    }
    .step.active .step-inner {
      color: var(--ink);
      border-left-color: var(--ink);
    }
  }
</style>
