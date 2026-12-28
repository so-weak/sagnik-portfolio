// GLSL for the ink look.

export const PAPER = /* glsl */`
uniform sampler2D uPaperTex;
uniform vec3 uPaper, uEdge;
uniform vec2 uRes;
uniform float uDpr;
vec3 paperAt(vec2 frag) {
  vec2 uv = frag / uRes;
  vec2 css = frag / uDpr;
  vec4 fine = texture2D(uPaperTex, css / 512.0);
  vec2 big = uv * vec2(uRes.x / uRes.y, 1.0);
  vec4 low = texture2D(uPaperTex, big * 0.83 + vec2(0.13, 0.41));
  vec4 blot = texture2D(uPaperTex, big * 0.57 + vec2(0.71, 0.09));
  float d = length((uv - 0.5) * vec2(1.62, 1.5)) + (low.b - 0.5) * 0.55;
  float vig = smoothstep(0.42, 1.12, d);
  vec3 col = mix(uPaper, uEdge, vig);
  col = mix(col, uEdge * 0.86, blot.a * 0.22);
  col *= 1.0 + (low.b - 0.5) * 0.10;
  col *= 1.0 + (fine.r - 0.5) * 0.085 + (fine.g - 0.5) * 0.11;
  return col;
}
`;

const NOISE = /* glsl */`
float hash11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash11(i), hash11(i + 1.0), f); }
float noise3(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash31(i), hash31(i + vec3(1,0,0)), f.x), mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x), mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y), f.z);
}
`;

// Hatching anchored to the surface with constant on-screen density.
// c: coordinate across the strokes, a: coordinate along them (object units).
// Two nested octaves are cross-faded from the screen derivative, so the spacing
// stays near \`px\` pixels at any distance without popping or moire.
const HATCH = /* glsl */`
float strokeSet(float c, float a, float s, float ppu, float width, float seed) {
  float idx = floor(c / s + 0.5);
  float pos = idx * s;
  float h = hash11(pos * 17.31 + seed);
  // hand wobble and uneven pressure along the quill stroke
  float wob = (noise1(a * ppu / (38.0 * uDpr) + h * 40.0) - 0.5) * 1.6 * uDpr;
  float dist = abs((c - pos) * ppu + wob);
  float press = noise1(a * ppu / (21.0 * uDpr) + h * 91.0);
  float w = width * (0.6 + 0.8 * press) * uDpr;
  float line = clamp(w * 0.5 + 0.5 - dist, 0.0, 1.0);
  float lift = smoothstep(0.08, 0.26, noise1(a * ppu / (64.0 * uDpr) + h * 57.0));
  return line * lift * (0.72 + 0.28 * h);
}
// level1: sparse set. level2: fills the gaps between them.
float hatch(float c, float a, float px, float level1, float level2, float width, float seed) {
  float upp = length(vec2(dFdx(c), dFdy(c)));
  upp = max(upp, 1e-6);
  float lv = log2(upp * px * uDpr);
  float base = floor(lv), f = smoothstep(0.0, 1.0, fract(lv));
  float s = exp2(base);
  float ppu = 1.0 / upp;
  // octave A (spacing s) fades into octave B (spacing 2s): shared lines persist
  float id = floor(c / s + 0.5);
  float fine = strokeSet(c, a, s, ppu, width, seed);
  float m4 = mod(id, 4.0);
  bool even = mod(id, 2.0) < 0.5;
  float wA = even ? level1 : level2;
  float wB = m4 < 0.5 ? level1 : (abs(m4 - 2.0) < 0.5 ? level2 : 0.0);
  return fine * mix(wA, wB, f);
}
`;

