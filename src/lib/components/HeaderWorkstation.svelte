<script>
  import { createEventDispatcher } from 'svelte';

  export let theme = 'obsidian';
  export let rbacRole = 'patient';
  export let layoutMode = 'desktop';
  export let activeSensorCount = 0;
  export let totalSensors = 5;
  export let pendingSyncCount = 0;
  export let anaphylaxisActive = false;

  const dispatch = createEventDispatcher();

  const themes = [
    { id: 'obsidian', label: 'Obsidian Lab', dot: '#06b6d4' },
    { id: 'daylight', label: 'Daylight Clinic', dot: '#0284c7' },
    { id: 'erythema', label: '540nm Erythema', dot: '#34d399' },
    { id: 'ecoglass', label: 'Eco-Glass', dot: '#94a3b8' }
  ];

  const roles = [
    { id: 'patient', label: 'Patient / Tracker' },
    { id: 'allergist', label: 'Allergist (Pro MD)' },
    { id: 'admin', label: 'Systems Architect (Admin)' }
  ];
</script>

<header class="header-bar glass-deck no-print">
  <div class="header-row top-row">
    <div class="brand-block">
      <div class="brand-emblem" class:alert-pulse={anaphylaxisActive}>
        <svg viewBox="0 0 36 36" width="28" height="28" aria-hidden="true">
          <polygon
            points="18,3 31,10.5 31,25.5 18,33 5,25.5 5,10.5"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
          />
          <circle cx="18" cy="18" r="5" fill="var(--accent-cyan)" />
          <circle cx="18" cy="10" r="2" fill="var(--accent-emerald)" />
          <circle cx="25" cy="22" r="2" fill="var(--accent-coral)" />
          <circle cx="11" cy="22" r="2" fill="var(--accent-cyan)" />
        </svg>
      </div>
      <div>
        <div class="brand-title-line">
          <span class="brand-name">IMMUNO-SPECTRA</span>
          <span class="pill pill-cyan mono">DAY 33 · v33.0</span>
          <span class="pill pill-emerald mono">0.0% TS</span>
          {#if anaphylaxisActive}
            <span class="pill pill-coral mono">ANAPHYLAXIS ALERT</span>
          {/if}
        </div>
        <div class="brand-sub">
          Rhinomanometry · WebGL2 Wheal Planimetry · Epinephrine PK &amp; PEN-FAST · Mast-Cell RK4 · Molecular CRD
        </div>
      </div>
    </div>

    <div class="header-actions">
      <!-- Live Top-Bar Layout Switcher -->
      <div class="segmented-switch" role="group" aria-label="Workspace Layout Mode">
        <button
          type="button"
          class="seg-btn"
          class:active={layoutMode === 'desktop'}
          on:click={() => dispatch('layoutChange', 'desktop')}
        >
          Desktop Workstation
        </button>
        <button
          type="button"
          class="seg-btn"
          class:active={layoutMode === 'mobile'}
          on:click={() => dispatch('layoutChange', 'mobile')}
        >
          Mobile APK Frame
        </button>
      </div>

      <button
        type="button"
        class="btn btn-chip"
        on:click={() => dispatch('openHardware')}
        title="Hardware & OS Sensor Permission Gatekeeper"
      >
        <span class="sensor-dot" class:live={activeSensorCount > 0}></span>
        Sensors {activeSensorCount}/{totalSensors}
      </button>

      <button
        type="button"
        class="btn btn-chip"
        class:btn-highlight={rbacRole === 'admin'}
        on:click={() => dispatch('openPolyglot')}
        title="Polyglot Runtime Inspector & IndexedDB Sync Queue"
      >
        Polyglot Lab
        {#if pendingSyncCount > 0}
          <span class="sync-badge mono">{pendingSyncCount}</span>
        {/if}
      </button>

      <button
        type="button"
        class="btn btn-chip"
        on:click={() => dispatch('exportActionPlan')}
        title="Printable AAAAI/WAO Action Plan & Allergist Handoff"
      >
        Action Plan PDF
      </button>

      <button
        type="button"
        class="btn btn-primary btn-chip"
        on:click={() => dispatch('openApk')}
      >
        Android .APK
      </button>
    </div>
  </div>

  <div class="header-row control-row">
    <div class="control-group">
      <span class="ctrl-label">Optical Theme:</span>
      <div class="chip-strip">
        {#each themes as t}
          <button
            type="button"
            class="btn btn-chip"
            class:active={theme === t.id}
            on:click={() => dispatch('themeChange', t.id)}
          >
            <span class="swatch" style="background:{t.dot}"></span>
            {t.label}
          </button>
        {/each}
      </div>
    </div>

    <div class="control-group">
      <span class="ctrl-label">RBAC Tier:</span>
      <div class="chip-strip">
        {#each roles as r}
          <button
            type="button"
            class="btn btn-chip"
            class:active={rbacRole === r.id}
            on:click={() => dispatch('roleChange', r.id)}
          >
            {r.label}
          </button>
        {/each}
      </div>
    </div>
  </div>
</header>

<style>
  .header-bar {
    padding: 14px 18px;
    margin-bottom: 16px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .header-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  .brand-block {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .brand-emblem {
    width: 44px;
    height: 44px;
    border-radius: 14px;
    display: grid;
    place-items: center;
    color: var(--accent-cyan);
    background: rgba(6, 182, 212, 0.12);
    border: 1px solid rgba(6, 182, 212, 0.35);
    flex-shrink: 0;
  }

  .brand-emblem.alert-pulse {
    color: var(--accent-coral);
    background: rgba(244, 63, 94, 0.2);
    border-color: var(--accent-coral);
    box-shadow: 0 0 22px rgba(244, 63, 94, 0.55);
  }

  .brand-title-line {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .brand-name {
    font-size: 1.15rem;
    font-weight: 800;
    letter-spacing: 0.05em;
  }

  .brand-sub {
    font-size: 0.75rem;
    color: var(--text-secondary);
    margin-top: 2px;
  }

  .header-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .segmented-switch {
    display: inline-flex;
    padding: 3px;
    border-radius: 12px;
    background: var(--surface-input);
    border: 1px solid var(--border-subtle);
  }

  .seg-btn {
    padding: 6px 11px;
    border: none;
    border-radius: 9px;
    background: transparent;
    color: var(--text-secondary);
    font-size: 0.76rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .seg-btn.active {
    background: linear-gradient(135deg, rgba(6, 182, 212, 0.24), rgba(16, 185, 129, 0.22));
    color: var(--text-primary);
    box-shadow: inset 0 1px 0 0 rgba(255, 255, 255, 0.22);
  }

  .control-row {
    padding-top: 10px;
    border-top: 1px solid var(--border-subtle);
  }

  .control-group {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .ctrl-label {
    font-size: 0.72rem;
    text-transform: uppercase;
    letter-spacing: 0.07em;
    color: var(--text-muted);
    font-weight: 700;
  }

  .chip-strip {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }

  .swatch {
    width: 8px;
    height: 8px;
    border-radius: 999px;
    display: inline-block;
  }

  .sensor-dot {
    width: 8px;
    height: 8px;
    border-radius: 999px;
    background: var(--accent-amber);
  }

  .sensor-dot.live {
    background: var(--accent-emerald);
    box-shadow: 0 0 8px var(--accent-emerald);
  }

  .btn-highlight {
    border-color: var(--accent-violet);
    color: var(--accent-violet);
  }

  .sync-badge {
    padding: 1px 6px;
    border-radius: 999px;
    background: var(--accent-amber);
    color: #09101c;
    font-size: 0.68rem;
    font-weight: 800;
  }
</style>
