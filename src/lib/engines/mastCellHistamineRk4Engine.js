/**
 * IMMUNO-SPECTRA Module 4 Engine — Pure ES2024 JavaScript (0.0% TypeScript)
 * Coupled 4th-Order Runge-Kutta (RK4) Mast-Cell Degranulation (IgE-FcεRI),
 * Consensus Acute Serum Tryptase (1.2x + 2.0 Rule), Enteral DAO/HNMT Clearance
 * & Competitive Gaddum / Hill-Langmuir 1x–4x H1/H2 Receptor Occupancy Lab.
 * 100% deterministic offline parity with python_immuno/histamine_anaphylaxis_rk4.py.
 */

export const H1_ANTIHISTAMINE_PROFILES = {
  cetirizine: {
    id: 'cetirizine',
    name: 'Cetirizine',
    standardDoseMg: 10,
    kiH1Nm: 6.0,
    cmax1xNm: 78.0,
    halfLifeHr: 8.3,
    sedationIndex: 0.18,
    summary: 'Rapid onset (1 h); strong cutaneous wheal suppression; mild CNS H1 occupancy at 4x.'
  },
  fexofenadine: {
    id: 'fexofenadine',
    name: 'Fexofenadine',
    standardDoseMg: 180,
    kiH1Nm: 10.0,
    cmax1xNm: 115.0,
    halfLifeHr: 14.4,
    sedationIndex: 0.03,
    summary: 'P-gp brain efflux substrate — virtually zero sedation even at 4x (720 mg/day); avoid grapefruit/apple juice.'
  },
  loratadine: {
    id: 'loratadine',
    name: 'Loratadine',
    standardDoseMg: 10,
    kiH1Nm: 14.0,
    cmax1xNm: 84.0,
    halfLifeHr: 12.0,
    sedationIndex: 0.06,
    summary: 'Well-tolerated prodrug converted to desloratadine; moderate potency compared to cetirizine/bilastine.'
  },
  bilastine: {
    id: 'bilastine',
    name: 'Bilastine',
    standardDoseMg: 20,
    kiH1Nm: 4.4,
    cmax1xNm: 72.0,
    halfLifeHr: 14.5,
    sedationIndex: 0.02,
    summary: 'Ultra-high H1 receptor affinity (Ki 4.4 nM) with negligible CNS penetration; take 1 h fasting.'
  }
};

export const STABILIZER_PROFILES = {
  none: { id: 'none', name: 'None', degranulationSuppression: 0.0, ltc4Suppression: 0.0 },
  cromolyn: {
    id: 'cromolyn',
    name: 'Oral Cromolyn Sodium (200 mg QID)',
    degranulationSuppression: 0.34,
    ltc4Suppression: 0.25
  },
  ketotifen: {
    id: 'ketotifen',
    name: 'Ketotifen (1–2 mg BID)',
    degranulationSuppression: 0.46,
    ltc4Suppression: 0.38
  },
  quercetin: {
    id: 'quercetin',
    name: 'Quercetin Phytosome (500 mg BID)',
    degranulationSuppression: 0.22,
    ltc4Suppression: 0.28
  }
};

export const DIETARY_HISTAMINE_ITEMS = [
  { id: 'aged_cheese', label: 'Aged Parmesan / Cheddar (60 g)', histamineMg: 28, daoInhibitor: 0.05 },
  { id: 'red_wine', label: 'Red Wine (150 mL — Ethanol DAO Blocker)', histamineMg: 12.5, daoInhibitor: 0.52 },
  { id: 'fermented_soy', label: 'Fermented Soy / Tamari / Miso', histamineMg: 24, daoInhibitor: 0.12 },
  { id: 'scombroid_fish', label: 'Aged Tuna / Mackerel (Scombroid Risk)', histamineMg: 68, daoInhibitor: 0.10 },
  { id: 'cured_meats', label: 'Salami / Prosciutto (75 g)', histamineMg: 32, daoInhibitor: 0.08 },
  { id: 'tomato_spinach', label: 'Slow-Simmered Tomato & Spinach', histamineMg: 14, daoInhibitor: 0.04 }
];

