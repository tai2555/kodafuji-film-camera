export const HALATION_STYLES = {
  red: { label: '35mm Red', color: [1.0, 0.25, 0.06] },
  crimson: { label: '800T Crimson', color: [1.0, 0.14, 0.12] },
  amber: { label: 'Golden Amber', color: [1.0, 0.52, 0.12] },
  cyan: { label: 'Sci-Fi Cyan', color: [0.18, 0.78, 1.0] }
};

const VERTEX_SHADER = `
attribute vec2 aPosition;
varying vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision highp float;

varying vec2 vUv;

uniform sampler2D uTexture;
uniform vec2 uTexSize;
uniform vec2 uCanvasSize;
uniform float uZoom;
uniform float uMirror;
uniform float uBypass;
uniform float uTime;

// Film grading uniforms
uniform float uExposure;
uniform float uContrast;
uniform float uSaturation;
uniform float uVibrance;
uniform float uWarmth;
uniform float uTint;
uniform float uShadowLift;
uniform float uHighlightRolloff;

uniform vec3 uShadowTint;
uniform vec3 uMidtoneTint;
uniform vec3 uHighlightTint;
uniform mat3 uColorMatrix;

uniform float uGrainAmount;
uniform float uGrainSize;
uniform float uHalation;
uniform float uHalationRadius;
uniform vec3 uHalationColor;
uniform float uBloom;
uniform float uLightLeak;
uniform float uVignette;

// Optical Lens uniforms
uniform float uLensCA;
uniform float uLensSoftness;
uniform float uAnamorphicFlare;

uniform float uIsBW;
uniform vec3 uBWWeights;

vec2 getSampleUv(vec2 uv) {
  float texAspect = uTexSize.x / max(uTexSize.y, 1.0);
  float canvasAspect = uCanvasSize.x / max(uCanvasSize.y, 1.0);

  vec2 scale = vec2(1.0, 1.0);
  if (texAspect > canvasAspect) {
    scale.x = canvasAspect / texAspect;
  } else {
    scale.y = texAspect / canvasAspect;
  }

  vec2 centered = (uv - 0.5) * scale / max(uZoom, 1.0) + 0.5;
  if (uMirror > 0.5) {
    centered.x = 1.0 - centered.x;
  }
  centered.y = 1.0 - centered.y;
  return clamp(centered, 0.001, 0.999);
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float filmNoise(vec2 uv, float grainSize, float seed) {
  vec2 px = floor(uv * uCanvasSize / max(grainSize, 0.5));
  float n1 = hash12(px + vec2(seed * 17.3, seed * 31.7));
  float n2 = hash12(px * 0.5 + vec2(seed * 43.1, seed * 11.9));
  return (n1 * 0.65 + n2 * 0.35) * 2.0 - 1.0;
}

float luminance(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

// Sample texture with radial lens Chromatic Aberration & vintage Edge Softness
vec3 sampleWithLensOptics(vec2 baseUv, vec2 screenUv) {
  vec2 offsetFromCenter = screenUv - 0.5;
  float r2 = dot(offsetFromCenter, offsetFromCenter);
  vec2 texel = 1.0 / max(uTexSize, vec2(1.0));

  vec3 col;
  if (uLensCA > 0.005) {
    vec2 caShift = offsetFromCenter * uLensCA * 0.012 * (0.4 + r2 * 2.2);
    float r = texture2D(uTexture, clamp(baseUv + caShift, 0.001, 0.999)).r;
    float g = texture2D(uTexture, baseUv).g;
    float b = texture2D(uTexture, clamp(baseUv - caShift, 0.001, 0.999)).b;
    col = vec3(r, g, b);
  } else {
    col = texture2D(uTexture, baseUv).rgb;
  }

  // Vintage edge softness (center stays sharp, outer edges soften like Helios/FD/Toy lens)
  if (uLensSoftness > 0.01 && r2 > 0.06) {
    float edgeW = smoothstep(0.06, 0.42, r2) * uLensSoftness * 0.65;
    float rad = 2.6 + edgeW * 4.0;
    vec3 blur = (
      texture2D(uTexture, clamp(baseUv + vec2(rad, 0.0) * texel, 0.001, 0.999)).rgb +
      texture2D(uTexture, clamp(baseUv - vec2(rad, 0.0) * texel, 0.001, 0.999)).rgb +
      texture2D(uTexture, clamp(baseUv + vec2(0.0, rad) * texel, 0.001, 0.999)).rgb +
      texture2D(uTexture, clamp(baseUv - vec2(0.0, rad) * texel, 0.001, 0.999)).rgb
    ) * 0.25;
    col = mix(col, blur, clamp(edgeW, 0.0, 0.65));
  }

  return col;
}

vec3 applyWhiteBalance(vec3 c, float warmth, float tint) {
  c.r *= 1.0 + warmth * 0.32 + tint * 0.10;
  c.g *= 1.0 - tint * 0.18;
  c.b *= 1.0 - warmth * 0.32 + tint * 0.10;
  return max(c, 0.0);
}

vec3 applyHighlightRolloff(vec3 c, float rolloff) {
  if (rolloff <= 0.001) return c;
  vec3 knee = vec3(0.62);
  vec3 over = max(c - knee, 0.0);
  vec3 compressed = knee + over / (1.0 + over * (rolloff * 2.4));
  return mix(c, compressed, step(knee, c));
}

vec3 applySCurve(vec3 c, float contrast, float lift) {
  c = (c - 0.5) * contrast + 0.5;
  c = clamp(c, 0.0, 1.0);
  vec3 smoothC = c * c * (3.0 - 2.0 * c);
  c = mix(c, smoothC, clamp((contrast - 1.0) * 0.45, 0.0, 0.35));
  c = c * (1.0 - lift) + lift;
  return clamp(c, 0.0, 1.0);
}

vec3 applySplitToning(vec3 c) {
  float luma = luminance(c);
  float shW = 1.0 - smoothstep(0.0, 0.48, luma);
  float hiW = smoothstep(0.52, 1.0, luma);
  float midW = clamp(1.0 - shW - hiW, 0.0, 1.0);
  c += uShadowTint * shW + uMidtoneTint * midW + uHighlightTint * hiW;
  return clamp(c, 0.0, 1.0);
}

vec3 applySaturationVibrance(vec3 c, float sat, float vib) {
  float luma = luminance(c);
  float maxC = max(c.r, max(c.g, c.b));
  float minC = min(c.r, min(c.g, c.b));
  float curSat = maxC - minC;
  float vibAmount = vib * (1.0 - curSat);
  float finalSat = max(0.0, sat + vibAmount);
  return clamp(mix(vec3(luma), c, finalSat), 0.0, 1.0);
}

// Combined Halation (anti-halation red/amber/cyan glow) + Pro-Mist Bloom (soft true-color diffusion)
void sampleHalationAndBloom(vec2 baseUv, out vec3 halOut, out vec3 bloomOut) {
  halOut = vec3(0.0);
  bloomOut = vec3(0.0);
  if (uHalation <= 0.005 && uBloom <= 0.005) return;

  vec2 texel = 1.0 / max(uTexSize, vec2(1.0));
  float rScale = max(uHalationRadius, 0.4);
  float r1 = 4.5 * rScale;
  float r2 = 12.5 * rScale;

  vec2 dirs[8];
  dirs[0] = vec2(1.0, 0.0);
  dirs[1] = vec2(-1.0, 0.0);
  dirs[2] = vec2(0.0, 1.0);
  dirs[3] = vec2(0.0, -1.0);
  dirs[4] = vec2(0.707, 0.707);
  dirs[5] = vec2(-0.707, 0.707);
  dirs[6] = vec2(0.707, -0.707);
  dirs[7] = vec2(-0.707, -0.707);

  float halAcc = 0.0;
  vec3 bloomAcc = vec3(0.0);

  for (int i = 0; i < 8; i++) {
    vec3 s1 = texture2D(uTexture, clamp(baseUv + dirs[i] * texel * r1, 0.001, 0.999)).rgb;
    vec3 s2 = texture2D(uTexture, clamp(baseUv + dirs[i] * texel * r2, 0.001, 0.999)).rgb;

    float l1 = luminance(s1);
    float l2 = luminance(s2);

    // Halation triggers tightly on bright speculars & edges
    float h1 = max(l1 - 0.68, 0.0) / 0.32;
    float h2 = max(l2 - 0.74, 0.0) / 0.26;
    halAcc += (h1 * h1 * 0.6 + h2 * h2 * 0.4);

    // Pro-Mist Bloom diffuses mid-highs softly while keeping original light color
    float b1 = smoothstep(0.45, 0.95, l1);
    float b2 = smoothstep(0.50, 0.98, l2);
    bloomAcc += s1 * b1 * 0.55 + s2 * b2 * 0.45;
  }

  halAcc /= 8.0;
  bloomAcc /= 8.0;

  vec3 halTint = uIsBW > 0.5 ? vec3(0.95, 0.95, 0.95) : uHalationColor;
  halOut = vec3(halAcc) * halTint * (uHalation * 1.15);

  if (uIsBW > 0.5) {
    bloomAcc = vec3(luminance(bloomAcc));
  }
  bloomOut = bloomAcc * (uBloom * 0.62);
}

// Hollywood Anamorphic Horizontal Streak Flare (Cooke / ARRI)
vec3 sampleAnamorphicFlare(vec2 baseUv) {
  if (uAnamorphicFlare <= 0.01) return vec3(0.0);
  vec2 texel = 1.0 / max(uTexSize, vec2(1.0));
  float streak = 0.0;
  for (int i = 1; i <= 6; i++) {
    float stepPx = float(i) * 9.0;
    vec3 sL = texture2D(uTexture, clamp(baseUv - vec2(stepPx, 0.0) * texel, 0.001, 0.999)).rgb;
    vec3 sR = texture2D(uTexture, clamp(baseUv + vec2(stepPx, 0.0) * texel, 0.001, 0.999)).rgb;
    float lL = max(luminance(sL) - 0.78, 0.0) / 0.22;
    float lR = max(luminance(sR) - 0.78, 0.0) / 0.22;
    float falloff = 1.0 - float(i) * 0.13;
    streak += (lL * lL + lR * lR) * falloff;
  }
  streak /= 10.0;
  vec3 flareTint = uIsBW > 0.5 ? vec3(0.9, 0.9, 0.9) : vec3(0.28, 0.68, 1.0);
  return flareTint * streak * uAnamorphicFlare * 0.85;
}

// Organic 35mm Warm Light Leak along film edge
vec3 computeLightLeak(vec2 uv) {
  if (uLightLeak <= 0.005) return vec3(0.0);
  float edgeLeft = exp(-pow((uv.x - 0.04) * 3.8, 2.0)) * (0.55 + 0.45 * sin(uv.y * 4.5 + 0.8));
  float cornerTop = exp(-pow(length(uv - vec2(0.94, 0.92)) * 2.8, 2.0));
  vec3 leak1 = vec3(1.0, 0.34, 0.08) * edgeLeft * 0.75;
  vec3 leak2 = vec3(1.0, 0.58, 0.18) * cornerTop * 0.55;
  return (leak1 + leak2) * uLightLeak;
}

void main() {
  vec2 sampleUv = getSampleUv(vUv);
  vec3 color = sampleWithLensOptics(sampleUv, vUv);

  if (uBypass > 0.5) {
    gl_FragColor = vec4(texture2D(uTexture, sampleUv).rgb, 1.0);
    return;
  }

  // 1. Exposure (EV stops)
  color *= pow(2.0, uExposure);

  // 2. White Balance (Temperature & Tint)
  color = applyWhiteBalance(color, uWarmth, uTint);

  // 3. Film Emulsion Color Matrix
  if (uIsBW < 0.5) {
    color = clamp(uColorMatrix * color, 0.0, 2.0);
  }

  // 4. Soft Highlight Roll-off
  color = applyHighlightRolloff(color, uHighlightRolloff);

  // 5. Contrast S-Curve & Faded Shadow Lift
  color = applySCurve(color, uContrast, uShadowLift);

  // 6. Monochrome or Color Saturation/Vibrance
  if (uIsBW > 0.5) {
    float mono = dot(color, uBWWeights);
    color = vec3(mono);
  } else {
    color = applySaturationVibrance(color, uSaturation, uVibrance);
  }

  // 7. 3-Way Split Toning
  color = applySplitToning(color);

  // 8. Halation, Pro-Mist Bloom & Anamorphic Flare (Screen blend for true optical glow)
  vec3 halGlow;
  vec3 bloomGlow;
  sampleHalationAndBloom(sampleUv, halGlow, bloomGlow);
  vec3 anaFlare = sampleAnamorphicFlare(sampleUv);
  vec3 totalGlow = clamp(halGlow + bloomGlow + anaFlare, 0.0, 0.88);
  color = 1.0 - (1.0 - color) * (1.0 - totalGlow);

  // 9. Vintage 35mm Light Leak
  if (uLightLeak > 0.005) {
    vec3 leak = computeLightLeak(vUv);
    color = 1.0 - (1.0 - color) * (1.0 - clamp(leak, 0.0, 0.75));
  }

  // 10. Organic Luminance-Aware Film Grain
  if (uGrainAmount > 0.005) {
    float luma = luminance(color);
    float grainMask = smoothstep(0.02, 0.22, luma) * (1.0 - smoothstep(0.68, 1.0, luma) * 0.68);
    grainMask = mix(0.45, 1.0, grainMask);
    float n = filmNoise(vUv, uGrainSize, uTime);
    color += vec3(n * uGrainAmount * 0.22 * grainMask);
  }

  // 11. Optical Lens Vignette
  if (uVignette > 0.005) {
    vec2 dist = (vUv - 0.5) * vec2(1.0, uCanvasSize.y / max(uCanvasSize.x, 1.0));
    float vig = smoothstep(0.30, 0.92, length(dist));
    color *= 1.0 - vig * clamp(uVignette, 0.0, 0.85) * 0.85;
  }

  gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
`;