export const SURFACE_VERT = /* glsl */`
attribute vec3 aFace;
attribute float aTone;
varying vec3 vN, vObj, vView;
varying float vTone;
varying vec4 vHatch;
void main() {
  // stroke frame in the plane of the face, quantised so curved forms stay calm
  vec3 n = aFace;
  float up = step(0.82, abs(n.y));
  float az = floor(atan(n.x, n.z) / 0.7853982 + 0.5) * 0.7853982;
  vec3 t = mix(vec3(cos(az), 0.0, -sin(az)), vec3(1.0, 0.0, 0.0), up);
  vec3 nq = normalize(mix(vec3(sin(az), floor(n.y * 2.0 + 0.5) * 0.5, cos(az)), vec3(0.0, sign(n.y), 0.0), up));
  vec3 b = normalize(cross(nq, t));
  b = mix(b, vec3(0.0, 0.0, -1.0), up);
  // "\\": strokes run along (t - b), spaced along (t + b)
  vec3 dir = normalize(t - b * 1.12);
  vec3 acr = normalize(t * 1.12 + b);
  vec3 dir2 = normalize(t * 0.45 - b);
  vec3 acr2 = normalize(t + b * 0.45);
  vHatch = vec4(dot(position, acr), dot(position, dir), dot(position, acr2), dot(position, dir2));
  vN = mat3(modelMatrix) * normal;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vObj = position;
  vec4 mv = viewMatrix * wp;
  vView = mv.xyz;
  vTone = aTone;
  gl_Position = projectionMatrix * mv;
}
`;

export const SURFACE_FRAG = /* glsl */`
${PAPER}
${NOISE}
${HATCH}
uniform vec3 uInk, uAccent, uShade, uTones[9];
uniform float uHeight, uFill, uTint, uGhost, uFogNear, uFogFar;
varying vec3 vN, vObj, vView;
varying float vTone;
varying vec4 vHatch;
void main() {
  if (uFill < 0.999) {
    // the wash spreads over the drawing like wet colour
    float nz = noise3(vObj * 0.55) * 0.75 + noise3(vObj * 2.3) * 0.25;
    if (nz * 0.92 + 0.04 > uFill) discard;
  }
  int tone = int(vTone + 0.5);
  vec3 paper = paperAt(gl_FragCoord.xy);
  vec3 grain = paper / max(uPaper, vec3(0.02));
  grain = clamp(grain, 0.0, 1.35);
  float mot = noise3(vObj * 0.8) * 0.65 + noise3(vObj * 3.1) * 0.35;

  vec3 col = paper;
  if (tone > 0) {
    float a = 0.86;
    if (tone >= 3) a = 0.50 + 0.46 * smoothstep(0.2, 0.75, mot);
    if (tone == 2) a = 0.80 + 0.2 * mot;
    if (tone == 7) a = 0.55 + 0.3 * mot;
    col = mix(paper, uTones[tone] * grain, a);
  }
  if (uTint > 0.001) col = mix(col, uAccent * grain, uTint * (0.62 + 0.3 * mot));

  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  float lit = dot(N, normalize(vec3(-0.55, 0.72, 0.43)));
  if (tone == 2) lit -= 0.4;
  float l1 = smoothstep(0.60, 0.20, lit);
  float l2 = smoothstep(0.22, -0.12, lit);
  float l3 = smoothstep(-0.20, -0.52, lit);
  if (tone == 7) { l1 *= 0.45; l2 = 0.0; l3 = 0.0; }

  float h = hatch(vHatch.x, vHatch.y, 3.7, l1, l2, 0.92, 3.0);
  float h3 = l3 > 0.001 ? hatch(vHatch.z, vHatch.w, 4.4, l3, l3 * 0.4, 0.82, 11.0) : 0.0;
  float k = max(h, h3);
  if (tone == 7) {
    // a few glints across the pane
    float g = hatch(vHatch.x, vHatch.y, 9.0, 1.0, 0.0, 0.8, 23.0);
    k = max(k, g * smoothstep(0.55, 0.8, noise3(vObj * 0.6 + 7.0)) * 0.6);
  }
  float strength = uHeight > 0.0 ? 0.72 : (tone == 2 ? 0.85 : 0.70);
  col = mix(col, uShade, k * strength);
  // dark grounds: white heightening on the faces that catch the light
  if (uHeight > 0.0) {
    float hl = smoothstep(0.30, 0.72, lit);
    if (hl > 0.001) col = mix(col, uInk, hatch(vHatch.x, vHatch.y, 6.5, hl, 0.0, 0.8, 31.0) * uHeight);
  }
  float fog = smoothstep(uFogNear, uFogFar, length(vView));
  col = mix(col, paper, max(fog, uGhost * 0.9));
  gl_FragColor = vec4(col, 1.0);
}
`;

