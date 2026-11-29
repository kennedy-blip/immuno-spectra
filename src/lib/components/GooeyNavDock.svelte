<script>
  import { createEventDispatcher } from 'svelte';
  import { spring } from 'svelte/motion';

  export let modules = [];
  export let activeModule = 'rhino';
  export let ecoMode = false;

  const dispatch = createEventDispatcher();

  const activeIndexSpring = spring(0, { stiffness: 0.18, damping: 0.68 });
  const trailIndexSpring = spring(0, { stiffness: 0.10, damping: 0.62 });

  $: currentIdx = Math.max(
    0,
    modules.findIndex((m) => m.id === activeModule)
  );
  $: activeIndexSpring.set(currentIdx);
  $: trailIndexSpring.set(currentIdx);

  function selectModule(id) {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(10);
      } catch {
        // Ignore haptics block
      }
    }
    dispatch('select', id);
  }
</script>

<!-- Inline SVG Gooey Metaball Filter -->
<svg width="0" height="0" style="position:absolute;pointer-events:none;" aria-hidden="true">
  <defs>
    <filter id="immuno-gooey-dock">
      <feGaussianBlur in="SourceGraphic" stdDeviation="9" result="blur" />
      <feColorMatrix
        in="blur"
        mode="matrix"
        values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 21 -9"
        result="goo"
      />
      <feComposite in="SourceGraphic" in2="goo" operator="atop" />
    </filter>
  </defs>
</svg>

<nav class="gooey-dock-shell no-print" aria-label="IMMUNO-SPECTRA Module Navigation">
  <div class="gooey-dock-frame glass-deck">
    <!-- Metaball Liquid Mercury Layer -->
    <div
      class="metaball-track"
      style={ecoMode ? '' : 'filter: url(#immuno-gooey-dock);'}
      aria-hidden="true"
    >
      <div
        class="mercury-blob lead"
        style="width: calc(100% / {modules.length}); transform: translateX({$activeIndexSpring * 100}%);"
      ></div>
      <div
        class="mercury-blob trail"
        style="width: calc(100% / {modules.length}); transform: translateX({$trailIndexSpring * 100}%);"
      ></div>
    </div>

    <!-- Razor-Sharp Interactive Labels Above Liquid Layer -->
    <div class="dock-buttons" style="grid-template-columns: repeat({modules.length}, minmax(0, 1fr));">
      {#each modules as mod}
        <button
          type="button"
          class="dock-btn"
          class:active={activeModule === mod.id}
          on:click={() => selectModule(mod.id)}
        >
          <span class="dock-code mono">{mod.code}</span>
          <span class="dock-label">{mod.shortTitle}</span>
        </button>
      {/each}
    </div>
  </div>
</nav>

<style>
  .gooey-dock-shell {
    position: fixed;
    left: 50%;
    bottom: 14px;
    transform: translateX(-50%);
    z-index: 60;
    width: min(860px, calc(100vw - 24px));
  }

  .gooey-dock-frame {
    position: relative;
    padding: 7px;
    border-radius: 22px;
  }

  .metaball-track {
    position: absolute;
    inset: 7px;
    pointer-events: none;
    overflow: hidden;
    border-radius: 16px;
  }

  .mercury-blob {
    position: absolute;
    top: 2px;
    bottom: 2px;
    left: 0;
    border-radius: 16px;
    background: linear-gradient(135deg, var(--accent-cyan), var(--accent-emerald));
    opacity: 0.92;
    will-change: transform;
  }

  .mercury-blob.trail {
    top: 6px;
    bottom: 6px;
    opacity: 0.72;
    background: linear-gradient(135deg, var(--accent-emerald), var(--accent-coral));
  }

  .dock-buttons {
    position: relative;
    z-index: 2;
    display: grid;
    gap: 4px;
  }

  .dock-btn {
    border: none;
    background: transparent;
    color: var(--text-secondary);
    padding: 9px 8px;
    border-radius: 14px;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    transition: color 0.2s ease, transform 0.16s ease;
  }

  .dock-btn:hover {
    color: var(--text-primary);
  }

  .dock-btn:active {
    transform: scale(0.95);
  }

  .dock-btn.active {
    color: #03131c;
    font-weight: 800;
  }

  .dock-code {
    font-size: 0.66rem;
    letter-spacing: 0.08em;
    opacity: 0.85;
  }

  .dock-label {
    font-size: 0.76rem;
    font-weight: 700;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 100%;
  }

  @media (max-width: 640px) {
    .dock-label {
      font-size: 0.66rem;
    }
    .dock-btn {
      padding: 8px 4px;
    }
  }
</style>
