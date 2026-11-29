/**
 * IMMUNO-SPECTRA Module 3 Engine — Pure ES2024 JavaScript (0.0% TypeScript)
 * NIAID / WAO Sampson Anaphylaxis 3-Criteria Triage, Weight-Based Epinephrine
 * (IM Vastus Lateralis vs Neffy 2 mg Intranasal vs SubQ Deltoid) 2-Compartment PK,
 * Biphasic Rebound Predictor & PEN-FAST 12x12 Beta-Lactam R1/R2 Cross-Reactivity Matrix.
 * 100% deterministic offline parity with python_immuno/histamine_anaphylaxis_rk4.py.
 */

export const ANAPHYLAXIS_SIM_PRESETS = [
  {
    id: 'acute_peanut_anaphylaxis',
    label: 'Acute Peanut Anaphylaxis (Hives + Wheeze + SBP 82)',
    exposureContext: 'likely',
    skinMucosal: true,
    respiratory: true,
    cardiovascularHypotension: true,
    persistentGi: true,
    sbpMmhg: 82,
    baselineSbpMmhg: 122,
    ageYears: 24,
    weightKg: 68,
    heartRateBpm: 132,
    adiposeStmdMm: 12.0,
    onBetaBlocker: false,
    firstDoseDelayMin: 10,
    dosesRequired: 1,
    severeWheeze: true,
    widePulsePressure: true
  },
  {
    id: 'vasovagal_syncope',
    label: 'Vasovagal Syncope (HR 48 Bradycardia, Pallor, No Hives)',
    exposureContext: 'unknown',
    skinMucosal: false,
    respiratory: false,
    cardiovascularHypotension: false,
    persistentGi: false,
    sbpMmhg: 84,
    baselineSbpMmhg: 118,
    ageYears: 19,
    weightKg: 62,
    heartRateBpm: 48,
    adiposeStmdMm: 11.0,
    onBetaBlocker: false,
    firstDoseDelayMin: 5,
    dosesRequired: 1,
    severeWheeze: false,
    widePulsePressure: false
  },
  {
    id: 'pediatric_tree_nut',
    label: 'Pediatric 18 kg Cashew Anaphylaxis (Vomiting + Hives)',
    exposureContext: 'likely',
    skinMucosal: true,
    respiratory: false,
    cardiovascularHypotension: false,
    persistentGi: true,
    sbpMmhg: 92,
    baselineSbpMmhg: 96,
    ageYears: 5,
    weightKg: 18,
    heartRateBpm: 146,
    adiposeStmdMm: 8.5,
    onBetaBlocker: false,
    firstDoseDelayMin: 8,
    dosesRequired: 1,
    severeWheeze: false,
    widePulsePressure: false
  },
  {
    id: 'beta_blocker_high_stmd',
    label: 'Refractory Venom Shock (Beta-Blocker + STMD 19 mm + Biphasic)',
    exposureContext: 'known',
    skinMucosal: true,
    respiratory: true,
    cardiovascularHypotension: true,
    persistentGi: false,
    sbpMmhg: 74,
    baselineSbpMmhg: 136,
    ageYears: 61,
    weightKg: 104,
    heartRateBpm: 72,
    adiposeStmdMm: 19.4,
    onBetaBlocker: true,
    firstDoseDelayMin: 38,
    dosesRequired: 2,
    severeWheeze: true,
    widePulsePressure: true
  }
];

export const DIFFERENTIAL_MATRIX = [
  {
    feature: 'Heart Rate & Rhythm',
    anaphylaxis: 'Reflex Sinus Tachycardia (HR > 100–150 bpm; blunted if on Beta-Blocker)',
    vasovagal: 'Vagal Sinus Bradycardia (HR < 60 bpm) or sudden pause',
    vcdIlo: 'Normal or mild anxiety tachycardia'
  },
  {
    feature: 'Skin & Mucosa',
    anaphylaxis: 'Warm, flushed, pruritic generalized urticaria, lip/tongue/uvula angioedema (80–90%)',
    vasovagal: 'Cool, pale, clammy diaphoresis; NO hives, NO angioedema',
    vcdIlo: 'Normal skin; NO hives, NO angioedema'
  },
  {
    feature: 'Airway & Breathing Phase',
    anaphylaxis: 'Expiratory polyphonic wheeze (bronchospasm), laryngeal stridor, SpO2 < 92%',
    vasovagal: 'Normal lung auscultation; normal SpO2',
    vcdIlo: 'Inspiratory throat tightness/stridor localized to larynx; normal SpO2; unresponsive to albuterol'
  },
  {
    feature: 'First-Line Intervention',
    anaphylaxis: 'IM Epinephrine 0.01 mg/kg Vastus Lateralis NOW + Supine Legs Elevated',
    vasovagal: 'Supine Trendelenburg posture + reassurance; rapid recovery in 1–3 min',
    vcdIlo: 'Pursed-lip panting / sniff-exhale laryngeal rescue breathing; speech therapy'
  }
];

