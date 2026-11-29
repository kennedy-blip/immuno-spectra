/**
 * IMMUNO-SPECTRA Module 5 Engine — Pure ES2024 JavaScript (0.0% TypeScript)
 * Molecular Component-Resolved Diagnostics (CRD: 2S Albumins vs nsLTP vs PR-10 OAS,
 * Baked Egg/Milk Ladders, WDEIA, Alpha-Gal Delayed Meat Anaphylaxis) &
 * Allergy Immunotherapy (CPT 95165 / 95004 / 86008 / J2357 / SLIT / EpiPen) Quote Auditor.
 */

export const CRD_COMPONENT_CATALOG = [
  {
    key: 'ara_h_2',
    allergen: 'Peanut',
    component: 'Ara h 2 (2S Albumin)',
    superfamily: '2S Albumin Storage Protein',
    tier: 'HIGH_STORAGE',
    heatStable: true,
    pepsinStable: true,
    cutoff: 0.35,
    specificityPct: 93,
    clinicalAction:
      'High-affinity heat/pepsin-stable storage protein. Ara h 2 >= 0.35 kU_A/L carries >90% specificity for true systemic peanut anaphylaxis. Strict avoidance + carry Epinephrine.'
  },
  {
    key: 'ara_h_1_3',
    allergen: 'Peanut',
    component: 'Ara h 1 / Ara h 3 (Vicilin/Legumin)',
    superfamily: '7S Vicilin / 11S Legumin',
    tier: 'HIGH_STORAGE',
    heatStable: true,
    pepsinStable: true,
    cutoff: 0.35,
    specificityPct: 88,
    clinicalAction:
      'Heat-stable seed storage proteins associated with severe systemic peanut reactions when co-sensitized with Ara h 2/6.'
  },
  {
    key: 'ara_h_9',
    allergen: 'Peanut / Peach',
    component: 'Ara h 9 / Pru p 3 (nsLTP)',
    superfamily: 'Non-Specific Lipid Transfer Protein (nsLTP)',
    tier: 'INTERMEDIATE_LTP',
    heatStable: true,
    pepsinStable: true,
    cutoff: 0.35,
    specificityPct: 81,
    clinicalAction:
      'Heat/pepsin-stable nsLTP. Systemic reactions frequently require amplification cofactors (exercise, NSAIDs, alcohol).'
  },
  {
    key: 'ara_h_8',
    allergen: 'Peanut / Birch',
    component: 'Ara h 8 (PR-10 Bet v 1 Homolog)',
    superfamily: 'PR-10 Pollen Cross-Reactive',
    tier: 'LOW_PR10_OAS',
    heatStable: false,
    pepsinStable: false,
    cutoff: 0.35,
    specificityPct: 86,
    clinicalAction:
      'Heat- & gastric-acid-labile Birch pollen homolog. Isolated Ara h 8 positivity (negative Ara h 1/2/3/6) indicates benign Pollen-Food Oral Allergy Syndrome (mild oral itching), NOT systemic anaphylaxis!'
  },
  {
    key: 'cor_a_14',
    allergen: 'Hazelnut',
    component: 'Cor a 14 / Cor a 9',
    superfamily: '2S Albumin / 11S Legumin',
    tier: 'HIGH_STORAGE',
    heatStable: true,
    pepsinStable: true,
    cutoff: 0.35,
    specificityPct: 91,
    clinicalAction:
      'Primary systemic hazelnut anaphylaxis marker — separates true tree-nut danger from benign Cor a 1 birch pollen cross-reactivity.'
  },
  {
    key: 'cor_a_1',
    allergen: 'Hazelnut / Birch',
    component: 'Cor a 1 (PR-10)',
    superfamily: 'PR-10 Pollen Cross-Reactive',
    tier: 'LOW_PR10_OAS',
    heatStable: false,
    pepsinStable: false,
    cutoff: 0.35,
    specificityPct: 85,
    clinicalAction:
      'Birch cross-reactive PR-10; roasted hazelnuts (e.g., Nutella/baked goods) frequently tolerated when Cor a 9 & Cor a 14 are negative.'
  },
  {
    key: 'jug_r_1_ana_o_3',
    allergen: 'Walnut / Cashew',
    component: 'Jug r 1 / Ana o 3',
    superfamily: '2S Albumin Storage Protein',
    tier: 'HIGH_STORAGE',
    heatStable: true,
    pepsinStable: true,
    cutoff: 0.35,
    specificityPct: 94,
    clinicalAction:
      'Extreme heat-stability 2S albumins predicting severe Walnut/Pecan (Jug r 1) or Cashew/Pistachio (Ana o 3) anaphylaxis.'
  },
  {
    key: 'bos_d_8',
    allergen: "Cow's Milk",
    component: 'Bos d 8 (Casein)',
    superfamily: 'Heat-Stable Milk Casein',
    tier: 'HIGH_BAKED_FAIL',
    heatStable: true,
    pepsinStable: true,
    cutoff: 2.0,
    specificityPct: 89,
    clinicalAction:
      'Heat-stable casein. Elevated Bos d 8 predicts persistent allergy & Baked Milk challenge failure (unlike heat-labile whey Bos d 4/5).'
  },
  {
    key: 'gal_d_1',
    allergen: "Hen's Egg",
    component: 'Gal d 1 (Ovomucoid)',
    superfamily: 'Heat-Stable Kazal Inhibitor',
    tier: 'HIGH_BAKED_FAIL',
    heatStable: true,
    pepsinStable: true,
    cutoff: 1.0,
    specificityPct: 90,
    clinicalAction:
      'Heat- & protease-stable egg ovomucoid. High Gal d 1 predicts Baked Egg intolerance; NEGATIVE Gal d 1 with positive Gal d 2 predicts >85% Baked Egg Ladder tolerance!'
  },
  {
    key: 'gal_d_2',
    allergen: "Hen's Egg",
    component: 'Gal d 2 (Ovalbumin)',
    superfamily: 'Heat-Labile Egg White Serpin',
    tier: 'LOW_HEAT_LABILE',
    heatStable: false,
    pepsinStable: false,
    cutoff: 0.35,
    specificityPct: 84,
    clinicalAction:
      'Denatures at 180 °C baking temperatures. Isolated Gal d 2 positivity (negative Gal d 1) supports supervised Baked Egg Ladder introduction to accelerate tolerance.'
  },
  {
    key: 'tri_a_19',
    allergen: 'Wheat',
    component: 'Tri a 19 (Omega-5 Gliadin)',
    superfamily: 'Prolamin Storage Protein',
    tier: 'HIGH_WDEIA',
    heatStable: true,
    pepsinStable: true,
    cutoff: 0.35,
    specificityPct: 95,
    clinicalAction:
      'Hallmark of Wheat-Dependent Exercise-Induced Anaphylaxis (WDEIA). Avoid wheat 4–6 h prior to vigorous exercise, NSAIDs, or alcohol.'
  },
  {
    key: 'pen_a_1',
    allergen: 'Shellfish',
    component: 'Pen a 1 (Tropomyosin)',
    superfamily: 'Heat-Stable Muscle Tropomyosin',
    tier: 'HIGH_STORAGE',
    heatStable: true,
    pepsinStable: true,
    cutoff: 0.35,
    specificityPct: 88,
    clinicalAction:
      'Heat-stable crustacean tropomyosin; cross-reacts across shrimp, crab, lobster, and house dust mite Der p 10.'
  },
  {
    key: 'ves_v_5',
    allergen: 'Hymenoptera Venom',
    component: 'Ves v 5 / Api m 1',
    superfamily: 'Venom Antigen 5 / PLA2',
    tier: 'HIGH_VENOM',
    heatStable: true,
    pepsinStable: true,
    cutoff: 0.35,
    specificityPct: 92,
    clinicalAction:
      'Separates true Yellow Jacket vs. Honeybee sensitization (resolving CCD glycan false double-positivity) to select targeted Venom Immunotherapy (VIT).'
  },
  {
    key: 'alpha_gal',
    allergen: 'Mammalian Meat',
    component: 'Alpha-Gal (Gal-α-1,3-Gal)',
    superfamily: 'Tick-Induced Oligosaccharide',
    tier: 'HIGH_ALPHA_GAL',
    heatStable: true,
    pepsinStable: true,
    cutoff: 0.10,
    specificityPct: 92,
    clinicalAction:
      'ALPHA-GAL SYNDROME (Lone-Star Tick Amblyomma americanum): Causes classic 3–8 hour DELAYED anaphylaxis after beef, pork, lamb, dairy fat, or gelatin due to chylomicron glycolipid lymphatic transport!'
  }
];

