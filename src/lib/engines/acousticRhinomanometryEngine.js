/**
 * IMMUNO-SPECTRA Module 1 Engine — Pure ES2024 JavaScript (0.0% TypeScript)
 * Aero-Acoustic Nasal Patency Rhinomanometry (Unilateral PNIF, Rohrer Turbulence
 * & Ultradian Nasal Cycle Tracker) + Lundberg Paranasal Sinus Helmholtz Resonator.
 * 100% deterministic offline parity with python_immuno/rhinomanometry_crd_solver.py.
 */

export const RHINO_CLINICAL_PRESETS = [
  {
    id: 'healthy_symmetric',
    name: 'Healthy Symmetric Nasal Patency (Bilateral PNIF = 145 L/min)',
    shortLabel: 'Healthy Patent (145 L/min)',
    leftPnifLpm: 75.0,
    rightPnifLpm: 76.0,
    k1Left: 0.082,
    k2Left: 0.138,
    k1Right: 0.082,
    k2Right: 0.140,
    turbLaminarLeft: 0.38,
    turbLaminarRight: 0.39,
    priorNpr2hAgo: -0.02,
    ostiumAreaMm2: 4.5,
    sinusVolumeCm3: 15.0,
    ostiumLengthMm: 12.0,
    humFundamentalHz: 155.0,
    mucosalDamping: 0.15,
    noseItems: [0, 1, 0, 0, 1],
    snotDomains: { rhinologic: 3, extranasal: 2, earFacial: 1, psychological: 2, sleep: 2 },
    cycleSeries: [
      { hr: -6, npr: -0.18 }, { hr: -4, npr: 0.16 }, { hr: -2, npr: -0.02 }, { hr: 0, npr: -0.01 }
    ]
  },
  {
    id: 'ultradian_nasal_cycle',
    name: 'Physiological Ultradian Nasal Cycle (Left Dominant 3.2:1 Ratio)',
    shortLabel: 'Ultradian Nasal Cycle (3.2:1)',
    leftPnifLpm: 96.0,
    rightPnifLpm: 30.0,
    k1Left: 0.075,
    k2Left: 0.125,
    k1Right: 0.165,
    k2Right: 0.310,
    turbLaminarLeft: 0.36,
    turbLaminarRight: 0.92,
    priorNpr2hAgo: -0.44, // Switched side from Right-dominant 2 hours ago!
    ostiumAreaMm2: 3.8,
    sinusVolumeCm3: 15.0,
    ostiumLengthMm: 12.0,
    humFundamentalHz: 152.0,
    mucosalDamping: 0.24,
    noseItems: [1, 2, 1, 1, 1],
    snotDomains: { rhinologic: 6, extranasal: 3, earFacial: 2, psychological: 3, sleep: 4 },
    cycleSeries: [
      { hr: -6, npr: 0.48 }, { hr: -4, npr: -0.12 }, { hr: -2, npr: -0.44 }, { hr: 0, npr: 0.52 }
    ]
  },
  {
    id: 'allergic_turbinate_hypertrophy',
    name: 'Acute Allergic Inferior Turbinate Hypertrophy (Bilateral High-Pitch Valve Whistle)',
    shortLabel: 'Allergic Turbinate Edema',
    leftPnifLpm: 38.0,
    rightPnifLpm: 34.0,
    k1Left: 0.195,
    k2Left: 0.420,
    k1Right: 0.210,
    k2Right: 0.455,
    turbLaminarLeft: 1.65,
    turbLaminarRight: 1.78,
    priorNpr2hAgo: -0.10,
    ostiumAreaMm2: 1.8,
    sinusVolumeCm3: 15.0,
    ostiumLengthMm: 12.5,
    humFundamentalHz: 145.0,
    mucosalDamping: 0.56,
    noseItems: [3, 4, 3, 3, 3],
    snotDomains: { rhinologic: 18, extranasal: 11, earFacial: 7, psychological: 9, sleep: 12 },
    cycleSeries: [
      { hr: -6, npr: -0.14 }, { hr: -4, npr: 0.08 }, { hr: -2, npr: -0.10 }, { hr: 0, npr: 0.06 }
    ]
  },
  {
    id: 'fixed_right_septal_deviation',
    name: 'Fixed Right Septal Deviation (Persistent Right Obstruction < 35 L/min)',
    shortLabel: 'Fixed Right Septal Deviation',
    leftPnifLpm: 88.0,
    rightPnifLpm: 24.0,
    k1Left: 0.080,
    k2Left: 0.132,
    k1Right: 0.260,
    k2Right: 0.620,
    turbLaminarLeft: 0.40,
    turbLaminarRight: 2.15,
    priorNpr2hAgo: 0.56, // NPR-locked on the SAME side across 6+ hours!
    ostiumAreaMm2: 3.2,
    sinusVolumeCm3: 15.0,
    ostiumLengthMm: 12.0,
    humFundamentalHz: 150.0,
    mucosalDamping: 0.30,
    noseItems: [3, 4, 3, 3, 4],
    snotDomains: { rhinologic: 14, extranasal: 6, earFacial: 5, psychological: 7, sleep: 11 },
    cycleSeries: [
      { hr: -6, npr: 0.58 }, { hr: -4, npr: 0.54 }, { hr: -2, npr: 0.56 }, { hr: 0, npr: 0.57 }
    ]
  },
  {
    id: 'maxillary_sinusitis_omc_occlusion',
    name: 'Acute Maxillary Sinusitis Ostiomeatal Occlusion (Damped Hum Resonance)',
    shortLabel: 'Maxillary Sinusitis OMC Block',
    leftPnifLpm: 54.0,
    rightPnifLpm: 42.0,
    k1Left: 0.145,
    k2Left: 0.275,
    k1Right: 0.180,
    k2Right: 0.340,
    turbLaminarLeft: 1.05,
    turbLaminarRight: 1.32,
    priorNpr2hAgo: 0.09,
    ostiumAreaMm2: 0.45,
    sinusVolumeCm3: 15.0,
    ostiumLengthMm: 13.5,
    humFundamentalHz: 142.0,
    mucosalDamping: 0.88,
    noseItems: [3, 3, 2, 3, 3],
    snotDomains: { rhinologic: 22, extranasal: 14, earFacial: 16, psychological: 11, sleep: 14 },
    cycleSeries: [
      { hr: -6, npr: 0.14 }, { hr: -4, npr: 0.06 }, { hr: -2, npr: 0.09 }, { hr: 0, npr: 0.12 }
    ]
  }
];

