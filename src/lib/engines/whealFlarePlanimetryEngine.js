/**
 * IMMUNO-SPECTRA Module 2 Engine — Pure ES2024 JavaScript (0.0% TypeScript)
 * 60 FPS WebGL2 Skin-Prick Wheal-and-Flare Planimetry Caliper, Sub-Pixel Shoelace
 * Area Integrator, Histamine Skin Index (SI), Pseudopod Lobe Detector,
 * Validated UAS7 Chronic Urticaria Diary & Histaminergic vs Bradykinin HAE Differentiator.
 */

export const WHEAL_CLINICAL_PHANTOMS = [
  {
    id: 'saline_control',
    name: 'Negative Saline Control (0.9% NaCl, Wheal 1.0 mm, Flare 0 mm)',
    shortLabel: 'Negative Saline (0.9% NaCl)',
    whealRadiusMm: 0.5,
    flareRadiusMm: 0.0,
    pseudopodCount: 0,
    linearDermographism: false,
    confluentHives: false,
    deltaACielab: 0.9,
    salineRefMm: 1.0,
    histamineRefMm: 6.2,
    uas7Preset: [0, 0, 0, 0, 0, 0, 0].map(() => ({ hives: 0, itch: 0 })),
    clinicalContext:
      'Normal negative saline control confirming absence of baseline mechanical dermatographism (< 3.0 mm).'
  },
  {
    id: 'histamine_control',
    name: 'Positive Histamine Control (10 mg/mL, Wheal 6.2 mm, Flare 24.5 mm)',
    shortLabel: 'Positive Histamine (10 mg/mL)',
    whealRadiusMm: 3.1,
    flareRadiusMm: 12.25,
    pseudopodCount: 0,
    linearDermographism: false,
    confluentHives: false,
    deltaACielab: 11.8,
    salineRefMm: 1.0,
    histamineRefMm: 6.2,
    uas7Preset: [
      { hives: 1, itch: 1 }, { hives: 0, itch: 1 }, { hives: 1, itch: 0 },
      { hives: 1, itch: 1 }, { hives: 0, itch: 1 }, { hives: 1, itch: 1 }, { hives: 1, itch: 0 }
    ],
    clinicalContext:
      'Valid positive histamine dihydrochloride control (>= 3.0 mm) confirming intact dermal mast-cell / H1 vascular responsiveness without antihistamine suppression.'
  },
  {
    id: 'peanut_ara_h2_grade4',
    name: 'Grade 4+ Peanut Ara h 2 Reaction with 3 Pseudopods (Wheal 11.4 mm, Area 98.2 mm²)',
    shortLabel: 'Grade 4+ Peanut (3 Pseudopods)',
    whealRadiusMm: 4.55,
    flareRadiusMm: 17.8,
    pseudopodCount: 3,
    linearDermographism: false,
    confluentHives: false,
    deltaACielab: 15.6,
    salineRefMm: 1.0,
    histamineRefMm: 6.2,
    uas7Preset: [
      { hives: 2, itch: 2 }, { hives: 1, itch: 2 }, { hives: 1, itch: 1 },
      { hives: 2, itch: 2 }, { hives: 1, itch: 1 }, { hives: 2, itch: 2 }, { hives: 1, itch: 1 }
    ],
    clinicalContext:
      'Marked IgE-mediated immediate hypersensitivity with 3 irregular edematous pseudopod extensions — correlates strongly with high-affinity 2S albumin Ara h 2 anaphylaxis risk.'
  },
  {
    id: 'symptomatic_dermographism',
    name: 'Linear Symptomatic Dermographism (Fricke Mast-Cell Stroke Positive)',
    shortLabel: 'Linear Dermographism',
    whealRadiusMm: 4.1,
    flareRadiusMm: 12.6,
    pseudopodCount: 0,
    linearDermographism: true,
    confluentHives: false,
    deltaACielab: 13.4,
    salineRefMm: 3.8, // Saline triggers mechanical wheal >= 3.0 mm!
    histamineRefMm: 6.4,
    uas7Preset: [
      { hives: 2, itch: 3 }, { hives: 2, itch: 2 }, { hives: 3, itch: 3 },
      { hives: 2, itch: 2 }, { hives: 2, itch: 3 }, { hives: 2, itch: 2 }, { hives: 2, itch: 2 }
    ],
    clinicalContext:
      'Mechanical mast-cell degranulation along stroking axis (Fricke Dermographometer positive). Triggers false-positive skin-prick wheals — consider serum ImmunoCAP sIgE instead of SPT.'
  },
  {
    id: 'csu_confluent_hives',
    name: 'Chronic Spontaneous Urticaria Confluent Hives (UAS7 = 32/42)',
    shortLabel: 'CSU Confluent Hives (UAS7=32)',
    whealRadiusMm: 5.4,
    flareRadiusMm: 19.2,
    pseudopodCount: 2,
    linearDermographism: false,
    confluentHives: true,
    deltaACielab: 14.9,
    salineRefMm: 1.2,
    histamineRefMm: 6.2,
    uas7Preset: [
      { hives: 3, itch: 2 }, { hives: 2, itch: 3 }, { hives: 3, itch: 2 },
      { hives: 2, itch: 2 }, { hives: 3, itch: 2 }, { hives: 2, itch: 2 }, { hives: 2, itch: 2 }
    ],
    clinicalContext:
      'Severe Chronic Spontaneous Urticaria (UAS7 = 32/42). Refractory CSU (UAS7 >= 16 despite 4x 2nd-gen H1-antihistamines) qualifies for Omalizumab (Xolair 300 mg SC Q4W) authorization.'
  }
];