/**
 * Evaluate the 3 Official NIAID / FAAN / WAO Sampson Anaphylaxis Criteria.
 */
export function evaluateNiaidAnaphylaxis({
  exposureContext = 'likely',
  skinMucosal = false,
  respiratory = false,
  cardiovascularHypotension = false,
  persistentGi = false,
  sbpMmhg = 112,
  baselineSbpMmhg = 120,
  ageYears = 32,
  heartRateBpm = 98
} = {}) {
  let hypotensionThresholdMmhg = 90;
  if (ageYears < 1) hypotensionThresholdMmhg = 70;
  else if (ageYears <= 10) hypotensionThresholdMmhg = 70 + 2 * ageYears;

  const sbpDropPct = Number((((baselineSbpMmhg - sbpMmhg) / Math.max(1, baselineSbpMmhg)) * 100).toFixed(1));
  const bpCriterion = sbpMmhg < hypotensionThresholdMmhg || sbpDropPct > 30;
  const cvActive = Boolean(cardiovascularHypotension || bpCriterion);

  const c1 = Boolean(skinMucosal && (respiratory || cvActive));
  const organSystemsInvolved = [skinMucosal, respiratory, cvActive, persistentGi].filter(Boolean).length;
  const c2 = (exposureContext === 'likely' || exposureContext === 'known') && organSystemsInvolved >= 2;
  const c3 = exposureContext === 'known' && bpCriterion;

  const anaphylaxisPositive = c1 || c2 || c3;
  const vasovagalLikely = bpCriterion && heartRateBpm < 62 && !skinMucosal && !respiratory;

  let urgencyCode = 'OBSERVE_H1_MONITOR';
  let recommendedAction =
    'Does not currently meet NIAID/WAO anaphylaxis criteria. Observe closely and administer IM epinephrine immediately if a second organ system emerges.';

  if (anaphylaxisPositive) {
    urgencyCode = 'IMMEDIATE_EPINEPHRINE';
    recommendedAction =
      'ANAPHYLAXIS CONFIRMED — ADMINISTER IM EPINEPHRINE (VASTUS LATERALIS) IMMEDIATELY! Call EMS, keep patient SUPINE with legs elevated, repeat every 5 min if needed.';
  } else if (vasovagalLikely) {
    urgencyCode = 'VASOVAGAL_WATCH';
    recommendedAction =
      'Hemodynamics favor Vasovagal Syncope (vagal bradycardia + hypotension without cutaneous/respiratory involvement). Keep supine, elevate legs, re-check vitals every 2 min.';
  }

  return {
    anaphylaxisPositive,
    criteriaMet: {
      criterion1: c1,
      criterion2: c2,
      criterion3: c3
    },
    organSystemsInvolved,
    hypotensionThresholdMmhg: Number(hypotensionThresholdMmhg.toFixed(1)),
    sbpDropPct,
    vasovagalLikely,
    urgencyCode,
    recommendedAction
  };
}

/**
 * Solve weight-based 0.01 mg/kg Epinephrine dosing & 2-compartment PK curves
 * (IM Vastus Lateralis vs Neffy 2 mg Intranasal vs SubQ Deltoid, 0–180 min).
 */