export const NOSE_QUESTIONS = [
  'Nasal congestion or stuffiness',
  'Nasal blockage or obstruction',
  'Trouble breathing through my nose',
  'Trouble sleeping due to nasal obstruction',
  'Unable to get enough air during exercise/exertion'
];

/**
 * Ideal gas dry air density rho = P / (R_specific * T_K) in kg/m^3.
 */
export function computeAirDensityKgM3(barometricHpa = 1013.25, tempCelsius = 22.0) {
  const pPa = Math.max(650, Math.min(1080, Number(barometricHpa))) * 100;
  const tK = Math.max(240, Math.min(330, Number(tempCelsius) + 273.15));
  return pPa / (287.058 * tK);
}

/**
 * Solve Rohrer Pressure-Flow Airway Equation & Unilateral Nasal Resistance.
 */
export function solveUnilateralRhinomanometry({
  leftPnifLpm = 75.0,
  rightPnifLpm = 76.0,
  k1Left = 0.082,
  k2Left = 0.138,
  k1Right = 0.082,
  k2Right = 0.140,
  turbLaminarLeft = 0.38,
  turbLaminarRight = 0.39,
  barometricHpa = 1013.25,
  tempCelsius = 22.0,
  priorNpr2hAgo = null
} = {}) {
  const rho = computeAirDensityKgM3(barometricHpa, tempCelsius);
  const rhoRatio = rho / 1.196;

  const qlLpm = Math.max(5, Number(leftPnifLpm));
  const qrLpm = Math.max(5, Number(rightPnifLpm));
  const qlLs = qlLpm / 60;
  const qrLs = qrLpm / 60;

  const k2lAdj = k2Left * rhoRatio * (1 + 0.65 * Math.max(0, turbLaminarLeft - 0.35));
  const k2rAdj = k2Right * rhoRatio * (1 + 0.65 * Math.max(0, turbLaminarRight - 0.35));

  const dpLeftPa = Number((100 * (k1Left * qlLs + k2lAdj * qlLs * qlLs)).toFixed(1));
  const dpRightPa = Number((100 * (k1Right * qrLs + k2rAdj * qrLs * qrLs)).toFixed(1));

  const rLeft = Number((150 / Math.max(10, qlLs * 1000 * (1 / (1 + 0.25 * turbLaminarLeft)))).toFixed(3));
  const rRight = Number((150 / Math.max(10, qrLs * 1000 * (1 / (1 + 0.25 * turbLaminarRight)))).toFixed(3));
  const rTotal = Number((1 / (1 / Math.max(0.01, rLeft) + 1 / Math.max(0.01, rRight))).toFixed(3));

  const bilateralPnifLpm = Number(((qlLpm + qrLpm) * 0.96).toFixed(1));
  const npr = Number(((qlLpm - qrLpm) / Math.max(1, qlLpm + qrLpm)).toFixed(3));

  let etiologyCode = 'MILD_ASYMMETRIC_CONGESTION';
  let clinicalInterpretation =
    'Mild asymmetric mucosal engorgement; re-evaluate post-saline irrigation or intranasal steroid.';
  let severity = 'moderate';

  if (Math.abs(npr) < 0.15 && bilateralPnifLpm >= 110) {
    etiologyCode = 'SYMMETRIC_PATENT';
    clinicalInterpretation =
      'Healthy Symmetric Nasal Airway Patency (Normal adult bilateral PNIF 110–180 L/min).';
    severity = 'normal';
  } else if (bilateralPnifLpm < 85 && Math.abs(npr) < 0.22) {
    etiologyCode = 'BILATERAL_MUCOSAL_TURBINATE_EDEMA';
    clinicalInterpretation =
      'Bilateral Inferior Turbinate Hypertrophy / Allergic Rhinitis Valve Narrowing (High turbulent/laminar vortex whistle).';
    severity = 'high';
  } else if (priorNpr2hAgo !== null && priorNpr2hAgo * npr < -0.04) {
    etiologyCode = 'REVERSIBLE_AUTONOMIC_NASAL_CYCLE';
    clinicalInterpretation =
      'Physiological Ultradian Autonomic Nasal Cycle Confirmed (Nostril dominance inverted over 2 h — reversible mucosal engorgement).';
    severity = 'normal';
  } else if (Math.abs(npr) >= 0.35) {
    const obstructedSide = npr > 0 ? 'Right' : 'Left';
    if (priorNpr2hAgo !== null && priorNpr2hAgo * npr > 0.08) {
      etiologyCode = 'FIXED_STRUCTURAL_SEPTAL_DEVIATION';
      clinicalInterpretation = `NPR-Locked Fixed ${obstructedSide} Obstruction across nasal cycle — strongly suggestive of Structural Septal Deviation or Unilateral Polyposis.`;
      severity = 'high';
    } else {
      etiologyCode = 'ASYMMETRIC_OBSTRUCTION_RETEST_CYCLE';
      clinicalInterpretation = `Asymmetric ${obstructedSide} Nasal Obstruction (NPR = ${npr > 0 ? '+' : ''}${npr.toFixed(2)}). Repeat unilateral scan in 2.5 h to distinguish reversible nasal cycle from fixed septal deviation.`;
      severity = 'moderate';
    }
  }

  const rohrerCurve = [];
  for (let i = 0; i <= 18; i += 1) {
    const q = i * 0.1;
    rohrerCurve.push({
      flowLs: Number(q.toFixed(2)),
      flowLpm: Number((q * 60).toFixed(1)),
      dpLeftPa: Number((100 * (k1Left * q + k2lAdj * q * q)).toFixed(1)),
      dpRightPa: Number((100 * (k1Right * q + k2rAdj * q * q)).toFixed(1))
    });
  }

  // Synthesize unilateral acoustic sniff spectral profiles (100–4500 Hz)
  const sniffSpectrum = synthesizeNasalSniffSpectrum({
    leftPnifLpm: qlLpm,
    rightPnifLpm: qrLpm,
    turbLaminarLeft,
    turbLaminarRight
  });

  return {
    airDensityKgM3: Number(rho.toFixed(4)),
    leftPnifLpm: Number(qlLpm.toFixed(1)),
    rightPnifLpm: Number(qrLpm.toFixed(1)),
    bilateralPnifLpm,
    nasalPartitionRatio: npr,
    patencyRatioNorm: Math.min(1, Math.max(0.1, bilateralPnifLpm / 155)),
    rLeftPaSMl: rLeft,
    rRightPaSMl: rRight,
    rTotalPaSMl: rTotal,
    dpLeftPa,
    dpRightPa,
    etiologyCode,
    clinicalInterpretation,
    severity,
    rohrerCurve,
    sniffSpectrum
  };
}