export const CRD_CLINICAL_SCENARIOS = [
  {
    id: 'benign_birch_oas',
    label: 'Benign Birch-Peanut OAS (Ara h 8 Only)',
    totalIge: 240,
    wholeExtractHint: 'Whole Peanut sIgE = 6.8 kU_A/L (Falsely Alarming!)',
    levels: { ara_h_2: 0.05, ara_h_1_3: 0.04, ara_h_9: 0.05, ara_h_8: 12.6, cor_a_1: 18.4, cor_a_14: 0.02 }
  },
  {
    id: 'true_peanut_anaphylaxis',
    label: 'True Peanut Anaphylaxis (Ara h 2 = 14.2)',
    totalIge: 310,
    wholeExtractHint: 'Whole Peanut sIgE = 22.4 kU_A/L',
    levels: { ara_h_2: 14.2, ara_h_1_3: 8.6, ara_h_8: 0.12, jug_r_1_ana_o_3: 4.9 }
  },
  {
    id: 'baked_egg_ladder',
    label: 'Baked Egg Ladder Eligible (Gal d 2+ / Gal d 1−)',
    totalIge: 165,
    wholeExtractHint: 'Whole Egg White sIgE = 5.4 kU_A/L',
    levels: { gal_d_1: 0.18, gal_d_2: 7.8, bos_d_8: 0.12 }
  },
  {
    id: 'alpha_gal_delayed',
    label: 'Alpha-Gal Lone-Star Tick (5h Delayed Meat)',
    totalIge: 195,
    wholeExtractHint: 'Nocturnal Urticaria/Anaphylaxis 5 h post-steak',
    levels: { alpha_gal: 6.4, ara_h_2: 0.02 }
  },
  {
    id: 'wdeia_omega5',
    label: 'Wheat Exercise Anaphylaxis (Tri a 19)',
    totalIge: 145,
    wholeExtractHint: 'Whole Wheat sIgE = 0.6 kU_A/L (Often False-Negative!)',
    levels: { tri_a_19: 5.1, ara_h_9: 2.3 }
  }
];

