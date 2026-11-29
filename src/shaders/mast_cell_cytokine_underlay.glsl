#version 300 es
precision highp float;

// IMMUNO-SPECTRA Layer 0 Reactive WebGL2 Underlay Shader
// Renders a living Mast-Cell IgE-FcεRI Degranulation Field, Hexagonal
// Histamine/Cytokine Chemotactic Voronoi Wave Lattice & Secretory Granule
// Dispersion reactive to plasma histamine, nasal airway patency & anaphylaxis state.

uniform float u_time;
uniform vec2  u_resolution;
uniform float u_histaminePlasmaNm;  // 0.0 .. 120.0 nM
uniform float u_nasalPatencyRatio;  // 0.0 .. 1.0
uniform float u_anaphylaxisAlert;   // 0.0 .. 1.0
uniform vec2  u_pointer;            // normalized 0..1
uniform vec2  u_gyroTilt;           // -1..1
uniform float u_themeMode;          // 0=Obsidian, 1=Daylight, 2=Erythema540nm, 3=Eco

in vec2 v_uv;
out vec4 fragColor;

// Fast 2D hash for Voronoi mast-cell centers & exocytosis granules
vec2 hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
}

// Smooth cellular Voronoi returning (nearest distance, edge distance)
vec2 chemotacticVoronoi(vec2 x, float t) {
    vec2 n = floor(x);
    vec2 f = fract(x);
    float md = 8.0;
    float md2 = 8.0;
    for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 o = hash22(n + g);
            o = 0.5 + 0.42 * sin(t * 0.55 + 6.2831 * o);
            vec2 r = g + o - f;
            float d = dot(r, r);
            if (d < md) {
                md2 = md;
                md = d;
            } else if (d < md2) {
                md2 = d;
            }
        }
    }
    return vec2(sqrt(md), sqrt(md2) - sqrt(md));
}

// Hexagonal FcεRI surface lattice distance
float hexLattice(vec2 p) {
    p *= 1.15;
    vec2 r = vec2(1.0, 1.7320508);
    vec2 h = r * 0.5;
    vec2 a = mod(p, r) - h;
    vec2 b = mod(p - h, r) - h;
    vec2 gv = dot(a, a) < dot(b, b) ? a : b;
    float edge = max(abs(gv.x), dot(abs(gv), normalize(r)));
    return smoothstep(0.46, 0.50, edge);
}

