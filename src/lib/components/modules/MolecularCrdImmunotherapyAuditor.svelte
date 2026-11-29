<script>
  import { createEventDispatcher } from 'svelte';
  import {
    CRD_COMPONENT_CATALOG,
    CRD_CLINICAL_SCENARIOS,
    AUDIT_SERVICE_CATALOG,
    evaluateMolecularCrd,
    auditImmunotherapyQuote
  } from '$lib/engines/molecularCrdAuditorEngine.js';

  export let rbacRole = 'patient';

  const dispatch = createEventDispatcher();

  let activeScenarioId = CRD_CLINICAL_SCENARIOS[0].id;
  let totalIgeKuL = 240;
  let wholeExtractHint = CRD_CLINICAL_SCENARIOS[0].wholeExtractHint;
  let componentLevels = { ...CRD_CLINICAL_SCENARIOS[0].levels };

  // CPT 95165 / Allergy Quote Auditor state
  let serviceCode = 'CPT_95165';
  let billedUnits = 100;
  let billedTotalUsd = 3850;
  let vialVolumeMl = 10.0;
  let numVials = 2;
  let clinicDoseVolumeMl = 0.2;
  let geographicGpci = 1.0;
  let copiedAppeal = false;

  function applyScenario(scenario) {
    activeScenarioId = scenario.id;
    totalIgeKuL = scenario.totalIge;
    wholeExtractHint = scenario.wholeExtractHint;
    componentLevels = {};
    for (const c of CRD_COMPONENT_CATALOG) {
      componentLevels[c.key] = scenario.levels[c.key] ?? 0.0;
    }
  }

  function selectAuditService(code) {
    serviceCode = code;
    const meta = AUDIT_SERVICE_CATALOG.find((s) => s.code === code);
    if (meta) {
      billedUnits = meta.defaultUnits;
      billedTotalUsd = meta.defaultBilledUsd;
    }
    copiedAppeal = false;
  }

  // Initialize full componentLevels map cleanly
  for (const c of CRD_COMPONENT_CATALOG) {
    if (componentLevels[c.key] === undefined) componentLevels[c.key] = 0.0;
  }

  $: crdEval = evaluateMolecularCrd(componentLevels, totalIgeKuL);

  $: quoteAudit = auditImmunotherapyQuote({
    serviceCode,
    billedUnits,
    billedTotalUsd,
    vialVolumeMl,
    numVials,
    clinicDoseVolumeMl,
    geographicGpci
  });

  $: dispatch('telemetry', {
    snapshot: {
      overallRiskTier: crdEval.overallRiskTier,
      epinephrineIndicated: crdEval.epinephrineIndicated,
      auditService: quoteAudit.serviceCode,
      billedUsd: quoteAudit.billedTotalUsd,
      fairUsd: quoteAudit.fairBenchmarkUsd,
      overchargeUsd: quoteAudit.overchargeUsd
    }
  });

  async function copyAppealText() {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(quoteAudit.appealCitation);
        copiedAppeal = true;
        setTimeout(() => (copiedAppeal = false), 2200);
      } catch {
        copiedAppeal = false;
      }
    }
  }

  function tierPill(tier) {
    if (tier === 'NEGATIVE') return '';
    if (tier.startsWith('LOW_')) return 'pill-emerald';
    if (tier.startsWith('INTERMEDIATE_')) return 'pill-amber';
    return 'pill-coral';
  }
</script>

