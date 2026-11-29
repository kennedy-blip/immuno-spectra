"""
IMMUNO-SPECTRA — Aero-Acoustic Rhinomanometry (PNIF & Rohrer Resistance),
Paranasal Sinus Helmholtz Resonance, Molecular Component-Resolved Diagnostics
(CRD) & CPT 95165 Allergy Immunotherapy Quote Auditor.
"""

from __future__ import annotations

import math
from typing import Any, Dict, List


def compute_air_density_kg_m3(barometric_hpa: float = 1013.25, temp_celsius: float = 22.0) -> float:
    """Ideal gas dry-air density rho = P / (R_specific * T_K)."""
    p_pa = max(650.0, min(1080.0, float(barometric_hpa))) * 100.0
    t_kelvin = max(240.0, min(330.0, float(temp_celsius) + 273.15))
    return p_pa / (287.058 * t_kelvin)


def solve_unilateral_rhinomanometry(
    left_pnif_lpm: float = 72.0,
    right_pnif_lpm: float = 73.0,
    k1_left: float = 0.085,
    k2_left: float = 0.145,
    k1_right: float = 0.085,
    k2_right: float = 0.145,
    turb_laminar_ratio_left: float = 0.42,
    turb_laminar_ratio_right: float = 0.44,
    barometric_hpa: float = 1013.25,
    temp_celsius: float = 22.0,
    prior_npr_2h_ago: float | None = None,
) -> Dict[str, Any]:
    """
    Solve unilateral and bilateral Rohrer Pressure-Flow Airway Equations:
        Delta_P = k1 * Q + k2 * Q^2   (Q in L/s, Delta_P in Pa * 10^-2 scale -> Pa)
        R_total = (1/R_Left + 1/R_Right)^-1
        NPR = (Q_Left - Q_Right) / (Q_Left + Q_Right)
    Includes barometric air density scaling for turbulent k2 resistance.
    """
    rho = compute_air_density_kg_m3(barometric_hpa, temp_celsius)
    rho_ratio = rho / 1.196  # Normalized to standard 1013.25 hPa, 22 C

    ql_lpm = max(5.0, float(left_pnif_lpm))
    qr_lpm = max(5.0, float(right_pnif_lpm))
    ql_ls = ql_lpm / 60.0
    qr_ls = qr_lpm / 60.0

    # Reference transnasal driving pressure = 150 Pa (standard anterior rhinomanometry)
    # Effective aerodynamic Rohrer resistance scales inversely with PNIF^2
    k2l_adj = k2_left * rho_ratio * (1.0 + 0.65 * max(0.0, turb_laminar_ratio_left - 0.35))
    k2r_adj = k2_right * rho_ratio * (1.0 + 0.65 * max(0.0, turb_laminar_ratio_right - 0.35))

    # Compute driving pressure (Pa) at measured peak flow (100 Pa scale factor for clinical units)
    dp_left_pa = round(100.0 * (k1_left * ql_ls + k2l_adj * (ql_ls ** 2)), 1)
    dp_right_pa = round(100.0 * (k1_right * qr_ls + k2r_adj * (qr_ls ** 2)), 1)

    # Standard nasal airway resistance R = Delta_P / Q at 150 Pa reference (Pa / (cm3/s) = Pa*s/mL)
    r_left = round(150.0 / max(10.0, (ql_ls * 1000.0) * (1.0 / (1.0 + 0.25 * turb_laminar_ratio_left))), 3)
    r_right = round(150.0 / max(10.0, (qr_ls * 1000.0) * (1.0 / (1.0 + 0.25 * turb_laminar_ratio_right))), 3)
    r_total = round(1.0 / ((1.0 / max(0.01, r_left)) + (1.0 / max(0.01, r_right))), 3)

    bilateral_pnif = round((ql_lpm + qr_lpm) * 0.96, 1)
    npr = round((ql_lpm - qr_lpm) / max(1.0, ql_lpm + qr_lpm), 3)

    # Differentiate reversible autonomic nasal cycle vs fixed structural septal deviation
    if abs(npr) < 0.15 and bilateral_pnif >= 110.0:
        etiology = "SYMMETRIC_PATENT"
        phenotype = "Healthy Symmetric Nasal Airway Patency (Normal adult bilateral PNIF 110–180 L/min)."
    elif bilateral_pnif < 85.0 and abs(npr) < 0.22:
        etiology = "BILATERAL_MUCOSAL_TURBINATE_EDEMA"
        phenotype = "Bilateral Inferior Turbinate Hypertrophy / Allergic Rhinitis Valve Narrowing (High turbulent/laminar vortex whistle)."
    elif prior_npr_2h_ago is not None and (prior_npr_2h_ago * npr < -0.04):
        etiology = "REVERSIBLE_AUTONOMIC_NASAL_CYCLE"
        phenotype = "Physiological Ultradian Autonomic Nasal Cycle Confirmed (Nostril dominance inverted over 2 h — reversible mucosal engorgement)."
    elif abs(npr) >= 0.35:
        side = "Right" if npr > 0 else "Left"
        if prior_npr_2h_ago is not None and (prior_npr_2h_ago * npr > 0.08):
            etiology = "FIXED_STRUCTURAL_SEPTAL_DEVIATION"
            phenotype = f"NPR-Locked Fixed {side} Obstruction across nasal cycle — strongly suggestive of Structural Septal Deviation or Unilateral Polyposis."
        else:
            etiology = "ASYMMETRIC_OBSTRUCTION_RETEST_CYCLE"
            phenotype = f"Asymmetric {side} Nasal Obstruction (NPR = {npr:+.2f}). Repeat unilateral scan in 2.5 h to distinguish reversible nasal cycle from fixed septal deviation."
    else:
        etiology = "MILD_ASYMMETRIC_CONGESTION"
        phenotype = "Mild asymmetric mucosal engorgement; re-evaluate post-saline irrigation or nasal corticosteroid therapy."

    # Generate Rohrer pressure-flow curve points for plotting (0 to 1.8 L/s)
    rohrer_curve: List[Dict[str, float]] = []
    for i in range(0, 19):
        q = i * 0.1  # L/s
        rohrer_curve.append(
            {
                "flow_ls": round(q, 2),
                "flow_lpm": round(q * 60.0, 1),
                "dp_left_pa": round(100.0 * (k1_left * q + k2l_adj * (q ** 2)), 1),
                "dp_right_pa": round(100.0 * (k1_right * q + k2r_adj * (q ** 2)), 1),
            }
        )

    return {
        "solver": "Python 3.12 Rohrer Aero-Acoustic Rhinomanometry Engine",
        "air_density_kg_m3": round(rho, 4),
        "left_pnif_lpm": round(ql_lpm, 1),
        "right_pnif_lpm": round(qr_lpm, 1),
        "bilateral_pnif_lpm": bilateral_pnif,
        "nasal_partition_ratio": npr,
        "r_left_pa_s_ml": r_left,
        "r_right_pa_s_ml": r_right,
        "r_total_pa_s_ml": r_total,
        "dp_left_pa": dp_left_pa,
        "dp_right_pa": dp_right_pa,
        "etiology_code": etiology,
        "clinical_interpretation": phenotype,
        "rohrer_curve": rohrer_curve,
    }