/**
 * Evaluate Molecular CRD sIgE Panel & stratify systemic anaphylaxis vs benign OAS / Baked Ladder.
 */
export function evaluateMolecularCrd(componentLevels = {}, totalIgeKuL = 180) {
  const rankMap = {
    NEGATIVE: 0,
    LOW_HEAT_LABILE: 1,
    LOW_PR10_OAS: 1,
    INTERMEDIATE_LTP: 2,
    HIGH_BAKED_FAIL: 3,
    HIGH_WDEIA: 4,
    HIGH_ALPHA_GAL: 4,
    HIGH_VENOM: 4,
    HIGH_STORAGE: 5
  };

  let highestTier = 'NEGATIVE';
  const rows = CRD_COMPONENT_CATALOG.map((meta) => {
    const val = Math.max(0, Number(componentLevels[meta.key]) || 0);
    const positive = val >= meta.cutoff;
    const ratioPct = Number(((val / Math.max(1, Number(totalIgeKuL))) * 100).toFixed(2));
    const effectiveTier = positive ? meta.tier : 'NEGATIVE';
    if (rankMap[effectiveTier] > rankMap[highestTier]) {
      highestTier = effectiveTier;
    }
    return {
      ...meta,
      sigeKuAL: Number(val.toFixed(2)),
      sigeToTotalPct: ratioPct,
      positive,
      effectiveTier
    };
  });

  const positives = rows.filter((r) => r.positive);
  const hasHighStorage = positives.some((p) => p.tier === 'HIGH_STORAGE');
  const onlyPr10 = positives.length > 0 && positives.every((p) => p.tier === 'LOW_PR10_OAS');
  const bakedEggEligible =
    (Number(componentLevels.gal_d_2) || 0) >= 0.35 && (Number(componentLevels.gal_d_1) || 0) < 1.0;
  const alphaGalActive = (Number(componentLevels.alpha_gal) || 0) >= 0.1;

  let summaryTitle = 'No Clinically Significant Molecular Sensitization Detected';
  let summaryDetail = 'All evaluated molecular component sIgE levels are below standard clinical decision cutoffs.';
  let epinephrineIndicated = false;
  let badgeColor = 'emerald';

  if (hasHighStorage) {
    summaryTitle = 'HIGH SYSTEMIC ANAPHYLAXIS RISK (Heat/Pepsin-Stable Storage Protein Positive)';
    summaryDetail =
      'Positive 2S Albumin / 7S Vicilin / 11S Legumin or Tropomyosin confirms primary structural food allergy (>90% specificity). Strict avoidance + carry Epinephrine Auto-Injector / Neffy 2 mg.';
    epinephrineIndicated = true;
    badgeColor = 'coral';
  } else if (alphaGalActive) {
    summaryTitle = 'ALPHA-GAL SYNDROME CONFIRMED — 3–8 HOUR DELAYED MAMMALIAN MEAT ANAPHYLAXIS';
    summaryDetail =
      'Gal-α-1,3-Gal positivity explains nocturnal/delayed reactions 3–8 hours after beef, pork, lamb, dairy fat, or gelatin due to lymphatic chylomicron absorption. Avoid mammalian meat & tick re-bites; carry Epinephrine.';
    epinephrineIndicated = true;
    badgeColor = 'coral';
  } else if (highestTier === 'HIGH_WDEIA') {
    summaryTitle = 'WHEAT-DEPENDENT EXERCISE-INDUCED ANAPHYLAXIS (WDEIA — Tri a 19)';
    summaryDetail =
      'Omega-5 Gliadin (Tri a 19) is positive. Strict 4–6 hour separation between wheat ingestion and vigorous exercise, NSAIDs, or alcohol; carry Epinephrine during physical activity.';
    epinephrineIndicated = true;
    badgeColor = 'coral';
  } else if (highestTier === 'HIGH_VENOM') {
    summaryTitle = 'TRUE HYMENOPTERA VENOM SENSITIZATION (VIT Candidate)';
    summaryDetail =
      'Species-specific venom component positivity eliminates CCD cross-reactivity ambiguity and supports targeted Venom Immunotherapy (95%+ sting protection).';
    epinephrineIndicated = true;
    badgeColor = 'coral';
  } else if (highestTier === 'HIGH_BAKED_FAIL') {
    summaryTitle = 'HEAT-STABLE MILK CASEIN / EGG OVOMUCOID POSITIVE (Persistent Phenotype)';
    summaryDetail =
      'Elevated Bos d 8 or Gal d 1 predicts higher failure rate on baked food challenges; pursue physician-supervised oral food challenge timing.';
    epinephrineIndicated = true;
    badgeColor = 'amber';
  } else if (highestTier === 'INTERMEDIATE_LTP') {
    summaryTitle = 'INTERMEDIATE COFACTOR-AMPLIFIED RISK (nsLTP Positive)';
    summaryDetail =
      'nsLTP proteins resist heat and digestion; systemic symptoms often trigger only when combined with exercise, NSAIDs, or alcohol.';
    epinephrineIndicated = true;
    badgeColor = 'amber';
  } else if (bakedEggEligible) {
    summaryTitle = 'BAKED EGG LADDER ELIGIBLE (>85% Tolerance Predicted — Gal d 1 Negative!)';
    summaryDetail =
      'Isolated heat-labile Ovalbumin (Gal d 2) with negative heat-stable Ovomucoid (Gal d 1) strongly predicts tolerance to extensively baked egg muffins/cakes under allergist guidance.';
    epinephrineIndicated = false;
    badgeColor = 'cyan';
  } else if (onlyPr10) {
    summaryTitle = 'BENIGN POLLEN-FOOD ORAL ALLERGY SYNDROME (PR-10 Only — Low Anaphylaxis Risk)';
    summaryDetail =
      'Positive PR-10 (Bet v 1 homologs like Ara h 8 / Cor a 1) with NEGATIVE 2S albumins explains false-positive whole-extract peanut/nut panels! Proteins denature with heat & stomach acid — avoid unnecessary panic & discuss oral challenge.';
    epinephrineIndicated = false;
    badgeColor = 'emerald';
  }

  return {
    totalIgeKuL: Number(totalIgeKuL),
    overallRiskTier: highestTier,
    epinephrineIndicated,
    badgeColor,
    summaryTitle,
    summaryDetail,
    bakedEggEligible,
    alphaGalActive,
    positives,
    rows
  };
}