/**
 * Generate realistic acoustic PSD (100..4500 Hz) separating laminar flow (150–600 Hz)
 * vs high-frequency internal nasal valve vortex shedding turbulence (800–4500 Hz).
 */
export function synthesizeNasalSniffSpectrum({
  leftPnifLpm = 75,
  rightPnifLpm = 76,
  turbLaminarLeft = 0.4,
  turbLaminarRight = 0.4
}) {
  const bins = [];
  for (let f = 100; f <= 4500; f += 75) {
    const lamEnv = Math.exp(-0.5 * Math.pow((f - 340) / 165, 2));
    const valveWhistleL = Math.exp(-0.5 * Math.pow((f - (1850 + turbLaminarLeft * 420)) / 520, 2));
    const valveWhistleR = Math.exp(-0.5 * Math.pow((f - (1850 + turbLaminarRight * 420)) / 520, 2));

    const leftPower =
      0.06 +
      (leftPnifLpm / 90) * 1.15 * lamEnv +
      turbLaminarLeft * 0.95 * valveWhistleL +
      0.04 * Math.sin(f * 0.017) ** 2;
    const rightPower =
      0.06 +
      (rightPnifLpm / 90) * 1.15 * lamEnv +
      turbLaminarRight * 0.95 * valveWhistleR +
      0.04 * Math.cos(f * 0.015) ** 2;

    bins.push({
      freqHz: f,
      leftDb: Number((10 * Math.log10(Math.max(1e-4, leftPower))).toFixed(2)),
      rightDb: Number((10 * Math.log10(Math.max(1e-4, rightPower))).toFixed(2))
    });
  }
  return bins;
}