def solve_sinus_helmholtz(
    ostium_area_mm2: float = 4.5,
    sinus_volume_cm3: float = 15.0,
    ostium_length_mm: float = 12.0,
    hum_fundamental_hz: float = 155.0,
    temp_celsius: float = 34.0,
    mucosal_damping: float = 0.18,
) -> Dict[str, Any]:
    """
    Lundberg Trans-Nasal Hum Paranasal Sinus Helmholtz Resonator Model:
        f_H = (c / 2*pi) * sqrt(A_ostium / (V_sinus * L_eff))
        SOPI = 10 * log10( Integral[fH-60..fH+60] S_hum(f)df / Integral[500..1500] S_hum(f)df )
    Anatomical ethmoid infundibulum + ostium neck effective length ~12 mm yields
    human maxillary sinus Helmholtz resonance ~110–320 Hz (Lundberg et al.).
    """
    # Speed of sound in warm humidified nasal airway (~34 C)
    c_sound = 331.3 * math.sqrt(1.0 + max(15.0, min(42.0, float(temp_celsius))) / 273.15)
    a_m2 = max(0.05, float(ostium_area_mm2)) * 1e-6
    v_m3 = max(2.0, float(sinus_volume_cm3)) * 1e-6
    r_ostium = math.sqrt(a_m2 / math.pi)
    # Effective neck length includes flanged acoustic end-correction (1.7 * radius)
    l_eff_m = (max(3.0, float(ostium_length_mm)) * 1e-3) + 1.7 * r_ostium

    f_helmholtz = (c_sound / (2.0 * math.pi)) * math.sqrt(a_m2 / (v_m3 * l_eff_m))
    # Quality factor degrades sharply as ostium narrows or mucosa swells
    patency_fraction = min(1.0, max(0.0, (ostium_area_mm2 - 0.3) / 4.2))
    q_factor = max(0.65, (8.2 * patency_fraction) / (1.0 + 2.0 * mucosal_damping))

    # Synthesize closed-mouth nasal hum spectrum S_hum(f) from 50 to 1600 Hz in 10 Hz bins
    spectrum: List[Dict[str, float]] = []
    e_helmholtz_band = 1e-9
    e_high_band = 1e-9

    for freq in range(50, 1601, 10):
        # Closed-mouth nasal tract low-pass attenuation above 420 Hz
        nasal_rolloff = 1.0 / (1.0 + (freq / 410.0) ** 2.4)
        harm_power = 0.0
        for h in range(1, 7):
            fh = hum_fundamental_hz * h
            bw = 13.0 + 2.5 * h
            harm_power += (1.0 / (h ** 1.75)) * math.exp(-0.5 * ((freq - fh) / bw) ** 2)

        # Helmholtz cavity resonator acoustic sideband excitation around f_H
        detune = (freq - f_helmholtz) / max(18.0, f_helmholtz / q_factor)
        helmholtz_gain = 1.0 + (12.5 * patency_fraction) / (1.0 + detune ** 2)
        sideband_excite = (1.65 * patency_fraction) / (1.0 + (detune * 1.15) ** 2)

        power = ((0.015 + harm_power) * nasal_rolloff + sideband_excite) * helmholtz_gain
        db = 10.0 * math.log10(max(1e-6, power))
        spectrum.append({"freq_hz": float(freq), "power": round(power, 4), "db": round(db, 2)})

        if (f_helmholtz - 60.0) <= freq <= (f_helmholtz + 60.0):
            e_helmholtz_band += power
        if 500.0 <= freq <= 1500.0:
            e_high_band += power

    sopi_db = round(10.0 * math.log10(e_helmholtz_band / e_high_band), 2)
    # Lundberg nasal nitric oxide (nNO) outflow augmentation during patent humming (up to 15x)
    # Resonant excitation occurs at fundamental or 2nd harmonic matching f_H
    harm_match = max(
        math.exp(-abs(hum_fundamental_hz - f_helmholtz) / 135.0),
        0.92 * math.exp(-abs(2.0 * hum_fundamental_hz - f_helmholtz) / 140.0),
    )
    nno_outflow_multiplier = round(1.0 + 14.0 * (patency_fraction ** 1.2) * harm_match, 1)

    if patency_fraction >= 0.65 and sopi_db >= 6.0:
        omc_status = "PATENT_OMC"
        note = f"Patent Maxillary/Frontal Ostiomeatal Complex: Strong Helmholtz sideband peak at {f_helmholtz:.0f} Hz boosts sinus-to-nasal nNO ventilation by ~{nno_outflow_multiplier}x."
    elif patency_fraction >= 0.25:
        omc_status = "PARTIAL_OSTIAL_EDEMA"
        note = f"Partial Ostiomeatal Narrowing (A_ostium = {ostium_area_mm2:.1f} mm²): Damped Helmholtz peak ({f_helmholtz:.0f} Hz); hypertonic saline + intranasal steroid indicated."
    else:
        omc_status = "OCCLUDED_OMC_HYPONASAL"
        note = "Severe Ostiomeatal Occlusion (Sinusitis / Polyposis): Helmholtz resonance collapsed into damped cul-de-sac timbre; nNO efflux minimal."

    return {
        "speed_of_sound_m_s": round(c_sound, 1),
        "helmholtz_freq_hz": round(f_helmholtz, 1),
        "q_factor": round(q_factor, 2),
        "sopi_db": sopi_db,
        "patency_pct": round(patency_fraction * 100.0, 1),
        "nno_outflow_multiplier": nno_outflow_multiplier,
        "omc_status": omc_status,
        "clinical_note": note,
        "spectrum": spectrum,
    }