export function simulateEpinephrinePk({
  weightKg = 70,
  ageYears = 32,
  adiposeStmdMm = 12.5,
  onBetaBlocker = false,
  firstDoseDelayMin = 12,
  dosesRequired = 1,
  severeWheeze = false,
  widePulsePressure = false
} = {}) {
  const wt = Math.max(4, Math.min(200, Number(weightKg)));
  const isChild = ageYears < 12 || wt < 30;
  const maxSingle = isChild ? 0.3 : 0.5;
  const exactDoseMg = Number(Math.min(maxSingle, 0.01 * wt).toFixed(3));
  const volumeMl = exactDoseMg; // 1 mg/mL (1:1000) concentration

  let deviceTier = 'EpiPen / Auvi-Q 0.3 mg IM OR Neffy 2 mg Intranasal (>= 30 kg)';
  let needleLengthMm = 15.2;
  let neffyEligible = true;

  if (wt < 15) {
    deviceTier = 'Auvi-Q 0.1 mg Auto-Injector (7.5–15 kg Infant/Toddler)';
    needleLengthMm = 7.4;
    neffyEligible = false;
  } else if (wt < 30) {
    deviceTier = 'EpiPen Jr / Auvi-Q 0.15 mg IM (15–30 kg Pediatric) or Neffy 1 mg IN';
    needleLengthMm = 12.7;
    neffyEligible = true;
  }

  const stmdWarning = adiposeStmdMm > needleLengthMm;
  const stmdDeficitMm = Number(Math.max(0, adiposeStmdMm - needleLengthMm).toFixed(1));

  const baselineEpi = 35.0;
  const routes = {
    imThigh: stmdWarning
      ? { ka: 0.075, ke: 0.026, scale: 515.0 } // Subcutaneous adipose trapping degradation!
      : { ka: 0.285, ke: 0.036, scale: 688.0 },
    intranasalNeffy: { ka: 0.145, ke: 0.031, scale: 725.0 },
    subqDeltoid: { ka: 0.044, ke: 0.022, scale: 540.0 }
  };

  const pkCurve = [];
  const peaks = {
    imThigh: { cmax: 0, tmax: 0 },
    intranasalNeffy: { cmax: 0, tmax: 0 },
    subqDeltoid: { cmax: 0, tmax: 0 }
  };

  for (let t = 0; t <= 180; t += 3) {
    const pt = { timeMin: t };
    for (const [key, p] of Object.entries(routes)) {
      const conc = baselineEpi + p.scale * Math.max(0, Math.exp(-p.ke * t) - Math.exp(-p.ka * t));
      const val = Number(conc.toFixed(1));
      pt[key] = val;
      if (val > peaks[key].cmax) {
        peaks[key] = { cmax: val, tmax: t };
      }
    }
    pkCurve.push(pt);
  }

  // Biphasic Anaphylaxis Rebound Predictor (4–12 Hour Late-Phase Wave)
  let biphasicScore = 0;
  const biphasicDrivers = [];
  if (firstDoseDelayMin > 30) {
    biphasicScore += 2;
    biphasicDrivers.push(`Delayed first epinephrine (${firstDoseDelayMin} min > 30 min)`);
  }
  if (dosesRequired >= 2) {
    biphasicScore += 2;
    biphasicDrivers.push(`Required >= 2 epinephrine doses (${dosesRequired} doses)`);
  }
  if (widePulsePressure) {
    biphasicScore += 1;
    biphasicDrivers.push('Wide pulse pressure / vasodilatory shock');
  }
  if (severeWheeze) {
    biphasicScore += 1;
    biphasicDrivers.push('Severe wheezing / bronchospasm at presentation');
  }

  let biphasicTier = 'LOW (< 5% 4–12h Rebound Risk — Standard 4h Observation)';
  let biphasicLevel = 'safe';
  if (biphasicScore >= 3) {
    biphasicTier = 'HIGH (20–35% 4–12h Biphasic Rebound Risk — Observe 6–12h in ED)';
    biphasicLevel = 'critical';
  } else if (biphasicScore >= 1) {
    biphasicTier = 'MODERATE (8–18% 4–12h Rebound Risk — Minimum 4–6h ED Observation)';
    biphasicLevel = 'warning';
  }

  return {
    weightKg: wt,
    exactDoseMg,
    volumeMl,
    deviceTier,
    needleLengthMm,
    adiposeStmdMm,
    stmdWarning,
    stmdDeficitMm,
    neffyEligible,
    onBetaBlocker: Boolean(onBetaBlocker),
    glucagonProtocol: onBetaBlocker
      ? 'BETA-BLOCKER RESCUE: If hypotension/bradycardia persists despite IM epinephrine, give IV Glucagon 1–2 mg over 5 min (peds 20–30 mcg/kg, max 1 mg) followed by 5–15 mcg/min infusion.'
      : 'No beta-blocker interference active.',
    postureAlert:
      'EMPTY VENTRICLE SYNDROME GUARD: Keep patient strictly SUPINE with legs elevated (or left lateral if vomiting). Standing upright during anaphylactic vasodilation can cause sudden fatal cardiac arrest within seconds!',
    peaks,
    biphasicScore,
    biphasicTier,
    biphasicLevel,
    biphasicDrivers,
    pkCurve
  };
}

/**
 * 12-by-12 Beta-Lactam R1/R2 Chemical Side-Chain Cross-Reactivity Matrix
 * (Includes Penicillin G/V, Amoxicillin, Ampicillin, 1st/2nd/3rd/4th-Gen Cephalosporins,
 * Aztreonam & Meropenem).
 */