export class FilmWebGLEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl =
      canvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: false, powerPreference: 'high-performance' }) ||
      canvas.getContext('experimental-webgl', { preserveDrawingBuffer: true });

    if (!this.gl) {
      throw new Error('WebGL không được hỗ trợ trên trình duyệt này.');
    }

    this._initGL();
  }

  _initGL() {
    const gl = this.gl;
    const vs = this._compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = this._compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);

    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error('Shader link error: ' + gl.getProgramInfoLog(program));
    }

    this.program = program;
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const aPos = gl.getAttribLocation(program, 'aPosition');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    this.texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    const uniformNames = [
      'uTexture', 'uTexSize', 'uCanvasSize', 'uZoom', 'uMirror', 'uBypass', 'uTime',
      'uExposure', 'uContrast', 'uSaturation', 'uVibrance', 'uWarmth', 'uTint',
      'uShadowLift', 'uHighlightRolloff', 'uShadowTint', 'uMidtoneTint', 'uHighlightTint',
      'uColorMatrix', 'uGrainAmount', 'uGrainSize',
      'uHalation', 'uHalationRadius', 'uHalationColor', 'uBloom', 'uLightLeak', 'uVignette',
      'uLensCA', 'uLensSoftness', 'uAnamorphicFlare',
      'uIsBW', 'uBWWeights'
    ];
    this.u = {};
    for (const name of uniformNames) {
      this.u[name] = gl.getUniformLocation(program, name);
    }
  }

  _compile(type, source) {
    const gl = this.gl;
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error('Shader compile error: ' + gl.getShaderInfoLog(shader));
    }
    return shader;
  }

  render(source, sourceW, sourceH, filmParams, adjustments, options = {}) {
    const gl = this.gl;
    if (!source || sourceW <= 0 || sourceH <= 0) return;

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.program);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.uniform1i(this.u.uTexture, 0);

    gl.uniform2f(this.u.uTexSize, sourceW, sourceH);
    gl.uniform2f(this.u.uCanvasSize, this.canvas.width, this.canvas.height);
    gl.uniform1f(this.u.uZoom, options.zoom ?? 1.0);
    gl.uniform1f(this.u.uMirror, options.mirror ? 1.0 : 0.0);
    gl.uniform1f(this.u.uBypass, options.bypass ? 1.0 : 0.0);
    gl.uniform1f(this.u.uTime, options.time ?? 1.0);

    const p = filmParams;
    const a = adjustments;
    const lens = options.lensOptics || {
      vignette: 0, ca: 0, edgeSoftness: 0, bloomBoost: 0,
      anamorphicFlare: 0, coatingWarmth: 0, coatingTint: 0, microContrast: 0
    };

    gl.uniform1f(this.u.uExposure, (p.exposure || 0) + (a.ev || 0));
    gl.uniform1f(this.u.uContrast, Math.max(0.5, (p.contrast || 1) + (a.contrast || 0) + (lens.microContrast || 0)));
    gl.uniform1f(this.u.uSaturation, Math.max(0, (p.saturation ?? 1) + (a.saturation || 0)));
    gl.uniform1f(this.u.uVibrance, p.vibrance || 0);
    gl.uniform1f(this.u.uWarmth, (p.warmth || 0) + (a.warmth || 0) + (lens.coatingWarmth || 0));
    gl.uniform1f(this.u.uTint, (p.tint || 0) + (a.tint || 0) + (lens.coatingTint || 0));
    gl.uniform1f(this.u.uShadowLift, Math.max(0, (p.shadowLift || 0) + (a.fade || 0)));
    gl.uniform1f(this.u.uHighlightRolloff, p.highlightRolloff || 0);

    gl.uniform3fv(this.u.uShadowTint, p.shadowTint || [0, 0, 0]);
    gl.uniform3fv(this.u.uMidtoneTint, p.midtoneTint || [0, 0, 0]);
    gl.uniform3fv(this.u.uHighlightTint, p.highlightTint || [0, 0, 0]);
    gl.uniformMatrix3fv(this.u.uColorMatrix, false, p.colorMatrix || [1, 0, 0, 0, 1, 0, 0, 0, 1]);

    const grainMult = a.grainScale ?? 1.0;
    gl.uniform1f(this.u.uGrainAmount, Math.max(0, (p.grainAmount || 0) * grainMult));
    gl.uniform1f(this.u.uGrainSize, (p.grainSize || 1.0) * (options.grainResolutionScale || 1.0));

    const halationVal = a.halationOverride !== null && a.halationOverride !== undefined
      ? a.halationOverride
      : (p.halation || 0);
    gl.uniform1f(this.u.uHalation, Math.max(0, halationVal));
    gl.uniform1f(this.u.uHalationRadius, a.halationRadius ?? 1.0);
    const halStyle = HALATION_STYLES[a.halationStyle || 'red'] || HALATION_STYLES.red;
    gl.uniform3fv(this.u.uHalationColor, halStyle.color);

    const baseBloom = a.bloomOverride !== null && a.bloomOverride !== undefined
      ? a.bloomOverride
      : (p.bloom || 0.08);
    gl.uniform1f(this.u.uBloom, Math.max(0, baseBloom + (lens.bloomBoost || 0)));

    gl.uniform1f(this.u.uLightLeak, Math.max(0, a.lightLeak || 0));

    const baseVig = a.vignetteOverride !== null && a.vignetteOverride !== undefined
      ? a.vignetteOverride
      : (p.vignette || 0);
    gl.uniform1f(this.u.uVignette, Math.max(0, baseVig + (lens.vignette || 0) * 0.75));

    gl.uniform1f(this.u.uLensCA, lens.ca || 0);
    gl.uniform1f(this.u.uLensSoftness, lens.edgeSoftness || 0);
    gl.uniform1f(this.u.uAnamorphicFlare, lens.anamorphicFlare || 0);

    gl.uniform1f(this.u.uIsBW, p.bw ? 1.0 : 0.0);
    gl.uniform3fv(this.u.uBWWeights, p.bwWeights || [0.3, 0.59, 0.11]);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
}