/**
 * Solve Lundberg Trans-Nasal Hum Paranasal Sinus Helmholtz Resonator.
 * f_H = (c / 2*pi) * sqrt(A_ostium / (V_sinus * L_eff))
 */
export function solveSinusHelmholtz({
  ostiumAreaMm2 = 4.5,
  sinusVolumeCm3 = 15.0,
  ostiumLengthMm = 12.0,
  humFundamentalHz = 155.0,
  tempCelsius = 34.0,
  mucosalDamping = 0.18
} = {}) {
  const cSound = 331.3 * Math.sqrt(1 + Math.max(15, Math.min(42, Number(tempCelsius))) / 273.15);
  const aM2 = Math.max(0.05, Number(ostiumAreaMm2)) * 1e-6;
  const vM3 = Math.max(2.0, Number(sinusVolumeCm3)) * 1e-6;
  const rOstium = Math.sqrt(aM2 / Math.PI);
  const lEffM = Math.max(3.0, Number(ostiumLengthMm)) * 1e-3 + 1.7 * rOstium;

  const fHelmholtz = (cSound / (2 * Math.PI)) * Math.sqrt(aM2 / (vM3 * lEffM));
  const patencyFraction = Math.min(1, Math.max(0, (ostiumAreaMm2 - 0.3) / 4.2));
  const qFactor = Math.max(0.65, (8.2 * patencyFraction) / (1 + 2.0 * mucosalDamping));

  const spectrum = [];
  let eHelmholtzBand = 1e-9;
  let eHighBand = 1e-9;

  for (let freq = 50; freq <= 1600; freq += 10) {
    const nasalRolloff = 1 / (1 + Math.pow(freq / 410, 2.4));
    let harmPower = 0;
    for (let h = 1; h <= 6; h += 1) {
      const fh = humFundamentalHz * h;
      const bw = 13 + 2.5 * h;
      harmPower += (1 / Math.pow(h, 1.75)) * Math.exp(-0.5 * Math.pow((freq - fh) / bw, 2));
    }

    const detune = (freq - fHelmholtz) / Math.max(18, fHelmholtz / qFactor);
    const helmholtzGain = 1 + (12.5 * patencyFraction) / (1 + detune * detune);
    const sidebandExcite = (1.65 * patencyFraction) / (1 + Math.pow(detune * 1.15, 2));

    const power = ((0.015 + harmPower) * nasalRolloff + sidebandExcite) * helmholtzGain;
    const db = 10 * Math.log10(Math.max(1e-6, power));
    spectrum.push({ freqHz: freq, power: Number(power.toFixed(4)), db: Number(db.toFixed(2)) });

    if (freq >= fHelmholtz - 60 && freq <= fHelmholtz + 60) eHelmholtzBand += power;
    if (freq >= 500 && freq <= 1500) eHighBand += power;
  }

  const sopiDb = Number((10 * Math.log10(eHelmholtzBand / eHighBand)).toFixed(2));
  const harmMatch = Math.max(
    Math.exp(-Math.abs(humFundamentalHz - fHelmholtz) / 135),
    0.92 * Math.exp(-Math.abs(2 * humFundamentalHz - fHelmholtz) / 140)
  );
  const nnoOutflowMultiplier = Number((1 + 14 * Math.pow(patencyFraction, 1.2) * harmMatch).toFixed(1));

  let omcStatus = 'OCCLUDED_OMC_HYPONASAL';
  let clinicalNote =
    'Severe Ostiomeatal Occlusion (Sinusitis / Polyposis): Helmholtz resonance collapsed into damped cul-de-sac timbre; nNO efflux minimal.';

  if (patencyFraction >= 0.65 && sopiDb >= 6.0) {
    omcStatus = 'PATENT_OMC';
    clinicalNote = `Patent Maxillary/Frontal Ostiomeatal Complex: Strong Helmholtz sideband peak at ${fHelmholtz.toFixed(0)} Hz boosts sinus-to-nasal nNO ventilation by ~${nnoOutflowMultiplier}x.`;
  } else if (patencyFraction >= 0.25) {
    omcStatus = 'PARTIAL_OSTIAL_EDEMA';
    clinicalNote = `Partial Ostiomeatal Narrowing (A_ostium = ${ostiumAreaMm2.toFixed(1)} mm²): Damped Helmholtz peak (${fHelmholtz.toFixed(0)} Hz); hypertonic saline + intranasal corticosteroid indicated.`;
  }

  return {
    speedOfSoundMS: Number(cSound.toFixed(1)),
    helmholtzFreqHz: Number(fHelmholtz.toFixed(1)),
    qFactor: Number(qFactor.toFixed(2)),
    sopiDb,
    patencyPct: Number((patencyFraction * 100).toFixed(1)),
    nnoOutflowMultiplier,
    omcStatus,
    clinicalNote,
    spectrum
  };
}

