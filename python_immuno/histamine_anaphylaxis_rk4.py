"""
IMMUNO-SPECTRA — Mast-Cell Degranulation RK4, DAO/HNMT Kinetics,
NIAID/WAO Anaphylaxis Epinephrine PK & PEN-FAST Beta-Lactam Solver.

Implements exact 4th-order Runge-Kutta (RK4) integration for biphasic
IgE-FcεRI mast-cell/basophil mediator release, Michaelis-Menten DAO/HNMT
histamine clearance, Gaddum/Hill-Langmuir H1/H2 receptor occupancy,
2-compartment IM/Intranasal/SubQ epinephrine pharmacokinetics, and the
validated PEN-FAST + 12x12 beta-lactam R1/R2 side-chain cross-reactivity matrix.
"""

from __future__ import annotations

import math
from typing import Any, Dict, List, Tuple


# Pharmacodynamic constants for second-generation H1 blockers & H2 / mast-cell agents
# Ki values in nM; standard_cmax_nm represents unbound therapeutic plasma peak at 1x dose
H1_ANTIHISTAMINE_PROFILES: Dict[str, Dict[str, Any]] = {
    "cetirizine": {
        "name": "Cetirizine",
        "standard_dose_mg": 10.0,
        "ki_h1_nm": 6.0,
        "cmax_1x_nm": 78.0,
        "half_life_hr": 8.3,
        "sedation_index": 0.18,
        "class": "2nd-Gen H1 Inverse Agonist",
    },
    "fexofenadine": {
        "name": "Fexofenadine",
        "standard_dose_mg": 180.0,
        "ki_h1_nm": 10.0,
        "cmax_1x_nm": 115.0,
        "half_life_hr": 14.4,
        "sedation_index": 0.03,
        "class": "2nd-Gen Non-Sedating H1 Inverse Agonist",
    },
    "loratadine": {
        "name": "Loratadine",
        "standard_dose_mg": 10.0,
        "ki_h1_nm": 14.0,
        "cmax_1x_nm": 84.0,
        "half_life_hr": 12.0,
        "sedation_index": 0.06,
        "class": "2nd-Gen H1 Inverse Agonist (Desloratadine active)",
    },
    "bilastine": {
        "name": "Bilastine",
        "standard_dose_mg": 20.0,
        "ki_h1_nm": 4.4,
        "cmax_1x_nm": 72.0,
        "half_life_hr": 14.5,
        "sedation_index": 0.02,
        "class": "2nd-Gen High-Affinity H1 Inverse Agonist",
    },
}

STABILIZER_PROFILES: Dict[str, Dict[str, Any]] = {
    "none": {"name": "None", "degranulation_suppression": 0.0, "ltc4_suppression": 0.0},
    "cromolyn": {
        "name": "Oral Cromolyn Sodium (200 mg QID)",
        "degranulation_suppression": 0.34,
        "ltc4_suppression": 0.25,
    },
    "ketotifen": {
        "name": "Ketotifen (1–2 mg BID)",
        "degranulation_suppression": 0.46,
        "ltc4_suppression": 0.38,
    },
    "quercetin": {
        "name": "Quercetin Phytosome (500 mg BID)",
        "degranulation_suppression": 0.22,
        "ltc4_suppression": 0.28,
    },
}

DIETARY_HISTAMINE_CATALOG: Dict[str, Dict[str, Any]] = {
    "aged_cheese": {"label": "Aged Cheddar / Parmesan (60 g)", "histamine_mg": 28.0, "dao_blocker": 0.05},
    "red_wine": {"label": "Red Wine (150 mL)", "histamine_mg": 12.5, "dao_blocker": 0.55},
    "fermented_soy": {"label": "Fermented Soy / Tamari / Miso", "histamine_mg": 24.0, "dao_blocker": 0.12},
    "scombroid_fish": {"label": "Canned / Aged Tuna or Mackerel", "histamine_mg": 68.0, "dao_blocker": 0.10},
    "cured_meats": {"label": "Salami / Prosciutto (75 g)", "histamine_mg": 32.0, "dao_blocker": 0.08},
    "tomato_spinach": {"label": "Slow-Simmered Tomato & Spinach", "histamine_mg": 14.0, "dao_blocker": 0.04},
}