// watercolour that overshoots the lines: a copy of the coloured faces, nudged
export const WASH_VERT = /* glsl */`
attribute float aTone;
uniform vec2 uRes;
uniform float uDpr;
varying vec3 vObj, vView;
varying float vTone;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float h = fract(sin(dot(floor(position * 0.7), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  gl_Position.xy += vec2(3.2 + h * 2.0, -2.4 - h * 2.0) * uDpr * 2.0 / uRes * gl_Position.w;
  if (aTone < 2.5 || aTone > 6.5 && aTone < 7.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vObj = position; vView = mv.xyz; vTone = aTone;
}
`;

export const WASH_FRAG = /* glsl */`
${PAPER}
${NOISE}
uniform vec3 uAccent, uTones[9];
uniform float uFill, uTint, uGhost, uFogNear, uFogFar;
varying vec3 vObj, vView;
varying float vTone;
void main() {
  float nz = noise3(vObj * 1.7);
  if (nz < 0.28 || noise3(vObj * 0.55) * 0.92 + 0.04 > uFill) discard;
  vec3 paper = paperAt(gl_FragCoord.xy);
  vec3 c = uTones[int(vTone + 0.5)];
  c = mix(c, uAccent, uTint);
  float a = 0.20 + 0.30 * smoothstep(0.3, 0.8, nz);
  a *= (1.0 - uGhost) * (1.0 - smoothstep(uFogNear, uFogFar, length(vView)));
  gl_FragColor = vec4(mix(paper, c * clamp(paper / max(uPaper, vec3(0.02)), 0.0, 1.35), a), 1.0);
}
`;