/**
 * Validated 5-Item NOSE (0–100) and SNOT-22 (0–110) domain scorer.
 */
export function evaluateNoseAndSnot22(noseItems = [0, 0, 0, 0, 0], snotDomains = {}) {
  const noseScore = noseItems
    .slice(0, 5)
    .reduce((acc, v) => acc + Math.max(0, Math.min(4, Number(v) || 0)), 0) * 5;
  let noseSeverity = 'Mild Obstruction';
  if (noseScore > 75) noseSeverity = 'Extreme Obstruction (ENT / Structural Evaluation)';
  else if (noseScore > 50) noseSeverity = 'Severe Obstruction';
  else if (noseScore > 25) noseSeverity = 'Moderate Obstruction';

  const snot22Total = Object.values(snotDomains).reduce(
    (acc, v) => acc + Math.max(0, Math.min(35, Number(v) || 0)),
    0
  );
  let snot22Severity = 'Mild CRS Burden';
  if (snot22Total > 50) snot22Severity = 'Severe CRS Burden (Evaluate Dupilumab / FESS)';
  else if (snot22Total > 20) snot22Severity = 'Moderate CRS Burden';

  return { noseScore, noseSeverity, snot22Total, snot22Severity };
}

/**
 * Live Web Audio API Unprocessed 48 kHz Bio-Acoustic Capture Helper.
 * Captures real-time FFT spectrum, turbulent-to-laminar energy ratio,
 * live PNIF estimation, and 110–350 Hz trans-nasal hum Helmholtz peak.
 */