<div class="module-stack">
  <!-- Header & 1-Tap CRD Scenarios -->
  <div class="glass-card">
    <div class="mod-head">
      <div>
        <span class="pill pill-cyan mono">MODULE 05 · MOLECULAR CRD (2S ALBUMIN vs PR-10) &amp; CPT 95165 QUOTE AUDITOR</span>
        <h2 class="section-title" style="margin-top:6px;">Component-Resolved Diagnostics (ImmunoCAP sIgE) &amp; Allergy Billing Overcharge Auditor</h2>
        <p class="section-subtitle">
          Decode whole-extract IgE panic by separating benign heat-labile PR-10 Oral Allergy Syndrome from heat-stable 2S Albumin anaphylaxis &amp; Alpha-Gal, plus audit $2,800–$5,500 CPT 95165 allergy-shot bills.
        </p>
      </div>
      <span class="pill pill-{crdEval.badgeColor} mono">
        {crdEval.epinephrineIndicated ? 'EPINEPHRINE INDICATED' : 'LOW SYSTEMIC RISK'}
      </span>
    </div>

    <div class="preset-bar">
      <span class="kpi-label">1-Tap Molecular CRD Clinical Cases:</span>
      {#each CRD_CLINICAL_SCENARIOS as sc}
        <button
          type="button"
          class="btn btn-chip"
          class:active={activeScenarioId === sc.id}
          on:click={() => applyScenario(sc)}
        >
          {sc.label}
        </button>
      {/each}
    </div>
  </div>

  <!-- CRD Verdict Banner -->
  <div class="alert-banner {crdEval.badgeColor === 'coral' ? 'critical' : crdEval.badgeColor === 'amber' ? 'warning' : 'safe'}">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
      <strong>{crdEval.summaryTitle}</strong>
      <span class="mono" style="font-size:0.75rem;">{wholeExtractHint} · Total IgE: {totalIgeKuL} kU/L</span>
    </div>
    <p style="margin:6px 0 0;">{crdEval.summaryDetail}</p>
  </div>

  <!-- Molecular CRD Panel Table + Interactive Sliders -->
  <div class="glass-card">
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:10px;">
      <h3 class="section-title">Molecular Allergen Component Superfamily Stratifier (ImmunoCAP sIgE kU_A/L)</h3>
      <div style="display:flex;align-items:center;gap:10px;">
        <label class="kpi-label" for="tot-ige">Total IgE (kU/L):</label>
        <input id="tot-ige" class="immuno-input mono" style="width:94px;" type="number" min="5" max="5000" bind:value={totalIgeKuL} />
      </div>
    </div>

    <div class="immuno-table-wrap">
      <table class="immuno-table">
        <thead>
          <tr>
            <th>Allergen &amp; Component</th>
            <th>Protein Superfamily</th>
            <th>Heat / Pepsin</th>
            <th>sIgE (kU_A/L)</th>
            <th>sIgE / Total</th>
            <th>Risk Stratification</th>
          </tr>
        </thead>
        <tbody>
          {#each crdEval.rows as row}
            <tr>
              <td>
                <strong>{row.component}</strong>
                <div style="font-size:0.7rem;color:var(--text-muted);">{row.allergen} (Cutoff ≥ {row.cutoff})</div>
              </td>
              <td>{row.superfamily}</td>
              <td>
                <span class="pill {row.heatStable ? 'pill-coral' : 'pill-emerald'} mono">
                  {row.heatStable ? 'STABLE' : 'LABILE'}
                </span>
              </td>
              <td>
                <div style="display:flex;align-items:center;gap:6px;min-width:136px;">
                  <input
                    class="immuno-range"
                    style="width:74px;"
                    type="range"
                    min="0"
                    max="25"
                    step="0.05"
                    bind:value={componentLevels[row.key]}
                  />
                  <span class="mono" style="font-weight:700;min-width:42px;">{row.sigeKuAL}</span>
                </div>
              </td>
              <td class="mono">{row.sigeToTotalPct}%</td>
              <td>
                <span class="pill {tierPill(row.effectiveTier)} mono">{row.effectiveTier}</span>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>

    {#if crdEval.positives.length > 0}
      <div class="pos-notes">
        {#each crdEval.positives as pos}
          <div class="pos-card">
            <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <strong>{pos.component} ({pos.sigeKuAL} kU_A/L · {pos.specificityPct}% Specificity)</strong>
              <span class="pill {tierPill(pos.effectiveTier)} mono">{pos.superfamily}</span>
            </div>
            <p class="section-subtitle" style="margin-top:4px;">{pos.clinicalAction}</p>
          </div>
        {/each}
      </div>
    {/if}
  </div>

  <!-- CPT 95165 Allergy Immunotherapy & Biologic Quote Auditor -->
  <div class="glass-card">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:12px;">
      <div>
        <span class="pill pill-amber mono">ALLERGY BILLING &amp; CPT 95165 PHANTOM-DOSE QUOTE AUDITOR</span>
        <h3 class="section-title" style="margin-top:6px;">Medicare 1.0 mL = 1 Dose Compliance Checker &amp; Biologic / EpiPen Fair-Price Engine</h3>
      </div>
      <span class="pill {quoteAudit.overchargeUsd > 150 ? 'pill-coral' : 'pill-emerald'} mono" style="font-size:0.84rem;">
        {quoteAudit.verdict} · Overcharge: ${quoteAudit.overchargeUsd.toLocaleString()}
      </span>
    </div>

    <div class="service-chips">
      {#each AUDIT_SERVICE_CATALOG as srv}
        <button
          type="button"
          class="btn btn-chip"
          class:active={serviceCode === srv.code}
          on:click={() => selectAuditService(srv.code)}
        >
          {srv.code.replace('_', ' ')}
        </button>
      {/each}
    </div>

    <div class="grid-12" style="margin-top:14px;">
      <div class="col-span-5" style="display:flex;flex-direction:column;gap:10px;">
        <div class="grid-2">
          <div>
            <label class="kpi-label" for="billed-usd">Clinic Quote ($ USD)</label>
            <input id="billed-usd" class="immuno-input mono" style="margin-top:4px;" type="number" min="0" step="25" bind:value={billedTotalUsd} />
          </div>
          <div>
            <label class="kpi-label" for="billed-units">Billed Units / Doses</label>
            <input id="billed-units" class="immuno-input mono" style="margin-top:4px;" type="number" min="1" step="1" bind:value={billedUnits} />
          </div>
        </div>

        {#if serviceCode === 'CPT_95165'}
          <div class="grid-3">
            <div>
              <div class="slider-head"><span>Vials Mixed</span><strong class="mono">{numVials}</strong></div>
              <input class="immuno-range" type="range" min="1" max="5" step="1" bind:value={numVials} />
            </div>
            <div>
              <div class="slider-head"><span>mL / Vial</span><strong class="mono">{vialVolumeMl} mL</strong></div>
              <input class="immuno-range" type="range" min="5" max="15" step="1" bind:value={vialVolumeMl} />
            </div>
            <div>
              <div class="slider-head"><span>Clinic Dose</span><strong class="mono">{clinicDoseVolumeMl} mL</strong></div>
              <input class="immuno-range" type="range" min="0.1" max="1.0" step="0.1" bind:value={clinicDoseVolumeMl} />
            </div>
          </div>
        {/if}

        {#if rbacRole === 'allergist' || rbacRole === 'admin'}
          <div class="pro-md-box">
            <span class="pill pill-violet mono">PRO MD UNLOCKED · REGIONAL MEDICARE GPCI</span>
            <div style="margin-top:8px;">
              <div class="slider-head"><span>Geographic Practice Cost Index (GPCI)</span><strong class="mono">{geographicGpci.toFixed(2)}×</strong></div>
              <input class="immuno-range" type="range" min="0.85" max="1.45" step="0.02" bind:value={geographicGpci} />
            </div>
          </div>
        {/if}
      </div>

      <div class="col-span-7" style="display:flex;flex-direction:column;gap:12px;">
        <div class="grid-3">
          <div class="mini-kpi">
            <span class="kpi-label">Clinic Quoted Total</span>
            <strong class="mono" style="font-size:1.25rem;color:var(--accent-coral);">${quoteAudit.billedTotalUsd.toLocaleString()}</strong>
            <small class="mono" style="color:var(--text-muted);">{quoteAudit.billedUnits} billed units</small>
          </div>
          <div class="mini-kpi">
            <span class="kpi-label">CMS / Fair Benchmark</span>
            <strong class="mono" style="font-size:1.25rem;color:var(--accent-emerald);">${quoteAudit.fairBenchmarkUsd.toLocaleString()}</strong>
            <small class="mono" style="color:var(--text-muted);">{quoteAudit.cmsValidUnits} CMS-valid units @ ${quoteAudit.medicareUnitRate}</small>
          </div>
          <div class="mini-kpi">
            <span class="kpi-label">Potential Savings</span>
            <strong class="mono" style="font-size:1.25rem;color:var(--accent-amber);">${quoteAudit.overchargeUsd.toLocaleString()}</strong>
            <small class="mono" style="color:var(--text-muted);">{quoteAudit.phantomUnits} phantom units flagged</small>
          </div>
        </div>

        <!-- Visual Comparison Bars -->
        <div class="compare-bars">
          <div>
            <div class="slider-head"><span>Clinic Billed Quote</span><strong class="mono">${quoteAudit.billedTotalUsd.toLocaleString()}</strong></div>
            <div class="bar-track">
              <div
                class="bar-fill"
                style="width:{Math.min(100, (quoteAudit.billedTotalUsd / Math.max(1, quoteAudit.billedTotalUsd, quoteAudit.fairBenchmarkUsd)) * 100)}%;background:var(--accent-coral);"
              ></div>
            </div>
          </div>
          <div>
            <div class="slider-head"><span>Fair Medicare / Commercial 145% Benchmark</span><strong class="mono">${quoteAudit.fairBenchmarkUsd.toLocaleString()}</strong></div>
            <div class="bar-track">
              <div
                class="bar-fill"
                style="width:{Math.min(100, (quoteAudit.fairBenchmarkUsd / Math.max(1, quoteAudit.billedTotalUsd, quoteAudit.fairBenchmarkUsd)) * 100)}%;background:var(--accent-emerald);"
              ></div>
            </div>
          </div>
        </div>

        <div class="alert-banner {quoteAudit.overchargeUsd > 150 ? 'warning' : 'safe'}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
            <strong>Insurance Appeal &amp; CMS Billing Citation</strong>
            <button type="button" class="btn btn-chip" on:click={copyAppealText}>
              {copiedAppeal ? 'Copied Citation ✓' : 'Copy Appeal Letter Text'}
            </button>
          </div>
          <div>{quoteAudit.appealCitation}</div>
        </div>
      </div>
    </div>
  </div>
</div>

<style>
  .module-stack { display: flex; flex-direction: column; gap: 16px; }
  .mod-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
  .preset-bar { margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--border-subtle); display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
  .pos-notes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-top: 12px; }
  .pos-card { padding: 10px 12px; border-radius: 12px; background: var(--surface-input); border: 1px solid var(--border-subtle); font-size: 0.78rem; }
  .service-chips { display: flex; gap: 7px; flex-wrap: wrap; }
  .slider-head { display: flex; justify-content: space-between; font-size: 0.74rem; color: var(--text-secondary); margin-bottom: 2px; }
  .mini-kpi { padding: 10px; border-radius: 12px; background: var(--surface-input); border: 1px solid var(--border-subtle); display: flex; flex-direction: column; gap: 3px; }
  .compare-bars { display: flex; flex-direction: column; gap: 8px; }
  .bar-track { height: 9px; border-radius: 999px; background: var(--surface-input); overflow: hidden; }
  .bar-fill { height: 100%; border-radius: 999px; transition: width 0.25s ease; }
  .pro-md-box { padding: 10px; border-radius: 12px; background: rgba(139, 92, 246, 0.1); border: 1px solid rgba(139, 92, 246, 0.35); }
  @media (max-width: 720px) {
    .pos-notes { grid-template-columns: 1fr; }
  }
</style>
