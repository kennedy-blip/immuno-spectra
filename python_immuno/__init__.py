"""
IMMUNO-SPECTRA Python 3.12 Computational Immunology & Aero-Acoustic Rhinology Core.

Zero-dependency standard-library scientific modules backing Vercel Serverless
`/api/immuno_physics` endpoints with 100% deterministic parity against the
client-side Pure ES2024 JavaScript engines.
"""

from .histamine_anaphylaxis_rk4 import (
    evaluate_niaid_anaphylaxis,
    evaluate_pen_fast,
    get_beta_lactam_cross_reactivity,
    simulate_epinephrine_pk,
    simulate_mast_cell_rk4,
    evaluate_acute_tryptase_rule,
)
from .rhinomanometry_crd_solver import (
    audit_immunotherapy_quote,
    evaluate_molecular_crd,
    evaluate_nose_snot22,
    solve_sinus_helmholtz,
    solve_unilateral_rhinomanometry,
)

__all__ = [
    "evaluate_niaid_anaphylaxis",
    "evaluate_pen_fast",
    "get_beta_lactam_cross_reactivity",
    "simulate_epinephrine_pk",
    "simulate_mast_cell_rk4",
    "evaluate_acute_tryptase_rule",
    "audit_immunotherapy_quote",
    "evaluate_molecular_crd",
    "evaluate_nose_snot22",
    "solve_sinus_helmholtz",
    "solve_unilateral_rhinomanometry",
]
