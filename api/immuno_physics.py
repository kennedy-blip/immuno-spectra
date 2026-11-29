"""
Vercel Python 3.12 Serverless Function — /api/immuno_physics
Dispatches computational immunology, aero-acoustic rhinomanometry,
sinus Helmholtz resonance, mast-cell RK4 kinetics, epinephrine PK,
PEN-FAST / beta-lactam cross-reactivity, molecular CRD, and CPT 95165 audits.
"""

from __future__ import annotations

import json
import os
import sys
import time
from http.server import BaseHTTPRequestHandler
from typing import Any, Dict

# Ensure workspace root is on sys.path for Vercel Serverless runtime
ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from python_immuno.histamine_anaphylaxis_rk4 import (  # noqa: E402
    evaluate_acute_tryptase_rule,
    evaluate_niaid_anaphylaxis,
    evaluate_pen_fast,
    simulate_epinephrine_pk,
    simulate_mast_cell_rk4,
)
from python_immuno.rhinomanometry_crd_solver import (  # noqa: E402
    audit_immunotherapy_quote,
    evaluate_molecular_crd,
    evaluate_nose_snot22,
    solve_sinus_helmholtz,
    solve_unilateral_rhinomanometry,
)


def dispatch_action(action: str, payload: Dict[str, Any]) -> Dict[str, Any]:
    t0 = time.perf_counter()

    if action == "rhinomanometry_solve":
        result = solve_unilateral_rhinomanometry(**payload)
    elif action == "sinus_helmholtz_solve":
        result = solve_sinus_helmholtz(**payload)
    elif action == "nose_snot22":
        result = evaluate_nose_snot22(
            payload.get("nose_items", [0, 0, 0, 0, 0]),
            payload.get("snot_domains", {}),
        )
    elif action == "niaid_anaphylaxis":
        result = evaluate_niaid_anaphylaxis(**payload)
    elif action == "epinephrine_pk":
        result = simulate_epinephrine_pk(**payload)
    elif action == "pen_fast_matrix":
        result = evaluate_pen_fast(**payload)
    elif action == "mast_cell_rk4":
        result = simulate_mast_cell_rk4(**payload)
    elif action == "acute_tryptase_rule":
        result = evaluate_acute_tryptase_rule(**payload)
    elif action == "molecular_crd_eval":
        result = evaluate_molecular_crd(
            payload.get("component_levels_kua_l", {}),
            payload.get("total_ige_ku_l", 180.0),
        )
    elif action == "cpt_95165_audit":
        result = audit_immunotherapy_quote(**payload)
    elif action == "benchmark_suite":
        r_rk4 = simulate_mast_cell_rk4(allergen_load=1.2, h1_multiplier=2, duration_hours=24.0)
        r_rhino = solve_unilateral_rhinomanometry(left_pnif_lpm=82.0, right_pnif_lpm=38.0)
        r_helm = solve_sinus_helmholtz(ostium_area_mm2=4.5, sinus_volume_cm3=15.0)
        r_epi = simulate_epinephrine_pk(weight_kg=70.0)
        result = {
            "rk4_peak_histamine_nm": r_rk4["peak_histamine_nm"],
            "rhino_npr": r_rhino["nasal_partition_ratio"],
            "helmholtz_hz": r_helm["helmholtz_freq_hz"],
            "im_epi_cmax_pg_ml": r_epi["peaks"]["im_thigh_cmax_pg_ml"],
        }
    else:
        raise ValueError(f"Unsupported immuno_physics action: {action}")

    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 3)
    return {
        "ok": True,
        "runtime": "python-3.12-vercel-serverless",
        "action": action,
        "compute_ms": elapsed_ms,
        "data": result,
    }


class handler(BaseHTTPRequestHandler):
    def _send_json(self, status_code: int, body: Dict[str, Any]) -> None:
        encoded = json.dumps(body).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Content-Length", str(len(encoded)))
        self.end_headers()
        self.wfile.write(encoded)

    def do_OPTIONS(self) -> None:
        self._send_json(200, {"ok": True})

    def do_GET(self) -> None:
        self._send_json(
            200,
            {
                "ok": True,
                "service": "IMMUNO-SPECTRA Physics & Immunology Solver",
                "version": "33.0.0-polyglot",
                "runtime": f"Python {sys.version.split()[0]}",
                "typescript_pct": 0.0,
                "actions": [
                    "rhinomanometry_solve",
                    "sinus_helmholtz_solve",
                    "nose_snot22",
                    "niaid_anaphylaxis",
                    "epinephrine_pk",
                    "pen_fast_matrix",
                    "mast_cell_rk4",
                    "acute_tryptase_rule",
                    "molecular_crd_eval",
                    "cpt_95165_audit",
                    "benchmark_suite",
                ],
            },
        )

    def do_POST(self) -> None:
        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length) if length > 0 else b"{}"
            req = json.loads(raw.decode("utf-8"))
            action = str(req.get("action", "benchmark_suite"))
            payload = req.get("payload", {})
            if not isinstance(payload, dict):
                payload = {}
            out = dispatch_action(action, payload)
            self._send_json(200, out)
        except Exception as exc:
            self._send_json(400, {"ok": False, "error": str(exc)})