def evaluate_nose_snot22(nose_items: List[int], snot_domains: Dict[str, int]) -> Dict[str, Any]:
    """Validate 5-item NOSE (0–100) and SNOT-22 (0–110) rhinology symptom indices."""
    clamped_nose = [max(0, min(4, int(x))) for x in (nose_items[:5] if nose_items else [0] * 5)]
    nose_score = sum(clamped_nose) * 5
    if nose_score <= 25:
        nose_band = "Mild Obstruction"
    elif nose_score <= 50:
        nose_band = "Moderate Obstruction"
    elif nose_score <= 75:
        nose_band = "Severe Obstruction"
    else:
        nose_band = "Extreme Obstruction (Surgical/ENT Evaluation Warranted)"

    snot_total = sum(max(0, min(35, int(v))) for v in snot_domains.values())
    if snot_total <= 20:
        snot_band = "Mild CRS Burden"
    elif snot_total <= 50:
        snot_band = "Moderate CRS Burden"
    else:
        snot_band = "Severe CRS Burden (Evaluate CRSwNP Biologic / FESS Candidacy)"

    return {
        "nose_score": nose_score,
        "nose_severity": nose_band,
        "snot22_total": snot_total,
        "snot22_severity": snot_band,
    }


CRD_PROTEIN_DB: Dict[str, Dict[str, Any]] = {
    "ara_h_2": {
        "allergen": "Peanut",
        "component": "Ara h 2",
        "family": "2S Albumin Storage Protein",
        "risk_tier": "HIGH_SYSTEMIC_ANAPHYLAXIS",
        "heat_pepsin_stable": True,
        "cutoff_kua_l": 0.35,
        "specificity_pct": 93,
        "guidance": "High-risk 2S albumin storage protein. Ara h 2 >= 0.35 kU_A/L carries >90% diagnostic specificity for systemic peanut anaphylaxis. Strict avoidance + carry Epinephrine Auto-Injector / Neffy.",
    },
    "ara_h_8": {
        "allergen": "Peanut",
        "component": "Ara h 8",
        "family": "PR-10 (Bet v 1 Homolog)",
        "risk_tier": "LOW_OAS_POLLEN_CROSS",
        "heat_pepsin_stable": False,
        "cutoff_kua_l": 0.35,
        "specificity_pct": 85,
        "guidance": "Heat- & gastric-pepsin-labile Birch pollen PR-10 cross-reactive protein. Isolated Ara h 8 positivity (with negative Ara h 1/2/3/6) typically causes benign Oral Allergy Syndrome (PFAS), NOT systemic anaphylaxis.",
    },
    "ara_h_9": {
        "allergen": "Peanut",
        "component": "Ara h 9",
        "family": "nsLTP (Non-Specific Lipid Transfer Protein)",
        "risk_tier": "INTERMEDIATE_COFACTOR_RISK",
        "heat_pepsin_stable": True,
        "cutoff_kua_l": 0.35,
        "specificity_pct": 80,
        "guidance": "Heat/pepsin-stable nsLTP. Systemic reactions often amplified by cofactors (exercise, NSAIDs, alcohol). Carry epinephrine if prior systemic or cofactor-linked symptoms.",
    },
    "cor_a_14": {
        "allergen": "Hazelnut",
        "component": "Cor a 14",
        "family": "2S Albumin Storage Protein",
        "risk_tier": "HIGH_SYSTEMIC_ANAPHYLAXIS",
        "heat_pepsin_stable": True,
        "cutoff_kua_l": 0.35,
        "specificity_pct": 91,
        "guidance": "Primary hazelnut anaphylaxis marker. Clearly distinguishes severe tree-nut allergy from benign Cor a 1 birch cross-reactivity.",
    },
    "cor_a_1": {
        "allergen": "Hazelnut",
        "component": "Cor a 1",
        "family": "PR-10 (Bet v 1 Homolog)",
        "risk_tier": "LOW_OAS_POLLEN_CROSS",
        "heat_pepsin_stable": False,
        "cutoff_kua_l": 0.35,
        "specificity_pct": 86,
        "guidance": "Birch-pollen cross-reactive PR-10 protein; roasted hazelnut frequently tolerated when Cor a 9 and Cor a 14 are negative.",
    },
    "jug_r_1": {
        "allergen": "Walnut",
        "component": "Jug r 1",
        "family": "2S Albumin Storage Protein",
        "risk_tier": "HIGH_SYSTEMIC_ANAPHYLAXIS",
        "heat_pepsin_stable": True,
        "cutoff_kua_l": 0.35,
        "specificity_pct": 90,
        "guidance": "High-risk walnut & pecan cross-reactive 2S albumin storage protein; systemic anaphylaxis hazard.",
    },
    "ana_o_3": {
        "allergen": "Cashew / Pistachio",
        "component": "Ana o 3",
        "family": "2S Albumin Storage Protein",
        "risk_tier": "HIGH_SYSTEMIC_ANAPHYLAXIS",
        "heat_pepsin_stable": True,
        "cutoff_kua_l": 0.35,
        "specificity_pct": 94,
        "guidance": "Strongest predictor of severe cashew & pistachio anaphylaxis; extreme heat stability.",
    },
    "bos_d_8": {
        "allergen": "Cow's Milk",
        "component": "Bos d 8 (Casein)",
        "family": "Heat-Stable Casein",
        "risk_tier": "HIGH_BAKED_INTOLERANCE",
        "heat_pepsin_stable": True,
        "cutoff_kua_l": 2.0,
        "specificity_pct": 89,
        "guidance": "Heat-stable casein. High Bos d 8 predicts persistent milk allergy and failure of Baked Milk challenges (unlike heat-labile whey Bos d 4/5).",
    },
    "gal_d_1": {
        "allergen": "Hen's Egg",
        "component": "Gal d 1 (Ovomucoid)",
        "family": "Heat-Stable Kazal Protease Inhibitor",
        "risk_tier": "HIGH_BAKED_INTOLERANCE",
        "heat_pepsin_stable": True,
        "cutoff_kua_l": 1.0,
        "specificity_pct": 90,
        "guidance": "Heat- and protease-resistant Ovomucoid. Negative Gal d 1 with positive Gal d 2 (Ovalbumin) predicts >85% tolerance of extensively Baked Egg Ladder!",
    },
    "tri_a_19": {
        "allergen": "Wheat",
        "component": "Tri a 19 (Omega-5 Gliadin)",
        "family": "Prolamin Storage Protein",
        "risk_tier": "HIGH_COFACTOR_WDEIA",
        "heat_pepsin_stable": True,
        "cutoff_kua_l": 0.35,
        "specificity_pct": 95,
        "guidance": "Hallmark of Wheat-Dependent Exercise-Induced Anaphylaxis (WDEIA). Avoid wheat 4–6 hours before vigorous exercise, NSAIDs, or alcohol.",
    },
    "pen_a_1": {
        "allergen": "Shellfish",
        "component": "Pen a 1 (Tropomyosin)",
        "family": "Heat-Stable Muscle Tropomyosin",
        "risk_tier": "HIGH_SYSTEMIC_ANAPHYLAXIS",
        "heat_pepsin_stable": True,
        "cutoff_kua_l": 0.35,
        "specificity_pct": 88,
        "guidance": "Heat-stable crustacean tropomyosin; cross-reacts across shrimp, crab, lobster, and house dust mite (Der p 10).",
    },
    "ves_v_5": {
        "allergen": "Hymenoptera Venom",
        "component": "Ves v 5 / Api m 1",
        "family": "Venom Antigen 5 / PLA2",
        "risk_tier": "HIGH_VENOM_ANAPHYLAXIS",
        "heat_pepsin_stable": True,
        "cutoff_kua_l": 0.35,
        "specificity_pct": 92,
        "guidance": "Distinguishes true Yellow Jacket vs. Honeybee sensitization (eliminating false double-positivity from cross-reactive CCD glycans) to guide Venom Immunotherapy (VIT).",
    },
    "alpha_gal": {
        "allergen": "Mammalian Meat (Alpha-Gal)",
        "component": "Galactose-alpha-1,3-galactose",
        "family": "Oligosaccharide Carbohydrate (Lone Star Tick)",
        "risk_tier": "HIGH_DELAYED_ANAPHYLAXIS",
        "heat_pepsin_stable": True,
        "cutoff_kua_l": 0.10,
        "specificity_pct": 92,
        "guidance": "ALPHA-GAL SYNDROME: Characteristic 3–8 hour DELAYED anaphylaxis after beef, pork, lamb, dairy fat, or gelatin due to chylomicron glycolipid lymphatic transport. Avoid mammalian meat & cetuximab/porcine heparin review.",
    },
}


