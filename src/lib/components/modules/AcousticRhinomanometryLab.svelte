<script>
  import { createEventDispatcher, onDestroy } from 'svelte';
  import {
    RHINO_CLINICAL_PRESETS,
    NOSE_QUESTIONS,
    solveUnilateralRhinomanometry,
    solveSinusHelmholtz,
    evaluateNoseAndSnot22,
    createLiveBioAcousticAnalyzer
  } from '$lib/engines/acousticRhinomanometryEngine.js';
  import { saveClinicalRecord } from '$lib/db/indexedDbImmunoVault.js';

  export let rbacRole = 'patient';

  const dispatch = createEventDispatcher();

  let activePresetId = RHINO_CLINICAL_PRESETS[0].id;
  let leftPnifLpm = 75.0;
  let rightPnifLpm = 76.0;
  let k1Left = 0.082;
  let k2Left = 0.138;
  let k1Right = 0.082;
  let k2Right = 0.140;
  let turbLaminarLeft = 0.38;
  let turbLaminarRight = 0.39;
  let priorNpr2hAgo = -0.02;
  let barometricHpa = 1013.25;
  let tempCelsius = 22.0;

  // Paranasal Sinus Helmholtz parameters
  let ostiumAreaMm2 = 4.5;
  let sinusVolumeCm3 = 15.0;
  let ostiumLengthMm = 12.0;
  let humFundamentalHz = 155.0;
  let mucosalDamping = 0.15;

  // NOSE & SNOT-22
  let noseItems = [0, 1, 0, 0, 1];
  let snotDomains = { rhinologic: 3, extranasal: 2, earFacial: 1, psychological: 2, sleep: 2 };
  let cycleSeries = RHINO_CLINICAL_PRESETS[0].cycleSeries;

  // Live Web Audio API mic capture state
  let micCapture = null;
  let micCaptureMode = '';
  let liveMicFrame = null;
  let micError = '';
  let saveMessage = '';

  function applyPreset(preset) {
    activePresetId = preset.id;
    leftPnifLpm = preset.leftPnifLpm;
    rightPnifLpm = preset.rightPnifLpm;
    k1Left = preset.k1Left;
    k2Left = preset.k2Left;
    k1Right = preset.k1Right;
    k2Right = preset.k2Right;
    turbLaminarLeft = preset.turbLaminarLeft;
    turbLaminarRight = preset.turbLaminarRight;
    priorNpr2hAgo = preset.priorNpr2hAgo;
    ostiumAreaMm2 = preset.ostiumAreaMm2;
    sinusVolumeCm3 = preset.sinusVolumeCm3;
    ostiumLengthMm = preset.ostiumLengthMm;
    humFundamentalHz = preset.humFundamentalHz;
    mucosalDamping = preset.mucosalDamping;
    noseItems = [...preset.noseItems];
    snotDomains = { ...preset.snotDomains };
    cycleSeries = preset.cycleSeries;
    saveMessage = '';
  }

  $: rhino = solveUnilateralRhinomanometry({
    leftPnifLpm,
    rightPnifLpm,
    k1Left,
    k2Left,
    k1Right,
    k2Right,
    turbLaminarLeft,
    turbLaminarRight,
    barometricHpa,
    tempCelsius,
    priorNpr2hAgo
  });

  $: sinus = solveSinusHelmholtz({
    ostiumAreaMm2,
    sinusVolumeCm3,
    ostiumLengthMm,
    humFundamentalHz,
    mucosalDamping
  });

  $: symptoms = evaluateNoseAndSnot22(noseItems, snotDomains);

  $: dispatch('telemetry', {
    patencyRatio: rhino.patencyRatioNorm,
    snapshot: {
      bilateralPnifLpm: rhino.bilateralPnifLpm,
      leftPnifLpm: rhino.leftPnifLpm,
      rightPnifLpm: rhino.rightPnifLpm,
      npr: rhino.nasalPartitionRatio,
      rTotal: rhino.rTotalPaSMl,
      helmholtzHz: sinus.helmholtzFreqHz,
      sopiDb: sinus.sopiDb,
      omcStatus: sinus.omcStatus,
      noseScore: symptoms.noseScore,
      snot22: symptoms.snot22Total
    }
  });

  // Build SVG path helpers
  function buildSniffPath(bins, key) {
    if (!bins || !bins.length) return '';
    return bins
      .map((b, i) => {
        const x = 36 + ((b.freqHz - 100) / 4400) * 444;
        const clampedDb = Math.max(-18, Math.min(8, b[key]));
        const y = 148 - ((clampedDb + 18) / 26) * 126;
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }

  function buildHelmholtzPath(spec) {
    if (!spec || !spec.length) return '';
    return spec
      .map((pt, i) => {
        const x = 36 + ((pt.freqHz - 50) / 1550) * 444;
        const clampedDb = Math.max(-28, Math.min(22, pt.db));
        const y = 148 - ((clampedDb + 28) / 50) * 126;
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }

  function buildRohrerPath(curve, key) {
    if (!curve || !curve.length) return '';
    const maxP = Math.max(120, ...curve.map((c) => Math.max(c.dpLeftPa, c.dpRightPa)));
    return curve
      .map((pt, i) => {
        const x = 36 + (pt.flowLs / 1.8) * 444;
        const y = 148 - (pt[key] / maxP) * 126;
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }

  $: leftSniffPath = buildSniffPath(rhino.sniffSpectrum, 'leftDb');
  $: rightSniffPath = buildSniffPath(rhino.sniffSpectrum, 'rightDb');
  $: helmPath = buildHelmholtzPath(sinus.spectrum);
  $: rohrerLPath = buildRohrerPath(rhino.rohrerCurve, 'dpLeftPa');
  $: rohrerRPath = buildRohrerPath(rhino.rohrerCurve, 'dpRightPa');
  $: helmBandX1 = Math.max(36, 36 + ((sinus.helmholtzFreqHz - 60 - 50) / 1550) * 444);
  $: helmBandX2 = Math.min(480, 36 + ((sinus.helmholtzFreqHz + 60 - 50) / 1550) * 444);

  async function toggleMicCapture(mode) {
    micError = '';
    if (micCapture && micCaptureMode === mode) {
      micCapture.stop();
      micCapture = null;
      micCaptureMode = '';
      return;
    }
    if (micCapture) {
      micCapture.stop();
      micCapture = null;
    }
    try {
      micCaptureMode = mode;
      micCapture = await createLiveBioAcousticAnalyzer((frame) => {
        liveMicFrame = frame;
        if (mode === 'left_sniff' && frame.rms > 0.015) {
          leftPnifLpm = frame.estimatedPnifLpm;
          turbLaminarLeft = Math.min(2.5, Math.max(0.2, frame.turbLaminarRatio));
        } else if (mode === 'right_sniff' && frame.rms > 0.015) {
          rightPnifLpm = frame.estimatedPnifLpm;
          turbLaminarRight = Math.min(2.5, Math.max(0.2, frame.turbLaminarRatio));
        } else if (mode === 'sinus_hum' && frame.rms > 0.012) {
          humFundamentalHz = Math.max(110, Math.min(240, frame.peakHumHz));
        }
      });
    } catch (err) {
      micError = `${err.message || 'Microphone access denied'} — use any 1-Tap Clinical Preset below.`;
      micCaptureMode = '';
    }
  }

  async function logToVault() {
    const presetObj = RHINO_CLINICAL_PRESETS.find((p) => p.id === activePresetId);
    await saveClinicalRecord('rhinomanometry_sinus_logs', {
      presetName: presetObj ? presetObj.shortLabel : 'Custom Rhinomanometry',
      summary: `PNIF ${rhino.bilateralPnifLpm} L/min | NPR ${rhino.nasalPartitionRatio} | f_H ${sinus.helmholtzFreqHz} Hz (${sinus.omcStatus})`,
      bilateralPnifLpm: rhino.bilateralPnifLpm,
      leftPnifLpm: rhino.leftPnifLpm,
      rightPnifLpm: rhino.rightPnifLpm,
      npr: rhino.nasalPartitionRatio,
      sopiDb: sinus.sopiDb,
      helmholtzFreqHz: sinus.helmholtzFreqHz,
      noseScore: symptoms.noseScore,
      snot22Total: symptoms.snot22Total
    });
    saveMessage = 'Saved Rhinomanometry & Sinus Helmholtz scan to IndexedDB vault + sync outbox.';
    dispatch('vaultMutated');
  }

  onDestroy(() => {
    if (micCapture) micCapture.stop();
  });
</script>

<div class="module-stack">
  <!-- Header & 1-Tap Clinical Simulators -->
  <div class="glass-card">
    <div class="mod-head">
      <div>
        <span class="pill pill-cyan mono">MODULE 01 · AERO-ACOUSTIC RHINOMANOMETRY &amp; HELMHOLTZ SINUS SCANNER</span>
        <h2 class="section-title" style="margin-top:6px;">Unilateral Nasal PNIF, Rohrer Turbulence &amp; Ostiomeatal Complex (OMC)</h2>
        <p class="section-subtitle">
          Hold microphone 3 cm lateral to each nostril for maximal nasal sniff (L → R) &amp; 5-second closed-mouth hum (/m/), or launch any 1-Tap Clinical Rhinology Simulator below.
        </p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button
          type="button"
          class="btn btn-chip {micCaptureMode === 'left_sniff' ? 'btn-danger' : ''}"
          on:click={() => toggleMicCapture('left_sniff')}
        >
          {micCaptureMode === 'left_sniff' ? 'Stop Left Mic' : 'Mic: Left Sniff'}
        </button>
        <button
          type="button"
          class="btn btn-chip {micCaptureMode === 'right_sniff' ? 'btn-danger' : ''}"
          on:click={() => toggleMicCapture('right_sniff')}
        >
          {micCaptureMode === 'right_sniff' ? 'Stop Right Mic' : 'Mic: Right Sniff'}
        </button>
        <button
          type="button"
          class="btn btn-chip {micCaptureMode === 'sinus_hum' ? 'btn-danger' : ''}"
          on:click={() => toggleMicCapture('sinus_hum')}
        >
          {micCaptureMode === 'sinus_hum' ? 'Stop Hum Scan' : 'Mic: 5s Sinus Hum'}
        </button>
        <button type="button" class="btn btn-primary btn-chip" on:click={logToVault}>
          Save Scan to Vault
        </button>
      </div>
    </div>

    <div class="preset-bar">
      <span class="kpi-label">1-Tap Rhinology Simulators:</span>
      {#each RHINO_CLINICAL_PRESETS as preset}
        <button
          type="button"
          class="btn btn-chip"
          class:active={activePresetId === preset.id}
          on:click={() => applyPreset(preset)}
        >
          {preset.shortLabel}
        </button>
      {/each}
    </div>

    {#if liveMicFrame && micCaptureMode}
      <div class="alert-banner safe mono" style="margin-top:10px;font-size:0.76rem;">
        LIVE 48 kHz UNPROCESSED AUDIO ({micCaptureMode.toUpperCase()}): SPL {liveMicFrame.splDb} dB · Est. PNIF {liveMicFrame.estimatedPnifLpm} L/min · Turb/Lam Ratio {liveMicFrame.turbLaminarRatio} · Peak Hum {liveMicFrame.peakHumHz} Hz · SOPI {liveMicFrame.sopiDb} dB
      </div>
    {/if}
    {#if micError}
      <div class="alert-banner warning" style="margin-top:10px;">{micError}</div>
    {/if}
    {#if saveMessage}
      <div class="alert-banner safe" style="margin-top:10px;">{saveMessage}</div>
    {/if}
  </div>

  <!-- Live KPI Telemetry Row -->
  <div class="grid-4">
    <div class="glass-card tactile">
      <div class="kpi-label">Bilateral PNIF (Norm 110–180)</div>
      <div class="kpi-value" style="color:{rhino.bilateralPnifLpm >= 110 ? 'var(--accent-emerald)' : rhino.bilateralPnifLpm >= 85 ? 'var(--accent-amber)' : 'var(--accent-coral)'};">
        {rhino.bilateralPnifLpm} <small style="font-size:0.8rem;">L/min</small>
      </div>
      <div class="section-subtitle mono">L: {rhino.leftPnifLpm} · R: {rhino.rightPnifLpm} L/min</div>
    </div>

    <div class="glass-card tactile">
      <div class="kpi-label">Nasal Partition Ratio (NPR)</div>
      <div class="kpi-value" style="color:{Math.abs(rhino.nasalPartitionRatio) < 0.25 ? 'var(--accent-cyan)' : 'var(--accent-amber)'};">
        {rhino.nasalPartitionRatio > 0 ? '+' : ''}{rhino.nasalPartitionRatio}
      </div>
      <div class="section-subtitle mono">R_total: {rhino.rTotalPaSMl} Pa·s/mL</div>
    </div>

    <div class="glass-card tactile">
      <div class="kpi-label">Sinus Helmholtz Peak (f_H)</div>
      <div class="kpi-value" style="color:{sinus.omcStatus === 'PATENT_OMC' ? 'var(--accent-emerald)' : sinus.omcStatus === 'PARTIAL_OSTIAL_EDEMA' ? 'var(--accent-amber)' : 'var(--accent-coral)'};">
        {sinus.helmholtzFreqHz} <small style="font-size:0.8rem;">Hz</small>
      </div>
      <div class="section-subtitle mono">SOPI: {sinus.sopiDb} dB · Q: {sinus.qFactor}</div>
    </div>

    <div class="glass-card tactile">
      <div class="kpi-label">Lundberg Hum nNO Outflow</div>
      <div class="kpi-value" style="color:var(--accent-cyan);">
        {sinus.nnoOutflowMultiplier}×
      </div>
      <div class="section-subtitle mono">OMC Patency: {sinus.patencyPct}% · ρ {rhino.airDensityKgM3}</div>
    </div>
  </div>

  <!-- Clinical Interpretation Banner -->
  <div class="alert-banner {rhino.severity === 'high' ? 'critical' : rhino.severity === 'moderate' ? 'warning' : 'safe'}">
    <strong>Rhinology Phenotype ({rhino.etiologyCode}):</strong> {rhino.clinicalInterpretation}
    <br />
    <strong>Ostiomeatal Complex ({sinus.omcStatus}):</strong> {sinus.clinicalNote}
  </div>

  <!-- Main Dual Oscilloscopes + Controls -->
  <div class="grid-12">
    <!-- Left 7 cols: Acoustic Sniff Spectrogram & Sinus Helmholtz Spectrum -->
    <div class="col-span-7" style="display:flex;flex-direction:column;gap:16px;">
      <div class="glass-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:6px;">
          <h3 class="section-title">Unilateral Nasal Sniff PSD (Laminar 150–600 Hz vs Valve Vortex 800–4500 Hz)</h3>
          <div style="display:flex;gap:8px;">
            <span class="pill pill-cyan mono">Left Nostril</span>
            <span class="pill pill-coral mono">Right Nostril</span>
          </div>
        </div>
        <div class="scope-frame">
          <svg viewBox="0 0 500 175" width="100%" height="175" role="img" aria-label="Unilateral Nasal Aero-Acoustic Spectrogram">
            <!-- Band Highlights -->
            <rect x="41" y="18" width="46" height="130" fill="rgba(16,185,129,0.12)" />
            <rect x="106" y="18" width="374" height="130" fill="rgba(244,63,94,0.08)" />
            <text x="44" y="30" fill="#10b981" font-size="8.5" font-family="monospace">LAMINAR</text>
            <text x="114" y="30" fill="#f43f5e" font-size="8.5" font-family="monospace">NASAL VALVE TURBULENT VORTEX BAND (800–4500 Hz)</text>
            <!-- Grid lines -->
            {#each [40, 76, 112, 148] as gy}
              <line x1="36" y1={gy} x2="480" y2={gy} stroke="rgba(148,163,184,0.16)" stroke-dasharray="3 3" />
            {/each}
            <path d={leftSniffPath} fill="none" stroke="#06b6d4" stroke-width="2.4" />
            <path d={rightSniffPath} fill="none" stroke="#f43f5e" stroke-width="2.4" stroke-dasharray="5 3" />
            <text x="36" y="166" fill="#94a3b8" font-size="9" font-family="monospace">100 Hz</text>
            <text x="160" y="166" fill="#94a3b8" font-size="9" font-family="monospace">1.5 kHz</text>
            <text x="310" y="166" fill="#94a3b8" font-size="9" font-family="monospace">3.0 kHz</text>
            <text x="438" y="166" fill="#94a3b8" font-size="9" font-family="monospace">4.5 kHz</text>
          </svg>
        </div>
      </div>

      <div class="glass-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:6px;">
          <h3 class="section-title">Paranasal Sinus Helmholtz Resonance &amp; SOPI Window (Lundberg Hum)</h3>
          <span class="pill pill-emerald mono">f_H = {sinus.helmholtzFreqHz} Hz · c = {sinus.speedOfSoundMS} m/s</span>
        </div>
        <div class="scope-frame">
          <svg viewBox="0 0 500 175" width="100%" height="175" role="img" aria-label="Sinus Helmholtz Resonance Spectrum">
            <rect x={helmBandX1} y="18" width={Math.max(8, helmBandX2 - helmBandX1)} height="130" fill="rgba(6,182,212,0.18)" />
            <rect x="165" y="18" width="286" height="130" fill="rgba(148,163,184,0.06)" />
            <text x={helmBandX1 + 3} y="30" fill="#06b6d4" font-size="8.5" font-family="monospace">f_H ± 60 Hz</text>
            <text x="260" y="30" fill="#94a3b8" font-size="8.5" font-family="monospace">REFERENCE BAND (500–1500 Hz)</text>
            {#each [40, 76, 112, 148] as gy}
              <line x1="36" y1={gy} x2="480" y2={gy} stroke="rgba(148,163,184,0.16)" stroke-dasharray="3 3" />
            {/each}
            <path d={helmPath} fill="none" stroke="#10b981" stroke-width="2.6" />
            <text x="36" y="166" fill="#94a3b8" font-size="9" font-family="monospace">50 Hz</text>
            <text x="160" y="166" fill="#94a3b8" font-size="9" font-family="monospace">500 Hz</text>
            <text x="310" y="166" fill="#94a3b8" font-size="9" font-family="monospace">1000 Hz</text>
            <text x="438" y="166" fill="#94a3b8" font-size="9" font-family="monospace">1600 Hz</text>
          </svg>
        </div>
      </div>

      <!-- Rohrer Pressure-Flow Curve + Ultradian Nasal Cycle Tracker -->
      <div class="grid-2">
        <div class="glass-card">
          <h3 class="section-title" style="font-size:0.9rem;margin-bottom:8px;">Rohrer Equation (ΔP = k₁Q + k₂Q²)</h3>
          <div class="scope-frame">
            <svg viewBox="0 0 500 175" width="100%" height="145">
              <path d={rohrerLPath} fill="none" stroke="#06b6d4" stroke-width="2.6" />
              <path d={rohrerRPath} fill="none" stroke="#f43f5e" stroke-width="2.6" stroke-dasharray="6 3" />
              <text x="36" y="166" fill="#94a3b8" font-size="10" font-family="monospace">0 L/s</text>
              <text x="235" y="166" fill="#94a3b8" font-size="10" font-family="monospace">0.9 L/s</text>
              <text x="425" y="166" fill="#94a3b8" font-size="10" font-family="monospace">1.8 L/s</text>
            </svg>
          </div>
          <div class="section-subtitle mono" style="margin-top:6px;">
            ΔP_L: {rhino.dpLeftPa} Pa | ΔP_R: {rhino.dpRightPa} Pa | R_L: {rhino.rLeftPaSMl} | R_R: {rhino.rRightPaSMl}
          </div>
        </div>

        <div class="glass-card">
          <h3 class="section-title" style="font-size:0.9rem;margin-bottom:8px;">Ultradian Autonomic Nasal Cycle (NPR 6h)</h3>
          <div class="scope-frame">
            <svg viewBox="0 0 320 145" width="100%" height="145">
              <line x1="28" y1="72" x2="302" y2="72" stroke="rgba(148,163,184,0.35)" stroke-dasharray="4 3" />
              <text x="30" y="20" fill="#06b6d4" font-size="9" font-family="monospace">+1.0 Left Dominant</text>
              <text x="30" y="136" fill="#f43f5e" font-size="9" font-family="monospace">-1.0 Right Dominant</text>
              {#each cycleSeries as pt, idx}
                {@const cx = 46 + idx * 78}
                {@const cy = 72 - (idx === cycleSeries.length - 1 ? rhino.nasalPartitionRatio : pt.npr) * 52}
                {#if idx > 0}
                  {@const px = 46 + (idx - 1) * 78}
                  {@const py = 72 - cycleSeries[idx - 1].npr * 52}
                  <line x1={px} y1={py} x2={cx} y2={cy} stroke="#10b981" stroke-width="2.4" />
                {/if}
                <circle cx={cx} cy={cy} r="5.5" fill={idx === cycleSeries.length - 1 ? '#06b6d4' : '#10b981'} />
                <text x={cx - 12} y="88" fill="#94a3b8" font-size="8.5" font-family="monospace">{pt.hr}h</text>
              {/each}
            </svg>
          </div>
          <div class="section-subtitle" style="margin-top:6px;">
            Alternating sign across 2–4 h confirms reversible turbinate cycle; NPR-locked trace signals fixed septal deviation.
          </div>
        </div>
      </div>
    </div>

    <!-- Right 5 cols: Live Interactive Parameters & NOSE/SNOT-22 Scorer -->
    <div class="col-span-5" style="display:flex;flex-direction:column;gap:16px;">
      <div class="glass-card">
        <h3 class="section-title" style="margin-bottom:10px;">Unilateral Airway &amp; Sinus Ostium Parameters</h3>

        <div class="slider-grid">
          <div>
            <div class="slider-head"><span>Left Nostril PNIF</span><strong class="mono">{leftPnifLpm} L/min</strong></div>
            <input class="immuno-range" type="range" min="10" max="120" step="1" bind:value={leftPnifLpm} />
          </div>
          <div>
            <div class="slider-head"><span>Right Nostril PNIF</span><strong class="mono">{rightPnifLpm} L/min</strong></div>
            <input class="immuno-range" type="range" min="10" max="120" step="1" bind:value={rightPnifLpm} />
          </div>
          <div>
            <div class="slider-head"><span>Maxillary Ostium Area (A_ostium)</span><strong class="mono">{ostiumAreaMm2.toFixed(2)} mm²</strong></div>
            <input class="immuno-range" type="range" min="0.2" max="6.5" step="0.1" bind:value={ostiumAreaMm2} />
          </div>
          <div>
            <div class="slider-head"><span>Sinus Cavity Volume (V_sinus)</span><strong class="mono">{sinusVolumeCm3} cm³</strong></div>
            <input class="immuno-range" type="range" min="6" max="28" step="0.5" bind:value={sinusVolumeCm3} />
          </div>
          <div>
            <div class="slider-head"><span>Nasal Hum Fundamental</span><strong class="mono">{humFundamentalHz} Hz</strong></div>
            <input class="immuno-range" type="range" min="110" max="240" step="2" bind:value={humFundamentalHz} />
          </div>
          <div>
            <div class="slider-head"><span>Barometric Pressure / Air Density</span><strong class="mono">{barometricHpa} hPa</strong></div>
            <input class="immuno-range" type="range" min="780" max="1040" step="1" bind:value={barometricHpa} />
          </div>
        </div>

        {#if rbacRole === 'allergist' || rbacRole === 'admin'}
          <div class="pro-md-box">
            <span class="pill pill-violet mono">PRO MD UNLOCKED · RAW ROHRER COEFFICIENTS</span>
            <div class="grid-2" style="margin-top:8px;">
              <div>
                <div class="slider-head"><span>k₁ Left (Laminar)</span><strong class="mono">{k1Left.toFixed(3)}</strong></div>
                <input class="immuno-range" type="range" min="0.04" max="0.35" step="0.005" bind:value={k1Left} />
              </div>
              <div>
                <div class="slider-head"><span>k₂ Left (Turbulent)</span><strong class="mono">{k2Left.toFixed(3)}</strong></div>
                <input class="immuno-range" type="range" min="0.06" max="0.75" step="0.01" bind:value={k2Left} />
              </div>
              <div>
                <div class="slider-head"><span>k₁ Right (Laminar)</span><strong class="mono">{k1Right.toFixed(3)}</strong></div>
                <input class="immuno-range" type="range" min="0.04" max="0.35" step="0.005" bind:value={k1Right} />
              </div>
              <div>
                <div class="slider-head"><span>k₂ Right (Turbulent)</span><strong class="mono">{k2Right.toFixed(3)}</strong></div>
                <input class="immuno-range" type="range" min="0.06" max="0.75" step="0.01" bind:value={k2Right} />
              </div>
            </div>
          </div>
        {/if}
      </div>

      <!-- Validated NOSE (0-100) & SNOT-22 Scorer -->
      <div class="glass-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <h3 class="section-title">Validated NOSE (0–100) &amp; SNOT-22 Scorer</h3>
          <span class="pill pill-cyan mono">NOSE {symptoms.noseScore}/100 · SNOT {symptoms.snot22Total}</span>
        </div>

        <div class="nose-list">
          {#each NOSE_QUESTIONS as q, idx}
            <div class="nose-row">
              <span style="font-size:0.76rem;">{q}</span>
              <select class="immuno-select mono" style="width:74px;padding:4px 6px;" bind:value={noseItems[idx]}>
                <option value={0}>0</option>
                <option value={1}>1</option>
                <option value={2}>2</option>
                <option value={3}>3</option>
                <option value={4}>4</option>
              </select>
            </div>
          {/each}
        </div>

        <div class="snot-grid">
          <div>
            <div class="slider-head"><span>Rhinologic</span><strong class="mono">{snotDomains.rhinologic}</strong></div>
            <input class="immuno-range" type="range" min="0" max="30" bind:value={snotDomains.rhinologic} />
          </div>
          <div>
            <div class="slider-head"><span>Ear / Facial</span><strong class="mono">{snotDomains.earFacial}</strong></div>
            <input class="immuno-range" type="range" min="0" max="25" bind:value={snotDomains.earFacial} />
          </div>
          <div>
            <div class="slider-head"><span>Sleep Impact</span><strong class="mono">{snotDomains.sleep}</strong></div>
            <input class="immuno-range" type="range" min="0" max="25" bind:value={snotDomains.sleep} />
          </div>
          <div>
            <div class="slider-head"><span>Extranasal</span><strong class="mono">{snotDomains.extranasal}</strong></div>
            <input class="immuno-range" type="range" min="0" max="15" bind:value={snotDomains.extranasal} />
          </div>
        </div>

        <div class="section-subtitle" style="margin-top:8px;">
          <strong>{symptoms.noseSeverity}</strong> · {symptoms.snot22Severity}
        </div>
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
  .slider-grid {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .slider-head {
    display: flex;
    justify-content: space-between;
    font-size: 0.76rem;
    color: var(--text-secondary);
    margin-bottom: 2px;
  }
  .pro-md-box {
    margin-top: 14px;
    padding: 12px;
    border-radius: 14px;
    background: rgba(139, 92, 246, 0.1);
    border: 1px solid rgba(139, 92, 246, 0.35);
  }
  .nose-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .nose-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }
  .snot-grid {
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px solid var(--border-subtle);
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
</style>
