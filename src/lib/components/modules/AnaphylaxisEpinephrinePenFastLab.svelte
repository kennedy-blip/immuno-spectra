<script>
  import { createEventDispatcher, onDestroy } from 'svelte';
  import {
    ANAPHYLAXIS_SIM_PRESETS,
    DIFFERENTIAL_MATRIX,
    BETA_LACTAM_12,
    evaluateNiaidAnaphylaxis,
    simulateEpinephrinePk,
    evaluatePenFast,
    evaluateBetaLactamPair
  } from '$lib/engines/anaphylaxisPenFastEngine.js';
  import { saveClinicalRecord } from '$lib/db/indexedDbImmunoVault.js';

  const dispatch = createEventDispatcher();

  // NIAID triage state (starts in safe baseline; 1-tap presets trigger live scenarios)
  let activePresetId = 'custom';
  let exposureContext = 'likely';
  let skinMucosal = true;
  let respiratory = false;
  let cardiovascularHypotension = false;
  let persistentGi = false;
  let sbpMmhg = 114;
  let baselineSbpMmhg = 122;
  let ageYears = 28;
  let weightKg = 70;
  let heartRateBpm = 94;

  // Epinephrine PK & Biphasic Rebound state
  let adiposeStmdMm = 12.2;
  let onBetaBlocker = false;
  let firstDoseDelayMin = 10;
  let dosesRequired = 1;
  let severeWheeze = false;
  let widePulsePressure = false;

  // Live 5-Minute (300 s) Repeat Epinephrine Countdown Timer
  let timerSeconds = 300;
  let timerRunning = false;
  let timerInterval = null;

  // PEN-FAST & 12x12 Beta-Lactam R1/R2 Side-Chain Matrix
  let fiveYearsOrLess = false;
  let anaphylaxisOrAngioedema = false;
  let severeCutaneousScar = false;
  let treatmentRequired = false;
  let culpritId = 'amox';
  let candidateId = 'cefazolin';

  let saveMessage = '';

  function applyPreset(preset) {
    activePresetId = preset.id;
    exposureContext = preset.exposureContext;
    skinMucosal = preset.skinMucosal;
    respiratory = preset.respiratory;
    cardiovascularHypotension = preset.cardiovascularHypotension;
    persistentGi = preset.persistentGi;
    sbpMmhg = preset.sbpMmhg;
    baselineSbpMmhg = preset.baselineSbpMmhg;
    ageYears = preset.ageYears;
    weightKg = preset.weightKg;
    heartRateBpm = preset.heartRateBpm;
    adiposeStmdMm = preset.adiposeStmdMm;
    onBetaBlocker = preset.onBetaBlocker;
    firstDoseDelayMin = preset.firstDoseDelayMin;
    dosesRequired = preset.dosesRequired;
    severeWheeze = preset.severeWheeze;
    widePulsePressure = preset.widePulsePressure;
    saveMessage = '';
  }

  $: niaid = evaluateNiaidAnaphylaxis({
    exposureContext,
    skinMucosal,
    respiratory,
    cardiovascularHypotension,
    persistentGi,
    sbpMmhg,
    baselineSbpMmhg,
    ageYears,
    heartRateBpm
  });

  $: epiPk = simulateEpinephrinePk({
    weightKg,
    ageYears,
    adiposeStmdMm,
    onBetaBlocker,
    firstDoseDelayMin,
    dosesRequired,
    severeWheeze,
    widePulsePressure
  });

  $: penFast = evaluatePenFast({
    fiveYearsOrLess,
    anaphylaxisOrAngioedema,
    severeCutaneousScar,
    treatmentRequired,
    culpritId,
    candidateId
  });

  $: dispatch('telemetry', {
    anaphylaxisAlert: niaid.anaphylaxisPositive ? 1.0 : 0.0,
    snapshot: {
      anaphylaxisPositive: niaid.anaphylaxisPositive,
      exactDoseMg: epiPk.exactDoseMg,
      deviceTier: epiPk.deviceTier,
      penFastScore: penFast.score,
      penFastTier: penFast.tier
    }
  });

  function buildPkPath(curve, key) {
    if (!curve || !curve.length) return '';
    return curve
      .map((pt, idx) => {
        const x = 42 + (pt.timeMin / 180) * 442;
        const y = 160 - (Math.min(540, pt[key]) / 540) * 138;
        return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }

  $: imPath = buildPkPath(epiPk.pkCurve, 'imThigh');
  $: neffyPath = buildPkPath(epiPk.pkCurve, 'intranasalNeffy');
  $: subqPath = buildPkPath(epiPk.pkCurve, 'subqDeltoid');

  function toggleRepeatTimer() {
    if (timerRunning) {
      clearInterval(timerInterval);
      timerRunning = false;
      return;
    }
    if (timerSeconds <= 0) timerSeconds = 300;
    timerRunning = true;
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try { navigator.vibrate([30, 40, 30]); } catch {}
    }
    timerInterval = setInterval(() => {
      timerSeconds -= 1;
      if (timerSeconds <= 0) {
        clearInterval(timerInterval);
        timerRunning = false;
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          try { navigator.vibrate([120, 80, 120, 80, 120]); } catch {}
        }
      }
    }, 1000);
  }

  function resetRepeatTimer() {
    clearInterval(timerInterval);
    timerRunning = false;
    timerSeconds = 300;
  }

  $: timerDisplay = `${String(Math.floor(timerSeconds / 60)).padStart(2, '0')}:${String(timerSeconds % 60).padStart(2, '0')}`;

  function selectMatrixCell(rowId, colId) {
    culpritId = rowId;
    candidateId = colId;
  }

  async function saveTriageRecord() {
    await saveClinicalRecord('anaphylaxis_penfast_records', {
      presetName: niaid.anaphylaxisPositive ? 'Anaphylaxis Triage Event' : 'PEN-FAST & Epinephrine Shield',
      summary: `NIAID: ${niaid.urgencyCode} | Epi ${epiPk.exactDoseMg} mg | PEN-FAST ${penFast.score}/5 (${culpritId}→${candidateId}: ${penFast.pairEval.label})`,
      anaphylaxisPositive: niaid.anaphylaxisPositive,
      exactDoseMg: epiPk.exactDoseMg,
      biphasicScore: epiPk.biphasicScore,
      penFastScore: penFast.score,
      culpritId,
      candidateId
    });
    saveMessage = 'Saved Anaphylaxis Triage, Epinephrine PK & PEN-FAST Clearance record to IndexedDB vault.';
    dispatch('vaultMutated');
  }

  onDestroy(() => {
    if (timerInterval) clearInterval(timerInterval);
  });