def evaluate_molecular_crd(
    component_levels_kua_l: Dict[str, float],
    total_ige_ku_l: float = 180.0,
) -> Dict[str, Any]:
    """Stratify ImmunoCAP molecular CRD sIgE panels into systemic vs OAS/PFAS risk."""
    findings: List[Dict[str, Any]] = []
    highest_risk = "LOW_OR_NEGATIVE"
    rank = {
        "LOW_OR_NEGATIVE": 0,
        "LOW_OAS_POLLEN_CROSS": 1,
        "INTERMEDIATE_COFACTOR_RISK": 2,
        "HIGH_BAKED_INTOLERANCE": 3,
        "HIGH_COFACTOR_WDEIA": 4,
        "HIGH_DELAYED_ANAPHYLAXIS": 4,
        "HIGH_VENOM_ANAPHYLAXIS": 4,
        "HIGH_SYSTEMIC_ANAPHYLAXIS": 5,
    }

    for comp_key, raw_val in component_levels_kua_l.items():
        if comp_key not in CRD_PROTEIN_DB:
            continue
        val = max(0.0, float(raw_val))
        meta = CRD_PROTEIN_DB[comp_key]
        is_positive = val >= meta["cutoff_kua_l"]
        ratio_pct = round((val / max(1.0, float(total_ige_ku_l))) * 100.0, 2)
        if is_positive and rank[meta["risk_tier"]] > rank[highest_risk]:
            highest_risk = meta["risk_tier"]

        findings.append(
            {
                "key": comp_key,
                "allergen": meta["allergen"],
                "component": meta["component"],
                "family": meta["family"],
                "sige_kua_l": round(val, 2),
                "sige_to_total_ige_pct": ratio_pct,
                "positive": is_positive,
                "heat_pepsin_stable": meta["heat_pepsin_stable"],
                "risk_tier": meta["risk_tier"] if is_positive else "NEGATIVE",
                "guidance": meta["guidance"],
            }
        )

    epinephrine_indicated = rank[highest_risk] >= 3
    return {
        "total_ige_ku_l": round(float(total_ige_ku_l), 1),
        "overall_risk_tier": highest_risk,
        "epinephrine_indicated": epinephrine_indicated,
        "positive_components": [f for f in findings if f["positive"]],
        "all_components": findings,
    }


