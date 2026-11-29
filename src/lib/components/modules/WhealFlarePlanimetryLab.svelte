<script>
  import { createEventDispatcher, onMount, onDestroy } from 'svelte';
  import whealLensFragSrc from '../../../shaders/wheal_flare_histamine_lens.glsl?raw';
  import {
    WHEAL_CLINICAL_PHANTOMS,
    computeWhealPlanimetry,
    evaluateUas7,
    evaluateAngioedemaDifferential
  } from '$lib/engines/whealFlarePlanimetryEngine.js';
  import { saveClinicalRecord } from '$lib/db/indexedDbImmunoVault.js';

  export let theme = 'obsidian';

  const dispatch = createEventDispatcher();

  let activePhantomId = WHEAL_CLINICAL_PHANTOMS[2].id; // Default to Grade 4+ Peanut with 3 Pseudopods!
  let whealRadiusMm = 4.55;
  let flareRadiusMm = 17.8;
  let pseudopodCount = 3;
  let linearDermographism = false;
  let confluentHives = false;
  let salineControlMm = 1.0;
  let histamineControlMm = 6.2;
  let deltaACielab = 15.6;
  let fitzpatrick = 2;

  // WebGL2 optical inspection flags
  let green540nmMode = false;
  let showHeatmap = true;
  let showSobel = true;
  let showReticle = true;
  let fovWidthMm = 46.0;
  let sensitivity = 1.25;

  // Live camera / photo upload state
  let useTexture = false;
  let cameraActive = false;
  let cameraError = '';
  let videoEl = null;
  let activeStream = null;
  let uploadedImg = null;

  // UAS7 7-day diary
  let uas7Days = WHEAL_CLINICAL_PHANTOMS[2].uas7Preset.map((d) => ({ ...d }));
  let onQuadrupleH1 = true;

  // Histaminergic vs Bradykinin Angioedema Differential
  let pruriticHivesPresent = true;
  let epiAntihistamineResponsive = true;
  let recurrentAbdominalPain = false;
  let onAceInhibitor = false;
  let c4LevelMgDl = 24.0;
  let c1InhAntigenMgDl = 28.0;
  let c1InhFunctionalPct = 92.0;

  let saveMessage = '';
  let canvasEl = null;
  let gl = null;
  let program = null;
  let texture = null;
  let rafId = null;
  let webglReady = false;

  // Auto-enable 540 nm Green-Channel mode when user switches to Erythema Darkroom theme
  $: if (theme === 'erythema') {
    green540nmMode = true;
  }

  function applyPhantom(phantom) {
    activePhantomId = phantom.id;
    whealRadiusMm = phantom.whealRadiusMm;
    flareRadiusMm = phantom.flareRadiusMm;
    pseudopodCount = phantom.pseudopodCount;
    linearDermographism = phantom.linearDermographism;
    confluentHives = phantom.confluentHives;
    salineControlMm = phantom.salineRefMm;
    histamineControlMm = phantom.histamineRefMm;
    deltaACielab = phantom.deltaACielab;
    uas7Days = phantom.uas7Preset.map((d) => ({ ...d }));
    useTexture = false;
    stopCamera();
    saveMessage = '';
  }

  $: planimetry = computeWhealPlanimetry({
    whealRadiusMm,
    flareRadiusMm,
    pseudopodCount,
    linearDermographism,
    confluentHives,
    salineControlMm,
    histamineControlMm,
    deltaACielab,
    fitzpatrick
  });

  $: uas7 = evaluateUas7(uas7Days, onQuadrupleH1);

  $: angio = evaluateAngioedemaDifferential({
    pruriticHivesPresent,
    epiAntihistamineResponsive,
    recurrentAbdominalPain,
    onAceInhibitor,
    c4LevelMgDl,
    c1InhAntigenMgDl,
    c1InhFunctionalPct
  });

  $: dispatch('telemetry', {
    snapshot: {
      presetName: WHEAL_CLINICAL_PHANTOMS.find((p) => p.id === activePhantomId)?.shortLabel || 'Custom Scan',
      dMeanMm: planimetry.dMeanMm,
      areaMm2: planimetry.whealAreaMm2,
      skinIndex: planimetry.skinIndex,
      pseudopods: planimetry.detectedPseudopods,
      uas7: uas7.uas7Total,
      omalizumabEligible: uas7.omalizumabEligible
    }
  });

  $: contourSvgPath = planimetry.contourMm
    .map((pt, idx) => {
      const scale = 3.6;
      const x = 110 + pt.xMm * scale;
      const y = 110 - pt.yMm * scale;
      return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ') + ' Z';

  const VERT_SRC = `#version 300 es
precision highp float;
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

  function compileShader(context, type, source) {
    const sh = context.createShader(type);
    context.shaderSource(sh, source);
    context.compileShader(sh);
    if (!context.getShaderParameter(sh, context.COMPILE_STATUS)) {
      context.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function initWebGL2() {
    if (!canvasEl) return;
    gl = canvasEl.getContext('webgl2', { antialias: true, preserveDrawingBuffer: false });
    if (!gl) {
      webglReady = false;
      return;
    }
    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, whealLensFragSrc);
    if (!vs || !fs) {
      webglReady = false;
      return;
    }
    program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      webglReady = false;
      return;
    }

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const posLoc = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([220, 180, 160, 255]));

    webglReady = true;
    const tStart = performance.now();

    function renderLoop(now) {
      if (!gl || !program) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, Math.floor(canvasEl.clientWidth * dpr));
      const h = Math.max(240, Math.floor(canvasEl.clientHeight * dpr));
      if (canvasEl.width !== w || canvasEl.height !== h) {
        canvasEl.width = w;
        canvasEl.height = h;
      }

      if (cameraActive && videoEl && videoEl.readyState >= 2) {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, videoEl);
      }

      gl.viewport(0, 0, w, h);
      gl.useProgram(program);

      const u = (name) => gl.getUniformLocation(program, name);
      gl.uniform1f(u('u_time'), (now - tStart) * 0.001);
      gl.uniform2f(u('u_resolution'), w, h);
      gl.uniform1i(u('u_image'), 0);
      gl.uniform1f(u('u_useTexture'), useTexture ? 1.0 : 0.0);
      gl.uniform1f(u('u_green540nmMode'), green540nmMode ? 1.0 : 0.0);
      gl.uniform1f(u('u_showHeatmap'), showHeatmap ? 1.0 : 0.0);
      gl.uniform1f(u('u_showSobel'), showSobel ? 1.0 : 0.0);
      gl.uniform1f(u('u_showReticle'), showReticle ? 1.0 : 0.0);
      gl.uniform1f(u('u_fitzpatrick'), fitzpatrick);
      gl.uniform1f(u('u_fovWidthMm'), fovWidthMm);
      gl.uniform1f(u('u_whealRadiusMm'), whealRadiusMm);
      gl.uniform1f(u('u_flareRadiusMm'), flareRadiusMm);
      gl.uniform1f(u('u_pseudopodCount'), pseudopodCount);
      gl.uniform1f(u('u_linearDermographism'), linearDermographism ? 1.0 : 0.0);
      gl.uniform1f(u('u_confluentHives'), confluentHives ? 1.0 : 0.0);
      gl.uniform1f(u('u_sensitivity'), sensitivity);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      rafId = requestAnimationFrame(renderLoop);
    }

    rafId = requestAnimationFrame(renderLoop);
  }

  async function startMacroCamera() {
    cameraError = '';
    try {
      activeStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }
      });
      const track = activeStream.getVideoTracks()[0];
      if (track?.applyConstraints) {
        track.applyConstraints({ advanced: [{ torch: true }] }).catch(() => {});
      }
      if (!videoEl) {
        videoEl = document.createElement('video');
        videoEl.playsInline = true;
        videoEl.muted = true;
      }
      videoEl.srcObject = activeStream;
      await videoEl.play();
      cameraActive = true;
      useTexture = true;
    } catch (err) {
      cameraError = `Macro Camera unavailable (${err.message || 'denied'}) — operating seamlessly with 60 FPS WebGL2 Skin-Prick Phantoms.`;
    }
  }

  function stopCamera() {
    cameraActive = false;
    if (activeStream) {
      activeStream.getTracks().forEach((t) => t.stop());
      activeStream = null;
    }
  }

  function handlePhotoUpload(event) {
    const file = event.target.files?.[0];
    if (!file || !gl || !texture) return;
    stopCamera();
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        uploadedImg = img;
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        useTexture = true;
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  async function saveScanToVault() {
    const phantom = WHEAL_CLINICAL_PHANTOMS.find((p) => p.id === activePhantomId);
    await saveClinicalRecord('wheal_flare_uas7_scans', {
      presetName: phantom ? phantom.shortLabel : 'Uploaded SPT Scan',
      summary: `Wheal ${planimetry.dMeanMm} mm (${planimetry.whealAreaMm2} mm²) · SI ${planimetry.skinIndex} · UAS7 ${uas7.uas7Total}/42`,
      dMeanMm: planimetry.dMeanMm,
      whealAreaMm2: planimetry.whealAreaMm2,
      flareDiameterMm: planimetry.flareDiameterMm,
      skinIndex: planimetry.skinIndex,
      pseudopods: planimetry.detectedPseudopods,
      uas7Total: uas7.uas7Total,
      angioedemaMechanism: angio.mechanism
    });
    saveMessage = 'Saved WebGL2 Wheal-and-Flare Planimetry & UAS7 scan to IndexedDB vault.';
    dispatch('vaultMutated');
  }

  onMount(() => {
    initWebGL2();
  });

  onDestroy(() => {
    if (rafId) cancelAnimationFrame(rafId);
    stopCamera();
  });
</script>

<div class="module-stack">
  <!-- Header & 1-Tap Skin-Prick Phantoms -->
  <div class="glass-card">
    <div class="mod-head">
      <div>
        <span class="pill pill-emerald mono">MODULE 02 · 60 FPS WEBGL2 SKIN-PRICK PLANIMETRY &amp; UAS7 LAB</span>
        <h2 class="section-title" style="margin-top:6px;">Sub-Pixel Wheal-and-Flare Caliper, Pseudopod Detector &amp; Chronic Urticaria</h2>
        <p class="section-subtitle">
          GPU CIELAB Δa* C-fiber erythema segmentation, 3×3 Sobel wheal boundary tracing, Shoelace polygonal mm² integration, and 7-Day UAS7 biologic authorization tracker.
        </p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        {#if !cameraActive}
          <button type="button" class="btn btn-chip" on:click={startMacroCamera}>Live Macro Camera</button>
        {:else}
          <button type="button" class="btn btn-danger btn-chip" on:click={() => { stopCamera(); useTexture = false; }}>Stop Camera</button>
        {/if}
        <label class="btn btn-chip" style="cursor:pointer;">
          Upload SPT Photo
          <input type="file" accept="image/*" style="display:none;" on:change={handlePhotoUpload} />
        </label>
        <button type="button" class="btn btn-primary btn-chip" on:click={saveScanToVault}>
          Save Scan to Vault
        </button>
      </div>
    </div>

    <div class="preset-bar">
      <span class="kpi-label">1-Tap Skin-Prick &amp; Urticaria Phantoms:</span>
      {#each WHEAL_CLINICAL_PHANTOMS as phantom}
        <button
          type="button"
          class="btn btn-chip"
          class:active={!useTexture && activePhantomId === phantom.id}
          on:click={() => applyPhantom(phantom)}
        >
          {phantom.shortLabel}
        </button>
      {/each}
    </div>

    {#if cameraError}
      <div class="alert-banner warning" style="margin-top:10px;">{cameraError}</div>
    {/if}
    {#if saveMessage}
      <div class="alert-banner safe" style="margin-top:10px;">{saveMessage}</div>
    {/if}
  </div>

  <!-- Validity Alerts (Dermatographism / Antihistamine Suppression) -->
  {#each planimetry.alerts as al}
    <div class="alert-banner {al.level}">
      <strong>{al.title}:</strong> {al.detail}
    </div>
  {/each}

  <!-- KPI Row -->
  <div class="grid-4">
    <div class="glass-card tactile">
      <div class="kpi-label">Mean Wheal Diameter (D_mean)</div>
      <div class="kpi-value" style="color:{planimetry.clinicallyPositive ? 'var(--accent-coral)' : 'var(--accent-emerald)'};">
        {planimetry.dMeanMm} <small style="font-size:0.8rem;">mm</small>
      </div>
      <div class="section-subtitle mono">Longest {planimetry.dLongestMm} · Ortho {planimetry.dOrthogonalMm} mm</div>
    </div>

    <div class="glass-card tactile">
      <div class="kpi-label">Shoelace Wheal Area (mm²)</div>
      <div class="kpi-value" style="color:var(--accent-cyan);">
        {planimetry.whealAreaMm2} <small style="font-size:0.8rem;">mm²</small>
      </div>
      <div class="section-subtitle mono">Manual ruler error avoided: {planimetry.rulerErrorPct}%</div>
    </div>

    <div class="glass-card tactile">
      <div class="kpi-label">Histamine Skin Index (SI)</div>
      <div class="kpi-value" style="color:{planimetry.skinIndex >= 1.0 ? 'var(--accent-coral)' : 'var(--accent-amber)'};">
        {planimetry.skinIndex}
      </div>
      <div class="section-subtitle mono">Grade: {planimetry.whealGrade}</div>
    </div>

    <div class="glass-card tactile">
      <div class="kpi-label">Pseudopods &amp; C-Fiber Flare</div>
      <div class="kpi-value" style="color:var(--accent-violet);">
        {planimetry.detectedPseudopods} <small style="font-size:0.8rem;">lobes</small>
      </div>
      <div class="section-subtitle mono">Flare Ø {planimetry.flareDiameterMm} mm · Δa* +{planimetry.deltaACielab}</div>
    </div>
  </div>

  <!-- Main WebGL2 Optical Dermoscope + Caliper Controls -->
  <div class="grid-12">
    <div class="col-span-7 glass-card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
        <h3 class="section-title">WebGL2 Optical Wheal-and-Flare Lens (wheal_flare_histamine_lens.glsl)</h3>
        <span class="pill {webglReady ? 'pill-emerald' : 'pill-amber'} mono">
          {webglReady ? '60 FPS WEBGL2 ACTIVE' : 'SVG FALLBACK'}
        </span>
      </div>

      <div class="lens-viewport">
        <canvas bind:this={canvasEl} class="lens-canvas" aria-label="WebGL2 Skin-Prick Wheal and Flare Dermoscopy Canvas"></canvas>
        <div class="lens-hud top-left mono">
          FOV {fovWidthMm} mm · Fitzpatrick {fitzpatrick} · {green540nmMode ? '540 nm GREEN-Q' : 'D65 TRUE-COLOR'}
        </div>
        <div class="lens-hud bottom-left mono">
          D_mean {planimetry.dMeanMm} mm | Area {planimetry.whealAreaMm2} mm² | Pseudopods {planimetry.detectedPseudopods}
        </div>
      </div>

      <div class="overlay-toggles">
        <button type="button" class="btn btn-chip" class:active={green540nmMode} on:click={() => (green540nmMode = !green540nmMode)}>
          540 nm Green-Channel Mode
        </button>
        <button type="button" class="btn btn-chip" class:active={showHeatmap} on:click={() => (showHeatmap = !showHeatmap)}>
          CIELAB Δa* Flare Heatmap
        </button>
        <button type="button" class="btn btn-chip" class:active={showSobel} on:click={() => (showSobel = !showSobel)}>
          Sobel Wheal Contour
        </button>
        <button type="button" class="btn btn-chip" class:active={showReticle} on:click={() => (showReticle = !showReticle)}>
          mm Reticle Grid
        </button>
      </div>

      <div class="alert-banner safe" style="margin-top:10px;font-size:0.78rem;">
        {planimetry.melaninAdvisory}
      </div>
    </div>

    <div class="col-span-5" style="display:flex;flex-direction:column;gap:14px;">
      <!-- Sub-Pixel Polar Contour & Controls -->
      <div class="glass-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <h3 class="section-title" style="font-size:0.95rem;">Shoelace Polar Planimetry &amp; Controls</h3>
          <span class="pill {planimetry.clinicallyPositive ? 'pill-coral' : 'pill-emerald'} mono">
            {planimetry.clinicallyPositive ? 'SPT POSITIVE (>= 3 mm)' : 'SPT NEGATIVE'}
          </span>
        </div>

        <div class="polar-split">
          <svg viewBox="0 0 220 220" width="150" height="150" class="polar-svg" aria-label="Sub-Pixel Shoelace Wheal Contour">
            <circle cx="110" cy="110" r={Math.min(100, flareRadiusMm * 3.6)} fill="rgba(244,63,94,0.16)" stroke="#f43f5e" stroke-dasharray="4 3" />
            <circle cx="110" cy="110" r="36" fill="none" stroke="rgba(148,163,184,0.22)" />
            <circle cx="110" cy="110" r="72" fill="none" stroke="rgba(148,163,184,0.22)" />
            <path d={contourSvgPath} fill="rgba(6,182,212,0.28)" stroke="#06b6d4" stroke-width="2.2" />
            <circle cx="110" cy="110" r="2.5" fill="#f43f5e" />
          </svg>

          <div class="control-mini-stack">
            <div>
              <div class="slider-head"><span>Fitzpatrick Skin Tone</span><strong class="mono">Type {fitzpatrick}</strong></div>
              <input class="immuno-range" type="range" min="1" max="6" step="1" bind:value={fitzpatrick} />
            </div>
            <div>
              <div class="slider-head"><span>Wheal Core Radius</span><strong class="mono">{whealRadiusMm.toFixed(1)} mm</strong></div>
              <input class="immuno-range" type="range" min="0.5" max="8.0" step="0.1" bind:value={whealRadiusMm} />
            </div>
            <div>
              <div class="slider-head"><span>C-Fiber Flare Radius</span><strong class="mono">{flareRadiusMm.toFixed(1)} mm</strong></div>
              <input class="immuno-range" type="range" min="0" max="24" step="0.5" bind:value={flareRadiusMm} />
            </div>
            <div>
              <div class="slider-head"><span>Pseudopod Lobes</span><strong class="mono">{pseudopodCount}</strong></div>
              <input class="immuno-range" type="range" min="0" max="5" step="1" bind:value={pseudopodCount} />
            </div>
          </div>
        </div>

        <div class="grid-2" style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border-subtle);">
          <div>
            <div class="slider-head"><span>Saline Control (Neg)</span><strong class="mono">{salineControlMm.toFixed(1)} mm</strong></div>
            <input class="immuno-range" type="range" min="0" max="6.0" step="0.2" bind:value={salineControlMm} />
          </div>
          <div>
            <div class="slider-head"><span>Histamine Control (Pos)</span><strong class="mono">{histamineControlMm.toFixed(1)} mm</strong></div>
            <input class="immuno-range" type="range" min="0.5" max="10.0" step="0.2" bind:value={histamineControlMm} />
          </div>
        </div>
      </div>

      <!-- UAS7 7-Day Chronic Urticaria Tracker -->
      <div class="glass-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:6px;">
          <h3 class="section-title" style="font-size:0.95rem;">7-Day Urticaria Activity Score (UAS7)</h3>
          <span class="pill {uas7.omalizumabEligible ? 'pill-coral' : 'pill-cyan'} mono">
            UAS7 = {uas7.uas7Total}/42
          </span>
        </div>

        <div class="uas-grid">
          {#each uas7Days as d, idx}
            <div class="uas-day">
              <div class="mono" style="font-size:0.68rem;color:var(--text-muted);">D{idx + 1}</div>
              <select class="immuno-select mono" style="padding:3px;font-size:0.72rem;" bind:value={d.hives} title="Hives 0-3">
                <option value={0}>H:0</option>
                <option value={1}>H:1</option>
                <option value={2}>H:2</option>
                <option value={3}>H:3</option>
              </select>
              <select class="immuno-select mono" style="padding:3px;font-size:0.72rem;" bind:value={d.itch} title="Itch 0-3">
                <option value={0}>I:0</option>
                <option value={1}>I:1</option>
                <option value={2}>I:2</option>
                <option value={3}>I:3</option>
              </select>
            </div>
          {/each}
        </div>

        <label style="display:flex;align-items:center;gap:8px;font-size:0.76rem;margin-top:8px;cursor:pointer;">
          <input type="checkbox" bind:checked={onQuadrupleH1} />
          Refractory despite 4x 2nd-Generation H1-Antihistamines (EAACI Step 2)
        </label>

        <div class="alert-banner {uas7.omalizumabEligible ? 'warning' : 'safe'}" style="margin-top:8px;font-size:0.76rem;">
          <strong>{uas7.band}:</strong> {uas7.biologicRationale}
        </div>
      </div>
    </div>
  </div>

  <!-- Histaminergic vs Bradykinin-Mediated Angioedema (HAE C1-INH / ACEi) Differentiator -->
  <div class="glass-card">
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
      <div>
        <h3 class="section-title">Histaminergic vs. Bradykinin Angioedema (HAE C1-INH &amp; ACE-Inhibitor) Differentiator</h3>
        <p class="section-subtitle">
          Crucial emergency screen: Bradykinin angioedema (HAE Type I/II or ACE-inhibitor) does NOT respond to epinephrine, antihistamines, or steroids!
        </p>
      </div>
      <span class="pill {angio.urgency === 'critical' ? 'pill-coral' : angio.urgency === 'warning' ? 'pill-amber' : 'pill-emerald'} mono">
        {angio.mechanism}
      </span>
    </div>

    <div class="grid-2">
      <div style="display:flex;flex-direction:column;gap:8px;">
        <div class="check-grid">
          <label class="check-pill"><input type="checkbox" bind:checked={pruriticHivesPresent} /> Pruritic Wheals / Hives Present</label>
          <label class="check-pill"><input type="checkbox" bind:checked={epiAntihistamineResponsive} /> Responds to Epinephrine / H1</label>
          <label class="check-pill"><input type="checkbox" bind:checked={recurrentAbdominalPain} /> Severe Non-Pitting GI Colic / Laryngeal Swelling</label>
          <label class="check-pill"><input type="checkbox" bind:checked={onAceInhibitor} /> Taking ACE-Inhibitor (e.g., Lisinopril)</label>
        </div>
        <div class="grid-3">
          <div>
            <div class="slider-head"><span>C4 (Ref 16–48)</span><strong class="mono">{c4LevelMgDl}</strong></div>
            <input class="immuno-range" type="range" min="2" max="45" step="1" bind:value={c4LevelMgDl} />
          </div>
          <div>
            <div class="slider-head"><span>C1-INH Ag (19–37)</span><strong class="mono">{c1InhAntigenMgDl}</strong></div>
            <input class="immuno-range" type="range" min="3" max="42" step="1" bind:value={c1InhAntigenMgDl} />
          </div>
          <div>
            <div class="slider-head"><span>C1-INH Func (&gt;67%)</span><strong class="mono">{c1InhFunctionalPct}%</strong></div>
            <input class="immuno-range" type="range" min="10" max="120" step="2" bind:value={c1InhFunctionalPct} />
          </div>
        </div>
      </div>

      <div class="alert-banner {angio.urgency === 'critical' ? 'critical' : angio.urgency === 'warning' ? 'warning' : 'safe'}">
        <strong>{angio.subtype}</strong>
        <p style="margin:6px 0 0;">{angio.emergencyTherapy}</p>
      </div>
    </div>
  </div>
</div>

<style>
  .module-stack {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .mod-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 12px;
    flex-wrap: wrap;
  }
  .preset-bar {
    margin-top: 12px;
    padding-top: 12px;
    border-top: 1px solid var(--border-subtle);
    display: flex;
    align-items: center;
    gap: 7px;
    flex-wrap: wrap;
  }
  .lens-viewport {
    position: relative;
    width: 100%;
    aspect-ratio: 16 / 10;
    border-radius: 16px;
    overflow: hidden;
    border: 1px solid var(--border-subtle);
    background: #040a14;
  }
  .lens-canvas {
    width: 100%;
    height: 100%;
    display: block;
  }
  .lens-hud {
    position: absolute;
    left: 10px;
    padding: 4px 9px;
    border-radius: 8px;
    background: rgba(5, 10, 20, 0.72);
    border: 1px solid rgba(148, 163, 184, 0.25);
    color: #e2e8f0;
    font-size: 0.7rem;
    pointer-events: none;
  }
  .lens-hud.top-left { top: 10px; }
  .lens-hud.bottom-left { bottom: 10px; color: #22d3ee; }
  .overlay-toggles {
    display: flex;
    gap: 7px;
    flex-wrap: wrap;
    margin-top: 10px;
  }
  .polar-split {
    display: flex;
    gap: 14px;
    align-items: center;
  }
  .polar-svg {
    flex-shrink: 0;
    border-radius: 12px;
    background: var(--surface-input);
    border: 1px solid var(--border-subtle);
  }
  .control-mini-stack {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .slider-head {
    display: flex;
    justify-content: space-between;
    font-size: 0.74rem;
    color: var(--text-secondary);
    margin-bottom: 2px;
  }
  .uas-grid {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: 5px;
  }
  .uas-day {
    display: flex;
    flex-direction: column;
    gap: 4px;
    align-items: center;
    padding: 5px 3px;
    border-radius: 10px;
    background: var(--surface-input);
    border: 1px solid var(--border-subtle);
  }
  .check-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 7px;
  }
  .check-pill {
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 7px 9px;
    border-radius: 10px;
    background: var(--surface-input);
    border: 1px solid var(--border-subtle);
    font-size: 0.75rem;
    cursor: pointer;
  }
  @media (max-width: 640px) {
    .polar-split {
      flex-direction: column;
    }
    .uas-grid {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
    .check-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
