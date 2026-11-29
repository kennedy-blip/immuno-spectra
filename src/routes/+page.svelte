<script>
  import '../app.css';
  import { onMount, onDestroy } from 'svelte';
  import { tweened } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import underlayFragSrc from '../shaders/mast_cell_cytokine_underlay.glsl?raw';

  import HeaderWorkstation from '$lib/components/HeaderWorkstation.svelte';
  import MobileApkFrame from '$lib/components/MobileApkFrame.svelte';
  import GooeyNavDock from '$lib/components/GooeyNavDock.svelte';
  import HardwareGatekeeperModal from '$lib/components/HardwareGatekeeperModal.svelte';
  import PolyglotAdminModal from '$lib/components/PolyglotAdminModal.svelte';
  import ApkDownloadModal from '$lib/components/ApkDownloadModal.svelte';

  import AcousticRhinomanometryLab from '$lib/components/modules/AcousticRhinomanometryLab.svelte';
  import WhealFlarePlanimetryLab from '$lib/components/modules/WhealFlarePlanimetryLab.svelte';
  import AnaphylaxisEpinephrinePenFastLab from '$lib/components/modules/AnaphylaxisEpinephrinePenFastLab.svelte';
  import MastCellHistamineRk4Lab from '$lib/components/modules/MastCellHistamineRk4Lab.svelte';
  import MolecularCrdImmunotherapyAuditor from '$lib/components/modules/MolecularCrdImmunotherapyAuditor.svelte';

  import {
    openImmunoVault,
    getVaultDiagnostics,
    bindAutoSyncListener,
    loadUiPreferences,
    saveUiPreferences,
    openPrintableClinicalHandoff
  } from '$lib/db/indexedDbImmunoVault.js';

  const MODULES = [
    { id: 'rhino', code: 'M01 · PNIF', shortTitle: 'Rhinomanometry' },
    { id: 'wheal', code: 'M02 · WEBGL2', shortTitle: 'Wheal & UAS7' },
    { id: 'anaphylaxis', code: 'M03 · EPI/PF', shortTitle: 'Anaphylaxis' },
    { id: 'mastcell', code: 'M04 · RK4', shortTitle: 'Mast-Cell DAO' },
    { id: 'crd', code: 'M05 · CRD', shortTitle: 'CRD & CPT 95165' }
  ];

  let activeModule = 'rhino';
  let theme = 'obsidian';
  let rbacRole = 'patient';
  let layoutMode = 'desktop';

  let showHardwareModal = false;
  let showPolyglotModal = false;
  let showApkModal = false;

  let sensorState = {
    mic: 'SIMULATOR ACTIVE',
    camera: 'SIMULATOR ACTIVE',
    imu: 'SIMULATOR ACTIVE',
    haptics: 'SIMULATOR ACTIVE',
    storage: 'ACTIVE'
  };

  let pendingSyncCount = 0;
  let pointerX = 0.5;
  let pointerY = 0.4;
  let gyroTiltX = 0.0;
  let gyroTiltY = 0.0;

  // Smooth tweened uniforms driving Layer 0 WebGL2 Mast-Cell Underlay Shader
  const uHistamine = tweened(18.0, { duration: 650, easing: cubicOut });
  const uPatency = tweened(0.92, { duration: 650, easing: cubicOut });
  const uAnaphylaxis = tweened(0.0, { duration: 500, easing: cubicOut });

  let anaphylaxisActive = false;
  let activeSnapshot = {
    rhino: {},
    wheal: {},
    anaphylaxis: {},
    mastCell: {},
    crd: {}
  };

  $: anyModalOpen = showHardwareModal || showPolyglotModal || showApkModal;
  $: activeSensorCount = Object.values(sensorState).filter((s) => s === 'ACTIVE').length;
  $: activeModuleLabel = MODULES.find((m) => m.id === activeModule)?.shortTitle || 'IMMUNO-SPECTRA';

  $: if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', theme);
  }

  function persistPrefs() {
    saveUiPreferences({ theme, rbacRole, layoutMode });
  }

  function handleThemeChange(e) {
    theme = e.detail;
    persistPrefs();
  }

  function handleRoleChange(e) {
    rbacRole = e.detail;
    persistPrefs();
  }

  function handleLayoutChange(e) {
    layoutMode = e.detail;
    persistPrefs();
  }

  function handleUpdateSensor(e) {
    sensorState = { ...sensorState, [e.detail.key]: e.detail.status };
  }

  function handlePointerMove(event) {
    if (typeof window === 'undefined') return;
    pointerX = event.clientX / Math.max(1, window.innerWidth);
    pointerY = 1.0 - event.clientY / Math.max(1, window.innerHeight);
    const angle = Math.atan2(event.clientY - window.innerHeight / 2, event.clientX - window.innerWidth / 2);
    const deg = Math.round((angle * 180) / Math.PI + 180);
    document.documentElement.style.setProperty('--pointer-angle', `${deg}deg`);
  }

  function handleDeviceOrientation(event) {
    if (event.gamma !== null && event.beta !== null) {
      gyroTiltX = Math.max(-1, Math.min(1, event.gamma / 45));
      gyroTiltY = Math.max(-1, Math.min(1, (event.beta - 45) / 45));
    }
  }

  async function refreshSyncCount() {
    const diag = await getVaultDiagnostics();
    pendingSyncCount = diag.pendingCount;
  }

  // Layer 0 Reactive WebGL2 Background Shader Engine
  let bgCanvas = null;
  let bgRaf = null;
  let bgGl = null;

  const BG_VERT = `#version 300 es
precision highp float;
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

  function themeToFloat(t) {
    if (t === 'daylight') return 1.0;
    if (t === 'erythema') return 2.0;
    if (t === 'ecoglass') return 3.0;
    return 0.0;
  }

  function initUnderlayWebGL2() {
    if (!bgCanvas) return;
    bgGl = bgCanvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (!bgGl) return;

    const compile = (type, src) => {
      const sh = bgGl.createShader(type);
      bgGl.shaderSource(sh, src);
      bgGl.compileShader(sh);
      return bgGl.getShaderParameter(sh, bgGl.COMPILE_STATUS) ? sh : null;
    };

    const vs = compile(bgGl.VERTEX_SHADER, BG_VERT);
    const fs = compile(bgGl.FRAGMENT_SHADER, underlayFragSrc);
    if (!vs || !fs) return;

    const prog = bgGl.createProgram();
    bgGl.attachShader(prog, vs);
    bgGl.attachShader(prog, fs);
    bgGl.linkProgram(prog);
    if (!bgGl.getProgramParameter(prog, bgGl.LINK_STATUS)) return;

    const buf = bgGl.createBuffer();
    bgGl.bindBuffer(bgGl.ARRAY_BUFFER, buf);
    bgGl.bufferData(bgGl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), bgGl.STATIC_DRAW);
    const loc = bgGl.getAttribLocation(prog, 'a_pos');
    bgGl.enableVertexAttribArray(loc);
    bgGl.vertexAttribPointer(loc, 2, bgGl.FLOAT, false, 0, 0);

    const startMs = performance.now();
    let lastDraw = 0;

    function frame(now) {
      bgRaf = requestAnimationFrame(frame);
      // Throttle background shader to 15 FPS in Eco-Glass Low-GPU mode
      const minInterval = theme === 'ecoglass' ? 66 : 16;
      if (now - lastDraw < minInterval) return;
      lastDraw = now;

      const scale = theme === 'ecoglass' ? 0.5 : Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(320, Math.floor(window.innerWidth * scale));
      const h = Math.max(240, Math.floor(window.innerHeight * scale));
      if (bgCanvas.width !== w || bgCanvas.height !== h) {
        bgCanvas.width = w;
        bgCanvas.height = h;
      }

      bgGl.viewport(0, 0, w, h);
      bgGl.useProgram(prog);
      const u = (name) => bgGl.getUniformLocation(prog, name);

      bgGl.uniform1f(u('u_time'), (now - startMs) * 0.001);
      bgGl.uniform2f(u('u_resolution'), w, h);
      bgGl.uniform1f(u('u_histaminePlasmaNm'), $uHistamine);
      bgGl.uniform1f(u('u_nasalPatencyRatio'), $uPatency);
      bgGl.uniform1f(u('u_anaphylaxisAlert'), $uAnaphylaxis);
      bgGl.uniform2f(u('u_pointer'), pointerX, pointerY);
      bgGl.uniform2f(u('u_gyroTilt'), gyroTiltX, gyroTiltY);
      bgGl.uniform1f(u('u_themeMode'), themeToFloat(theme));

      bgGl.drawArrays(bgGl.TRIANGLE_STRIP, 0, 4);
    }

    bgRaf = requestAnimationFrame(frame);
  }

  onMount(async () => {
    const prefs = loadUiPreferences();
    theme = prefs.theme;
    rbacRole = prefs.rbacRole;
    layoutMode = prefs.layoutMode;
    document.documentElement.setAttribute('data-theme', theme);

    await openImmunoVault();
    await refreshSyncCount();
    bindAutoSyncListener(() => refreshSyncCount());

    initUnderlayWebGL2();
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('deviceorientation', handleDeviceOrientation, { passive: true });
  });

  onDestroy(() => {
    if (bgRaf) cancelAnimationFrame(bgRaf);
    if (typeof window !== 'undefined') {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('deviceorientation', handleDeviceOrientation);
    }
  });
</script>

<!-- Layer 0: Reactive WebGL2 Mast-Cell IgE-FcεRI Degranulation & Cytokine Voronoi Underlay -->
<canvas bind:this={bgCanvas} class="webgl-underlay-canvas" aria-hidden="true"></canvas>

<!-- Anodized Clinical-Instrument SVG Film-Grain Overlay (3.5% opacity, zero banding) -->
<svg class="film-grain-overlay" aria-hidden="true">
  <filter id="immuno-film-grain">
    <feTurbulence type="fractalNoise" baseFrequency="0.78" numOctaves="3" stitchTiles="stitch" />
  </filter>
  <rect width="100%" height="100%" filter="url(#immuno-film-grain)" />
</svg>

<!-- Layer 1 & 2 Workspace Stage (pushes back in Z-space when Layer 3 Modal opens) -->
<div class="workspace-depth-stage" class:depth-pushed={anyModalOpen}>
  <div class="shell-container">
    <HeaderWorkstation
      {theme}
      {rbacRole}
      {layoutMode}
      {activeSensorCount}
      totalSensors={5}
      {pendingSyncCount}
      {anaphylaxisActive}
      on:themeChange={handleThemeChange}
      on:roleChange={handleRoleChange}
      on:layoutChange={handleLayoutChange}
      on:openHardware={() => (showHardwareModal = true)}
      on:openPolyglot={() => (showPolyglotModal = true)}
      on:openApk={() => (showApkModal = true)}
      on:exportActionPlan={() => openPrintableClinicalHandoff(activeSnapshot)}
    />

    {#if layoutMode === 'mobile'}
      <MobileApkFrame
        {activeModuleLabel}
        {gyroTiltX}
        {gyroTiltY}
        {anaphylaxisActive}
        on:gyroChange={(e) => {
          gyroTiltX = e.detail.x;
          gyroTiltY = e.detail.y;
        }}
        on:openApk={() => (showApkModal = true)}
        on:exitMobile={() => {
          layoutMode = 'desktop';
          persistPrefs();
        }}
      >
        {#if activeModule === 'rhino'}
          <AcousticRhinomanometryLab
            {rbacRole}
            on:telemetry={(e) => {
              uPatency.set(e.detail.patencyRatio);
              activeSnapshot = { ...activeSnapshot, rhino: e.detail.snapshot };
            }}
            on:vaultMutated={refreshSyncCount}
          />
        {:else if activeModule === 'wheal'}
          <WhealFlarePlanimetryLab
            {theme}
            on:telemetry={(e) => {
              activeSnapshot = { ...activeSnapshot, wheal: e.detail.snapshot };
            }}
            on:vaultMutated={refreshSyncCount}
          />
        {:else if activeModule === 'anaphylaxis'}
          <AnaphylaxisEpinephrinePenFastLab
            on:telemetry={(e) => {
              anaphylaxisActive = e.detail.anaphylaxisAlert > 0.5;
              uAnaphylaxis.set(e.detail.anaphylaxisAlert);
              activeSnapshot = { ...activeSnapshot, anaphylaxis: e.detail.snapshot };
            }}
            on:vaultMutated={refreshSyncCount}
          />
        {:else if activeModule === 'mastcell'}
          <MastCellHistamineRk4Lab
            {rbacRole}
            on:telemetry={(e) => {
              uHistamine.set(e.detail.histaminePlasmaNm);
              activeSnapshot = { ...activeSnapshot, mastCell: e.detail.snapshot };
            }}
            on:vaultMutated={refreshSyncCount}
          />
        {:else}
          <MolecularCrdImmunotherapyAuditor
            {rbacRole}
            on:telemetry={(e) => {
              activeSnapshot = { ...activeSnapshot, crd: e.detail.snapshot };
            }}
          />
        {/if}
      </MobileApkFrame>
    {:else}
      <main class="glass-deck main-workspace">
        {#if activeModule === 'rhino'}
          <AcousticRhinomanometryLab
            {rbacRole}
            on:telemetry={(e) => {
              uPatency.set(e.detail.patencyRatio);
              activeSnapshot = { ...activeSnapshot, rhino: e.detail.snapshot };
            }}
            on:vaultMutated={refreshSyncCount}
          />
        {:else if activeModule === 'wheal'}
          <WhealFlarePlanimetryLab
            {theme}
            on:telemetry={(e) => {
              activeSnapshot = { ...activeSnapshot, wheal: e.detail.snapshot };
            }}
            on:vaultMutated={refreshSyncCount}
          />
        {:else if activeModule === 'anaphylaxis'}
          <AnaphylaxisEpinephrinePenFastLab
            on:telemetry={(e) => {
              anaphylaxisActive = e.detail.anaphylaxisAlert > 0.5;
              uAnaphylaxis.set(e.detail.anaphylaxisAlert);
              activeSnapshot = { ...activeSnapshot, anaphylaxis: e.detail.snapshot };
            }}
            on:vaultMutated={refreshSyncCount}
          />
        {:else if activeModule === 'mastcell'}
          <MastCellHistamineRk4Lab
            {rbacRole}
            on:telemetry={(e) => {
              uHistamine.set(e.detail.histaminePlasmaNm);
              activeSnapshot = { ...activeSnapshot, mastCell: e.detail.snapshot };
            }}
            on:vaultMutated={refreshSyncCount}
          />
        {:else}
          <MolecularCrdImmunotherapyAuditor
            {rbacRole}
            on:telemetry={(e) => {
              activeSnapshot = { ...activeSnapshot, crd: e.detail.snapshot };
            }}
          />
        {/if}
      </main>
    {/if}
  </div>
</div>

<!-- Floating Gooey Metaball Liquid-Mercury Module Navigation Dock -->
<GooeyNavDock
  modules={MODULES}
  {activeModule}
  ecoMode={theme === 'ecoglass'}
  on:select={(e) => (activeModule = e.detail)}
/>

<!-- Layer 3 Floating Modals -->
<HardwareGatekeeperModal
  open={showHardwareModal}
  {sensorState}
  on:updateSensor={handleUpdateSensor}
  on:close={() => (showHardwareModal = false)}
/>

<PolyglotAdminModal
  open={showPolyglotModal}
  {rbacRole}
  {activeSnapshot}
  on:switchAdmin={() => {
    rbacRole = 'admin';
    persistPrefs();
  }}
  on:vaultUpdated={(e) => (pendingSyncCount = e.detail.pendingCount)}
  on:close={() => (showPolyglotModal = false)}
/>

<ApkDownloadModal
  open={showApkModal}
  {sensorState}
  on:close={() => (showApkModal = false)}
/>

<style>
  .shell-container {
    width: min(1420px, 100%);
    margin: 0 auto;
    padding: 16px 18px 24px;
  }

  .main-workspace {
    padding: 18px;
  }

  @media (max-width: 640px) {
    .shell-container {
      padding: 10px 10px 20px;
    }
    .main-workspace {
      padding: 12px;
    }
  }
</style>