export async function createLiveBioAcousticAnalyzer(onFrame) {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('Web Audio microphone capture is unavailable in this environment.');
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      sampleRate: 48000,
      channelCount: 1,
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false
    }
  });

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const ctx = new AudioCtx({ sampleRate: 48000 });
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 4096;
  analyser.smoothingTimeConstant = 0.55;
  source.connect(analyser);

  const freqBins = new Float32Array(analyser.frequencyBinCount);
  const timeBuf = new Float32Array(analyser.fftSize);
  let rafId = null;
  let running = true;

  const sampleRate = ctx.sampleRate;
  const binHz = sampleRate / analyser.fftSize;

  function tick() {
    if (!running) return;
    analyser.getFloatFrequencyData(freqBins);
    analyser.getFloatTimeDomainData(timeBuf);

    let sumSq = 0;
    for (let i = 0; i < timeBuf.length; i += 1) sumSq += timeBuf[i] * timeBuf[i];
    const rms = Math.sqrt(sumSq / timeBuf.length);
    const splDb = 20 * Math.log10(Math.max(1e-6, rms)) + 94;

    let lamEnergy = 1e-12;
    let turbEnergy = 1e-12;
    let humEnergy = 1e-12;
    let highEnergy = 1e-12;
    let peakHumHz = 155;
    let peakHumLinear = 0;

    const previewBins = [];
    for (let b = 1; b < freqBins.length; b += 1) {
      const f = b * binHz;
      if (f > 4600) break;
      const lin = Math.pow(10, Math.max(-120, freqBins[b]) / 10);
      if (f >= 150 && f <= 600) lamEnergy += lin;
      if (f >= 800 && f <= 4500) turbEnergy += lin;
      if (f >= 110 && f <= 350) {
        humEnergy += lin;
        if (lin > peakHumLinear) {
          peakHumLinear = lin;
          peakHumHz = f;
        }
      }
      if (f >= 500 && f <= 1500) highEnergy += lin;
      if (b % 5 === 0) previewBins.push({ freqHz: Math.round(f), db: Number(freqBins[b].toFixed(1)) });
    }

    const turbLaminarRatio = turbEnergy / Math.max(1e-12, lamEnergy);
    const estPnifLpm = Math.min(
      175,
      Math.max(12, 18 + rms * 1350 * (1 / (1 + 0.35 * Math.max(0, turbLaminarRatio - 0.45))))
    );
    const sopiDb = 10 * Math.log10(humEnergy / Math.max(1e-12, highEnergy));

    onFrame({
      splDb: Number(splDb.toFixed(1)),
      rms: Number(rms.toFixed(4)),
      estimatedPnifLpm: Number(estPnifLpm.toFixed(1)),
      turbLaminarRatio: Number(turbLaminarRatio.toFixed(2)),
      peakHumHz: Number(peakHumHz.toFixed(1)),
      sopiDb: Number(sopiDb.toFixed(2)),
      sampleRate,
      previewBins
    });

    rafId = requestAnimationFrame(tick);
  }

  rafId = requestAnimationFrame(tick);

  return {
    stop() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      stream.getTracks().forEach((t) => t.stop());
      ctx.close().catch(() => {});
    }
  };
}