export function getExportDimensions(aspectRatioKey, maxLongEdge = 2048) {
  const map = {
    '3:4': [3, 4],
    '2:3': [2, 3],
    '4:5': [4, 5],
    '1:1': [1, 1],
    '16:9': [16, 9]
  };
  const [rw, rh] = map[aspectRatioKey] || [3, 4];
  if (rw >= rh) {
    return { width: maxLongEdge, height: Math.round((maxLongEdge * rh) / rw) };
  }
  return { width: Math.round((maxLongEdge * rw) / rh), height: maxLongEdge };
}

export function formatDateStamp(style = '98') {
  if (style === 'off') return '';
  const now = new Date();
  const yy = style === '98' ? "'98" : "'" + String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yy} ${mm} ${dd}`;
}

export function exportGradedPhoto({
  source,
  sourceW,
  sourceH,
  film,
  lens,
  adjustments,
  aspectRatio = '3:4',
  zoom = 1.0,
  mirror = false,
  dateStamp = 'now',
  frameStyle = 'none',
  frameNumber = 24
}) {
  const { width, height } = getExportDimensions(aspectRatio, 2048);

  const glCanvas = document.createElement('canvas');
  glCanvas.width = width;
  glCanvas.height = height;
  const engine = new FilmWebGLEngine(glCanvas);
  engine.render(source, sourceW, sourceH, film.params, adjustments, {
    zoom,
    mirror,
    bypass: false,
    time: Math.random() * 100,
    grainResolutionScale: Math.max(1.2, width / 900),
    lensOptics: lens ? lens.optics : null
  });

  const outCanvas = document.createElement('canvas');
  const ctx = outCanvas.getContext('2d');
  const lensTag = lens && lens.id !== 'std-35' ? ` · ${lens.name}` : '';

  if (frameStyle === 'white') {
    const pad = Math.round(Math.min(width, height) * 0.055);
    const bottomPad = Math.round(pad * 2.1);
    outCanvas.width = width + pad * 2;
    outCanvas.height = height + pad + bottomPad;

    ctx.fillStyle = '#f8f7f4';
    ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);
    ctx.drawImage(glCanvas, pad, pad);
    drawDateStampOnCanvas(ctx, dateStamp, pad, pad, width, height);

    const fontSize = Math.round(Math.min(width, height) * 0.021);
    ctx.fillStyle = '#3f3f46';
    ctx.font = `600 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(film.edgeCode + lensTag, pad, height + pad + bottomPad * 0.52);

    ctx.fillStyle = '#71717a';
    ctx.textAlign = 'right';
    ctx.fillText(`ISO ${film.iso} · ${aspectRatio}`, outCanvas.width - pad, height + pad + bottomPad * 0.52);
  } else if (frameStyle === 'film35') {
    const rail = Math.round(Math.min(width, height) * 0.095);
    const sidePad = Math.round(rail * 0.35);
    outCanvas.width = width + sidePad * 2;
    outCanvas.height = height + rail * 2;

    ctx.fillStyle = '#0d0d0e';
    ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);

    const holeW = Math.round(rail * 0.42);
    const holeH = Math.round(rail * 0.52);
    const holeGap = Math.round(holeW * 1.9);
    const holeRadius = Math.round(holeW * 0.18);
    ctx.fillStyle = '#1f1f22';
    for (let x = sidePad; x < outCanvas.width - sidePad; x += holeGap) {
      ctx.beginPath();
      ctx.roundRect(x, Math.round(rail * 0.16), holeW, holeH, holeRadius);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(x, outCanvas.height - rail + Math.round(rail * 0.32), holeW, holeH, holeRadius);
      ctx.fill();
    }

    const markFont = Math.round(rail * 0.24);
    ctx.font = `700 ${markFont}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillStyle = '#e58e26';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(`▸ ${film.edgeCode}`, sidePad + 6, Math.round(rail * 0.84));
    ctx.textAlign = 'right';
    ctx.fillText(`${frameNumber}A`, outCanvas.width - sidePad - 6, Math.round(rail * 0.84));

    ctx.textAlign = 'left';
    ctx.fillText(`ISO ${film.iso}${lensTag}`, sidePad + 6, outCanvas.height - Math.round(rail * 0.84));
    ctx.textAlign = 'right';
    ctx.fillText('KODAFUJI 35MM', outCanvas.width - sidePad - 6, outCanvas.height - Math.round(rail * 0.84));

    ctx.drawImage(glCanvas, sidePad, rail);
    drawDateStampOnCanvas(ctx, dateStamp, sidePad, rail, width, height);
  } else {
    outCanvas.width = width;
    outCanvas.height = height;
    ctx.drawImage(glCanvas, 0, 0);
    drawDateStampOnCanvas(ctx, dateStamp, 0, 0, width, height);
  }

  return outCanvas;
}

function drawDateStampOnCanvas(ctx, style, ox, oy, w, h) {
  const text = formatDateStamp(style);
  if (!text) return;

  const fontSize = Math.round(Math.min(w, h) * 0.036);
  const padX = Math.round(w * 0.055);
  const padY = Math.round(h * 0.05);

  ctx.save();
  ctx.font = `700 ${fontSize}px ui-monospace, "Courier New", monospace`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';

  ctx.shadowColor = 'rgba(255, 72, 0, 0.9)';
  ctx.shadowBlur = Math.round(fontSize * 0.42);
  ctx.fillStyle = '#ff7b3b';
  ctx.fillText(text, ox + w - padX, oy + h - padY);

  ctx.shadowBlur = Math.round(fontSize * 0.12);
  ctx.fillStyle = '#ffb07c';
  ctx.fillText(text, ox + w - padX, oy + h - padY);
  ctx.restore();
}