// planar shadow on the ground, drawn as hatching
export const SHADOW_VERT = /* glsl */`
uniform float uGround;
varying vec3 vP, vView;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  float h = max(w.y - uGround, 0.0);
  vec3 L = vec3(-0.42, 1.0, 0.30);
  w.xyz -= L * h;
  w.y = uGround + 0.012;
  vP = w.xyz;
  vec4 mv = viewMatrix * w;
  vView = mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

export const SHADOW_FRAG = /* glsl */`
${PAPER}
${NOISE}
${HATCH}
uniform vec3 uShade;
uniform float uFill, uGhost, uFogNear, uFogFar;
varying vec3 vP, vView;
void main() {
  float c = dot(vP.xz, vec2(0.7071, -0.7071));
  float a = dot(vP.xz, vec2(0.7071, 0.7071));
  float k = hatch(c, a, 4.2, 1.0, 0.55, 0.95, 5.0);
  if (noise3(vP * 0.6) * 0.92 + 0.04 > uFill) discard;
  float fade = (1.0 - uGhost) * (1.0 - smoothstep(uFogNear, uFogFar, length(vView)));
  float al = k * fade;
  if (al < 0.04) discard;
  vec3 paper = paperAt(gl_FragCoord.xy);
  gl_FragColor = vec4(mix(paper, uShade, 0.52), al);
}
`;

export const EDGE_VERT = /* glsl */`
attribute vec3 aA, aB, aN1, aN2;
attribute vec4 aInfo; // draw key, seed, overshoot, type (1 = silhouette only)
uniform vec2 uRes;
uniform float uDpr, uDraw, uWidth, uBoil, uLineScale, uFogNear, uFogFar, uGhost, uNear;
varying float vDist, vHalf, vAlong, vSeed, vFade;
${NOISE}
void cull() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vDist = 0.0; vHalf = 0.0; vAlong = 0.0; vSeed = 0.0; vFade = 0.0; }
void main() {
  float t = position.x, side = position.y;
  float key = aInfo.x, seed = aInfo.y;
  float reveal = clamp((uDraw * 1.3 - key) / 0.3, 0.0, 1.0);
  if (reveal <= 0.0) { cull(); return; }
  vec4 a = modelViewMatrix * vec4(aA, 1.0);
  vec4 b = modelViewMatrix * vec4(aB, 1.0);
  if (aInfo.w > 0.5) {
    float s1 = dot(normalMatrix * aN1, -a.xyz);
    float s2 = dot(normalMatrix * aN2, -a.xyz);
    if (s1 * s2 > 0.0) { cull(); return; }
  }
  float nz = -uNear * 1.05;
  if (a.z > nz && b.z > nz) { cull(); return; }
  if (a.z > nz) a = mix(a, b, (nz - a.z) / (b.z - a.z));
  if (b.z > nz) b = mix(b, a, (nz - b.z) / (a.z - b.z));
  // pull the ink slightly toward the eye so it sits on top of its own faces
  a.xyz *= 0.9965; b.xyz *= 0.9965;
  vec4 ca = projectionMatrix * a, cb = projectionMatrix * b;
  vec2 half_ = uRes * 0.5 / uDpr;
  vec2 sa = ca.xy / ca.w * half_, sb = cb.xy / cb.w * half_;
  vec2 d = sb - sa;
  float len = length(d);
  if (len < 0.35) { cull(); return; }
  vec2 dir = d / len, nrm = vec2(-dir.y, dir.x);
  float dist = length(mix(a.xyz, b.xyz, 0.5));
  float near_ = clamp(30.0 / dist, 0.62, 1.35);
  float over = aInfo.z * min((2.5 + 6.5 * fract(seed * 7.31)) * near_, len * 0.16);
  float over2 = aInfo.z * min((2.5 + 6.5 * fract(seed * 3.77)) * near_, len * 0.16);
  float tt = t * reveal;
  float s = mix(-over, len + over2, tt);
  float boil = uBoil * 17.0;
  float wob = (noise1(s / 34.0 + seed * 97.0) - 0.5) * 1.35 + (noise1(s / 11.0 + seed * 41.0 + boil) - 0.5) * 0.6;
  float bow = sin(3.14159 * tt) * (fract(seed * 13.7) - 0.5) * min(len * 0.012, 1.8);
  float u = abs(tt * 2.0 - 1.0);
  float w = uWidth * uLineScale * near_ * (0.72 + 0.6 * fract(seed * 5.13));
  w *= 1.0 - 0.5 * smoothstep(0.72, 1.0, u);
  w *= 0.8 + 0.45 * noise1(s / 23.0 + seed * 11.0);
  float hw = w * 0.5 + 1.0;
  vec2 p = sa + dir * s + nrm * (wob + bow + side * hw);
  float tc = clamp(s / len, 0.0, 1.0);
  // perspective-correct depth along the segment
  float zw = mix(ca.z / ca.w, cb.z / cb.w, tc);
  gl_Position = vec4(p / half_, zw, 1.0);
  vDist = side * hw; vHalf = w * 0.5; vAlong = s; vSeed = seed;
  vFade = (1.0 - smoothstep(uFogNear, uFogFar, dist)) * (1.0 - uGhost * 0.86);
}
`;

export const EDGE_FRAG = /* glsl */`
uniform vec3 uInk, uAccent;
uniform float uTint, uDpr;
varying float vDist, vHalf, vAlong, vSeed, vFade;
${NOISE}
void main() {
  float a = clamp((vHalf - abs(vDist)) * uDpr + 0.5, 0.0, 1.0);
  a *= 0.74 + 0.26 * noise1(vAlong / 9.0 + vSeed * 53.0);
  a *= vFade;
  if (a < 0.01) discard;
  gl_FragColor = vec4(mix(uInk, uAccent, uTint), a);
}
`;

export const BG_VERT = /* glsl */`
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
export const BG_FRAG = /* glsl */`
${PAPER}
void main() { gl_FragColor = vec4(paperAt(gl_FragCoord.xy), 1.0); }
`;