export const MAST_CELL_PRESETS = [
  {
    id: 'acute_mcas_flare',
    label: 'Acute MCAS Flare + Red Wine DAO Block',
    allergenLoad: 1.25,
    baselineTryptase: 5.2,
    manualAcuteTryptase: 17.8,
    sampleDelayMin: 80,
    selectedFoods: ['aged_cheese', 'red_wine'],
    daoActivityPct: 55,
    nsaidEthanolFactor: 0.65,
    h1Drug: 'cetirizine',
    h1Multiplier: 1,
    famotidineMg: 0,
    stabilizer: 'none'
  },
  {
    id: 'eaaci_4x_shield',
    label: 'EAACI 4x Bilastine + Famotidine + Ketotifen Shield',
    allergenLoad: 1.25,
    baselineTryptase: 5.2,
    manualAcuteTryptase: 10.6,
    sampleDelayMin: 85,
    selectedFoods: ['aged_cheese', 'tomato_spinach'],
    daoActivityPct: 85,
    nsaidEthanolFactor: 0.12,
    h1Drug: 'bilastine',
    h1Multiplier: 4,
    famotidineMg: 40,
    stabilizer: 'ketotifen'
  },
  {
    id: 'scombroid_dao_overload',
    label: 'Scombroid Fish Histamine Overload (DAO Saturated)',
    allergenLoad: 0.15,
    baselineTryptase: 4.1,
    manualAcuteTryptase: 4.5,
    sampleDelayMin: 60,
    selectedFoods: ['scombroid_fish', 'red_wine'],
    daoActivityPct: 45,
    nsaidEthanolFactor: 0.72,
    h1Drug: 'fexofenadine',
    h1Multiplier: 2,
    famotidineMg: 20,
    stabilizer: 'none'
  },
  {
    id: 'hat_tpsab1_baseline',
    label: 'Hereditary Alpha-Tryptasemia (Baseline 11.4 ng/mL)',
    allergenLoad: 1.5,
    baselineTryptase: 11.4,
    manualAcuteTryptase: 24.8,
    sampleDelayMin: 95,
    selectedFoods: ['cured_meats', 'fermented_soy'],
    daoActivityPct: 70,
    nsaidEthanolFactor: 0.30,
    h1Drug: 'cetirizine',
    h1Multiplier: 4,
    famotidineMg: 40,
    stabilizer: 'cromolyn'
  }
];

/**
 * Evaluate Consensus MCAS / Anaphylaxis Acute Serum Tryptase 1.2x + 2.0 ng/mL rule.
 */
export function evaluateAcuteTryptaseRule(baselineTryptaseNgMl, acuteTryptaseNgMl, sampleDelayMinutes = 90) {
  const baseline = Math.max(0.5, Number(baselineTryptaseNgMl) || 4.5);
  const acute = Math.max(0.5, Number(acuteTryptaseNgMl) || 4.5);
  const delayMin = Math.max(0, Number(sampleDelayMinutes) || 0);

  const thresholdNgMl = Number((1.2 * baseline + 2.0).toFixed(2));
  const deltaNgMl = Number((acute - baseline).toFixed(2));
  const ratio = Number((acute / baseline).toFixed(2));
  const meetsRule = acute >= thresholdNgMl;

  const inGoldenWindow = delayMin >= 15 && delayMin <= 180;
  let windowAssessment =
    'Optimal Golden Diagnostic Window (15 min – 3 h post-onset; peak ~60–90 min, t1/2 ~120 min).';
  if (delayMin < 15) {
    windowAssessment =
      'Drawn < 15 min post-onset: Interstitial tryptase may not yet have diffused into serum; repeat at 60–120 min.';
  } else if (delayMin > 180) {
    windowAssessment =
      'Drawn > 3 h post-onset: Rapid 2 h elimination means a normal value does NOT rule out anaphylaxis.';
  }

  let clonalStatus = 'NORMAL_BASELINE';
  let clonalFlag = 'Normal baseline serum tryptase (<= 8.0 ng/mL).';
  if (baseline > 20.0) {
    clonalStatus = 'SYSTEMIC_MASTOCYTOSIS_FLAG';
    clonalFlag =
      'Baseline Tryptase > 20.0 ng/mL: Minor WHO diagnostic criterion for Systemic Mastocytosis — order KIT D816V peripheral blood ddPCR & hematology/allergy bone marrow review.';
  } else if (baseline > 8.0) {
    clonalStatus = 'HEREDITARY_ALPHA_TRYPTASEMIA_FLAG';
    clonalFlag =
      'Baseline Tryptase > 8.0 ng/mL: Screen for Hereditary Alpha-Tryptasemia (HαT — TPSAB1 copy-number duplication, increases severe venom & idiopathic anaphylaxis risk).';
  }

  return {
    baselineTryptaseNgMl: Number(baseline.toFixed(2)),
    acuteTryptaseNgMl: Number(acute.toFixed(2)),
    thresholdNgMl,
    deltaNgMl,
    ratio,
    meetsRule,
    inGoldenWindow,
    windowAssessment,
    clonalStatus,
    clonalFlag,
    verdict: meetsRule
      ? 'POSITIVE: Confirms Acute Systemic Mast-Cell Degranulation (MCAS / Anaphylaxis)'
      : 'BELOW 1.2x + 2.0 THRESHOLD (Check timing window; note food anaphylaxis & scombroid can show normal tryptase)'
  };
}