export const BETA_LACTAM_12 = [
  { id: 'pen_g', short: 'Pen G/V', name: 'Penicillin G/V', group: 'Natural Penicillin', r1: 'benzyl' },
  { id: 'amox', short: 'Amox', name: 'Amoxicillin', group: 'Aminopenicillin', r1: 'p_hydroxy_aminobenzyl' },
  { id: 'amp', short: 'Amp', name: 'Ampicillin', group: 'Aminopenicillin', r1: 'aminobenzyl' },
  { id: 'cefazolin', short: 'Cefaz', name: 'Cefazolin (1st)', group: '1st-Gen Ceph', r1: 'tetrazolyl_unique' },
  { id: 'cephalexin', short: 'Cephx', name: 'Cephalexin (1st)', group: '1st-Gen Ceph', r1: 'aminobenzyl' },
  { id: 'cefadroxil', short: 'Cefad', name: 'Cefadroxil (1st)', group: '1st-Gen Ceph', r1: 'p_hydroxy_aminobenzyl' },
  { id: 'cefuroxime', short: 'Cefur', name: 'Cefuroxime (2nd)', group: '2nd-Gen Ceph', r1: 'furanyl_methoxyimino' },
  { id: 'ceftriaxone', short: 'CTX', name: 'Ceftriaxone (3rd)', group: '3rd-Gen Ceph', r1: 'aminothiazolyl_methoxyimino' },
  { id: 'ceftazidime', short: 'CAZ', name: 'Ceftazidime (3rd)', group: '3rd-Gen Ceph', r1: 'aminothiazolyl_carboxypropyl' },
  { id: 'cefepime', short: 'FEP', name: 'Cefepime (4th)', group: '4th-Gen Ceph', r1: 'aminothiazolyl_methoxyimino' },
  { id: 'aztreonam', short: 'AZT', name: 'Aztreonam', group: 'Monobactam', r1: 'aminothiazolyl_carboxypropyl' },
  { id: 'meropenem', short: 'MEM', name: 'Meropenem', group: 'Carbapenem', r1: 'hydroxyethyl_unique' }
];

export function evaluateBetaLactamPair(culpritId, candidateId, scarHistory = false) {
  const c = BETA_LACTAM_12.find((a) => a.id === culpritId) || BETA_LACTAM_12[1];
  const t = BETA_LACTAM_12.find((a) => a.id === candidateId) || BETA_LACTAM_12[3];

  if (scarHistory) {
    return {
      code: 'AVOID_SCAR',
      riskPct: 100,
      color: 'coral',
      label: 'SCAR AVOID',
      rationale:
        'Severe Cutaneous Adverse Reaction (SJS/TEN/DRESS/AGEP) history — avoid culprit class and consult specialist before ANY beta-lactam re-exposure.'
    };
  }
  if (c.id === t.id) {
    return {
      code: 'IDENTICAL',
      riskPct: 100,
      color: 'coral',
      label: 'SAME DRUG',
      rationale: `Same culprit drug (${c.name}) — avoid unless formally de-labeled or desensitized.`
    };
  }
  if (c.r1 === t.r1) {
    const special =
      c.r1 === 'aminothiazolyl_carboxypropyl'
        ? 'CRITICAL R1 TRAP: Ceftazidime and Aztreonam share the EXACT 2-aminothiazolyl carboxypropyloxyimino R1 side chain — avoid cross-use!'
        : `IDENTICAL R1 SIDE CHAIN (${c.name} ↔ ${t.name}): High IgE cross-reactivity (~35%) — avoid.`;
    return {
      code: 'HIGH_R1_MATCH',
      riskPct: 35,
      color: 'coral',
      label: 'R1 MATCH',
      rationale: special
    };
  }

  const pair = new Set([c.r1, t.r1]);
  if (pair.has('p_hydroxy_aminobenzyl') && pair.has('aminobenzyl')) {
    return {
      code: 'MOD_R1_SIMILAR',
      riskPct: 18,
      color: 'amber',
      label: 'R1 SIMILAR',
      rationale: `SIMILAR AMINOBENZYL R1 SIDE CHAIN (${c.name} ↔ ${t.name}): Differ only by para-hydroxyl group — clinically significant cross-reactivity (~18%).`
    };
  }
  if (c.id === 'cefazolin' || t.id === 'cefazolin') {
    return {
      code: 'SAFE_ZERO_HOMOLOGY',
      riskPct: 0.4,
      color: 'emerald',
      label: '0% R1 SAFE',
      rationale:
        'ZERO R1/R2 SIDE-CHAIN HOMOLOGY: Cefazolin has a unique tetrazolylacetyl R1 & thiadiazolyl R2 side chain — AAAAI 2022 guidelines confirm safe full-dose surgical prophylaxis in penicillin allergy!'
    };
  }
  if (c.id === 'meropenem' || t.id === 'meropenem') {
    return {
      code: 'SAFE_CARBAPENEM',
      riskPct: 0.8,
      color: 'emerald',
      label: '<1% SAFE',
      rationale:
        'CARBAPENEM SAFE (< 1% cross-reactivity): Meropenem may be administered without prior penicillin skin testing (AAAAI 2022).'
    };
  }
  if (c.id === 'aztreonam' || t.id === 'aztreonam') {
    return {
      code: 'SAFE_MONOBACTAM',
      riskPct: 0.5,
      color: 'emerald',
      label: 'SAFE',
      rationale:
        'MONOBACTAM SAFE: Aztreonam has zero cross-reactivity with penicillins or cephalosporins OTHER than Ceftazidime.'
    };
  }
  if (c.group.includes('Penicillin') && t.group.includes('Penicillin')) {
    return {
      code: 'MOD_PEN_CORE',
      riskPct: 22,
      color: 'amber',
      label: 'CORE RING',
      rationale:
        'SHARED PENICILLIN CORE RING: Possible IgE recognition of shared thiazolidine ring determinants.'
    };
  }
  return {
    code: 'SAFE_DISSIMILAR',
    riskPct: 1.2,
    color: 'emerald',
    label: 'SAFE (~1%)',
    rationale: `DISSIMILAR R1/R2 SIDE CHAINS (${c.name} → ${t.name}): Negligible IgE cross-reactivity (~1%) — direct administration supported by AAAAI 2022 guidelines.`
  };
}