def evaluate_acute_tryptase_rule(
    baseline_tryptase_ng_ml: float,
    acute_tryptase_ng_ml: float,
    sample_delay_minutes: float = 90.0,
) -> Dict[str, Any]:
    """
    Evaluate Consensus MCAS / Anaphylaxis Acute Serum Tryptase criteria:
    Threshold = 1.2 * Baseline + 2.0 ng/mL (Valent et al. / AAAAI-WAO consensus).
    Also flags Hereditary Alpha-Tryptasemia (HαT, baseline > 8.0 ng/mL, TPSAB1)
    and Systemic Mastocytosis suspicion (baseline > 20.0 ng/mL, KIT D816V).
    """
    baseline = max(0.5, float(baseline_tryptase_ng_ml))
    acute = max(0.5, float(acute_tryptase_ng_ml))
    delay_min = max(0.0, float(sample_delay_minutes))

    threshold = round(1.2 * baseline + 2.0, 2)
    delta_ng_ml = round(acute - baseline, 2)
    ratio = round(acute / baseline, 3)
    meets_mcas_rule = acute >= threshold

    in_golden_window = 15.0 <= delay_min <= 180.0
    if delay_min < 15.0:
        window_note = "Sample drawn < 15 min post-onset: Tryptase may still be rising from tissue interstitium; repeat at 60–120 min."
    elif in_golden_window:
        window_note = "Optimal Golden Diagnostic Window (15 min – 3 h post-onset; peak typically 60–90 min, t1/2 ~120 min)."
    else:
        window_note = "Sample drawn > 3 h post-onset: Negative result does NOT exclude anaphylaxis due to ~2 h plasma clearance."

    genetic_flags: List[str] = []
    if baseline > 20.0:
        genetic_flags.append(
            "Baseline Tryptase > 20.0 ng/mL: Minor diagnostic criterion for Systemic Mastocytosis (order peripheral blood KIT D816V ddPCR & bone marrow evaluation)."
        )
    elif baseline > 8.0:
        genetic_flags.append(
            "Baseline Tryptase > 8.0 ng/mL: Evaluate for Hereditary Alpha-Tryptasemia (HαT — TPSAB1 gene copy-number duplication, present in ~5–6% of population)."
        )
    else:
        genetic_flags.append("Baseline Tryptase within normal adult reference interval (<= 8.0 ng/mL).")

    return {
        "baseline_tryptase_ng_ml": round(baseline, 2),
        "acute_tryptase_ng_ml": round(acute, 2),
        "threshold_ng_ml": threshold,
        "delta_ng_ml": delta_ng_ml,
        "acute_to_baseline_ratio": ratio,
        "meets_consensus_1_2x_plus_2": meets_mcas_rule,
        "in_golden_window": in_golden_window,
        "window_assessment": window_note,
        "genetic_clonal_flags": genetic_flags,
        "verdict": (
            "POSITIVE: Confirms Acute Systemic Mast-Cell Degranulation (MCAS / Anaphylaxis)"
            if meets_mcas_rule
            else "BELOW THRESHOLD: Does not meet 1.2x + 2.0 ng/mL criteria (check sampling window & food-triggered anaphylaxis exceptions)"
        ),
    }


