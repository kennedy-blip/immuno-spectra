<script>
  import { createEventDispatcher } from 'svelte';

  export let activeModuleLabel = 'Rhinomanometry';
  export let gyroTiltX = 0;
  export let gyroTiltY = 0;
  export let anaphylaxisActive = false;

  const dispatch = createEventDispatcher();

  let nowText = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
</script>

<div class="mobile-stage-wrap">
  <div class="mobile-side-controls glass-card">
    <div class="pill pill-emerald mono">CAPACITOR 6 · ANDROID API 35</div>
    <h3 class="section-title" style="margin-top:10px;">Live Android .APK Frame</h3>
    <p class="section-subtitle">
      Interactive native phone viewport previewing offline Capacitor layout, Kotlin sensor hooks, and gyroscope-coupled WebGL2 refraction.
    </p>

    <div class="gyro-group">
      <label class="kpi-label" for="gyro-x">IMU Roll Tilt X ({gyroTiltX.toFixed(2)})</label>
      <input
        id="gyro-x"
        class="immuno-range"
        type="range"
        min="-1"
        max="1"
        step="0.05"
        value={gyroTiltX}
        on:input={(e) => dispatch('gyroChange', { x: Number(e.target.value), y: gyroTiltY })}
      />
    </div>

    <div class="gyro-group">
      <label class="kpi-label" for="gyro-y">IMU Pitch Tilt Y ({gyroTiltY.toFixed(2)})</label>
      <input
        id="gyro-y"
        class="immuno-range"
        type="range"
        min="-1"
        max="1"
        step="0.05"
        value={gyroTiltY}
        on:input={(e) => dispatch('gyroChange', { x: gyroTiltX, y: Number(e.target.value) })}
      />
    </div>

    <div class="bridge-list">
      <div class="bridge-item">
        <span class="mono">ImmunoRhinoAcousticPlugin.kt</span>
        <span class="pill pill-cyan">48kHz PCM</span>
      </div>
      <div class="bridge-item">
        <span class="mono">ImmunoWhealCameraPlugin.kt</span>
        <span class="pill pill-emerald">Camera2 D65</span>
      </div>
    </div>

    <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap;">
      <button type="button" class="btn btn-primary" on:click={() => dispatch('openApk')}>
        Download Native .APK
      </button>
      <button type="button" class="btn" on:click={() => dispatch('exitMobile')}>
        Return to Desktop
      </button>
    </div>
  </div>

  <div
    class="phone-bezel"
    style="transform: perspective(1200px) rotateY({gyroTiltX * 7}deg) rotateX({-gyroTiltY * 6}deg);"
  >
    <div class="phone-notch">
      <span class="cam-lens"></span>
      <span class="speaker-bar"></span>
    </div>

    <div class="phone-status-bar mono">
      <span>{nowText}</span>
      <span class="status-title" class:alert={anaphylaxisActive}>
        {anaphylaxisActive ? 'EPI ALERT' : activeModuleLabel}
      </span>
      <span>5G · 96%</span>
    </div>

    <div class="phone-viewport mobile-preview-content">
      <slot />
    </div>

    <div class="phone-home-indicator">
      <span></span>
    </div>
  </div>
</div>

<style>
  .mobile-stage-wrap {
    display: flex;
    align-items: flex-start;
    justify-content: center;
    gap: 28px;
    flex-wrap: wrap;
    padding: 8px 0 24px;
  }

  .mobile-side-controls {
    width: min(340px, 100%);
  }

  .gyro-group {
    margin-top: 12px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .bridge-list {
    margin-top: 14px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .bridge-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 8px 10px;
    border-radius: 10px;
    background: var(--surface-input);
    border: 1px solid var(--border-subtle);
    font-size: 0.72rem;
  }

  .phone-bezel {
    width: 416px;
    max-width: 100%;
    height: 820px;
    border-radius: 48px;
    padding: 12px;
    background: linear-gradient(155deg, #1e293b 0%, #090f1d 55%, #111827 100%);
    border: 3px solid rgba(148, 163, 184, 0.34);
    box-shadow:
      0 34px 90px -18px rgba(0, 0, 0, 0.85),
      inset 0 2px 4px rgba(255, 255, 255, 0.25);
    display: flex;
    flex-direction: column;
    transition: transform 0.2s ease-out;
  }

  .phone-notch {
    width: 132px;
    height: 22px;
    border-radius: 999px;
    background: #020617;
    margin: 2px auto 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
  }

  .cam-lens {
    width: 8px;
    height: 8px;
    border-radius: 999px;
    background: radial-gradient(circle at 35% 35%, #38bdf8, #0f172a);
  }

  .speaker-bar {
    width: 46px;
    height: 4px;
    border-radius: 999px;
    background: #1e293b;
  }

  .phone-status-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 2px 14px 8px;
    font-size: 0.7rem;
    color: var(--text-secondary);
  }

  .status-title {
    color: var(--accent-cyan);
    font-weight: 700;
  }

  .status-title.alert {
    color: var(--accent-coral);
  }

  .phone-viewport {
    flex: 1;
    overflow-y: auto;
    border-radius: 30px;
    background: var(--surface-deck);
    border: 1px solid var(--border-subtle);
    padding: 12px;
  }

  .phone-home-indicator {
    padding: 8px 0 2px;
    display: flex;
    justify-content: center;
  }

  .phone-home-indicator span {
    width: 118px;
    height: 4px;
    border-radius: 999px;
    background: rgba(148, 163, 184, 0.48);
  }
</style>
