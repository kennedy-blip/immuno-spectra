# IMMUNO-SPECTRA — Day 33 Clinical Immunology, Rhinomanometry & Anaphylaxis Workstation

A dual-target **Vercel Full-Screen Clinical Workstation + Standalone Offline Capacitor Native Android `.APK`** platform built with **Champion Stack A (Strict 0.0% TypeScript)**:

- **Module 01 — Aero-Acoustic Nasal Patency Rhinomanometry & Paranasal Sinus Helmholtz Scanner**: Unilateral Left/Right PNIF ($L/\text{min}$), Rohrer's Pressure-Flow Equation ($\Delta P = k_1 Q + k_2 Q^2$), Nasal Partition Ratio (NPR), Ultradian Nasal Cycle vs. Fixed Septal Deviation differentiation, Lundberg Trans-Nasal Hum Helmholtz Resonator ($f_H = \frac{c}{2\pi}\sqrt{\frac{A_{\text{ostium}}}{V_{\text{sinus}} L_{\text{eff}}}}$) + SOPI dB + 15× nNO outflow estimator, and NOSE / SNOT-22 scorers.
- **Module 02 — 60 FPS WebGL2 Skin-Prick Wheal-and-Flare Planimetry & UAS7 Urticaria Lab**: GPU CIELAB $\Delta a^*$ neurogenic C-fiber erythema heatmap, 540 nm cross-polarized green-channel hemoglobin contrast mode, 3×3 Sobel wheal boundary tracing, sub-pixel Shoelace polygonal $\text{mm}^2$ area integration, Histamine Skin Index (SI), pseudopod lobe detection, Dermatographism & Antihistamine suppression validity guards, validated 7-Day UAS7 (0–42) Omalizumab eligibility tracker, and Histaminergic vs. Bradykinin Angioedema (HAE C1-INH / ACEi) differentiator.
- **Module 03 — NIAID / WAO Sampson Anaphylaxis Shield, Epinephrine PK & PEN-FAST De-Labeler**: Real-time 3-criteria triage, Vasovagal vs. Vocal Cord Dysfunction (ILO) contrast matrix, weight-based $0.01\text{ mg/kg}$ epinephrine dosing + 2-compartment IM Vastus Lateralis vs. Intranasal Neffy 2 mg vs. SubQ Deltoid PK curves, STMD needle-to-muscle depth audit, 5-minute repeat timer, Empty Ventricle Syndrome supine guard, $\beta$-blocker glucagon rescue flag, Biphasic Rebound score, PEN-FAST (0–5) scoring, and interactive 12×12 $\beta$-lactam R1/R2 chemical side-chain cross-reactivity matrix.
- **Module 04 — Coupled Mast-Cell Degranulation RK4, Acute Serum Tryptase (1.2× + 2.0) & DAO/H1/H2 Lab**: 9-state 4th-order Runge-Kutta (0–24 h) biphasic mediator cascade (Histamine, Tryptase, late-phase $LTC_4/PGD_2$), Consensus $1.2\times\text{Baseline} + 2.0\text{ ng/mL}$ acute tryptase & H$\alpha$T / Systemic Mastocytosis flags, Michaelis-Menten enteral DAO clearance, and competitive Gaddum / Hill-Langmuir 1x–4x $H_1$ + $H_2$ receptor occupancy.
- **Module 05 — Molecular Component-Resolved Diagnostics (CRD) & CPT 95165 Quote Auditor**: ImmunoCAP sIgE stratification separating heat-stable 2S Albumins (`Ara h 2`, `Cor a 14`, `Jug r 1`, `Ana o 3`), nsLTP, `Tri a 19` WDEIA, Baked Egg/Milk ladders, and Alpha-Gal 3–8 h delayed meat anaphylaxis from benign PR-10 Oral Allergy Syndrome (`Ara h 8`), plus CMS Medicare 1.0 mL = 1 Dose CPT 95165 overbilling auditor.

## Local Development & Build

```bash
npm install
npm run dev
npm run build
npm run verify:zero-ts
```