void main() {
    vec2 uv = gl_FragCoord.xy / max(u_resolution, vec2(1.0));
    float aspect = u_resolution.x / max(u_resolution.y, 1.0);
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);

    // Subtle parallax from pointer & gyroscope tilt
    vec2 ptrOffset = (u_pointer - 0.5) * 0.14 + u_gyroTilt * 0.08;
    vec2 warped = p + ptrOffset;

    float histNorm = clamp(u_histaminePlasmaNm / 65.0, 0.0, 1.5);
    float alert = clamp(u_anaphylaxisAlert, 0.0, 1.0);
    float patency = clamp(u_nasalPatencyRatio, 0.0, 1.0);

    float flowSpeed = 0.25 + 0.65 * histNorm + 0.85 * alert;
    float t = u_time * flowSpeed;

    // Chemotactic cytokine wave distortion
    float ripple = sin(length(warped * 5.2 - ptrOffset * 3.0) - u_time * (1.2 + 1.4 * alert)) * 0.025;
    vec2 fieldP = warped * (3.1 + 0.55 * histNorm) + vec2(ripple, -ripple * 0.8);

    vec2 vor = chemotacticVoronoi(fieldP, t);
    float cellMembrane = smoothstep(0.14, 0.015, vor.y);
    float cellNucleus = exp(-vor.x * vor.x * (7.5 - 2.5 * clamp(histNorm, 0.0, 1.0)));

    // Hexagonal histamine / FcεRI cross-linking lattice
    float hex = hexLattice(warped * 7.0 + vec2(u_time * 0.04, -u_time * 0.03));

    // Exocytotic secretory granules radiating during histamine surge
    float granules = 0.0;
    for (int k = 0; k < 5; k++) {
        float fk = float(k);
        vec2 seed = vec2(sin(fk * 2.13 + 0.4), cos(fk * 1.71 - 0.9)) * 0.36;
        vec2 center = seed + ptrOffset * (0.4 + 0.12 * fk);
        float radial = length(warped - center);
        float burst = fract(u_time * (0.09 + 0.04 * fk + 0.08 * histNorm) + fk * 0.21);
        float ring = exp(-pow((radial - burst * 0.65) * 18.0, 2.0)) * (1.0 - burst);
        float angle = atan(warped.y - center.y, warped.x - center.x);
        float dots = pow(max(0.0, cos(angle * (9.0 + fk * 2.0) + u_time * 0.6)), 8.0);
        granules += ring * (0.35 + 0.65 * dots);
    }

    // Airway patency laminar breathing luminance wave
    float breathWave = 0.5 + 0.5 * sin(u_time * (0.85 + 0.45 * (1.0 - patency)) + warped.x * 2.6);

    // Theme palettes
    vec3 bgBase;
    vec3 colCyan;
    vec3 colEmerald;
    vec3 colCoral;

    if (u_themeMode > 0.5 && u_themeMode < 1.5) {
        // Theme 1: Daylight Allergy Clinic (Porcelain Alabaster Frosted)
        bgBase     = vec3(0.945, 0.968, 0.988);
        colCyan    = vec3(0.008, 0.518, 0.780);
        colEmerald = vec3(0.051, 0.580, 0.533);
        colCoral   = vec3(0.882, 0.114, 0.282);
    } else if (u_themeMode >= 1.5 && u_themeMode < 2.5) {
        // Theme 2: Erythema-Contrast Dermoscopy Darkroom (540 nm Green-Channel)
        bgBase     = vec3(0.015, 0.042, 0.030);
        colCyan    = vec3(0.070, 0.830, 0.520);
        colEmerald = vec3(0.160, 0.940, 0.420);
        colCoral   = vec3(0.980, 0.340, 0.460);
    } else {
        // Theme 0 (Obsidian Immunology Lab) & Theme 3 (Eco-Glass)
        bgBase     = vec3(0.027, 0.051, 0.094);
        colCyan    = vec3(0.024, 0.714, 0.831);
        colEmerald = vec3(0.063, 0.725, 0.506);
        colCoral   = vec3(0.957, 0.247, 0.369);
    }

    vec3 activeTone = mix(mix(colEmerald, colCyan, patency), colCoral, clamp(histNorm * 0.68 + alert * 0.85, 0.0, 1.0));

    vec3 color = bgBase;
    if (u_themeMode > 0.5 && u_themeMode < 1.5) {
        // Soft luminous clinical caustics on light alabaster
        color = mix(color, activeTone, 0.08 * cellNucleus + 0.09 * cellMembrane);
        color = mix(color, colCyan, 0.04 * hex * breathWave);
        color = mix(color, colCoral, 0.14 * granules * (0.35 + histNorm + alert));
    } else {
        // Deep backlit obsidian / darkroom clinical caustics
        float vignette = 1.0 - smoothstep(0.35, 1.32, length(p));
        color += activeTone * (0.16 * cellNucleus + 0.18 * cellMembrane) * (0.75 + 0.25 * breathWave);
        color += colCyan * (0.055 * hex) * vignette;
        color += mix(colCyan, colCoral, clamp(histNorm * 0.75 + alert, 0.0, 1.0)) * granules * (0.22 + 0.38 * histNorm + 0.45 * alert);

        // Anaphylaxis radial pulse rim
        if (alert > 0.02) {
            float alarmPulse = 0.5 + 0.5 * sin(u_time * 5.2);
            float rim = smoothstep(0.55, 1.15, length(p));
            color += colCoral * rim * alert * (0.18 + 0.22 * alarmPulse);
        }
        color *= (0.78 + 0.28 * vignette);
    }

    fragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
