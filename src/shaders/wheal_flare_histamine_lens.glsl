#version 300 es
precision highp float;

// IMMUNO-SPECTRA 60 FPS WebGL2 Skin-Prick Wheal-and-Flare Planimetry Lens Shader
// Implements:
//  - Procedural / Live Camera Skin-Prick Tissue Optics across Fitzpatrick I–VI
//  - Exact sRGB -> CIELAB (L*, a*, b*) neurogenic C-fiber erythema flare heat-mapping
//  - 540 nm Cross-Polarized Green-Channel Hemoglobin Q-Band Contrast Enhancement
//  - 3x3 Sobel luminance gradient |grad(L*)| central edematous wheal contour tracing
//  - Pseudopod lobe extension curvature highlight & calibrated millimeter reticle overlay

uniform float     u_time;
uniform vec2      u_resolution;
uniform sampler2D u_image;
uniform float     u_useTexture;           // 0 = procedural clinical phantom, 1 = live camera/uploaded photo
uniform float     u_green540nmMode;       // 0..1 cross-polarized 540 nm hemoglobin enhancement
uniform float     u_showHeatmap;          // 0..1 CIELAB Delta_a* erythema flare overlay
uniform float     u_showSobel;            // 0..1 Sobel central wheal contour edge overlay
uniform float     u_showReticle;          // 0..1 calibrated millimeter & polar reticle
uniform float     u_fitzpatrick;          // 1.0 .. 6.0 skin phototype
uniform float     u_fovWidthMm;           // physical millimeter field of view width (e.g. 46.0 mm)
uniform float     u_whealRadiusMm;        // central wheal mean radius (mm)
uniform float     u_flareRadiusMm;        // C-fiber axon-reflex erythema radius (mm)
uniform float     u_pseudopodCount;       // 0 .. 5 irregular pseudopod lobes
uniform float     u_linearDermographism;  // 0..1 Fricke linear stroke phantom
uniform float     u_confluentHives;       // 0..1 CSU confluent urticarial plaques
uniform float     u_sensitivity;          // segmentation threshold calibration

in vec2 v_uv;
out vec4 fragColor;

float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
        v += amp * valueNoise(p);
        p *= 2.03;
        amp *= 0.5;
    }
    return v;
}

// Fitzpatrick I-VI calibrated uninvolved volar forearm skin base RGB
vec3 fitzpatrickBaseRgb(float fp) {
    vec3 fp1 = vec3(0.93, 0.80, 0.72);
    vec3 fp2 = vec3(0.87, 0.72, 0.61);
    vec3 fp3 = vec3(0.78, 0.61, 0.48);
    vec3 fp4 = vec3(0.64, 0.46, 0.34);
    vec3 fp5 = vec3(0.47, 0.31, 0.22);
    vec3 fp6 = vec3(0.30, 0.19, 0.14);
    float t = clamp(fp, 1.0, 6.0);
    if (t < 2.0) return mix(fp1, fp2, t - 1.0);
    if (t < 3.0) return mix(fp2, fp3, t - 2.0);
    if (t < 4.0) return mix(fp3, fp4, t - 3.0);
    if (t < 5.0) return mix(fp4, fp5, t - 4.0);
    return mix(fp5, fp6, t - 5.0);
}

// Exact sRGB -> CIE D65 -> CIELAB (L*, a*, b*)
vec3 rgbToCielab(vec3 c) {
    vec3 lin = mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
    float X = (0.4124564 * lin.r + 0.3575761 * lin.g + 0.1804375 * lin.b) / 0.95047;
    float Y = (0.2126729 * lin.r + 0.7151522 * lin.g + 0.0721750 * lin.b) / 1.00000;
    float Z = (0.0193339 * lin.r + 0.1191920 * lin.g + 0.9503041 * lin.b) / 1.08883;

    vec3 xyz = vec3(X, Y, Z);
    vec3 f = mix(7.787 * xyz + 16.0 / 116.0, pow(max(xyz, vec3(0.0001)), vec3(1.0 / 3.0)), step(0.008856, xyz));
    return vec3(116.0 * f.y - 16.0, 500.0 * (f.x - f.y), 200.0 * (f.y - f.z));
}