/**
 * 6 High-Cost Allergy & Immunology Services for CPT 95165 / 95004 / Biologics Quote Auditor
 */
export const AUDIT_SERVICE_CATALOG = [
  {
    code: 'CPT_95165',
    label: 'CPT 95165 — SCIT Multi-Dose Vial Antigen Preparation',
    defaultUnits: 100,
    defaultBilledUsd: 3850,
    medicareUnitUsd: 14.85,
    description:
      'Audits upfront "phantom dose" billing when allergy clinics bill 90–150 units using diluted 0.2 mL aliquots instead of CMS Medicare mandatory 1.0 mL = 1 Dose standard.'
  },
  {
    code: 'CPT_95004',
    label: 'CPT 95004 — Percutaneous Skin-Prick Testing Panel',
    defaultUnits: 96,
    defaultBilledUsd: 1680,
    medicareUnitUsd: 7.40,
    standardUnits: 36,
    description:
      'Audits 80–120 allergen "screening mill" over-testing vs. AAAAI Choosing Wisely 25–40 targeted regional allergen panel.'
  },
  {
    code: 'CPT_86008',
    label: 'CPT 86008 / 86003 — Molecular Component-Resolved sIgE Panel',
    defaultUnits: 28,
    defaultBilledUsd: 1540,
    medicareUnitUsd: 24.50,
    standardUnits: 6,
    description:
      'Audits indiscriminate broad 30+ component orders vs. high-value reflex testing (e.g., Peanut Ara h 2/8 or Egg Gal d 1/2).'
  },
  {
    code: 'J2357_BIOLOGIC',
    label: 'HCPCS J2357 — Omalizumab (Xolair 300 mg) / Dupixent Buy-and-Bill',
    defaultUnits: 1,
    defaultBilledUsd: 4920,
    medicareUnitUsd: 1480.0,
    standardUnits: 1,
    description:
      'Audits hospital outpatient "Buy-and-Bill" 250–350% drug markups vs. Specialty Pharmacy White-Bagging + manufacturer copay assistance.'
  },
  {
    code: 'SLIT_TABLET',
    label: 'SLIT — FDA Tablets (Grastek/Odactra) vs Off-Label Cash Drops',
    defaultUnits: 12,
    defaultBilledUsd: 2160,
    medicareUnitUsd: 110.0,
    standardUnits: 12,
    description:
      'Compares cash-pay unapproved liquid SLIT drops ($1,800–$2,400/yr out-of-pocket) vs. insurance-covered FDA-approved SLIT tablets.'
  },
  {
    code: 'EPINEPHRINE_2PK',
    label: 'Epinephrine 2-Pack — Retail Brand EpiPen ($690) vs Generic / Neffy',
    defaultUnits: 1,
    defaultBilledUsd: 690,
    medicareUnitUsd: 110.0,
    standardUnits: 1,
    description:
      'Compares brand EpiPen 2-pack cash/deductible pricing ($690) vs. Authorized Generic Epinephrine ($110) or Neffy 2 mg savings program ($25–$199).'
  }
];