def simulate_mast_cell_rk4(
    allergen_load: float = 1.0,
    fceri_hill_n: float = 2.4,
    fceri_ec50: float = 0.55,
    baseline_tryptase: float = 4.6,
    dietary_histamine_mg: float = 24.0,
    dao_activity_pct: float = 85.0,
    ethanol_nsaid_inhibitor: float = 0.25,
    h1_drug: str = "cetirizine",
    h1_multiplier: int = 1,
    famotidine_mg: float = 20.0,
    stabilizer: str = "none",
    duration_hours: float = 24.0,
    dt_minutes: float = 2.0,
) -> Dict[str, Any]:
    """
    4th-order Runge-Kutta (RK4) coupled ODE solver for biphasic IgE-FcεRI
    mast-cell degranulation, enteral DAO/HNMT histamine clearance, and
    competitive Gaddum/Hill-Langmuir H1/H2 receptor occupancy over 0–24 hours.
    """
    drug_key = h1_drug if h1_drug in H1_ANTIHISTAMINE_PROFILES else "cetirizine"
    drug_profile = H1_ANTIHISTAMINE_PROFILES[drug_key]
    stab_key = stabilizer if stabilizer in STABILIZER_PROFILES else "none"
    stab_profile = STABILIZER_PROFILES[stab_key]

    h1_mult = max(0, min(4, int(h1_multiplier)))
    allergen = max(0.0, min(3.0, float(allergen_load)))
    hill_n = max(1.0, min(4.0, float(fceri_hill_n)))
    ec50 = max(0.1, float(fceri_ec50))
    dao_frac = max(0.1, min(1.5, float(dao_activity_pct) / 100.0))
    inhibitor_ratio = max(0.0, min(4.0, float(ethanol_nsaid_inhibitor) * 2.5))
    diet_mg = max(0.0, float(dietary_histamine_mg))
    fam_mg = max(0.0, min(80.0, float(famotidine_mg)))
    base_tryp = max(1.0, float(baseline_tryptase))

    # FcεRI bivalent IgE cross-linking activation via Hill equation
    crosslink_drive = (allergen ** hill_n) / ((ec50 ** hill_n) + (allergen ** hill_n) + 1e-9)
    degran_scale = crosslink_drive * (1.0 - stab_profile["degranulation_suppression"])
    ltc4_scale = crosslink_drive * (1.0 - stab_profile["ltc4_suppression"])

    # Kinetic rate constants (per minute)
    k_syk_on = 0.24
    k_syk_off = 0.042
    k_gran_rel = 0.085
    k_hist_plasma_clear = math.log(2.0) / 4.2  # Plasma histamine t1/2 ~4.2 min via HNMT + vascular DAO
    k_tryp_clear = math.log(2.0) / 120.0       # Tryptase t1/2 ~120 min
    k_tryp_base_prod = base_tryp * k_tryp_clear
    k_tryp_interstitium = 0.022                # Diffusion lag from mast-cell tissue to serum peak ~65 min
    k_ltc4_clear = math.log(2.0) / 165.0
    k_pgd2_clear = math.log(2.0) / 135.0
    k_eos_clear = math.log(2.0) / 360.0

    # Enteral DAO Michaelis-Menten parameters (in nM-equivalent gut lumen concentration)
    vmax_dao = 3.8 * dao_frac
    km_dao = 22.0
    k_gut_absorb = 0.018

    # Initial state:
    # [S_syk, G_avail, H_plasma_nM, H_gut_nM, T_tissue_pool, T_serum_ng_mL, LTC4_nM, PGD2_nM, Eos_idx]
    state: List[float] = [
        0.0,
        1.0,
        3.2,        # Normal baseline plasma histamine ~3.2 nM
        0.0,
        0.0,
        base_tryp,
        0.08,
        0.05,
        0.10,
    ]

    def allergen_pulse(t_min: float) -> float:
        # Rapid antigen binding onset peaking around t=4 min, decaying over ~35 min
        if allergen <= 0.0:
            return 0.0
        return degran_scale * (t_min / 4.5) * math.exp(1.0 - t_min / 4.5) if t_min < 120.0 else 0.0

    def dietary_inflow(t_min: float) -> float:
        # Meal gastric emptying histamine flux over 15–150 min post-ingestion
        if diet_mg <= 0.0 or t_min > 300.0:
            return 0.0
        # Convert mg load into lumen nM flux profile
        u = max(0.0, (t_min - 10.0) / 45.0)
        return (diet_mg * 0.145) * u * math.exp(-u)

    def late_phase_transcription_drive(t_min: float) -> float:
        # Late-phase PLA2 / 5-LO / COX-1 + IL-4/5/13 wave peaking 4.5–7.5 h (270–450 min)
        if ltc4_scale <= 0.0:
            return 0.0
        center = 340.0
        sigma = 115.0
        return ltc4_scale * math.exp(-0.5 * ((t_min - center) / sigma) ** 2)

    def derivatives(t_min: float, y: List[float]) -> List[float]:
        s_syk, g_avail, h_pl, h_gut, t_pool, t_ser, ltc4, pgd2, eos = y
        pulse = allergen_pulse(t_min)
        late_drive = late_phase_transcription_drive(t_min)

        # 1. Syk/PLCγ intracellular Ca2+ activation
        d_syk = k_syk_on * pulse * (1.0 - s_syk) - k_syk_off * s_syk

        # 2. Pre-formed granule depletion & slow recovery
        exocytosis_rate = k_gran_rel * s_syk * g_avail
        d_gran = -exocytosis_rate + 0.0005 * (1.0 - g_avail)

        # 3. Gut dietary histamine & competitive Michaelis-Menten DAO degradation
        i_diet = dietary_inflow(t_min)
        dao_clearance = (vmax_dao * max(0.0, h_gut)) / (km_dao * (1.0 + inhibitor_ratio) + max(0.0, h_gut) + 1e-9)
        gut_spillover = k_gut_absorb * max(0.0, h_gut)
        d_hgut = i_diet - dao_clearance - gut_spillover

        # 4. Plasma histamine (immediate exocytosis + gut spillover + late basophil trickle - HNMT/DAO clearance)
        mast_hist_flux = 185.0 * exocytosis_rate + 1.45 * late_drive
        d_hpl = mast_hist_flux + 0.72 * gut_spillover + (3.2 * k_hist_plasma_clear) - k_hist_plasma_clear * h_pl

        # 5. Interstitial tryptase release & diffusion into serum
        tryp_release_flux = 24.5 * exocytosis_rate
        d_tpool = tryp_release_flux - k_tryp_interstitium * t_pool
        d_tser = k_tryp_base_prod + k_tryp_interstitium * t_pool - k_tryp_clear * t_ser

        # 6. De novo Cysteinyl Leukotrienes (LTC4/LTD4/LTE4) & PGD2
        d_ltc4 = 0.048 * late_drive + 0.065 * exocytosis_rate - k_ltc4_clear * (ltc4 - 0.08)
        d_pgd2 = 0.039 * late_drive + 0.055 * exocytosis_rate - k_pgd2_clear * (pgd2 - 0.05)

        # 7. Eosinophil / IL-4 / IL-5 / IL-13 chemotactic recruitment index
        d_eos = 0.012 * (ltc4 + pgd2) + 0.018 * late_drive - k_eos_clear * (eos - 0.10)

        return [d_syk, d_gran, d_hpl, d_hgut, d_tpool, d_tser, d_ltc4, d_pgd2, d_eos]

    def h1_drug_conc_nm(t_min: float) -> float:
        if h1_mult <= 0:
            return 0.0
        # Steady-state prophylactic dosing + oral absorption curve
        ke = math.log(2.0) / (drug_profile["half_life_hr"] * 60.0)
        cmax = drug_profile["cmax_1x_nm"] * h1_mult
        return cmax * (0.45 + 0.55 * math.exp(-ke * (t_min % 720.0)))

    def h2_drug_conc_nm(t_min: float) -> float:
        if fam_mg <= 0.0:
            return 0.0
        # Famotidine Ki_H2 ~ 14 nM, Cmax ~ 210 nM per 20 mg
        ke = math.log(2.0) / (3.2 * 60.0)
        cmax = (fam_mg / 20.0) * 210.0
        return cmax * (0.35 + 0.65 * math.exp(-ke * (t_min % 720.0)))

    kd_hist_h1 = 24.0  # nM apparent affinity
    kd_hist_h2 = 38.0  # nM apparent affinity
    ki_famotidine = 14.0

    total_steps = int((duration_hours * 60.0) / dt_minutes)
    sample_stride = max(1, total_steps // 120)
    series: List[Dict[str, float]] = []

    peak_histamine = 0.0
    peak_tryptase = base_tryp
    peak_tryptase_time = 0.0
    peak_ltc4 = 0.0
    peak_theta_h1 = 0.0
    peak_theta_h1_unblocked = 0.0
    peak_theta_h2 = 0.0

    for step in range(total_steps + 1):
        t_min = step * dt_minutes
        h_pl = max(0.0, state[2])
        t_ser = max(0.0, state[5])
        ltc4 = max(0.0, state[6])
        pgd2 = max(0.0, state[7])
        eos = max(0.0, state[8])

        d_h1 = h1_drug_conc_nm(t_min)
        d_h2 = h2_drug_conc_nm(t_min)

        theta_h1_unblocked = (h_pl / kd_hist_h1) / (1.0 + h_pl / kd_hist_h1)
        theta_h1 = (h_pl / kd_hist_h1) / (1.0 + (h_pl / kd_hist_h1) + (d_h1 / drug_profile["ki_h1_nm"]))
        theta_h2 = (h_pl / kd_hist_h2) / (1.0 + (h_pl / kd_hist_h2) + (d_h2 / ki_famotidine))

        if h_pl > peak_histamine:
            peak_histamine = h_pl
        if t_ser > peak_tryptase:
            peak_tryptase = t_ser
            peak_tryptase_time = t_min
        if ltc4 > peak_ltc4:
            peak_ltc4 = ltc4
        if theta_h1 > peak_theta_h1:
            peak_theta_h1 = theta_h1
        if theta_h1_unblocked > peak_theta_h1_unblocked:
            peak_theta_h1_unblocked = theta_h1_unblocked
        if theta_h2 > peak_theta_h2:
            peak_theta_h2 = theta_h2

        if step % sample_stride == 0 or step == total_steps:
            series.append(
                {
                    "time_min": round(t_min, 1),
                    "time_hr": round(t_min / 60.0, 2),
                    "histamine_nm": round(h_pl, 2),
                    "gut_histamine_nm": round(max(0.0, state[3]), 2),
                    "tryptase_ng_ml": round(t_ser, 2),
                    "ltc4_nm": round(ltc4, 3),
                    "pgd2_nm": round(pgd2, 3),
                    "eosinophil_index": round(eos, 3),
                    "theta_h1_pct": round(theta_h1 * 100.0, 1),
                    "theta_h1_unblocked_pct": round(theta_h1_unblocked * 100.0, 1),
                    "theta_h2_pct": round(theta_h2 * 100.0, 1),
                }
            )

        if step < total_steps:
            k1 = derivatives(t_min, state)
            s2 = [state[i] + 0.5 * dt_minutes * k1[i] for i in range(len(state))]
            k2 = derivatives(t_min + 0.5 * dt_minutes, s2)
            s3 = [state[i] + 0.5 * dt_minutes * k2[i] for i in range(len(state))]
            k3 = derivatives(t_min + 0.5 * dt_minutes, s3)
            s4 = [state[i] + dt_minutes * k3[i] for i in range(len(state))]
            k4 = derivatives(t_min + dt_minutes, s4)
            state = [
                max(0.0, state[i] + (dt_minutes / 6.0) * (k1[i] + 2.0 * k2[i] + 2.0 * k3[i] + k4[i]))
                for i in range(len(state))
            ]

    tryptase_eval = evaluate_acute_tryptase_rule(base_tryp, peak_tryptase, max(30.0, peak_tryptase_time))
    h1_reduction_pct = (
        round((1.0 - peak_theta_h1 / max(1e-6, peak_theta_h1_unblocked)) * 100.0, 1)
        if peak_theta_h1_unblocked > 0
        else 0.0
    )

    return {
        "solver": "Python 3.12 RK4 (dt=2.0 min, 9-state coupled ODE)",
        "h1_regimen": f"{h1_mult}x {drug_profile['name']} ({round(drug_profile['standard_dose_mg'] * h1_mult)} mg/day)",
        "h2_regimen": f"Famotidine {round(fam_mg)} mg" if fam_mg > 0 else "No H2 Blockade",
        "stabilizer_regimen": stab_profile["name"],
        "fceri_crosslink_activation": round(crosslink_drive, 3),
        "peak_histamine_nm": round(peak_histamine, 2),
        "peak_tryptase_ng_ml": round(peak_tryptase, 2),
        "peak_tryptase_time_min": round(peak_tryptase_time, 1),
        "tryptase_threshold_ng_ml": tryptase_eval["threshold_ng_ml"],
        "tryptase_evaluation": tryptase_eval,
        "peak_ltc4_nm": round(peak_ltc4, 3),
        "peak_theta_h1_pct": round(peak_theta_h1 * 100.0, 1),
        "peak_theta_h1_unblocked_pct": round(peak_theta_h1_unblocked * 100.0, 1),
        "h1_receptor_blockade_efficiency_pct": h1_reduction_pct,
        "peak_theta_h2_pct": round(peak_theta_h2 * 100.0, 1),
        "dao_effective_vmax": round(vmax_dao / (1.0 + inhibitor_ratio), 2),
        "series": series,
    }


def evaluate_niaid_anaphylaxis(
    exposure_context: str = "likely",
    skin_mucosal: bool = False,
    respiratory: bool = False,
    cardiovascular_hypotension: bool = False,
    persistent_gi: bool = False,
    sbp_mmhg: float = 112.0,
    baseline_sbp_mmhg: float = 120.0,
    age_years: float = 32.0,
    heart_rate_bpm: float = 98.0,
) -> Dict[str, Any]:
    """
    Evaluate the 3 Official NIAID / FAAN / WAO Sampson Anaphylaxis Criteria
    and differentiate from Vasovagal Syncope and Inducible Laryngeal Obstruction (ILO).
    """
    if age_years < 1.0:
        hypotension_cut = 70.0
    elif age_years <= 10.0:
        hypotension_cut = 70.0 + 2.0 * age_years
    else:
        hypotension_cut = 90.0

    pct_drop = ((baseline_sbp_mmhg - sbp_mmhg) / max(1.0, baseline_sbp_mmhg)) * 100.0
    bp_criterion = (sbp_mmhg < hypotension_cut) or (pct_drop > 30.0)
    cv_active = bool(cardiovascular_hypotension or bp_criterion)

    c1 = bool(skin_mucosal and (respiratory or cv_active))
    systems_count = sum([bool(skin_mucosal), bool(respiratory), cv_active, bool(persistent_gi)])
    c2 = (exposure_context in ("likely", "known")) and (systems_count >= 2)
    c3 = (exposure_context == "known") and bp_criterion

    anaphylaxis_positive = c1 or c2 or c3

    vasovagal_likelihood = "HIGH" if (bp_criterion and heart_rate_bpm < 62 and not skin_mucosal and not respiratory) else "LOW"
    if anaphylaxis_positive:
        urgency = "IMMEDIATE_EPINEPHRINE"
        action = "ADMINISTER IM EPINEPHRINE (VASTUS LATERALIS) NOW — CALL EMS — KEEP SUPINE WITH LEGS ELEVATED"
    elif vasovagal_likelihood == "HIGH":
        urgency = "VASOVAGAL_WATCH"
        action = "Pattern favors Vasovagal Syncope (bradycardia without cutaneous/respiratory involvement). Keep supine, monitor vitals closely; give epinephrine immediately if hives/wheeze/stridor emerge."
    else:
        urgency = "OBSERVE_H1_MONITOR"
        action = "Does not currently meet NIAID anaphylaxis criteria. Monitor closely for progression across a second organ system."

    return {
        "anaphylaxis_positive": anaphylaxis_positive,
        "criteria_met": {
            "criterion_1_unknown_skin_plus_resp_or_cv": c1,
            "criterion_2_likely_allergen_2plus_systems": c2,
            "criterion_3_known_allergen_isolated_hypotension": c3,
        },
        "organ_systems_involved": systems_count,
        "hypotension_threshold_mmhg": round(hypotension_cut, 1),
        "sbp_drop_pct": round(pct_drop, 1),
        "vasovagal_likelihood": vasovagal_likelihood,
        "urgency_code": urgency,
        "recommended_action": action,
    }


def simulate_epinephrine_pk(
    weight_kg: float = 70.0,
    age_years: float = 32.0,
    adipose_stmd_mm: float = 12.5,
    on_beta_blocker: bool = False,
    first_dose_delay_min: float = 12.0,
    doses_required: int = 1,
    severe_wheeze: bool = False,
    wide_pulse_pressure: bool = False,
) -> Dict[str, Any]:
    """
    Weight-based 0.01 mg/kg Epinephrine dosing + 2-compartment pharmacokinetic
    model comparing IM Anterolateral Mid-Thigh (Vastus Lateralis), Intranasal
    Neffy 2 mg, and delayed SubQ Deltoid injection over 0–180 minutes.
    """
    wt = max(4.0, min(200.0, float(weight_kg)))
    is_child = age_years < 12.0 or wt < 30.0
    max_single = 0.3 if is_child else 0.5
    exact_dose_mg = round(min(max_single, 0.01 * wt), 3)
    volume_ml_1_1000 = round(exact_dose_mg, 3)

    if wt < 15.0:
        device_tier = "Auvi-Q 0.1 mg (7.5–15 kg infant/toddler auto-injector)"
        needle_length_mm = 7.4
        neffy_eligible = False
    elif wt < 30.0:
        device_tier = "EpiPen Jr / Auvi-Q 0.15 mg (15–30 kg pediatric auto-injector)"
        needle_length_mm = 12.7
        neffy_eligible = wt >= 15.0
    else:
        device_tier = "EpiPen / Auvi-Q 0.3 mg IM OR Neffy 2 mg Intranasal Spray (>= 30 kg)"
        needle_length_mm = 15.2
        neffy_eligible = True

    stmd_warning = adipose_stmd_mm > needle_length_mm
    stmd_deficit_mm = round(max(0.0, adipose_stmd_mm - needle_length_mm), 1)

    # 2-Compartment plasma concentration C(t) = A * (exp(-ke * t) - exp(-ka * t)) + baseline (35 pg/mL)
    baseline_epi = 35.0
    # Calibrated to clinical PK data (Simons et al. / Neffy FDA clinical pharmacology):
    # IM Vastus Lateralis: Tmax ~8 min, Cmax ~480 pg/mL
    # Intranasal 2 mg (Neffy): Tmax ~15 min, Cmax ~410 pg/mL
    # SubQ Deltoid: Tmax ~34 min, Cmax ~170 pg/mL
    routes = {
        "im_thigh": {"ka": 0.285, "ke": 0.036, "scale": 688.0},
        "intranasal_neffy": {"ka": 0.145, "ke": 0.031, "scale": 725.0},
        "subq_deltoid": {"ka": 0.044, "ke": 0.022, "scale": 540.0},
    }

    # If adipose STMD exceeds needle length, IM delivery degrades toward SubQ absorption
    if stmd_warning:
        routes["im_thigh"] = {"ka": 0.075, "ke": 0.026, "scale": 515.0}

    pk_curve: List[Dict[str, float]] = []
    peaks = {"im_thigh": (0.0, 0.0), "intranasal_neffy": (0.0, 0.0), "subq_deltoid": (0.0, 0.0)}

    for t in range(0, 181, 3):
        point: Dict[str, float] = {"time_min": float(t)}
        for rkey, p in routes.items():
            conc = baseline_epi + p["scale"] * max(0.0, math.exp(-p["ke"] * t) - math.exp(-p["ka"] * t))
            point[rkey] = round(conc, 1)
            if conc > peaks[rkey][0]:
                peaks[rkey] = (round(conc, 1), float(t))
        pk_curve.append(point)

    # Biphasic Anaphylaxis Rebound Predictor (4–12 hour late-phase risk)
    biphasic_pts = 0
    biphasic_drivers: List[str] = []
    if first_dose_delay_min > 30.0:
        biphasic_pts += 2
        biphasic_drivers.append(f"Delayed first epinephrine ({first_dose_delay_min:.0f} min > 30 min)")
    if doses_required >= 2:
        biphasic_pts += 2
        biphasic_drivers.append(f"Required >= 2 epinephrine doses ({doses_required} doses)")
    if wide_pulse_pressure:
        biphasic_pts += 1
        biphasic_drivers.append("Wide pulse pressure / distributive shock physiology")
    if severe_wheeze:
        biphasic_pts += 1
        biphasic_drivers.append("Severe bronchospasm / wheezing at presentation")

    if biphasic_pts >= 3:
        biphasic_tier = "HIGH (20–35% 4–12h Rebound Risk — Observe 6–12h in ED)"
    elif biphasic_pts >= 1:
        biphasic_tier = "MODERATE (8–18% Rebound Risk — Minimum 4–6h ED Observation)"
    else:
        biphasic_tier = "LOW (< 5% Rebound Risk — Standard 4h Observation & Discharge Action Plan)"

    return {
        "weight_kg": wt,
        "exact_dose_mg": exact_dose_mg,
        "volume_ml_1mg_per_ml": volume_ml_1_1000,
        "device_tier": device_tier,
        "needle_length_mm": needle_length_mm,
        "adipose_stmd_mm": adipose_stmd_mm,
        "stmd_inadequate_depth_warning": stmd_warning,
        "stmd_deficit_mm": stmd_deficit_mm,
        "neffy_intranasal_eligible": neffy_eligible,
        "beta_blocker_glucagon_rescue": bool(on_beta_blocker),
        "glucagon_protocol": (
            "BETA-BLOCKER ALERT: Epinephrine beta-adrenergic response may be refractory. Prepare IV Glucagon 1–2 mg over 5 min (pediatric 20–30 mcg/kg, max 1 mg) followed by 5–15 mcg/min infusion + airway protection."
            if on_beta_blocker
            else "No beta-blocker interference reported."
        ),
        "posture_alert": "CRITICAL: Maintain SUPINE position with legs elevated (or left lateral decubitus if vomiting). Sudden upright posture causes Empty Ventricle Syndrome and fatal orthostatic cardiac arrest.",
        "peaks": {
            "im_thigh_cmax_pg_ml": peaks["im_thigh"][0],
            "im_thigh_tmax_min": peaks["im_thigh"][1],
            "intranasal_cmax_pg_ml": peaks["intranasal_neffy"][0],
            "intranasal_tmax_min": peaks["intranasal_neffy"][1],
            "subq_cmax_pg_ml": peaks["subq_deltoid"][0],
            "subq_tmax_min": peaks["subq_deltoid"][1],
        },
        "biphasic_rebound_score": biphasic_pts,
        "biphasic_rebound_tier": biphasic_tier,
        "biphasic_drivers": biphasic_drivers,
        "pk_curve": pk_curve,
    }


BETA_LACTAM_AGENTS: List[Dict[str, str]] = [
    {"id": "pen_g", "name": "Penicillin G/V", "class": "Natural Penicillin", "r1": "benzyl"},
    {"id": "amox", "name": "Amoxicillin", "class": "Aminopenicillin", "r1": "p_hydroxy_aminobenzyl"},
    {"id": "amp", "name": "Ampicillin", "class": "Aminopenicillin", "r1": "aminobenzyl"},
    {"id": "cefazolin", "name": "Cefazolin (1st)", "class": "1st-Gen Cephalosporin", "r1": "tetrazolyl_unique"},
    {"id": "cephalexin", "name": "Cephalexin (1st)", "class": "1st-Gen Cephalosporin", "r1": "aminobenzyl"},
    {"id": "cefadroxil", "name": "Cefadroxil (1st)", "class": "1st-Gen Cephalosporin", "r1": "p_hydroxy_aminobenzyl"},
    {"id": "cefuroxime", "name": "Cefuroxime (2nd)", "class": "2nd-Gen Cephalosporin", "r1": "furanyl_methoxyimino"},
    {"id": "cefoxitin", "name": "Cefoxitin (2nd)", "class": "2nd-Gen Cephamycin", "r1": "thienyl"},
    {"id": "ceftriaxone", "name": "Ceftriaxone (3rd)", "class": "3rd-Gen Cephalosporin", "r1": "aminothiazolyl_methoxyimino"},
    {"id": "cefotaxime", "name": "Cefotaxime (3rd)", "class": "3rd-Gen Cephalosporin", "r1": "aminothiazolyl_methoxyimino"},
    {"id": "ceftazidime", "name": "Ceftazidime (3rd)", "class": "3rd-Gen Cephalosporin", "r1": "aminothiazolyl_carboxypropyl"},
    {"id": "cefepime", "name": "Cefepime (4th)", "class": "4th-Gen Cephalosporin", "r1": "aminothiazolyl_methoxyimino"},
    {"id": "aztreonam", "name": "Aztreonam", "class": "Monobactam", "r1": "aminothiazolyl_carboxypropyl"},
    {"id": "meropenem", "name": "Meropenem", "class": "Carbapenem", "r1": "hydroxyethyl_unique"},
]


def get_beta_lactam_cross_reactivity(culprit_id: str, candidate_id: str) -> Dict[str, Any]:
    """
    Determine exact R1/R2 chemical side-chain cross-reactivity between two beta-lactams.
    Highlights why Cefazolin has 0% side-chain homology with penicillins and why
    Aztreonam shares an identical R1 side chain exclusively with Ceftazidime.
    """
    lookup = {a["id"]: a for a in BETA_LACTAM_AGENTS}
    c = lookup.get(culprit_id, BETA_LACTAM_AGENTS[1])
    t = lookup.get(candidate_id, BETA_LACTAM_AGENTS[3])

    if c["id"] == t["id"]:
        return {"level": "IDENTICAL", "risk_pct": 100.0, "rationale": "Same culprit agent — avoid unless formal desensitization."}

    r1_pair = {c["r1"], t["r1"]}
    if c["r1"] == t["r1"]:
        if c["r1"] == "aminothiazolyl_carboxypropyl":
            note = "IDENTICAL R1 SIDE CHAIN: Ceftazidime and Aztreonam share the exact 2-aminothiazolyl carboxypropyloxyimino R1 group — avoid cross-use!"
        elif c["r1"] in ("p_hydroxy_aminobenzyl", "aminobenzyl"):
            note = "IDENTICAL AMINOBENZYL R1 SIDE CHAIN: High IgE cross-reactivity between Aminopenicillins and Aminocephalosporins (Cephalexin/Cefadroxil)."
        else:
            note = "IDENTICAL R1 SIDE CHAIN: High structural cross-reactivity within methoxyimino 3rd/4th-gen cephalosporin group."
        return {"level": "HIGH_R1_MATCH", "risk_pct": 35.0, "rationale": note}

    # Closely related amino-benzyl vs para-hydroxy-aminobenzyl (Amoxicillin <-> Ampicillin / Cephalexin)
    if r1_pair == {"p_hydroxy_aminobenzyl", "aminobenzyl"}:
        return {
            "level": "MODERATE_R1_SIMILAR",
            "risk_pct": 18.0,
            "rationale": "SIMILAR R1 SIDE CHAIN: Differ only by para-hydroxyl group on phenyl ring — significant clinical cross-reactivity.",
        }

    # Cefazolin unique side chain
    if "cefazolin" in (c["id"], t["id"]):
        return {
            "level": "SAFE_ZERO_HOMOLOGY",
            "risk_pct": 0.4,
            "rationale": "ZERO R1/R2 SIDE-CHAIN HOMOLOGY: Cefazolin has a unique tetrazolylacetyl R1 & thiadiazolyl R2 side chain — AAAAI 2022 Practice Parameter confirms safe surgical prophylaxis in penicillin allergy (unless SCAR: SJS/TEN/DRESS).",
        }

    # Carbapenems
    if "meropenem" in (c["id"], t["id"]):
        return {
            "level": "SAFE_DISSIMILAR",
            "risk_pct": 0.8,
            "rationale": "DISSIMILAR R1/R2 SIDE CHAINS: Carbapenem cross-reactivity in penicillin allergy is < 1% — safe full-dose administration without skin testing.",
        }

    # Aztreonam with non-ceftazidime
    if "aztreonam" in (c["id"], t["id"]):
        return {
            "level": "SAFE_DISSIMILAR",
            "risk_pct": 0.5,
            "rationale": "MONOBACTAM SAFE: Aztreonam has zero cross-reactivity with penicillins or cephalosporins OTHER than Ceftazidime.",
        }

    # Natural penicillin vs aminopenicillin core sharing
    if c["class"].endswith("Penicillin") and t["class"].endswith("Penicillin"):
        return {
            "level": "MODERATE_CORE_RING",
            "risk_pct": 22.0,
            "rationale": "SHARED PENICILLIN THIAZOLIDINE CORE: Possible major/minor determinant IgE recognition across penicillin class.",
        }

    return {
        "level": "SAFE_DISSIMILAR",
        "risk_pct": 1.2,
        "rationale": "DISSIMILAR R1/R2 SIDE CHAINS: Negligible IgE cross-reactivity (~1%) — AAAAI 2022 guidelines support direct full-dose administration unless severe SCAR history.",
    }


def evaluate_pen_fast(
    five_years_or_less: bool = False,
    anaphylaxis_or_angioedema: bool = False,
    severe_cutaneous_scar: bool = False,
    treatment_required: bool = False,
    culprit_id: str = "amox",
    candidate_id: str = "cefazolin",
) -> Dict[str, Any]:
    """
    Validated Trubiano et al. PEN-FAST Penicillin Allergy Clinical Decision Rule (0–5 pts).
    """
    score = 0
    if five_years_or_less:
        score += 2
    if anaphylaxis_or_angioedema or severe_cutaneous_scar:
        score += 2
    if treatment_required:
        score += 1

    if severe_cutaneous_scar:
        tier = "CONTRAINDICATED_SCAR"
        positive_prob = "> 50% Severe Delayed T-Cell Hazard (SJS/TEN/DRESS/AGEP)"
        pathway = "DO NOT CHALLENGE OR SKIN TEST: Strict lifelong avoidance of culprit drug class; refer to specialist drug allergy clinic."
    elif score == 0:
        tier = "VERY_LOW_RISK"
        positive_prob = "< 1% True Penicillin Allergy (NPV 96.3%)"
        pathway = "DIRECT ORAL AMOXICILLIN CHALLENGE (Single 250–500 mg observed dose, 60 min monitoring) — Immediate De-Labeling Candidate."
    elif score <= 2:
        tier = "LOW_RISK"
        positive_prob = "~5% Positive Allergy Test"
        pathway = "DIRECT 1- OR 2-STEP ORAL AMOXICILLIN CHALLENGE in outpatient clinic (no skin testing required per AAAAI 2022)."
    elif score == 3:
        tier = "MODERATE_RISK"
        positive_prob = "~20% Positive Allergy Test"
        pathway = "REFER FOR PENICILLIN SKIN TESTING (Pre-Pen PPL + Penicillin G MDM) followed by observed oral amoxicillin challenge if negative."
    else:
        tier = "HIGH_RISK"
        positive_prob = "~50% Positive Allergy Test"
        pathway = "HIGH RISK: Refer to Board-Certified Allergist for formal skin testing + risk-stratified desensitization if penicillin is strictly required."

    cross = get_beta_lactam_cross_reactivity(culprit_id, candidate_id)
    return {
        "pen_fast_score": score,
        "max_score": 5,
        "risk_tier": tier,
        "estimated_positive_probability": positive_prob,
        "clinical_pathway": pathway,
        "scar_override": bool(severe_cutaneous_scar),
        "cross_reactivity": cross,
    }