/**
 * Generate a 144-point sub-pixel polar contour and solve Shoelace Planimetry,
 * D_mean, Histamine Skin Index (SI), Pseudopod Lobe Count, and validity alerts.
 */
export function computeWhealPlanimetry({
  whealRadiusMm = 4.55,
  flareRadiusMm = 17.8,
  pseudopodCount = 3,
  linearDermographism = false,
  confluentHives = false,
  salineControlMm = 1.0,
  histamineControlMm = 6.2,
  deltaACielab = 14.2,
  fitzpatrick = 2
} = {}) {
  const numRays = 144;
  const radii = [];
  const contourMm = [];

  for (let i = 0; i < numRays; i += 1) {
    const theta = (2 * Math.PI * i) / numRays;
    let r = Math.max(0.3, Number(whealRadiusMm));

    if (linearDermographism) {
      // Elongated linear band: ~29 mm long x 4.4 mm wide
      const a = 14.5;
      const b = 2.25;
      r = (a * b) / Math.sqrt(Math.pow(b * Math.cos(theta), 2) + Math.pow(a * Math.sin(theta), 2));
      r *= 1 + 0.04 * Math.sin(theta * 4);
    } else if (confluentHives) {
      r =
        r *
        (1.18 +
          0.26 * Math.cos(2 * theta - 0.5) +
          0.19 * Math.sin(3 * theta + 0.9) +
          0.12 * Math.cos(5 * theta));
    } else {
      let lobes = 0;
      const nP = Math.max(0, Math.min(5, Math.round(Number(pseudopodCount))));
      for (let k = 0; k < nP; k += 1) {
        const angleK = (k * 2 * Math.PI) / Math.max(1, nP) + 0.38;
        const dAng = Math.atan2(Math.sin(theta - angleK), Math.cos(theta - angleK));
        lobes += Math.exp(-Math.pow(dAng * 3.1, 2)) * (0.56 * r);
      }
      r = (r + lobes) * (1 + 0.07 * Math.sin(theta * 3 + 0.6) + 0.04 * Math.cos(theta * 5 - 0.9));
    }

    radii.push(r);
    contourMm.push({
      xMm: Number((r * Math.cos(theta)).toFixed(3)),
      yMm: Number((r * Math.sin(theta)).toFixed(3)),
      rMm: Number(r.toFixed(3))
    });
  }

  // Exact Shoelace polygonal area integration: A = 0.5 * | sum(x_i*y_{i+1} - x_{i+1}*y_i) |
  let shoelaceSum = 0;
  for (let i = 0; i < numRays; i += 1) {
    const p1 = contourMm[i];
    const p2 = contourMm[(i + 1) % numRays];
    shoelaceSum += p1.xMm * p2.yMm - p2.xMm * p1.yMm;
  }
  const whealAreaMm2 = Number((0.5 * Math.abs(shoelaceSum)).toFixed(1));

  // Longest diameter D_longest and perpendicular orthogonal diameter d_orthogonal
  let longestDiamMm = 0;
  let longestIdx = 0;
  const half = numRays / 2;
  for (let i = 0; i < half; i += 1) {
    const diam = radii[i] + radii[i + half];
    if (diam > longestDiamMm) {
      longestDiamMm = diam;
      longestIdx = i;
    }
  }
  const orthoIdx = (longestIdx + numRays / 4) % half;
  const orthoDiamMm = radii[orthoIdx] + radii[orthoIdx + half];
  const dMeanMm = Number(((longestDiamMm + orthoDiamMm) / 2).toFixed(2));

  // Naive manual ruler elliptical estimate pi/4 * D_longest * d_ortho vs Shoelace accuracy
  const naiveEllipseAreaMm2 = (Math.PI / 4) * longestDiamMm * orthoDiamMm;
  const rulerErrorPct =
    whealAreaMm2 > 1
      ? Number((Math.abs(naiveEllipseAreaMm2 - whealAreaMm2) / whealAreaMm2 * 100).toFixed(1))
      : 0;

  // Pseudopod lobe detector: local peaks where r(theta_k) > 1.35 * r_bar_ellipse
  const rBarEllipse = radii.reduce((a, b) => a + b, 0) / radii.length;
  let detectedPseudopods = 0;
  if (!linearDermographism) {
    for (let i = 0; i < numRays; i += 1) {
      const prev = radii[(i - 1 + numRays) % numRays];
      const curr = radii[i];
      const next = radii[(i + 1) % numRays];
      if (curr > 1.35 * rBarEllipse && curr >= prev && curr > next) {
        detectedPseudopods += 1;
      }
    }
  }

  // Flare mean diameter & area
  const flareDiameterMm = Number((flareRadiusMm * 2).toFixed(1));
  const flareAreaMm2 = Number((Math.PI * flareRadiusMm * flareRadiusMm).toFixed(1));

  // Histamine Skin Index: SI = (D_allergen - D_saline) / (D_histamine - D_saline)
  const netAllergenMm = Math.max(0, dMeanMm - salineControlMm);
  const netHistamineMm = histamineControlMm - salineControlMm;
  const skinIndex =
    netHistamineMm > 0.5 ? Number((netAllergenMm / netHistamineMm).toFixed(2)) : 0;

  // Clinical Validity & Positivity Flags
  const alerts = [];
  let testValidity = 'VALID';

  if (salineControlMm >= 3.0) {
    testValidity = 'DERMATOGRAPHISM_FALSE_POSITIVE_RISK';
    alerts.push({
      level: 'critical',
      title: 'DERMATOGRAPHISM FALSE-POSITIVE ALERT (Saline >= 3.0 mm)',
      detail: `Negative saline control measured ${salineControlMm.toFixed(1)} mm. Mechanical mast-cell reactivity invalidates cutaneous prick testing; switch to serum ImmunoCAP sIgE.`
    });
  }
  if (histamineControlMm < 3.0) {
    testValidity = 'ANTIHISTAMINE_SUPPRESSION_INVALID';
    alerts.push({
      level: 'critical',
      title: 'INVALID TEST — ANTIHISTAMINE / TCA SUPPRESSION (Histamine < 3.0 mm)',
      detail: `Positive histamine control measured only ${histamineControlMm.toFixed(1)} mm. Hold H1-antihistamines 3–7 days (hydroxyzine/tricyclics/omalizumab longer) and repeat.`
    });
  }

  const clinicallyPositive = testValidity === 'VALID' && netAllergenMm >= 3.0;
  let whealGrade = '0 (Negative)';
  if (netAllergenMm >= 3.0 && detectedPseudopods >= 1) whealGrade = '4+ (Marked Positive + Pseudopods)';
  else if (skinIndex >= 1.0 && netAllergenMm >= 3.0) whealGrade = '3+ (Positive >= Histamine)';
  else if (netAllergenMm >= 3.0) whealGrade = '2+ (Positive >= 3.0 mm over Saline)';
  else if (netAllergenMm >= 1.5) whealGrade = '1+ (Equivocal / Borderline)';

  // Fitzpatrick melanin erythema compensation advisory
  const melaninAdvisory =
    fitzpatrick >= 4
      ? `Fitzpatrick Phototype ${fitzpatrick}: Melanin attenuates visual redness (~${Math.round((fitzpatrick - 3) * 14)}%). Enable 540 nm Cross-Polarized Green-Channel Mode & CIELAB Δa* heatmap to isolate C-fiber erythema halo accurately.`
      : `Fitzpatrick Phototype ${fitzpatrick}: Standard D65 white-balance calibration active; Δa* > +6.5 threshold accurately segments C-fiber flare halo.`;

  return {
    dLongestMm: Number(longestDiamMm.toFixed(2)),
    dOrthogonalMm: Number(orthoDiamMm.toFixed(2)),
    dMeanMm,
    netAllergenMm: Number(netAllergenMm.toFixed(2)),
    whealAreaMm2,
    naiveEllipseAreaMm2: Number(naiveEllipseAreaMm2.toFixed(1)),
    rulerErrorPct,
    flareDiameterMm,
    flareAreaMm2,
    skinIndex,
    detectedPseudopods,
    deltaACielab: Number(deltaACielab.toFixed(1)),
    clinicallyPositive,
    whealGrade,
    testValidity,
    alerts,
    melaninAdvisory,
    contourMm
  };
}