// Evaluate effective wheal radius at polar angle theta including irregular pseudopod lobes
float whealRadiusAtAngle(float theta) {
    float r = u_whealRadiusMm;
    if (u_pseudopodCount > 0.5) {
        float lobes = 0.0;
        for (int k = 0; k < 5; k++) {
            if (float(k) >= u_pseudopodCount) break;
            float angleK = float(k) * (6.283185 / max(1.0, u_pseudopodCount)) + 0.38;
            float dAng = atan(sin(theta - angleK), cos(theta - angleK));
            lobes += exp(-pow(dAng * 3.1, 2.0)) * (0.56 * u_whealRadiusMm);
        }
        r += lobes;
    }
    r *= (1.0 + 0.07 * sin(theta * 3.0 + 0.6) + 0.04 * cos(theta * 5.0 - 0.9));
    return r;
}

// Synthesize anatomically realistic dermal skin-prick / urticaria tissue color at posMm
vec3 samplePhantomTissue(vec2 posMm) {
    vec3 baseSkin = fitzpatrickBaseRgb(u_fitzpatrick);
    float poreMicro = (fbm(posMm * 2.2) - 0.5) * 0.045;
    float skinLines = (valueNoise(posMm * 6.5) - 0.5) * 0.02;
    vec3 col = baseSkin + vec3(poreMicro + skinLines);

    float distMm = length(posMm);
    float theta = atan(posMm.y, posMm.x);
    float organic = (fbm(posMm * 0.35 + vec2(3.1, 1.7)) - 0.5) * 2.4;

    float whealMask = 0.0;
    float flareMask = 0.0;

    if (u_linearDermographism > 0.5) {
        // Linear symptomatic dermographism stroke (Fricke mast-cell mechanical shear band)
        float strokeDist = abs(posMm.y - 0.12 * sin(posMm.x * 0.25) * 6.0);
        float strokeCap = smoothstep(15.5, 13.5, abs(posMm.x));
        whealMask = smoothstep(2.6, 1.5, strokeDist + organic * 0.25) * strokeCap;
        flareMask = smoothstep(8.2, 2.2, strokeDist + organic * 0.85) * smoothstep(18.5, 14.0, abs(posMm.x));
    } else if (u_confluentHives > 0.5) {
        // Chronic Spontaneous Urticaria (CSU) multi-focal confluent hives
        vec2 c1 = vec2(-6.5, -3.0);
        vec2 c2 = vec2(5.2, 2.4);
        vec2 c3 = vec2(-0.5, 6.2);
        vec2 c4 = vec2(2.8, -5.8);
        float dMin = min(
            min(length(posMm - c1) - 5.2, length(posMm - c2) - 4.8),
            min(length(posMm - c3) - 3.9, length(posMm - c4) - 4.2)
        );
        whealMask = smoothstep(1.1, -0.6, dMin + organic * 0.65);
        flareMask = smoothstep(6.2, -0.2, dMin + organic * 1.15);
    } else {
        // Standard Skin-Prick Test Wheal + Neurogenic C-Fiber Axon-Reflex Erythema Halo
        float rWheal = whealRadiusAtAngle(theta);
        float rFlare = max(u_flareRadiusMm, rWheal + 0.5) + organic * 1.1;
        whealMask = smoothstep(rWheal + 0.55, rWheal - 0.45, distMm);
        flareMask = smoothstep(rFlare + 1.8, max(0.2, rWheal * 0.85), distMm) * step(0.5, u_flareRadiusMm);
    }

    // Neurogenic C-Fiber Substance-P / CGRP vasodilation increases oxyhemoglobin (raises CIELAB a*)
    float melaninAtten = mix(1.0, 0.58, (clamp(u_fitzpatrick, 1.0, 6.0) - 1.0) / 5.0);
    vec3 erythemaTint = vec3(0.30, -0.14, -0.10) * melaninAtten;
    col += erythemaTint * flareMask * 0.88;

    // Raised edematous central wheal: plasma extravasation blanches capillaries & raises L* with rim specular
    float whealRim = smoothstep(0.05, 0.45, whealMask) * (1.0 - smoothstep(0.55, 0.98, whealMask));
    vec3 edemaBlanch = vec3(0.11, 0.095, 0.075) * mix(1.0, 0.72, (u_fitzpatrick - 1.0) / 5.0);
    col = mix(col, baseSkin + edemaBlanch, whealMask * 0.86);
    // Subtle raised-papule oblique lighting highlight
    float lightGrad = clamp(dot(normalize(posMm + vec2(0.001)), normalize(vec2(-0.7, 0.7))), -1.0, 1.0);
    col += vec3(0.06) * whealRim * (0.4 + 0.6 * lightGrad);

    // Tiny central lancet puncture micro-dot
    if (u_linearDermographism < 0.5 && u_confluentHives < 0.5) {
        float prick = smoothstep(0.45, 0.15, distMm);
        col = mix(col, vec3(0.42, 0.12, 0.14), prick * 0.75);
    }

    return clamp(col, 0.0, 1.0);
}