/**
 * 4th-Order Runge-Kutta (RK4) 9-State Coupled ODE Integrator (0–24 hours).
 */
export function simulateMastCellRk4({
  allergenLoad = 1.2,
  fceriHillN = 2.4,
  fceriEc50 = 0.55,
  baselineTryptase = 5.2,
  dietaryHistamineMg = 40.5,
  daoActivityPct = 75,
  ethanolNsaidInhibitor = 0.45,
  h1Drug = 'cetirizine',
  h1Multiplier = 2,
  famotidineMg = 20,
  stabilizer = 'none',
  durationHours = 24,
  dtMinutes = 2.0
} = {}) {
  const drugProfile = H1_ANTIHISTAMINE_PROFILES[h1Drug] || H1_ANTIHISTAMINE_PROFILES.cetirizine;
  const stabProfile = STABILIZER_PROFILES[stabilizer] || STABILIZER_PROFILES.none;

  const h1Mult = Math.max(0, Math.min(4, Math.round(Number(h1Multiplier))));
  const allergen = Math.max(0, Math.min(3.0, Number(allergenLoad)));
  const hillN = Math.max(1.0, Math.min(4.0, Number(fceriHillN)));
  const ec50 = Math.max(0.1, Number(fceriEc50));
  const daoFrac = Math.max(0.1, Math.min(1.5, Number(daoActivityPct) / 100));
  const inhibitorRatio = Math.max(0, Math.min(4.0, Number(ethanolNsaidInhibitor) * 2.5));
  const dietMg = Math.max(0, Number(dietaryHistamineMg));
  const famMg = Math.max(0, Math.min(80, Number(famotidineMg)));
  const baseTryp = Math.max(1.0, Number(baselineTryptase));

  // FcεRI bivalent IgE cross-linking Hill activation
  const crosslinkDrive = Math.pow(allergen, hillN) / (Math.pow(ec50, hillN) + Math.pow(allergen, hillN) + 1e-9);
  const degranScale = crosslinkDrive * (1 - stabProfile.degranulationSuppression);
  const ltc4Scale = crosslinkDrive * (1 - stabProfile.ltc4Suppression);

  const kSykOn = 0.24;
  const kSykOff = 0.042;
  const kGranRel = 0.085;
  const kHistPlasmaClear = Math.LN2 / 4.2;
  const kTrypClear = Math.LN2 / 120.0;
  const kTrypBaseProd = baseTryp * kTrypClear;
  const kTrypInterstitium = 0.022;
  const kLtc4Clear = Math.LN2 / 165.0;
  const kPgd2Clear = Math.LN2 / 135.0;
  const kEosClear = Math.LN2 / 360.0;

  const vmaxDao = 3.8 * daoFrac;
  const kmDao = 22.0;
  const kGutAbsorb = 0.018;

  let state = [0.0, 1.0, 3.2, 0.0, 0.0, baseTryp, 0.08, 0.05, 0.10];

  function allergenPulse(tMin) {
    if (allergen <= 0 || tMin >= 120) return 0;
    return degranScale * (tMin / 4.5) * Math.exp(1 - tMin / 4.5);
  }

  function dietaryInflow(tMin) {
    if (dietMg <= 0 || tMin > 300) return 0;
    const u = Math.max(0, (tMin - 10) / 45);
    return dietMg * 0.145 * u * Math.exp(-u);
  }

  function latePhaseDrive(tMin) {
    if (ltc4Scale <= 0) return 0;
    return ltc4Scale * Math.exp(-0.5 * Math.pow((tMin - 340) / 115, 2));
  }

  function derivatives(tMin, y) {
    const [sSyk, gAvail, hPl, hGut, tPool, tSer, ltc4, pgd2, eos] = y;
    const pulse = allergenPulse(tMin);
    const lateDrive = latePhaseDrive(tMin);

    const dSyk = kSykOn * pulse * (1 - sSyk) - kSykOff * sSyk;
    const exoRate = kGranRel * sSyk * gAvail;
    const dGran = -exoRate + 0.0005 * (1 - gAvail);

    const iDiet = dietaryInflow(tMin);
    const hGutPos = Math.max(0, hGut);
    const daoClear = (vmaxDao * hGutPos) / (kmDao * (1 + inhibitorRatio) + hGutPos + 1e-9);
    const gutSpill = kGutAbsorb * hGutPos;
    const dHgut = iDiet - daoClear - gutSpill;

    const mastHistFlux = 185.0 * exoRate + 1.45 * lateDrive;
    const dHpl = mastHistFlux + 0.72 * gutSpill + 3.2 * kHistPlasmaClear - kHistPlasmaClear * hPl;

    const trypFlux = 24.5 * exoRate;
    const dTpool = trypFlux - kTrypInterstitium * tPool;
    const dTser = kTrypBaseProd + kTrypInterstitium * tPool - kTrypClear * tSer;

    const dLtc4 = 0.048 * lateDrive + 0.065 * exoRate - kLtc4Clear * (ltc4 - 0.08);
    const dPgd2 = 0.039 * lateDrive + 0.055 * exoRate - kPgd2Clear * (pgd2 - 0.05);
    const dEos = 0.012 * (ltc4 + pgd2) + 0.018 * lateDrive - kEosClear * (eos - 0.10);

    return [dSyk, dGran, dHpl, dHgut, dTpool, dTser, dLtc4, dPgd2, dEos];
  }

  function h1Conc(tMin) {
    if (h1Mult <= 0) return 0;
    const ke = Math.LN2 / (drugProfile.halfLifeHr * 60);
    const cmax = drugProfile.cmax1xNm * h1Mult;
    return cmax * (0.45 + 0.55 * Math.exp(-ke * (tMin % 720)));
  }

  function h2Conc(tMin) {
    if (famMg <= 0) return 0;
    const ke = Math.LN2 / (3.2 * 60);
    const cmax = (famMg / 20) * 210;
    return cmax * (0.35 + 0.65 * Math.exp(-ke * (tMin % 720)));
  }

  const kdHistH1 = 24.0;
  const kdHistH2 = 38.0;
  const kiFam = 14.0;

  const totalSteps = Math.round((durationHours * 60) / dtMinutes);
  const stride = Math.max(1, Math.floor(totalSteps / 120));
  const series = [];

  let peakHistamineNm = 0;
  let peakTryptaseNgMl = baseTryp;
  let peakTryptaseTimeMin = 0;
  let peakLtc4Nm = 0;
  let peakPgd2Nm = 0;
  let peakThetaH1 = 0;
  let peakThetaH1Unblocked = 0;
  let peakThetaH2 = 0;

  for (let step = 0; step <= totalSteps; step += 1) {
    const tMin = step * dtMinutes;
    const hPl = Math.max(0, state[2]);
    const tSer = Math.max(0, state[5]);
    const ltc4 = Math.max(0, state[6]);
    const pgd2 = Math.max(0, state[7]);
    const eos = Math.max(0, state[8]);

    const dH1 = h1Conc(tMin);
    const dH2 = h2Conc(tMin);

    const thetaH1Unb = (hPl / kdHistH1) / (1 + hPl / kdHistH1);
    const thetaH1 = (hPl / kdHistH1) / (1 + hPl / kdHistH1 + dH1 / drugProfile.kiH1Nm);
    const thetaH2 = (hPl / kdHistH2) / (1 + hPl / kdHistH2 + dH2 / kiFam);

    if (hPl > peakHistamineNm) peakHistamineNm = hPl;
    if (tSer > peakTryptaseNgMl) {
      peakTryptaseNgMl = tSer;
      peakTryptaseTimeMin = tMin;
    }
    if (ltc4 > peakLtc4Nm) peakLtc4Nm = ltc4;
    if (pgd2 > peakPgd2Nm) peakPgd2Nm = pgd2;
    if (thetaH1 > peakThetaH1) peakThetaH1 = thetaH1;
    if (thetaH1Unb > peakThetaH1Unblocked) peakThetaH1Unblocked = thetaH1Unb;
    if (thetaH2 > peakThetaH2) peakThetaH2 = thetaH2;

    if (step % stride === 0 || step === totalSteps) {
      series.push({
        timeMin: Number(tMin.toFixed(1)),
        timeHr: Number((tMin / 60).toFixed(2)),
        histamineNm: Number(hPl.toFixed(2)),
        gutHistamineNm: Number(Math.max(0, state[3]).toFixed(2)),
        tryptaseNgMl: Number(tSer.toFixed(2)),
        ltc4Nm: Number(ltc4.toFixed(3)),
        pgd2Nm: Number(pgd2.toFixed(3)),
        eosinophilIndex: Number(eos.toFixed(3)),
        thetaH1Pct: Number((thetaH1 * 100).toFixed(1)),
        thetaH1UnblockedPct: Number((thetaH1Unb * 100).toFixed(1)),
        thetaH2Pct: Number((thetaH2 * 100).toFixed(1))
      });
    }

    if (step < totalSteps) {
      const k1 = derivatives(tMin, state);
      const s2 = state.map((v, i) => v + 0.5 * dtMinutes * k1[i]);
      const k2 = derivatives(tMin + 0.5 * dtMinutes, s2);
      const s3 = state.map((v, i) => v + 0.5 * dtMinutes * k2[i]);
      const k3 = derivatives(tMin + 0.5 * dtMinutes, s3);
      const s4 = state.map((v, i) => v + dtMinutes * k3[i]);
      const k4 = derivatives(tMin + dtMinutes, s4);
      state = state.map((v, i) =>
        Math.max(0, v + (dtMinutes / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]))
      );
    }
  }

  // Up-dosing comparison table (0x, 1x, 2x, 4x) at peak histamine concentration
  const updoseComparison = [0, 1, 2, 4].map((mult) => {
    const drugPeakNm = drugProfile.cmax1xNm * mult * 0.88;
    const occ = (peakHistamineNm / kdHistH1) / (1 + peakHistamineNm / kdHistH1 + drugPeakNm / drugProfile.kiH1Nm);
    return {
      multiplier: mult,
      doseMg: drugProfile.standardDoseMg * mult,
      histamineH1OccupancyPct: Number((occ * 100).toFixed(1)),
      receptorShieldPct: Number(((1 - occ / Math.max(1e-6, peakThetaH1Unblocked)) * 100).toFixed(1))
    };
  });

  const tryptaseEval = evaluateAcuteTryptaseRule(baseTryp, peakTryptaseNgMl, Math.max(30, peakTryptaseTimeMin));
  const h1EfficiencyPct =
    peakThetaH1Unblocked > 0
      ? Number(((1 - peakThetaH1 / peakThetaH1Unblocked) * 100).toFixed(1))
      : 0;

  return {
    h1Regimen:
      h1Mult > 0
        ? `${h1Mult}x ${drugProfile.name} (${drugProfile.standardDoseMg * h1Mult} mg/day)`
        : 'Unmedicated (0x H1)',
    h2Regimen: famMg > 0 ? `Famotidine ${famMg} mg` : 'No H2 Blockade',
    stabilizerRegimen: stabProfile.name,
    fceriActivationPct: Number((crosslinkDrive * 100).toFixed(1)),
    peakHistamineNm: Number(peakHistamineNm.toFixed(2)),
    peakTryptaseNgMl: Number(peakTryptaseNgMl.toFixed(2)),
    peakTryptaseTimeMin: Number(peakTryptaseTimeMin.toFixed(1)),
    tryptaseThresholdNgMl: tryptaseEval.thresholdNgMl,
    tryptaseEval,
    peakLtc4Nm: Number(peakLtc4Nm.toFixed(3)),
    peakPgd2Nm: Number(peakPgd2Nm.toFixed(3)),
    peakThetaH1Pct: Number((peakThetaH1 * 100).toFixed(1)),
    peakThetaH1UnblockedPct: Number((peakThetaH1Unblocked * 100).toFixed(1)),
    h1EfficiencyPct,
    peakThetaH2Pct: Number((peakThetaH2 * 100).toFixed(1)),
    daoEffectiveVmax: Number((vmaxDao / (1 + inhibitorRatio)).toFixed(2)),
    updoseComparison,
    series
  };
}