/**
 * Validated 7-Day Urticaria Activity Score (UAS7, range 0–42).
 * Each day: Hives (0=None, 1=<20, 2=20-50, 3=>50) + Itch (0=None, 1=Mild, 2=Moderate, 3=Intense).
 */
export function evaluateUas7(days = [], onQuadrupleH1 = true) {
  const normalized = Array.from({ length: 7 }, (_, i) => {
    const d = days[i] || { hives: 0, itch: 0 };
    const hives = Math.max(0, Math.min(3, Number(d.hives) || 0));
    const itch = Math.max(0, Math.min(3, Number(d.itch) || 0));
    return { day: i + 1, hives, itch, dailyTotal: hives + itch };
  });

  const uas7Total = normalized.reduce((acc, d) => acc + d.dailyTotal, 0);
  let band = 'Urticaria-Free (0)';
  if (uas7Total >= 28) band = 'Severe Activity (28–42)';
  else if (uas7Total >= 16) band = 'Moderate Activity (16–27)';
  else if (uas7Total >= 7) band = 'Mild Activity (7–15)';
  else if (uas7Total >= 1) band = 'Well-Controlled (1–6)';

  const omalizumabEligible = uas7Total >= 16 && Boolean(onQuadrupleH1);
  const biologicRationale = omalizumabEligible
    ? `AUTHORIZATION CRITERIA MET (UAS7 = ${uas7Total}/42 >= 16 despite 4x 2nd-gen H1-antihistamines): Patient qualifies for Biologic Omalizumab (Xolair 300 mg SC every 4 weeks) per EAACI/GA²LEN/EuroGuiDerm guidelines.`
    : uas7Total >= 16
      ? `UAS7 = ${uas7Total}/42 (>= 16): Step up to 4x 2nd-generation H1-antihistamines (e.g., Cetirizine 40 mg or Fexofenadine 720 mg/day) first to establish biologic step-therapy documentation.`
      : `UAS7 = ${uas7Total}/42 (< 16): Controlled on current H1-antihistamine therapy; maintain lowest effective dose.`;

  return {
    days: normalized,
    uas7Total,
    band,
    omalizumabEligible,
    biologicRationale
  };
}