vec3 sampleSource(vec2 uv, vec2 posMm) {
    if (u_useTexture > 0.5) {
        return texture(u_image, uv).rgb;
    }
    return samplePhantomTissue(posMm);
}

void main() {
    vec2 uv = v_uv;
    float aspect = u_resolution.x / max(u_resolution.y, 1.0);
    vec2 centered = (uv - 0.5) * vec2(1.0, 1.0 / aspect);
    vec2 posMm = centered * u_fovWidthMm;

    vec3 rgb = sampleSource(uv, posMm);
    vec3 lab = rgbToCielab(rgb);

    // Sample perilesional uninvolved reference skin at outer corner
    vec3 refRgb = sampleSource(vec2(0.06, 0.06), vec2(-0.44 * u_fovWidthMm, -0.44 * u_fovWidthMm / aspect));
    vec3 refLab = rgbToCielab(refRgb);

    float deltaL = lab.x - refLab.x;
    float deltaA = lab.y - refLab.y;

    // 3x3 Sobel edge magnitude on luminance L* for wheal margin tracing
    vec2 texel = 1.6 / max(u_resolution, vec2(1.0));
    float dMm = u_fovWidthMm * texel.x;
    float lTL = rgbToCielab(sampleSource(uv + vec2(-texel.x,  texel.y), posMm + vec2(-dMm,  dMm))).x;
    float lTC = rgbToCielab(sampleSource(uv + vec2( 0.0,      texel.y), posMm + vec2( 0.0,  dMm))).x;
    float lTR = rgbToCielab(sampleSource(uv + vec2( texel.x,  texel.y), posMm + vec2( dMm,  dMm))).x;
    float lML = rgbToCielab(sampleSource(uv + vec2(-texel.x,  0.0    ), posMm + vec2(-dMm,  0.0))).x;
    float lMR = rgbToCielab(sampleSource(uv + vec2( texel.x,  0.0    ), posMm + vec2( dMm,  0.0))).x;
    float lBL = rgbToCielab(sampleSource(uv + vec2(-texel.x, -texel.y), posMm + vec2(-dMm, -dMm))).x;
    float lBC = rgbToCielab(sampleSource(uv + vec2( 0.0,     -texel.y), posMm + vec2( 0.0, -dMm))).x;
    float lBR = rgbToCielab(sampleSource(uv + vec2( texel.x, -texel.y), posMm + vec2( dMm, -dMm))).x;

    float gx = -lTL - 2.0 * lML - lBL + lTR + 2.0 * lMR + lBR;
    float gy = -lTL - 2.0 * lTC - lTR + lBL + 2.0 * lBC + lBR;
    float sobelMag = sqrt(gx * gx + gy * gy) * 0.08 * u_sensitivity;

    vec3 outCol = rgb;

    // 540 nm Cross-Polarized Green-Channel Hemoglobin Q-Band Contrast Enhancement Mode
    if (u_green540nmMode > 0.5) {
        float greenAbs = clamp(rgb.g * 1.12 - (rgb.r - rgb.g) * 0.95, 0.0, 1.0);
        float erythemaContrast = clamp((deltaA) / 14.0, 0.0, 1.0);
        vec3 darkroom = vec3(greenAbs * 0.25, greenAbs * 0.96, greenAbs * 0.62);
        darkroom = mix(darkroom, vec3(0.98, 0.24, 0.42), erythemaContrast * 0.65);
        outCol = mix(outCol, darkroom, u_green540nmMode);
    }

    // CIELAB Delta_a* Neurogenic C-Fiber Erythema Flare Heatmap Overlay
    if (u_showHeatmap > 0.5) {
        float flareNorm = clamp((deltaA - 2.2) / 13.0, 0.0, 1.0);
        vec3 heatCol = mix(vec3(0.06, 0.72, 0.85), vec3(0.98, 0.22, 0.44), flareNorm);
        outCol = mix(outCol, heatCol, flareNorm * 0.42 * u_showHeatmap);
    }

    // Sobel Wheal Contour + Pseudopod Boundary Glow
    if (u_showSobel > 0.5) {
        float edgeGlow = smoothstep(0.24, 0.85, sobelMag);
        // Highlight outer pseudopod extensions in vivid cyan-emerald
        float distMm = length(posMm);
        float isPseudopodZone = smoothstep(u_whealRadiusMm * 1.18, u_whealRadiusMm * 1.38, distMm) * step(0.5, u_pseudopodCount);
        vec3 contourCol = mix(vec3(0.06, 0.96, 0.76), vec3(1.0, 0.82, 0.16), isPseudopodZone);
        outCol = mix(outCol, contourCol, clamp(edgeGlow * 0.88, 0.0, 0.95));

        // Analytical active-contour dashed ring for flare boundary
        float theta = atan(posMm.y, posMm.x);
        float flareRingDist = abs(distMm - u_flareRadiusMm);
        float dash = step(0.0, sin(theta * 28.0 + u_time * 1.5));
        float flareRing = smoothstep(0.28, 0.06, flareRingDist) * dash * step(1.0, u_flareRadiusMm) * (1.0 - u_linearDermographism) * (1.0 - u_confluentHives);
        outCol = mix(outCol, vec3(0.98, 0.32, 0.48), flareRing * 0.82);
    }

    // Calibrated Millimeter Reticle & Polar Crosshair Overlay
    if (u_showReticle > 0.5) {
        float distMm = length(posMm);
        // Concentric 5 mm reference rings
        float ring5 = smoothstep(0.11, 0.02, abs(mod(distMm + 2.5, 5.0) - 2.5)) * step(2.0, distMm);
        // Orthogonal X/Y millimeter tick axes
        float axisX = smoothstep(0.10, 0.02, abs(posMm.y));
        float axisY = smoothstep(0.10, 0.02, abs(posMm.x));
        float tickX = smoothstep(0.11, 0.02, abs(mod(posMm.x + 0.5, 1.0) - 0.5)) * smoothstep(0.95, 0.75, abs(posMm.y));
        float tickY = smoothstep(0.11, 0.02, abs(mod(posMm.y + 0.5, 1.0) - 0.5)) * smoothstep(0.95, 0.75, abs(posMm.x));
        float majorTickX = smoothstep(0.14, 0.03, abs(mod(posMm.x + 2.5, 5.0) - 2.5)) * smoothstep(1.9, 1.6, abs(posMm.y));
        float majorTickY = smoothstep(0.14, 0.03, abs(mod(posMm.y + 2.5, 5.0) - 2.5)) * smoothstep(1.9, 1.6, abs(posMm.x));

        float reticleAlpha = clamp((ring5 * 0.28) + (max(axisX, axisY) * 0.24) + (max(tickX, tickY) * 0.34) + (max(majorTickX, majorTickY) * 0.55), 0.0, 0.75);
        vec3 retCol = u_green540nmMode > 0.5 ? vec3(0.35, 1.0, 0.72) : vec3(0.76, 0.94, 1.0);
        outCol = mix(outCol, retCol, reticleAlpha * u_showReticle);
    }

    // Subtle clinical optical dermoscope vignette
    float vig = 1.0 - smoothstep(0.45, 0.82, length(uv - 0.5));
    outCol *= (0.86 + 0.14 * vig);

    fragColor = vec4(clamp(outCol, 0.0, 1.0), 1.0);
}
