<script>
  import { createEventDispatcher } from 'svelte';
  import {
    H1_ANTIHISTAMINE_PROFILES,
    STABILIZER_PROFILES,
    DIETARY_HISTAMINE_ITEMS,
    MAST_CELL_PRESETS,
    evaluateAcuteTryptaseRule,
    simulateMastCellRk4
  } from '$lib/engines/mastCellHistamineRk4Engine.js';
  import { saveClinicalRecord } from '$lib/db/indexedDbImmunoVault.js';

  export let rbacRole = 'patient';

  const dispatch = createEventDispatcher();

  let activePresetId = MAST_CELL_PRESETS[0].id;
  let allergenLoad = 1.25;
  let fceriHillN = 2.4;
  let fceriEc50 = 0.55;
  let baselineTryptase = 5.2;
  let manualAcuteTryptase = 17.8;
  let sampleDelayMin = 80;
  let selectedFoodIds = ['aged_cheese', 'red_wine'];
  let daoActivityPct = 55;
  let nsaidEthanolFactor = 0.65;

  let h1Drug = 'cetirizine';
  let h1Multiplier = 1;
  let famotidineMg = 0;
  let stabilizer = 'none';
  let saveMessage = '';

  function applyPreset(preset) {
    activePresetId = preset.id;
    allergenLoad = preset.allergenLoad;
    baselineTryptase = preset.baselineTryptase;
    manualAcuteTryptase = preset.manualAcuteTryptase;
    sampleDelayMin = preset.sampleDelayMin;
    selectedFoodIds = [...preset.selectedFoods];
    daoActivityPct = preset.daoActivityPct;
    nsaidEthanolFactor = preset.nsaidEthanolFactor;
    h1Drug = preset.h1Drug;
    h1Multiplier = preset.h1Multiplier;
    famotidineMg = preset.famotidineMg;
    stabilizer = preset.stabilizer;
    saveMessage = '';
  }

  function toggleFood(id) {
    if (selectedFoodIds.includes(id)) {
      selectedFoodIds = selectedFoodIds.filter((f) => f !== id);
    } else {
      selectedFoodIds = [...selectedFoodIds, id];
    }
  }

  $: dietaryHistamineMg = selectedFoodIds.reduce((sum, id) => {
    const item = DIETARY_HISTAMINE_ITEMS.find((f) => f.id === id);
    return sum + (item ? item.histamineMg : 0);
  }, 0);

  $: foodDaoBlock = selectedFoodIds.reduce((sum, id) => {
    const item = DIETARY_HISTAMINE_ITEMS.find((f) => f.id === id);
    return sum + (item ? item.daoInhibitor : 0);
  }, 0);

  $: totalDaoInhibitor = Math.min(1.5, Number((nsaidEthanolFactor + foodDaoBlock).toFixed(2)));

  $: rk4 = simulateMastCellRk4({
    allergenLoad,
    fceriHillN,
    fceriEc50,
    baselineTryptase,
    dietaryHistamineMg,
    daoActivityPct,
    ethanolNsaidInhibitor: totalDaoInhibitor,
    h1Drug,
    h1Multiplier,
    famotidineMg,
    stabilizer,
    durationHours: 24
  });

  $: manualTrypEval = evaluateAcuteTryptaseRule(baselineTryptase, manualAcuteTryptase, sampleDelayMin);

  $: dispatch('telemetry', {
    histaminePlasmaNm: rk4.peakHistamineNm,
    snapshot: {
      peakHistamineNm: rk4.peakHistamineNm,
      peakLtc4Nm: rk4.peakLtc4Nm,
      tryptaseThreshold: manualTrypEval.thresholdNgMl,
      peakTryptase: manualTrypEval.acuteTryptaseNgMl,
      h1Regimen: rk4.h1Regimen,
      h2Regimen: rk4.h2Regimen,
      h1EfficiencyPct: rk4.h1EfficiencyPct
    }
  });

  function buildSeriesPath(series, key, maxVal) {
    if (!series || !series.length) return '';
    return series
      .map((pt, i) => {
        const x = 38 + (pt.timeHr / 24) * 448;
        const y = 158 - (Math.min(maxVal, pt[key]) / maxVal) * 134;
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }

  $: histMax = Math.max(50, rk4.peakHistamineNm * 1.15);
  $: trypMax = Math.max(25, rk4.peakTryptaseNgMl * 1.2, rk4.tryptaseThresholdNgMl * 1.4);
  $: ltcMax = Math.max(6, rk4.peakLtc4Nm * 1.25);

  $: histPath = buildSeriesPath(rk4.series, 'histamineNm', histMax);
  $: trypPath = buildSeriesPath(rk4.series, 'tryptaseNgMl', trypMax);
  $: ltc4Path = buildSeriesPath(rk4.series, 'ltc4Nm', ltcMax);
  $: occUnbPath = buildSeriesPath(rk4.series, 'thetaH1UnblockedPct', 100);
  $: occBlkPath = buildSeriesPath(rk4.series, 'thetaH1Pct', 100);
  $: occH2Path = buildSeriesPath(rk4.series, 'thetaH2Pct', 100);

  async function saveRk4Run() {
    await saveClinicalRecord('mast_cell_histamine_runs', {
      presetName: rk4.h1Regimen,
      summary: `Peak Hist ${rk4.peakHistamineNm} nM | Tryptase ${manualTrypEval.acuteTryptaseNgMl}/${manualTrypEval.thresholdNgMl} ng/mL | H1 Block ${rk4.h1EfficiencyPct}%`,
      peakHistamineNm: rk4.peakHistamineNm,
      peakTryptaseNgMl: rk4.peakTryptaseNgMl,
      tryptaseThresholdNgMl: manualTrypEval.thresholdNgMl,
      peakLtc4Nm: rk4.peakLtc4Nm,
      h1Regimen: rk4.h1Regimen,
      h2Regimen: rk4.h2Regimen,
      h1EfficiencyPct: rk4.h1EfficiencyPct
    });
    saveMessage = 'Saved 24-Hour Mast-Cell RK4 Kinetics & H1/H2 Receptor Occupancy run to IndexedDB vault.';
    dispatch('vaultMutated');
  }
</script>

<div class="module-stack">
  <!-- Header & Presets -->
  <div class="glass-card">
    <div class="mod-head">
      <div>
        <span class="pill pill-violet mono">MODULE 04 · MAST-CELL DEGRANULATION RK4, TRYPTASE (1.2×+2) &amp; DAO/H1/H2 LAB</span>
        <h2 class="section-title" style="margin-top:6px;">Biphasic IgE-FcεRI Mediator Cascade, Enteral DAO Kinetics &amp; 1x–4x H1 Up-Dosing</h2>
        <p class="section-subtitle">
          9-state 4th-order Runge-Kutta (0–24 h) solving immediate histamine + α/β-tryptase vs. late-phase LTC₄/PGD₂ synthesis, Michaelis-Menten DAO clearance, and competitive Gaddum H1/H2 receptor occupancy.
        </p>
      </div>
      <button type="button" class="btn btn-primary btn-chip" on:click={saveRk4Run}>Save RK4 Run</button>
    </div>

    <div class="preset-bar">
      <span class="kpi-label">1-Tap MCAS &amp; Histamine Simulators:</span>
      {#each MAST_CELL_PRESETS as preset}
        <button
          type="button"
          class="btn btn-chip"
          class:active={activePresetId === preset.id}
          on:click={() => applyPreset(preset)}
        >
          {preset.label}
        </button>
      {/each}
    </div>

    {#if saveMessage}
      <div class="alert-banner safe" style="margin-top:10px;">{saveMessage}</div>
    {/if}
  </div>

  <!-- Live KPI Deck -->
  <div class="grid-4">
    <div class="glass-card tactile">
      <div class="kpi-label">Peak Plasma Histamine</div>
      <div class="kpi-value" style="color:{rk4.peakHistamineNm > 35 ? 'var(--accent-coral)' : 'var(--accent-cyan)'};">
        {rk4.peakHistamineNm} <small style="font-size:0.8rem;">nM</small>
      </div>
      <div class="section-subtitle mono">FcεRI Cross-Link: {rk4.fceriActivationPct}%</div>
    </div>

    <div class="glass-card tactile">
      <div class="kpi-label">Late-Phase LTC₄ Peak (4–10h)</div>
      <div class="kpi-value" style="color:var(--accent-amber);">
        {rk4.peakLtc4Nm} <small style="font-size:0.8rem;">nM</small>
      </div>
      <div class="section-subtitle mono">PGD₂: {rk4.peakPgd2Nm} nM (1000× Bronchospasm)</div>
    </div>

    <div class="glass-card tactile">
      <div class="kpi-label">H1 Receptor Shielding (Θ_H1)</div>
      <div class="kpi-value" style="color:{rk4.h1EfficiencyPct >= 80 ? 'var(--accent-emerald)' : 'var(--accent-amber)'};">
        {rk4.h1EfficiencyPct}%
      </div>
      <div class="section-subtitle mono">Histamine Θ_H1: {rk4.peakThetaH1UnblockedPct}% → {rk4.peakThetaH1Pct}%</div>
    </div>

    <div class="glass-card tactile">
      <div class="kpi-label">Effective Enteral DAO V_max</div>
      <div class="kpi-value" style="color:{rk4.daoEffectiveVmax < 1.2 ? 'var(--accent-coral)' : 'var(--accent-emerald)'};">
        {rk4.daoEffectiveVmax}
      </div>
      <div class="section-subtitle mono">Meal Load: {dietaryHistamineMg.toFixed(1)} mg · Inhib: {totalDaoInhibitor}</div>
    </div>
  </div>

  <!-- Main RK4 Oscilloscopes + Therapeutic Controls -->
  <div class="grid-12">
    <div class="col-span-7" style="display:flex;flex-direction:column;gap:16px;">
      <!-- Biphasic Mediator Cascade Plot -->
      <div class="glass-card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
          <h3 class="section-title">0–24h Biphasic Mast-Cell Cascade (RK4 Coupled ODEs)</h3>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <span class="pill pill-coral mono">Histamine (t½ 4m)</span>
            <span class="pill pill-cyan mono">Tryptase (t½ 120m)</span>
            <span class="pill pill-amber mono">Late LTC₄/PGD₂ (4–10h)</span>
          </div>
        </div>
        <div class="scope-frame">
          <svg viewBox="0 0 500 180" width="100%" height="180" role="img" aria-label="24-Hour Mast Cell Mediator Cascade RK4 Plot">
            <!-- Golden Tryptase Window 0.25h - 3h -->
            <rect x="42" y="20" width="52" height="138" fill="rgba(6,182,212,0.12)" />
            <text x="45" y="32" fill="#06b6d4" font-size="8" font-family="monospace">GOLDEN TRYPTASE</text>
            <!-- Late-phase 4h - 10h -->
            <rect x="112" y="20" width="112" height="138" fill="rgba(245,158,11,0.09)" />
            <text x="118" y="32" fill="#f59e0b" font-size="8" font-family="monospace">LATE-PHASE LTC4 / PGD2</text>
            {#each [44, 82, 120, 158] as gy}
              <line x1="38" y1={gy} x2="486" y2={gy} stroke="rgba(148,163,184,0.15)" stroke-dasharray="3 3" />
            {/each}
            <path d={histPath} fill="none" stroke="#f43f5e" stroke-width="2.6" />
            <path d={trypPath} fill="none" stroke="#06b6d4" stroke-width="2.4" />
            <path d={ltc4Path} fill="none" stroke="#f59e0b" stroke-width="2.5" stroke-dasharray="6 3" />
            <text x="38" y="174" fill="#94a3b8" font-size="9" font-family="monospace">0h</text>
            <text x="148" y="174" fill="#94a3b8" font-size="9" font-family="monospace">6h</text>
            <text x="258" y="174" fill="#94a3b8" font-size="9" font-family="monospace">12h</text>
            <text x="368" y="174" fill="#94a3b8" font-size="9" font-family="monospace">18h</text>
            <text x="466" y="174" fill="#94a3b8" font-size="9" font-family="monospace">24h</text>
          </svg>
        </div>
      </div>

      <!-- Competitive Gaddum / Hill-Langmuir H1 & H2 Receptor Occupancy Plot -->
      <div class="glass-card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
          <h3 class="section-title">Competitive Gaddum / Hill-Langmuir H1 &amp; H2 Receptor Occupancy (Θ)</h3>
          <span class="pill pill-emerald mono">{rk4.h1Regimen} + {rk4.h2Regimen}</span>
        </div>
        <div class="scope-frame">
          <svg viewBox="0 0 500 175" width="100%" height="165" role="img" aria-label="H1 and H2 Competitive Receptor Occupancy Plot">
            {#each [38, 78, 118, 158] as gy}
              <line x1="38" y1={gy} x2="486" y2={gy} stroke="rgba(148,163,184,0.15)" stroke-dasharray="3 3" />
            {/each}
            <text x="6" y="42" fill="#94a3b8" font-size="8.5" font-family="monospace">90%</text>
            <text x="6" y="82" fill="#94a3b8" font-size="8.5" font-family="monospace">60%</text>
            <text x="6" y="122" fill="#94a3b8" font-size="8.5" font-family="monospace">30%</text>
            <path d={occUnbPath} fill="none" stroke="#f43f5e" stroke-width="2.2" stroke-dasharray="5 3" />
            <path d={occBlkPath} fill="none" stroke="#10b981" stroke-width="2.8" />
            <path d={occH2Path} fill="none" stroke="#8b5cf6" stroke-width="2.2" />
            <text x="38" y="171" fill="#94a3b8" font-size="9" font-family="monospace">Red Dashed = Unblocked Θ_H1 | Emerald = Protected Θ_H1 | Violet = Θ_H2</text>
          </svg>
        </div>

        <!-- EAACI 0x -> 1x -> 2x -> 4x Up-Dosing Comparison Strip -->
        <div class="updose-grid">
          {#each rk4.updoseComparison as row}
            <button
              type="button"
              class="updose-card"
              class:active={h1Multiplier === row.multiplier}
              on:click={() => (h1Multiplier = row.multiplier)}
            >
              <div class="mono" style="font-weight:800;color:var(--accent-cyan);">{row.multiplier}× ({row.doseMg} mg)</div>
              <div class="mono" style="font-size:0.72rem;">Θ_H1: {row.histamineH1OccupancyPct}%</div>
              <div class="mono" style="font-size:0.72rem;color:var(--accent-emerald);">Shield: {row.receptorShieldPct}%</div>
            </button>
          {/each}
        </div>
      </div>
    </div>

    <!-- Right 5 cols: Therapeutic Regimen, DAO Meal Builder & Tryptase 1.2x + 2 Calculator -->
    <div class="col-span-5" style="display:flex;flex-direction:column;gap:14px;">
      <!-- Antihistamine Up-Dosing & Mast-Cell Stabilizers -->
      <div class="glass-card">
        <h3 class="section-title" style="margin-bottom:10px;">EAACI 1x–4x H1/H2 Blockade &amp; Stabilizers</h3>

        <div class="grid-2">
          <div>
            <label class="kpi-label" for="h1-drug">2nd-Gen H1 Agent</label>
            <select id="h1-drug" class="immuno-select" style="margin-top:4px;" bind:value={h1Drug}>
              {#each Object.values(H1_ANTIHISTAMINE_PROFILES) as d}
                <option value={d.id}>{d.name} (Ki {d.kiH1Nm} nM)</option>
              {/each}
            </select>
          </div>
          <div>
            <label class="kpi-label" for="stab-sel">Mast-Cell Stabilizer</label>
            <select id="stab-sel" class="immuno-select" style="margin-top:4px;" bind:value={stabilizer}>
              {#each Object.values(STABILIZER_PROFILES) as s}
                <option value={s.id}>{s.name}</option>
              {/each}
            </select>
          </div>
        </div>

        <div style="margin-top:10px;display:flex;flex-direction:column;gap:8px;">
          <div>
            <div class="slider-head"><span>Allergen / IgE-FcεRI Trigger Load</span><strong class="mono">{allergenLoad.toFixed(2)}×</strong></div>
            <input class="immuno-range" type="range" min="0" max="2.5" step="0.05" bind:value={allergenLoad} />
          </div>
          <div>
            <div class="slider-head"><span>H2 Blockade (Famotidine)</span><strong class="mono">{famotidineMg} mg</strong></div>
            <input class="immuno-range" type="range" min="0" max="80" step="20" bind:value={famotidineMg} />
          </div>
          <div>
            <div class="slider-head"><span>Intestinal DAO Activity (AOC1 Genotype)</span><strong class="mono">{daoActivityPct}%</strong></div>
            <input class="immuno-range" type="range" min="15" max="120" step="5" bind:value={daoActivityPct} />
          </div>
          <div>
            <div class="slider-head"><span>Ethanol / NSAID / Acetaldehyde DAO Block</span><strong class="mono">{nsaidEthanolFactor.toFixed(2)}</strong></div>
            <input class="immuno-range" type="range" min="0" max="1.0" step="0.05" bind:value={nsaidEthanolFactor} />
          </div>
        </div>

        <div style="margin-top:10px;">
          <div class="kpi-label" style="margin-bottom:5px;">Dietary Biogenic Amine Load ({dietaryHistamineMg.toFixed(1)} mg)</div>
          <div class="food-chips">
            {#each DIETARY_HISTAMINE_ITEMS as item}
              <button
                type="button"
                class="btn btn-chip"
                class:active={selectedFoodIds.includes(item.id)}
                on:click={() => toggleFood(item.id)}
              >
                {item.label}
              </button>
            {/each}
          </div>
        </div>

        {#if rbacRole === 'allergist' || rbacRole === 'admin'}
          <div class="pro-md-box">
            <span class="pill pill-violet mono">PRO MD UNLOCKED · FcεRI HILL CONSTANTS</span>
            <div class="grid-2" style="margin-top:8px;">
              <div>
                <div class="slider-head"><span>Hill n_H</span><strong class="mono">{fceriHillN.toFixed(1)}</strong></div>
                <input class="immuno-range" type="range" min="1.0" max="4.0" step="0.1" bind:value={fceriHillN} />
              </div>
              <div>
                <div class="slider-head"><span>EC₅₀</span><strong class="mono">{fceriEc50.toFixed(2)}</strong></div>
                <input class="immuno-range" type="range" min="0.2" max="1.5" step="0.05" bind:value={fceriEc50} />
              </div>
            </div>
          </div>
        {/if}
      </div>

      <!-- Consensus Acute Serum Tryptase 1.2x + 2.0 ng/mL Diagnostic Calculator -->
      <div class="glass-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:6px;">
          <h3 class="section-title" style="font-size:0.95rem;">MCAS Acute Serum Tryptase (1.2× + 2.0 Rule)</h3>
          <span class="pill {manualTrypEval.meetsRule ? 'pill-coral' : 'pill-emerald'} mono">
            Threshold: {manualTrypEval.thresholdNgMl} ng/mL
          </span>
        </div>

        <div class="grid-3">
          <div>
            <div class="slider-head"><span>Baseline</span><strong class="mono">{baselineTryptase}</strong></div>
            <input class="immuno-range" type="range" min="1.5" max="28" step="0.2" bind:value={baselineTryptase} />
          </div>
          <div>
            <div class="slider-head"><span>Acute Draw</span><strong class="mono">{manualAcuteTryptase}</strong></div>
            <input class="immuno-range" type="range" min="1.5" max="45" step="0.2" bind:value={manualAcuteTryptase} />
          </div>
          <div>
            <div class="slider-head"><span>Draw Delay</span><strong class="mono">{sampleDelayMin}m</strong></div>
            <input class="immuno-range" type="range" min="5" max="260" step="5" bind:value={sampleDelayMin} />
          </div>
        </div>

        <div class="alert-banner {manualTrypEval.meetsRule ? 'critical' : 'safe'}" style="margin-top:10px;font-size:0.76rem;">
          <strong>{manualTrypEval.verdict}</strong>
          <div style="margin-top:4px;">{manualTrypEval.windowAssessment}</div>
          <div style="margin-top:4px;font-weight:700;">{manualTrypEval.clonalFlag}</div>
        </div>
      </div>
    </div>
  </div>
</div>

<style>
  .module-stack { display: flex; flex-direction: column; gap: 16px; }
  .mod-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
  .preset-bar { margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--border-subtle); display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
  .slider-head { display: flex; justify-content: space-between; font-size: 0.74rem; color: var(--text-secondary); margin-bottom: 2px; }
  .updose-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin-top: 10px; }
  .updose-card { padding: 8px; border-radius: 12px; border: 1px solid var(--border-subtle); background: var(--surface-input); color: var(--text-primary); cursor: pointer; text-align: left; display: flex; flex-direction: column; gap: 2px; transition: all 0.16s ease; }
  .updose-card.active { border-color: var(--accent-cyan); background: rgba(6, 182, 212, 0.16); }
  .food-chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .pro-md-box { margin-top: 12px; padding: 10px; border-radius: 12px; background: rgba(139, 92, 246, 0.1); border: 1px solid rgba(139, 92, 246, 0.35); }
  @media (max-width: 640px) {
    .updose-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
</style>