/**
 * Clinical Histaminergic vs. Bradykinin-Mediated Angioedema (HAE C1-INH / ACE-Inhibitor)
 * Differential Matrix & Laboratory Complement Classifier.
 */
export function evaluateAngioedemaDifferential({
  pruriticHivesPresent = true,
  epiAntihistamineResponsive = true,
  recurrentAbdominalPain = false,
  onAceInhibitor = false,
  c4LevelMgDl = 24.0,
  c1InhAntigenMgDl = 28.0,
  c1InhFunctionalPct = 92.0
} = {}) {
  const lowC4 = c4LevelMgDl < 16.0;
  const lowC1Antigen = c1InhAntigenMgDl < 19.0;
  const lowC1Func = c1InhFunctionalPct < 67.0;

  let mechanism = 'HISTAMINERGIC_MAST_CELL';
  let subtype = 'Histaminergic / Mast-Cell Mediated Angioedema (CSU or Allergic)';
  let emergencyTherapy =
    'Responds to Epinephrine (if airway/anaphylaxis), high-dose 2nd-gen H1-antihistamines (up to 4x), and short-course corticosteroids.';
  let urgency = 'standard';

  if (lowC4 && lowC1Antigen && lowC1Func) {
    mechanism = 'BRADYKININ_HAE_TYPE_1';
    subtype = 'Hereditary Angioedema (HAE) Type I — Quantitative C1-INH Deficiency (85% of HAE)';
    emergencyTherapy =
      'REFRACTORY TO EPINEPHRINE, ANTIHISTAMINES & STEROIDS! Administer C1-INH Concentrate (Berinert/Ruconest) or Bradykinin B2-Receptor Antagonist (Icatibant 30 mg SC) or Kallikrein Inhibitor (Ecallantide). Protect airway early!';
    urgency = 'critical';
  } else if (lowC4 && !lowC1Antigen && lowC1Func) {
    mechanism = 'BRADYKININ_HAE_TYPE_2';
    subtype = 'Hereditary Angioedema (HAE) Type II — Dysfunctional C1-INH Protein (Normal/High Antigen, Low Function)';
    emergencyTherapy =
      'REFRACTORY TO EPINEPHRINE & ANTIHISTAMINES! Treat acutely with Icatibant (Firazyr), C1-INH Concentrate, or Ecallantide; evaluate Lanadelumab/Berotralstat prophylaxis.';
    urgency = 'critical';
  } else if (onAceInhibitor && !pruriticHivesPresent && !epiAntihistamineResponsive) {
    mechanism = 'BRADYKININ_ACE_INHIBITOR';
    subtype = 'ACE-Inhibitor Induced Bradykinin Angioedema (Normal C4 / C1-INH)';
    emergencyTherapy =
      'PERMANENTLY DISCONTINUE ACE-INHIBITOR (Class-wide contraindication; episodes may still recur for weeks post-stop). Epinephrine/antihistamines typically ineffective — prioritize early fiberoptic airway security.';
    urgency = 'critical';
  } else if (!pruriticHivesPresent && !epiAntihistamineResponsive && recurrentAbdominalPain) {
    mechanism = 'BRADYKININ_SUSPECTED_HAE_NCI';
    subtype = 'Suspected Bradykinin Angioedema / HAE with Normal C1-INH (FXII / ANGPT1 / PLG)';
    emergencyTherapy =
      'Non-pruritic, non-pitting swelling with abdominal colic unresponsive to H1/epinephrine strongly favors bradykinin pathway. Check C4 during an acute attack & genetic HAE-nC1-INH panel.';
    urgency = 'warning';
  }

  return {
    mechanism,
    subtype,
    emergencyTherapy,
    urgency,
    labFlags: { lowC4, lowC1Antigen, lowC1Func }
  };
}