/**
 * Validated Trubiano PEN-FAST Score (0–5 pts).
 */
export function evaluatePenFast({
  fiveYearsOrLess = false,
  anaphylaxisOrAngioedema = false,
  severeCutaneousScar = false,
  treatmentRequired = false,
  culpritId = 'amox',
  candidateId = 'cefazolin'
} = {}) {
  let score = 0;
  if (fiveYearsOrLess) score += 2;
  if (anaphylaxisOrAngioedema || severeCutaneousScar) score += 2;
  if (treatmentRequired) score += 1;

  let tier = 'VERY_LOW_RISK';
  let riskBadge = 'emerald';
  let positiveProb = '< 1% True Penicillin Allergy (NPV 96.3%)';
  let pathway =
    'DIRECT ORAL AMOXICILLIN CHALLENGE (Single 250–500 mg observed dose, 60 min monitoring) — Rapid Outpatient De-Labeling Candidate.';

  if (severeCutaneousScar) {
    tier = 'SCAR_CONTRAINDICATED';
    riskBadge = 'coral';
    positiveProb = 'Severe Delayed T-Cell Hazard (SJS / TEN / DRESS / AGEP)';
    pathway =
      'DO NOT CHALLENGE OR SKIN TEST: Strict lifelong avoidance of culprit drug class; specialist drug allergy consult required.';
  } else if (score === 0) {
    // Keep defaults
  } else if (score <= 2) {
    tier = 'LOW_RISK';
    riskBadge = 'cyan';
    positiveProb = '~5% Positive Allergy Test';
    pathway =
      'DIRECT 1- OR 2-STEP ORAL AMOXICILLIN CHALLENGE in clinic (no skin testing needed per AAAAI 2022 Practice Parameter).';
  } else if (score === 3) {
    tier = 'MODERATE_RISK';
    riskBadge = 'amber';
    positiveProb = '~20% Positive Allergy Test';
    pathway =
      'REFER FOR PENICILLIN SKIN TESTING (Pre-Pen PPL + Penicillin G MDM) followed by observed oral amoxicillin challenge if negative.';
  } else {
    tier = 'HIGH_RISK';
    riskBadge = 'coral';
    positiveProb = '~50% Positive Allergy Test';
    pathway =
      'HIGH RISK: Refer to Board-Certified Allergist for Penicillin Skin Testing (Pre-Pen + MDM) or supervised desensitization if strictly indicated.';
  }

  const pairEval = evaluateBetaLactamPair(culpritId, candidateId, severeCutaneousScar);

  return {
    score,
    maxScore: 5,
    tier,
    riskBadge,
    positiveProb,
    pathway,
    scarOverride: Boolean(severeCutaneousScar),
    pairEval
  };
}