def audit_immunotherapy_quote(
    service_code: str = "CPT_95165",
    billed_units: int = 90,
    billed_total_usd: float = 3650.0,
    vial_volume_ml: float = 10.0,
    num_vials: int = 2,
    clinic_dose_volume_ml: float = 0.2,
    geographic_gpci: float = 1.0,
) -> Dict[str, Any]:
    """
    Audit Allergy Immunotherapy (CPT 95165), Skin-Prick Panels (CPT 95004),
    Molecular CRD (CPT 86008), Biologics (J2357 Omalizumab / Dupixent), SLIT,
    and Epinephrine 2-Packs against Medicare / AAAAI fair billing benchmarks.
    """
    gpci = max(0.8, min(1.5, float(geographic_gpci)))
    billed = max(0.0, float(billed_total_usd))
    units = max(1, int(billed_units))

    if service_code == "CPT_95165":
        # Medicare CMS Rule: 1 unit of CPT 95165 = 1.0 mL standard maintenance dose (NOT 0.2 mL!)
        medicare_unit_rate = round(14.85 * gpci, 2)
        true_medicare_units = max(1, int(round(num_vials * vial_volume_ml)))
        phantom_units = max(0, units - true_medicare_units)
        fair_benchmark = round(true_medicare_units * medicare_unit_rate * 1.45, 2)  # Commercial 145% Medicare
        overcharge = round(max(0.0, billed - fair_benchmark), 2)
        flag = (
            f"PHANTOM DOSE OVERBILLING DETECTED: Clinic billed {units} units using {clinic_dose_volume_ml:.2f} mL diluted aliquots instead of CMS mandatory 1.0 mL = 1 dose rule ({true_medicare_units} valid units for {num_vials} x {vial_volume_ml:.0f} mL vials)."
            if phantom_units > 0 or overcharge > 250.0
            else "Billing aligns with CMS 1.0 mL = 1-Dose CPT 95165 antigen preparation standard."
        )
        return {
            "service_code": "CPT 95165",
            "service_name": "Multi-Dose Vial SCIT Antigen Preparation",
            "billed_units": units,
            "cms_valid_units": true_medicare_units,
            "phantom_units": phantom_units,
            "billed_total_usd": round(billed, 2),
            "fair_benchmark_usd": fair_benchmark,
            "estimated_overcharge_usd": overcharge,
            "medicare_unit_rate_usd": medicare_unit_rate,
            "audit_verdict": "OVERCHARGED" if overcharge > 150.0 else "FAIR",
            "audit_explanation": flag,
        }

    benchmarks = {
        "CPT_95004": ("Percutaneous Skin-Prick Testing Panel", 7.40 * gpci, 36, "AAAAI Choosing Wisely recommends 25–40 targeted regional allergens (not 80–120 allergen screening mills)."),
        "CPT_86008": ("Molecular Component-Resolved sIgE Panel", 24.50 * gpci, 6, "Order targeted reflex CRD components (e.g., Ara h 2/8) instead of indiscriminate 40-allergen panels."),
        "J2357_BIOLOGIC": ("Omalizumab (Xolair 300 mg) / Dupilumab Biologic", 1480.0 * gpci, 1, "Hospital 'Buy-and-Bill' markups routinely add 200–350% over ASP; request Specialty Pharmacy White-Bagging + manufacturer copay card."),
        "SLIT_TABLET": ("FDA-Approved SLIT Tablet vs Off-Label Drops", 345.0 * gpci, 1, "FDA-approved SLIT tablets (Grastek/Ragwitek/Odactra) are insurance-covered; cash-pay off-label liquid allergy drops average $1,800/yr out-of-pocket."),
        "EPINEPHRINE_2PK": ("Epinephrine 2-Pack (Authorized Generic / Neffy)", 115.0, 1, "Retail brand EpiPen 2-pack ($690) is pharmacologically identical to Authorized Generic Epinephrine ($110) or Neffy 2 mg savings card ($25–$199)."),
    }
    name, unit_rate, std_units, note = benchmarks.get(
        service_code,
        ("Allergy Service", 25.0 * gpci, units, "Compare billed unit rate to Medicare Physician Fee Schedule."),
    )
    fair = round(unit_rate * std_units * (1.35 if service_code.startswith("CPT") else 1.0), 2)
    overcharge = round(max(0.0, billed - fair), 2)
    return {
        "service_code": service_code,
        "service_name": name,
        "billed_units": units,
        "cms_valid_units": std_units,
        "phantom_units": max(0, units - std_units),
        "billed_total_usd": round(billed, 2),
        "fair_benchmark_usd": fair,
        "estimated_overcharge_usd": overcharge,
        "medicare_unit_rate_usd": round(unit_rate, 2),
        "audit_verdict": "OVERCHARGED" if overcharge > 100.0 else "FAIR",
        "audit_explanation": note,
    }