</script>

<div class="module-stack">
  <!-- Header & 1-Tap Emergency Simulators -->
  <div class="glass-card">
    <div class="mod-head">
      <div>
        <span class="pill pill-coral mono">MODULE 03 · NIAID ANAPHYLAXIS SHIELD, EPINEPHRINE PK &amp; PEN-FAST DE-LABELER</span>
        <h2 class="section-title" style="margin-top:6px;">Sampson 3-Criteria Triage, IM/Intranasal Epinephrine PK &amp; 12×12 β-Lactam Matrix</h2>
        <p class="section-subtitle">
          Rapid &lt; 5 s anaphylaxis vs. vasovagal differentiation, exact 0.01 mg/kg epinephrine dosing with STMD needle depth check, biphasic rebound scoring, and R1/R2 penicillin de-labeling.
        </p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn {timerRunning ? 'btn-danger' : 'btn-chip'}" on:click={toggleRepeatTimer}>
          5-Min Epi Timer: <span class="mono">{timerDisplay}</span>
        </button>
        <button type="button" class="btn btn-chip" on:click={resetRepeatTimer}>Reset Timer</button>
        <button type="button" class="btn btn-primary btn-chip" on:click={saveTriageRecord}>Save Record</button>
      </div>
    </div>

    <div class="preset-bar">
      <span class="kpi-label">1-Tap Acute Triage Simulators:</span>
      {#each ANAPHYLAXIS_SIM_PRESETS as preset}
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

  <!-- Live NIAID / WAO Verdict Banner -->
  <div class="alert-banner {niaid.anaphylaxisPositive ? 'critical' : niaid.vasovagalLikely ? 'warning' : 'safe'}">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
      <strong style="font-size:0.95rem;">
        {niaid.anaphylaxisPositive ? '🚨 NIAID/WAO ANAPHYLAXIS POSITIVE' : niaid.vasovagalLikely ? '⚠️ VASOVAGAL SYNCOPE PATTERN' : '✅ BELOW ANAPHYLAXIS THRESHOLD'}
      </strong>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <span class="pill {niaid.criteriaMet.criterion1 ? 'pill-coral' : ''} mono">C1: {niaid.criteriaMet.criterion1 ? 'MET' : 'NO'}</span>
        <span class="pill {niaid.criteriaMet.criterion2 ? 'pill-coral' : ''} mono">C2: {niaid.criteriaMet.criterion2 ? 'MET' : 'NO'}</span>
        <span class="pill {niaid.criteriaMet.criterion3 ? 'pill-coral' : ''} mono">C3: {niaid.criteriaMet.criterion3 ? 'MET' : 'NO'}</span>
      </div>
    </div>
    <p style="margin:6px 0 0;">{niaid.recommendedAction}</p>
    {#if niaid.anaphylaxisPositive}
      <p style="margin:6px 0 0;font-weight:700;color:var(--accent-coral);">{epiPk.postureAlert}</p>
    {/if}
  </div>

  <!-- NIAID Symptom Triage + Weight-Based Epinephrine PK Curve -->
  <div class="grid-12">
    <div class="col-span-5 glass-card">
      <h3 class="section-title" style="margin-bottom:10px;">NIAID / WAO 3-Criteria Rapid Assessment</h3>

      <div style="margin-bottom:10px;">
        <label class="kpi-label" for="exp-ctx">Allergen Exposure Context</label>
        <select id="exp-ctx" class="immuno-select" style="margin-top:4px;" bind:value={exposureContext}>
          <option value="unknown">Criterion 1: Unknown Allergen Exposure</option>
          <option value="likely">Criterion 2: Likely Allergen Exposure (2+ Systems)</option>
          <option value="known">Criterion 3: Known Allergen for This Patient</option>
        </select>
      </div>

      <div class="organ-checks">
        <label class="check-pill"><input type="checkbox" bind:checked={skinMucosal} /> Skin / Mucosal (Hives, Flushing, Lip/Tongue Angioedema)</label>
        <label class="check-pill"><input type="checkbox" bind:checked={respiratory} /> Respiratory Compromise (Wheeze, Stridor, Dyspnea, SpO2 &lt;92%)</label>
        <label class="check-pill"><input type="checkbox" bind:checked={cardiovascularHypotension} /> Cardiovascular Collapse / Syncope / Hypotonia</label>
        <label class="check-pill"><input type="checkbox" bind:checked={persistentGi} /> Persistent Crampy GI Pain / Repetitive Vomiting</label>
      </div>

      <div class="grid-2" style="margin-top:12px;">
        <div>
          <div class="slider-head"><span>Weight</span><strong class="mono">{weightKg} kg</strong></div>
          <input class="immuno-range" type="range" min="7" max="140" step="1" bind:value={weightKg} />
        </div>
        <div>
          <div class="slider-head"><span>Age</span><strong class="mono">{ageYears} yrs</strong></div>
          <input class="immuno-range" type="range" min="1" max="85" step="1" bind:value={ageYears} />
        </div>
        <div>
          <div class="slider-head"><span>Current SBP</span><strong class="mono">{sbpMmhg} mmHg</strong></div>
          <input class="immuno-range" type="range" min="55" max="155" step="1" bind:value={sbpMmhg} />
        </div>
        <div>
          <div class="slider-head"><span>Heart Rate</span><strong class="mono">{heartRateBpm} bpm</strong></div>
          <input class="immuno-range" type="range" min="38" max="175" step="1" bind:value={heartRateBpm} />
        </div>
        <div>
          <div class="slider-head"><span>Thigh Adipose STMD</span><strong class="mono">{adiposeStmdMm} mm</strong></div>
          <input class="immuno-range" type="range" min="5" max="28" step="0.4" bind:value={adiposeStmdMm} />
        </div>
        <div>
          <div class="slider-head"><span>1st Dose Delay</span><strong class="mono">{firstDoseDelayMin} min</strong></div>
          <input class="immuno-range" type="range" min="2" max="60" step="1" bind:value={firstDoseDelayMin} />
        </div>
      </div>

      <div class="check-inline" style="margin-top:10px;">
        <label class="check-pill"><input type="checkbox" bind:checked={onBetaBlocker} /> On β-Blocker (Glucagon Flag)</label>
        <label class="check-pill"><input type="checkbox" bind:checked={severeWheeze} /> Severe Wheezing</label>
        <label class="check-pill"><input type="checkbox" bind:checked={widePulsePressure} /> Wide Pulse Pressure</label>
        <label class="check-pill">
          <span>Doses Given:</span>
          <select class="immuno-select mono" style="width:58px;padding:2px 5px;" bind:value={dosesRequired}>
            <option value={1}>1</option>
            <option value={2}>2</option>
            <option value={3}>3+</option>
          </select>
        </label>
      </div>
    </div>

    <!-- Epinephrine 2-Compartment PK Plot & Dosing Shield -->
    <div class="col-span-7 glass-card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
        <div>
          <h3 class="section-title">2-Compartment Epinephrine Plasma Concentration C_epi(t) (0–180 min)</h3>
          <p class="section-subtitle">
            Dose (0.01 mg/kg, 1:1000): <strong class="mono" style="color:var(--accent-cyan);">{epiPk.exactDoseMg} mg ({epiPk.volumeMl} mL)</strong> · {epiPk.deviceTier}
          </p>
        </div>
        <span class="pill {epiPk.stmdWarning ? 'pill-coral' : 'pill-emerald'} mono">
          Needle {epiPk.needleLengthMm} mm vs STMD {epiPk.adiposeStmdMm} mm
        </span>
      </div>

      <div class="scope-frame">
        <svg viewBox="0 0 500 185" width="100%" height="185" role="img" aria-label="2-Compartment Epinephrine Pharmacokinetics Plot">
          {#each [40, 80, 120, 160] as gy}
            <line x1="42" y1={gy} x2="484" y2={gy} stroke="rgba(148,163,184,0.16)" stroke-dasharray="3 3" />
          {/each}
          <text x="6" y="44" fill="#94a3b8" font-size="8.5" font-family="monospace">450</text>
          <text x="6" y="84" fill="#94a3b8" font-size="8.5" font-family="monospace">300</text>
          <text x="6" y="124" fill="#94a3b8" font-size="8.5" font-family="monospace">150</text>
          <text x="6" y="164" fill="#94a3b8" font-size="8.5" font-family="monospace">pg/mL</text>

          <path d={imPath} fill="none" stroke="#10b981" stroke-width="2.8" />
          <path d={neffyPath} fill="none" stroke="#06b6d4" stroke-width="2.5" stroke-dasharray="6 3" />
          <path d={subqPath} fill="none" stroke="#f43f5e" stroke-width="2.2" stroke-dasharray="3 3" />

          <text x="42" y="178" fill="#94a3b8" font-size="9" font-family="monospace">0 min</text>
          <text x="150" y="178" fill="#94a3b8" font-size="9" font-family="monospace">45 min</text>
          <text x="260" y="178" fill="#94a3b8" font-size="9" font-family="monospace">90 min</text>
          <text x="370" y="178" fill="#94a3b8" font-size="9" font-family="monospace">135 min</text>
          <text x="454" y="178" fill="#94a3b8" font-size="9" font-family="monospace">180m</text>
        </svg>
      </div>

      <div class="grid-3" style="margin-top:10px;">
        <div class="mini-kpi">
          <span class="kpi-label" style="color:var(--accent-emerald);">IM Vastus Lateralis</span>
          <strong class="mono">{epiPk.peaks.imThigh.cmax} pg/mL @ {epiPk.peaks.imThigh.tmax}m</strong>
        </div>
        <div class="mini-kpi">
          <span class="kpi-label" style="color:var(--accent-cyan);">Intranasal Neffy 2 mg</span>
          <strong class="mono">{epiPk.peaks.intranasalNeffy.cmax} pg/mL @ {epiPk.peaks.intranasalNeffy.tmax}m</strong>
        </div>
        <div class="mini-kpi">
          <span class="kpi-label" style="color:var(--accent-coral);">SubQ Deltoid (Trap)</span>
          <strong class="mono">{epiPk.peaks.subqDeltoid.cmax} pg/mL @ {epiPk.peaks.subqDeltoid.tmax}m</strong>
        </div>
      </div>

      {#if epiPk.stmdWarning}
        <div class="alert-banner critical" style="margin-top:10px;">
          <strong>⚠️ STMD NEEDLE-DEPTH WARNING (+{epiPk.stmdDeficitMm} mm Adipose Excess):</strong> Skin-to-muscle depth ({epiPk.adiposeStmdMm} mm) exceeds standard {epiPk.needleLengthMm} mm auto-injector needle! Subcutaneous α₁-vasoconstriction delays IM peak — use Neffy 2 mg Intranasal (needle-free) or manual 1.5-inch (38 mm) IM syringe!
        </div>
      {/if}

      {#if epiPk.onBetaBlocker}
        <div class="alert-banner warning" style="margin-top:10px;">
          {epiPk.glucagonProtocol}
        </div>
      {/if}

      <div class="alert-banner {epiPk.biphasicLevel}" style="margin-top:10px;">
        <strong>Biphasic Anaphylaxis Rebound Predictor (4–12 h Wave · Score {epiPk.biphasicScore}/6):</strong> {epiPk.biphasicTier}
        {#if epiPk.biphasicDrivers.length > 0}
          <div class="mono" style="font-size:0.72rem;margin-top:4px;">Drivers: {epiPk.biphasicDrivers.join(' · ')}</div>
        {/if}
      </div>
    </div>
  </div>

  <!-- Anaphylaxis vs Vasovagal vs Vocal Cord Dysfunction Differential Table -->
  <div class="glass-card">
    <h3 class="section-title" style="margin-bottom:8px;">Emergency Differential: Anaphylaxis vs. Vasovagal Syncope vs. Vocal Cord Dysfunction (ILO)</h3>
    <div class="immuno-table-wrap">
      <table class="immuno-table">
        <thead>
          <tr>
            <th>Clinical Domain</th>
            <th style="color:var(--accent-coral);">Acute Anaphylaxis</th>
            <th style="color:var(--accent-amber);">Vasovagal Syncope</th>
            <th style="color:var(--accent-cyan);">Vocal Cord Dysfunction (ILO)</th>
          </tr>
        </thead>
        <tbody>
          {#each DIFFERENTIAL_MATRIX as row}
            <tr>
              <td><strong>{row.feature}</strong></td>
              <td>{row.anaphylaxis}</td>
              <td>{row.vasovagal}</td>
              <td>{row.vcdIlo}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </div>

  <!-- PEN-FAST Penicillin De-Labeler + 12x12 Beta-Lactam R1/R2 Cross-Reactivity Matrix -->
  <div class="glass-card">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:12px;">
      <div>
        <span class="pill pill-emerald mono">PEN-FAST DE-LABELER (90% FALSE-POSITIVE RATE) &amp; 12×12 β-LACTAM R1/R2 MATRIX</span>
        <h3 class="section-title" style="margin-top:6px;">Penicillin Allergy Risk Stratification &amp; Side-Chain Structural Cross-Reactivity</h3>
      </div>
      <span class="pill pill-{penFast.riskBadge} mono" style="font-size:0.84rem;">
        PEN-FAST {penFast.score}/5 · {penFast.tier}
      </span>
    </div>

    <div class="grid-12">
      <div class="col-span-5" style="display:flex;flex-direction:column;gap:10px;">
        <label class="check-pill"><input type="checkbox" bind:checked={fiveYearsOrLess} /> <strong>F</strong> — Five years or less since reaction (+2 pts)</label>
        <label class="check-pill"><input type="checkbox" bind:checked={anaphylaxisOrAngioedema} /> <strong>A</strong> — Anaphylaxis or Angioedema (+2 pts)</label>
        <label class="check-pill"><input type="checkbox" bind:checked={severeCutaneousScar} /> <strong>S</strong> — Severe Cutaneous Reaction: SJS / TEN / DRESS / AGEP (+2 pts &amp; Contraindication)</label>
        <label class="check-pill"><input type="checkbox" bind:checked={treatmentRequired} /> <strong>T</strong> — Treatment required for index reaction (+1 pt)</label>

        <div class="alert-banner {penFast.riskBadge === 'coral' ? 'critical' : penFast.riskBadge === 'amber' ? 'warning' : 'safe'}">
          <strong>{penFast.positiveProb}</strong>
          <p style="margin:5px 0 0;">{penFast.pathway}</p>
        </div>

        <div class="glass-card" style="padding:12px;">
          <div class="kpi-label">Selected Drug Pair Inspection</div>
          <div style="display:flex;align-items:center;gap:8px;margin-top:6px;flex-wrap:wrap;">
            <select class="immuno-select" style="width:auto;flex:1;" bind:value={culpritId}>
              {#each BETA_LACTAM_12 as a}
                <option value={a.id}>Culprit: {a.name}</option>
              {/each}
            </select>
            <span class="mono">→</span>
            <select class="immuno-select" style="width:auto;flex:1;" bind:value={candidateId}>
              {#each BETA_LACTAM_12 as a}
                <option value={a.id}>Rx: {a.name}</option>
              {/each}
            </select>
          </div>
          <div class="alert-banner {penFast.pairEval.color === 'coral' ? 'critical' : penFast.pairEval.color === 'amber' ? 'warning' : 'safe'}" style="margin-top:8px;font-size:0.78rem;">
            <strong>{penFast.pairEval.label} (~{penFast.pairEval.riskPct}% Cross-Reactivity):</strong> {penFast.pairEval.rationale}
          </div>
        </div>
      </div>

      <!-- Interactive 12x12 Beta-Lactam R1/R2 Matrix -->
      <div class="col-span-7">
        <div class="section-subtitle" style="margin-bottom:6px;">
          Click any cell in the <strong>12×12 β-Lactam R1/R2 Matrix</strong> (Rows = Index Culprit, Columns = Candidate Antibiotic). Notice <strong>Cefazolin (0% R1 homology)</strong> vs. <strong>Ceftazidime ↔ Aztreonam (Identical R1 Trap!)</strong>.
        </div>
        <div class="matrix-scroll">
          <table class="bl-matrix mono">
            <thead>
              <tr>
                <th>Culprit \ Rx</th>
                {#each BETA_LACTAM_12 as col}
                  <th title={col.name}>{col.short}</th>
                {/each}
              </tr>
            </thead>
            <tbody>
              {#each BETA_LACTAM_12 as row}
                <tr>
                  <th title={row.name}>{row.short}</th>
                  {#each BETA_LACTAM_12 as col}
                    {@const cell = evaluateBetaLactamPair(row.id, col.id, severeCutaneousScar)}
                    {@const selected = culpritId === row.id && candidateId === col.id}
                    <td>
                      <button
                        type="button"
                        class="m-cell m-{cell.color}"
                        class:selected
                        title="{row.name} → {col.name}: {cell.label} ({cell.riskPct}%)"
                        on:click={() => selectMatrixCell(row.id, col.id)}
                      >
                        {cell.code === 'IDENTICAL' ? '■' : cell.color === 'emerald' ? '✓' : cell.color === 'amber' ? '!' : '✕'}
                      </button>
                    </td>
                  {/each}
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</div>

<style>
  .module-stack { display: flex; flex-direction: column; gap: 16px; }
  .mod-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
  .preset-bar { margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--border-subtle); display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
  .organ-checks { display: flex; flex-direction: column; gap: 7px; }
  .check-inline { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; }
  .check-pill { display: flex; align-items: center; gap: 8px; padding: 7px 10px; border-radius: 10px; background: var(--surface-input); border: 1px solid var(--border-subtle); font-size: 0.76rem; cursor: pointer; }
  .slider-head { display: flex; justify-content: space-between; font-size: 0.74rem; color: var(--text-secondary); margin-bottom: 2px; }
  .mini-kpi { padding: 8px 10px; border-radius: 10px; background: var(--surface-input); border: 1px solid var(--border-subtle); display: flex; flex-direction: column; gap: 3px; font-size: 0.78rem; }
  .matrix-scroll { overflow-x: auto; border-radius: 12px; border: 1px solid var(--border-subtle); background: var(--surface-input); padding: 6px; }
  .bl-matrix { border-collapse: collapse; width: 100%; font-size: 0.66rem; }
  .bl-matrix th { padding: 4px 3px; text-align: center; color: var(--text-secondary); white-space: nowrap; }
  .bl-matrix td { padding: 2px; text-align: center; }
  .m-cell { width: 28px; height: 24px; border-radius: 6px; border: 1px solid transparent; cursor: pointer; font-weight: 800; font-size: 0.72rem; transition: transform 0.14s ease; }
  .m-cell:hover { transform: scale(1.12); }
  .m-cell.selected { outline: 2px solid #ffffff; transform: scale(1.14); }
  .m-emerald { background: rgba(16, 185, 129, 0.22); color: #34d399; border-color: rgba(16, 185, 129, 0.4); }
  .m-amber { background: rgba(245, 158, 11, 0.24); color: #fbbf24; border-color: rgba(245, 158, 11, 0.45); }
  .m-coral { background: rgba(244, 63, 94, 0.25); color: #fb7185; border-color: rgba(244, 63, 94, 0.48); }
  @media (max-width: 640px) {
    .check-inline { grid-template-columns: 1fr; }
  }
</style>