/**
 * Audit an allergy clinic or hospital quote with CMS Medicare GPCI adjustment
 * and exact CPT 95165 1.0 mL = 1 Dose calculation.
 */
export function auditImmunotherapyQuote({
  serviceCode = 'CPT_95165',
  billedUnits = 100,
  billedTotalUsd = 3850,
  vialVolumeMl = 10.0,
  numVials = 2,
  clinicDoseVolumeMl = 0.2,
  geographicGpci = 1.0
} = {}) {
  const gpci = Math.max(0.8, Math.min(1.5, Number(geographicGpci) || 1.0));
  const billed = Math.max(0, Number(billedTotalUsd) || 0);
  const units = Math.max(1, Math.round(Number(billedUnits) || 1));
  const meta = AUDIT_SERVICE_CATALOG.find((s) => s.code === serviceCode) || AUDIT_SERVICE_CATALOG[0];

  if (serviceCode === 'CPT_95165') {
    const medicareUnitRate = Number((14.85 * gpci).toFixed(2));
    // CMS National Correct Coding Initiative (NCCI) Policy Manual Chapter XI:
    // 1 dose of CPT 95165 = 1.0 mL standard maintenance aliquot (e.g., two 10 mL vials = 20 valid CMS units)
    const cmsValidUnits = Math.max(1, Math.round(Number(numVials) * Number(vialVolumeMl)));
    const dilutedClaimedUnits = Math.round((Number(numVials) * Number(vialVolumeMl)) / Math.max(0.1, Number(clinicDoseVolumeMl)));
    const phantomUnits = Math.max(0, units - cmsValidUnits);
    const fairCommercialBenchmark = Number((cmsValidUnits * medicareUnitRate * 1.45).toFixed(2));
    const overchargeUsd = Number(Math.max(0, billed - fairCommercialBenchmark).toFixed(2));
    const annualSavingsEstimate = Number((overchargeUsd).toFixed(0));

    return {
      serviceCode: 'CPT 95165',
      serviceName: meta.label,
      billedUnits: units,
      cmsValidUnits,
      dilutedClaimedUnits,
      phantomUnits,
      medicareUnitRate,
      billedTotalUsd: Number(billed.toFixed(2)),
      fairBenchmarkUsd: fairCommercialBenchmark,
      overchargeUsd,
      overchargePct: fairCommercialBenchmark > 0 ? Number(((overchargeUsd / fairCommercialBenchmark) * 100).toFixed(1)) : 0,
      verdict: overchargeUsd > 150 ? 'OVERCHARGED_PHANTOM_UNITS' : 'FAIR_COMPLIANT',
      appealCitation: `CMS NCCI Policy Manual & Medicare Transmittal 1528 define 1 unit of CPT 95165 as a 1.0 mL maintenance aliquot (${numVials} vials × ${vialVolumeMl} mL = ${cmsValidUnits} maximum billable doses, NOT ${units} doses using ${clinicDoseVolumeMl} mL dilutions). Request corrected itemized claim & EOB reprocessing to recover ~$${annualSavingsEstimate}.`
    };
  }

  const medicareUnitRate = Number((meta.medicareUnitUsd * gpci).toFixed(2));
  const cmsValidUnits = meta.standardUnits || 1;
  const phantomUnits = Math.max(0, units - cmsValidUnits);
  const multiplier = serviceCode.startsWith('CPT_') ? 1.35 : 1.0;
  const fairBenchmarkUsd = Number((cmsValidUnits * medicareUnitRate * multiplier).toFixed(2));
  const overchargeUsd = Number(Math.max(0, billed - fairBenchmarkUsd).toFixed(2));

  return {
    serviceCode,
    serviceName: meta.label,
    billedUnits: units,
    cmsValidUnits,
    dilutedClaimedUnits: units,
    phantomUnits,
    medicareUnitRate,
    billedTotalUsd: Number(billed.toFixed(2)),
    fairBenchmarkUsd,
    overchargeUsd,
    overchargePct: fairBenchmarkUsd > 0 ? Number(((overchargeUsd / fairBenchmarkUsd) * 100).toFixed(1)) : 0,
    verdict: overchargeUsd > 100 ? 'OVERCHARGED_MARKUP' : 'FAIR_COMPLIANT',
    appealCitation: `${meta.description} Benchmark fair pricing: $${fairBenchmarkUsd.toFixed(0)} (${cmsValidUnits} standard unit${cmsValidUnits > 1 ? 's' : ''}) vs billed $${billed.toFixed(0)}.`
  };
}
