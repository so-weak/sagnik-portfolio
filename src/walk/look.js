// look.js (OPENING): sky, sun with shadows, height fog inside every built-in material, sun shafts,
// bloom, ACES tone mapping and grade. Chapters only return a state: a preset, or look.mix(a, b, t).
//
//   const look = createLook({ renderer, scene, camera, quality })
//   look.presets.teal            look.mix('evening', 'teal', t)   (pooled: use it, do not keep it)
//   look.apply(state, heading)   heading (rad, optional) turns the sun with a rotated chapter
//   look.render(dt, target)      (target: a render target gets the finished, sRGB-encoded frame)
//   look.resize(cssW, cssH, dpr)     look.sun (DirectionalLight)
//
// A state is plain data: every field below is a number or an array of numbers, so copy and edit:
//   { ...look.presets.rose, fogDensity: 0.02 }
// sunAz/sunEl in degrees (az 0 = from straight ahead along -z, +90 = from the right),
// colours as [r, g, b] 0..1 (sRGB). Surfaces need nothing special: use normal THREE materials.
// ShaderMaterial that wants the fog: fog: true and merge THREE.UniformsLib.fog into uniforms.
// kit.lines and other unlit materials get the fog too.
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { clock } from './materials.js';

const ASSETS = () => globalThis.__ASSET_BASE || 'assets/3d/';

// ---------------------------------------------------------------- height fog for all materials
// A Float32Array is kept by reference when three clones uniforms, so one write reaches all of them.
const FOG = new Float32Array(16);
const fogUniform = { value: FOG };
THREE.UniformsLib.fog.walkFog = fogUniform;
for (const lib of Object.values(THREE.ShaderLib)) if (lib.uniforms.fogColor) lib.uniforms.walkFog = fogUniform;
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogRay; varying float vFogDepth;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogDepth = -mvPosition.z; vFogRay = (vec4(mvPosition.xyz,0.) * viewMatrix).xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor; uniform float fogDensity; uniform vec4 walkFog[4];
  varying vec3 vFogRay; varying float vFogDepth;
  float wfH(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
  float wfN(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(wfH(i),wfH(i+vec2(1,0)),f.x), mix(wfH(i+vec2(0,1)),wfH(i+1.),f.x), f.y); }
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  {
    float d=length(vFogRay); vec3 rd=vFogRay/max(d,1e-4);
    // walkFog[0]: mist, floor height, falloff, time
    float H=max(walkFog[0].z,.1);
    float k=clamp(rd.y*d/H,-6.,30.);
    float od=fogDensity*max(d-2.,0.);
    float m=walkFog[0].x*exp(-clamp(cameraPosition.y-walkFog[0].y,-2.,60.)/H)*d*(abs(k)<.01?1.:(1.-exp(-k))/k);
    if(m>0.){
      vec3 q=cameraPosition+vFogRay*.7;
      float t=walkFog[0].w;
      float n=wfN(q.xz*.11+vec2(t*.05,t*.022))*.65+wfN(q.xz*.31-vec2(t*.07,0.)+q.y*.2)*.35;
      od+=m*(.25+1.5*smoothstep(.25,.75,n));
    }
    float f=1.-exp(-od);
    float s=max(dot(rd,walkFog[1].xyz),0.);
    vec3 fc=fogColor+walkFog[2].rgb*(pow(s,7.)*walkFog[1].w);
    // towards the sky the haze thins into the sky's own horizon
    if(walkFog[3].x>0.){
      vec3 p=cameraPosition+vFogRay;
      vec2 q=p.xz*.028+p.y*.011-walkFog[3].yz*walkFog[0].w*.045;
      float c=wfN(q)*.65+wfN(q*2.7)*.35;
      gl_FragColor.rgb*=1.-walkFog[3].x*smoothstep(.46,.7,c);
    }
    gl_FragColor.rgb=mix(gl_FragColor.rgb, fc, min(f,walkFog[2].w));
  }
#endif`;

// ---------------------------------------------------------------- presets
const base = {
  zenith: [0.36, 0.45, 0.56], horizon: [0.86, 0.78, 0.68], cloud: [1.0, 0.92, 0.82], cloudShade: [0.55, 0.5, 0.52], cloudAmt: 1, stars: 0,
  sunAz: -60, sunEl: 30, sunColor: [1.0, 0.78, 0.52], sunInt: 3.6,
  hemiSky: [0.72, 0.78, 0.9], hemiGround: [0.5, 0.38, 0.28], hemiInt: 0.9, envInt: 0.35,
  fogColor: [0.83, 0.72, 0.6], fogDensity: 0.008, mist: 0.02, mistH: 2.2, floorY: 0, glow: 0.35, shaft: 1,
  exposure: 1, bloom: 0.11, bloomTh: 1.05,
  sky: 'golden', sky2: null, skyMix: 0, photo: 1, skyTint: [1, 1, 1], skyLow: [1, 1, 1], skyRamp: 0, shadowTint: [0.0, 0.004, 0.012], mono: [1.12, 0.98, 0.8], monoAmt: 0.04, contrast: 0.28, grain: 0.035, vignette: 0.42,
};
const P = (o) => ({ ...base, ...o });
export const PRESETS = {
  // m06 sepia clouds, m18 heavy warm cumulus
  evening: P({ zenith: [0.38, 0.46, 0.62], horizon: [0.96, 0.78, 0.56], cloud: [1.0, 0.88, 0.7], cloudShade: [0.46, 0.39, 0.4], sunAz: -55, sunEl: 27, fogColor: [0.77, 0.70, 0.63], sky: 'golden', skyTint: [1.04, 0.98, 0.93], sunColor: [1.0, 0.76, 0.48], sunInt: 4.4, hemiSky: [0.6, 0.72, 1.0], hemiGround: [0.46, 0.35, 0.26], hemiInt: 0.8, envInt: 0.3, fogDensity: 0.0028, mist: 0.006, contrast: 0.38, monoAmt: 0.0, exposure: 1.08 }),
  // m17 teal watercolour mist with birds
  teal: P({ zenith: [0.3, 0.45, 0.55], horizon: [0.83, 0.85, 0.82], cloud: [0.95, 0.95, 0.91], cloudShade: [0.42, 0.53, 0.57], sunAz: -50, sunEl: 34, hemiSky: [0.72, 0.86, 0.9], hemiGround: [0.36, 0.38, 0.36], envInt: 0.5, fogColor: [0.68, 0.75, 0.76], mistH: 2.2, glow: 0.2, shaft: 0.5, shadowTint: [0.008, 0.03, 0.038], mono: [0.93, 1.02, 1.03], sky: 'overcast', skyTint: [0.9, 1.0, 1.02], sunColor: [1.0, 0.9, 0.74], sunInt: 3.0, hemiInt: 1.0, fogDensity: 0.0038, mist: 0.008, contrast: 0.32, monoAmt: 0.08 }),
  // m12 pale teal gradient sky
  pale: P({ zenith: [0.52, 0.7, 0.72], horizon: [0.9, 0.9, 0.84], cloud: [0.97, 0.96, 0.92], cloudShade: [0.66, 0.75, 0.76], cloudAmt: 0.45, sunEl: 36, sunColor: [1.0, 0.94, 0.84], sunInt: 3.0, hemiSky: [0.75, 0.86, 0.9], hemiGround: [0.45, 0.42, 0.38], hemiInt: 1.15, fogColor: [0.80, 0.85, 0.82], shadowTint: [0.01, 0.022, 0.028], mono: [0.96, 1.02, 1.0], sky: 'overcast', skyTint: [0.97, 1.02, 1.0], fogDensity: 0.0035, mist: 0.006, contrast: 0.3, monoAmt: 0.05 }),
  // m04 rose sky
  rose: P({ zenith: [0.5, 0.44, 0.6], horizon: [0.95, 0.7, 0.66], cloud: [1.0, 0.76, 0.72], cloudShade: [0.54, 0.42, 0.55], sunAz: -65, sunEl: 16, sunColor: [1.0, 0.66, 0.52], sunInt: 3.2, hemiSky: [0.74, 0.66, 0.86], hemiGround: [0.45, 0.3, 0.26], fogColor: [0.80, 0.59, 0.58], shadowTint: [0.022, 0.006, 0.03], sky: 'dusk', skyTint: [1.12, 0.94, 0.95], fogDensity: 0.0048, mist: 0.01, contrast: 0.32, monoAmt: 0.05, mono: [1.08, 0.95, 0.98] }),
  // m06 night view, warm lamps in the planting
  night: P({ zenith: [0.035, 0.05, 0.1], horizon: [0.2, 0.17, 0.2], cloud: [0.24, 0.2, 0.23], cloudShade: [0.07, 0.08, 0.13], stars: 0.5, sunAz: 40, sunEl: 42, sunColor: [0.55, 0.64, 0.9], sunInt: 0.7, hemiSky: [0.3, 0.38, 0.62], hemiGround: [0.22, 0.15, 0.1], hemiInt: 0.7, envInt: 0.18, fogColor: [0.12, 0.12, 0.17], fogDensity: 0.013, mist: 0.028, glow: 0.1, shaft: 0.4, exposure: 1.15, bloom: 0.34, bloomTh: 0.8, shadowTint: [0.006, 0.008, 0.028], mono: [1.0, 0.96, 1.04], contrast: 0.2, sky: 'night', photo: 0.9, skyTint: [0.75, 0.8, 0.95] }),
  // m29 to m31 fine white and ochre linework on charcoal
  charcoal: P({ zenith: [0.075, 0.08, 0.088], horizon: [0.15, 0.15, 0.155], cloud: [0.2, 0.19, 0.19], cloudShade: [0.1, 0.1, 0.11], cloudAmt: 0.5, sunAz: -30, sunEl: 50, sunColor: [0.95, 0.88, 0.76], sunInt: 1.2, hemiSky: [0.55, 0.57, 0.62], hemiGround: [0.2, 0.18, 0.16], hemiInt: 0.8, envInt: 0.2, fogColor: [0.125, 0.128, 0.138], fogDensity: 0.018, mist: 0.012, glow: 0.05, shaft: 0.25, bloom: 0.24, bloomTh: 0.75, shadowTint: [0.004, 0.005, 0.008], mono: [1.02, 1.0, 0.96], monoAmt: 0.1, contrast: 0.15, grain: 0.045, sky: 'night', photo: 0.0 }),
  lines: P({ zenith: [0.09, 0.098, 0.11], horizon: [0.17, 0.175, 0.19], cloud: [0.2, 0.2, 0.21], cloudShade: [0.11, 0.115, 0.125], cloudAmt: 0.2, sunAz: 0, sunEl: 60, sunColor: [0.9, 0.93, 1.0], sunInt: 0.8, hemiSky: [0.6, 0.66, 0.76], hemiGround: [0.22, 0.22, 0.24], hemiInt: 0.75, envInt: 0.15, fogColor: [0.145, 0.15, 0.165], fogDensity: 0.02, mist: 0.008, glow: 0, shaft: 0, bloom: 0.3, bloomTh: 0.7, shadowTint: [0.003, 0.006, 0.012], monoAmt: 0.06, contrast: 0.15, sky: 'night', photo: 0.0 }),
  // b04 grey daylight with orange slab edges
  daylight: P({ zenith: [0.56, 0.62, 0.68], horizon: [0.86, 0.87, 0.86], cloud: [0.96, 0.96, 0.95], cloudShade: [0.6, 0.64, 0.68], sunAz: 55, sunEl: 42, sunColor: [1.0, 0.95, 0.87], hemiSky: [0.84, 0.88, 0.94], hemiGround: [0.52, 0.5, 0.46], envInt: 0.5, fogColor: [0.80, 0.82, 0.82], shaft: 0.55, shadowTint: [0.01, 0.016, 0.024], mono: [1.0, 1.0, 1.0], monoAmt: 0.12, vignette: 0.3, sky: 'overcast', skyTint: [1.0, 1.0, 1.03], sunInt: 3.2, hemiInt: 1.05, fogDensity: 0.0028, mist: 0.004, contrast: 0.3 }),
  // m27 sun through the brass jali
  gallery: P({ zenith: [0.3, 0.24, 0.2], horizon: [0.8, 0.62, 0.42], cloud: [1.0, 0.82, 0.55], cloudShade: [0.45, 0.33, 0.26], sunAz: 70, sunEl: 24, sunColor: [1.0, 0.72, 0.4], sunInt: 4.2, hemiSky: [0.82, 0.74, 0.68], hemiGround: [0.42, 0.3, 0.2], hemiInt: 0.85, envInt: 0.3, fogColor: [0.52, 0.40, 0.29], mist: 0.008, shaft: 1.7, bloom: 0.18, shadowTint: [0.022, 0.01, 0], mono: [1.12, 0.97, 0.76], sky: 'golden', skyTint: [1.08, 0.9, 0.74], fogDensity: 0.004 }),
  // b07 long exposure under an overcast Cardiff sky
  overcast: P({ zenith: [0.42, 0.47, 0.54], horizon: [0.7, 0.73, 0.76], cloud: [0.84, 0.85, 0.87], cloudShade: [0.39, 0.43, 0.5], sunAz: -20, sunEl: 55, sunColor: [0.85, 0.89, 0.95], sunInt: 1.2, hemiSky: [0.76, 0.82, 0.92], hemiGround: [0.32, 0.32, 0.32], hemiInt: 1.5, envInt: 0.6, fogColor: [0.60, 0.65, 0.70], mistH: 2.5, glow: 0, shaft: 0.2, shadowTint: [0.006, 0.018, 0.032], mono: [0.95, 0.99, 1.05], sky: 'overcast', skyTint: [0.86, 0.9, 0.98], fogDensity: 0.0048, mist: 0.01, contrast: 0.3, monoAmt: 0.08 }),
  dense: P({ zenith: [0.46, 0.48, 0.52], horizon: [0.62, 0.62, 0.63], cloud: [0.72, 0.71, 0.71], cloudShade: [0.45, 0.45, 0.49], sunAz: -15, sunEl: 25, sunColor: [1.0, 0.82, 0.68], sunInt: 1.2, hemiSky: [0.74, 0.76, 0.84], hemiGround: [0.34, 0.29, 0.27], hemiInt: 1.3, envInt: 0.4, fogColor: [0.54, 0.53, 0.55], mistH: 5, glow: 0.25, shaft: 0.4, shadowTint: [0.012, 0.008, 0.018], mono: [1.02, 0.98, 1.0], monoAmt: 0.3, contrast: 0.15, sky: 'overcast', photo: 0.8, skyTint: [0.72, 0.72, 0.76], fogDensity: 0.02, mist: 0.025 }),
  // deep red dusk
  ember: P({ zenith: [0.1, 0.045, 0.08], horizon: [0.62, 0.17, 0.1], cloud: [0.8, 0.28, 0.14], cloudShade: [0.2, 0.06, 0.09], sunAz: -5, sunEl: 8, sunColor: [1.0, 0.36, 0.18], sunInt: 2.8, hemiSky: [0.52, 0.28, 0.36], hemiGround: [0.3, 0.12, 0.08], hemiInt: 0.85, envInt: 0.22, fogColor: [0.32, 0.10, 0.09], glow: 0.6, shaft: 1.2, bloom: 0.25, bloomTh: 0.85, shadowTint: [0.028, 0.002, 0.006], mono: [1.15, 0.9, 0.82], contrast: 0.3, sky: 'ember', skyTint: [0.66, 0.6, 0.68], skyLow: [0.92, 0.52, 0.46], skyRamp: 1, fogDensity: 0.005, mist: 0.01 }),
};

const copyState = (from, out) => {
  for (const k in from) {
    const v = from[k];
    if (Array.isArray(v)) { const o = out[k] || (out[k] = v.slice()); for (let i = 0; i < v.length; i++) o[i] = v[i]; }
    else out[k] = v;
  }
  return out;
};

const VERT = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
const target = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
const col = (c, a) => c.setRGB(a[0], a[1], a[2], THREE.SRGBColorSpace);

export function createLook({ renderer, scene, camera, quality = 'high' }) {
  const high = quality !== 'low';
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;

  const state = copyState(PRESETS.evening, {});
  const pool = Array.from({ length: 8 }, () => copyState(PRESETS.evening, {}));
  let poolAt = 0, time = 0, heading = 0;
  const tmpC = new THREE.Color(), tmpL = new THREE.Color();
  const sunDir = new THREE.Vector3(0, 1, 0);
  // overwritten by the shared wind of life.js when it is there
  const wind = new THREE.Vector3(1, 0, -0.35).normalize();

  // ---- lights
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  const SIZE = high ? 2048 : 1024, R = 28;
  sun.shadow.mapSize.set(SIZE, SIZE);
  Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 160 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035; sun.shadow.radius = 4;
  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  scene.add(sun, sun.target, hemi);
  scene.fog = new THREE.FogExp2(0xffffff, 0.01);

  // ---- sky dome: a photographed CC0 sky (upper half) over a gradient, drifting on its own air
  const skies = {};
  const blank = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); blank.needsUpdate = true;
  const pm = new THREE.PMREMGenerator(renderer);
  // loaded only when a state first asks for it
  function loadSky(name) {
    if (skies[name]) return skies[name];
    const k = skies[name] = { tex: null, env: null, horizon: new THREE.Color(0.5, 0.5, 0.5), off: 0 };
    k.ready = Promise.all([
      new THREE.TextureLoader().loadAsync(ASSETS() + 'shared/sky/' + name + '.webp').then((t) => {
        t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
        t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
        const c = Object.assign(document.createElement('canvas'), { width: 128, height: 32 });
        const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(t.image, 0, 0, 128, 32);
        const d = g.getImageData(0, 0, 128, 32).data, h = [0, 0, 0];
        for (let i = 29 * 128; i < 31 * 128; i++) for (let j = 0; j < 3; j++) h[j] += d[i * 4 + j] / 256;
        k.horizon.setRGB(h[0] / 255, h[1] / 255, h[2] / 255, THREE.SRGBColorSpace);
        let best = 0, bx = 0;
        for (let i = 0; i < d.length; i += 4) { const l = d[i] * 1.2 + d[i + 1] + d[i + 2] * 0.5; if (l > best) { best = l; bx = (i / 4) % 128; } }
        k.off = (bx + 0.5) / 128;
        k.tex = t;
      }),
      new HDRLoader().loadAsync(ASSETS() + 'shared/sky/' + name + '.hdr').then((t) => {
        t.mapping = THREE.EquirectangularReflectionMapping;
        t.needsUpdate = true;
        k.env = pm.fromEquirectangular(t).texture;
        t.dispose();
      }),
    ]).catch((e) => console.warn('look: sky', name, e));
    return k;
  }
  // where the sun of each photograph should stand (degrees, as sunAz)
  const HOME = { golden: -105, overcast: -50, dusk: -65, night: 40, ember: -5 };

  const skyU = {
    uA: { value: blank }, uB: { value: blank }, uMix: { value: 0 }, uOffA: { value: 0 }, uOffB: { value: 0 }, uPhoto: { value: 0 },
    uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uTint: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uRamp: { value: 0 },
    uSunC: { value: new THREE.Color() }, uFogC: { value: new THREE.Color() },
    uSun: { value: sunDir }, uStars: { value: 0 }, uGlow: { value: 0.3 }, uHaze: { value: 0.01 }, uTime: { value: 0 },
  };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); gl_Position=p.xyww; }',
    fragmentShader: `
      uniform sampler2D uA,uB; uniform float uMix,uOffA,uOffB,uPhoto,uStars,uGlow,uHaze,uTime; uniform vec3 uZen,uHor,uTint,uLow,uSunC,uFogC,uSun; uniform float uRamp; varying vec3 d;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+1.),f.x), f.y); }
      // two-phase flow: clouds creep and reshape without ever smearing
      vec3 photo(sampler2D t, vec2 uv, vec2 flow){
        float a=fract(uTime*.021), b=fract(a+.5);
        return mix(textureGrad(t,uv+flow*(a-.5),vec2(0.),vec2(0.)).rgb, textureGrad(t,uv+flow*(b-.5),vec2(0.),vec2(0.)).rgb, abs(a*2.-1.));
      }
      void main(){
        vec3 r=normalize(d); float y=max(r.y,0.);
        vec3 c=mix(uHor,uZen,pow(y,.55));
        if(uPhoto>0.){
          float u=atan(r.z,r.x)/6.2831853+.5+uTime*.00022;
          float v=clamp(asin(y)/1.5707963, .006, .995);
          vec2 dome=r.xz/(r.y+.3);
          vec2 flow=(vec2(n(dome*2.3), n(dome*2.3+7.3))-.5)*vec2(.006,.009)*smoothstep(.02,.15,y);
          vec3 p=photo(uA, vec2(u+uOffA,v), flow);
          if(uMix>0.) p=mix(p, photo(uB, vec2(u+uOffB,v), flow), uMix);
          // a graded sky: one colour low down, another overhead, the photographed cloud kept
          vec3 tint=mix(uTint, mix(uLow,uTint,smoothstep(0.,.34,y)), uRamp);
          c=mix(c, pow(p,vec3(1.+.55*uRamp))*tint, uPhoto);
        }
        if(uStars>0.){ vec2 g=floor(r.xz/(r.y+.4)*260.); c+=vec3(step(.9975,h(g))*h(g+3.)*uStars*smoothstep(.1,.4,y)); }
        float s=max(dot(r,uSun),0.);
        c+=uSunC*(pow(s,10.)*uGlow*.3+pow(s,900.)*uGlow*3.);
        c=mix(c,uFogC+uSunC*pow(s,7.)*uGlow*.25,exp(-y/(.008+uHaze*2.5)));
        gl_FragColor=vec4(c,1.);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 40, 20), skyMat);
  sky.frustumCulled = false; sky.renderOrder = -10;
  scene.add(sky);

  const ready = loadSky('golden').ready;

  // ---- post
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false;
  const qs = new THREE.Scene(); qs.add(quad);
  const qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const draw = (mat, to) => { quad.material = mat; renderer.setRenderTarget(to); renderer.render(qs, qc); };
  // no multisampling (a third of the frame time on a dense screen): edges are smoothed in the final pass
  const main = target({ depthBuffer: true });
  main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const vol = target(), volB = target(), soft = target();
  const bloom = Array.from({ length: high ? 5 : 4 }, () => target());

  const air = {
    uDepth: { value: main.depthTexture }, uShadow: { value: null }, uShadowM: { value: new THREE.Matrix4() },
    uInv: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uSun: { value: sunDir },
    uCol: { value: new THREE.Color() }, uTime: { value: 0 }, uShafts: { value: 0 }, uProj: { value: new THREE.Matrix4() }, uProjInv: { value: new THREE.Matrix4() }, uPx: { value: new THREE.Vector2() },
  };
  const volMat = pass(`
    precision highp sampler2DShadow;
    uniform sampler2D uDepth; uniform sampler2DShadow uShadow; uniform mat4 uShadowM,uInv,uProj,uProjInv; uniform vec3 uCam,uSun,uCol; uniform float uTime,uShafts; uniform vec2 uPx; varying vec2 v;
    vec3 vpos(vec2 u){ vec4 p=uProjInv*vec4(u*2.-1., texture2D(uDepth,u).r*2.-1., 1.); return p.xyz/p.w; }
    // occlusion from the depth buffer: corners, ledges, feet of walls and posts
    float occlusion(float z){
      if(z>=.99999) return 1.;
      vec3 P=vpos(v);
      vec3 a=vpos(v+vec2(uPx.x,0.))-P, b=P-vpos(v-vec2(uPx.x,0.)), c=vpos(v+vec2(0.,uPx.y))-P, d=P-vpos(v-vec2(0.,uPx.y));
      vec3 N=normalize(cross(abs(a.z)<abs(b.z)?a:b, abs(c.z)<abs(d.z)?c:d));
      float R=1.1;
      float rad=min(R*uProj[1][1]*.5/max(-P.z,.1), .16);
      float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831;
      float o=0.;
      for(int i=0;i<10;i++){
        float t=(float(i)+.5)/10.; float ang=float(i)*2.39996+j;
        vec2 s=v+vec2(cos(ang)*uPx.x/uPx.y, sin(ang))*rad*(t*t*.85+.15);
        if(s.x<0.||s.x>1.||s.y<0.||s.y>1.) continue;
        vec3 D=vpos(s)-P; float l2=dot(D,D);
        o+=max(0.,dot(D,N)*inversesqrt(l2+1e-5)-.08)*max(0.,1.-l2/(R*R*2.));
      }
      return clamp(1.-o*.28,0.,1.);
    }
    float h(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
    float n(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+1.),f.x),f.y),f.z); }
    void main(){
      float z=texture2D(uDepth,v).r;
      vec4 w=uInv*vec4(v*2.-1., z*2.-1., 1.); vec3 rd=w.xyz/w.w-uCam;
      float dist=length(rd); rd/=dist;
      float far=min(dist,34.);
      float ds=far/20.;
      float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      float ph=.35+.65*pow(max(dot(rd,uSun),0.),3.);
      float acc=0.;
      if(uShafts>.5) for(int i=0;i<20;i++){
        float t=(float(i)+j)*ds; vec3 x=uCam+rd*t;
        vec4 sc=uShadowM*vec4(x,1.); vec3 s=sc.xyz/sc.w;
        if(s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.&&s.z<1.){
          float lit=texture(uShadow,vec3(s.xy,s.z-.002));
          if(lit>0.) acc+=lit*ds*smoothstep(1.5,9.,t)*(.35+1.3*n(x*vec3(.55,.8,.55)+vec3(uTime*.05,-uTime*.03,0.)));
        }
      }
      gl_FragColor=vec4(uCol*min(acc*ph*.0065,.14), occlusion(z));
    }`, air);
  const blurU = { t: { value: null }, uDepth: { value: main.depthTexture }, px: { value: new THREE.Vector2() }, uNear: { value: 0.1 }, uFar: { value: 500 } };
  const blur = pass(`uniform sampler2D t,uDepth; uniform vec2 px; uniform float uNear,uFar; varying vec2 v;
    float lin(float z){ return uNear*uFar/(uFar-z*(uFar-uNear)); }
    void main(){ float d=lin(texture2D(uDepth,v).r); vec4 a=vec4(0.); float ws=0.;
      for(int i=0;i<4;i++) for(int j=0;j<4;j++){ vec2 o=v+(vec2(i,j)-1.5)*px; float w=1./(.03+abs(lin(texture2D(uDepth,o).r)-d)/d*30.); a+=texture2D(t,o)*w; ws+=w; }
      gl_FragColor=a/ws; }`, blurU);

  const downU = { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } };
  const down = pass(`uniform sampler2D t; uniform vec2 px; uniform float th; varying vec2 v;
    vec3 s(vec2 o){ vec3 c=min(texture2D(t,v+o*px).rgb,vec3(8.)); if(th>0.){ float l=max(c.r,max(c.g,c.b)); c*=max(l-th,0.)/max(l,1e-3); } return c; }
    void main(){ gl_FragColor=vec4((s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.2+s(vec2(0))*.2,1.); }`, downU);
  const upU = { t: { value: null }, px: { value: new THREE.Vector2() } };
  const up = pass(`uniform sampler2D t; uniform vec2 px; varying vec2 v;
    void main(){ vec3 c=vec3(0.); for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) c+=texture2D(t,v+vec2(i,j)*px).rgb*(2.-abs(float(i)))*(2.-abs(float(j))); gl_FragColor=vec4(c/16.,1.); }`, upU);
  up.transparent = true; up.blending = THREE.CustomBlending; up.blendSrc = THREE.OneFactor; up.blendDst = THREE.OneFactor;

  const comp = {
    uMain: { value: main.texture }, uVol: { value: volB.texture }, uAO: { value: 1 }, uDepth: { value: main.depthTexture }, uBloom: { value: bloom[0].texture },
    uSoft: { value: soft.texture }, uPx: { value: new THREE.Vector2() }, uVpx: { value: new THREE.Vector2() }, uNear: { value: 0.1 }, uFar: { value: 500 },
    uTime: { value: 0 }, uExp: { value: 1 }, uBloomK: { value: 0.1 }, uTint: { value: new THREE.Vector3() }, uMono: { value: new THREE.Vector3(1, 1, 1) },
    uMonoAmt: { value: 0 }, uCon: { value: 0.25 }, uGrain: { value: 0.03 }, uVig: { value: 0.4 },
  };
  const compMat = pass(`
    uniform sampler2D uMain,uVol,uDepth,uBloom,uSoft; uniform vec2 uVpx; uniform float uAO,uNear,uFar,uTime,uExp,uBloomK,uMonoAmt,uCon,uGrain,uVig;
    uniform vec3 uTint,uMono; uniform vec2 uPx; varying vec2 v;
    float lin(float z){ return uNear*uFar/(uFar-z*(uFar-uNear)); }
    float lum(vec3 c){ float l=dot(c,vec3(.299,.587,.114))*uExp; return sqrt(l/(1.+l)); }
    // FXAA: blur along an edge, never across it
    vec3 smoothEdges(){
      vec3 m=texture2D(uMain,v).rgb;
      float M=lum(m), a=lum(texture2D(uMain,v+vec2(-.5,-.5)*uPx).rgb), b=lum(texture2D(uMain,v+vec2(.5,-.5)*uPx).rgb),
        c=lum(texture2D(uMain,v+vec2(-.5,.5)*uPx).rgb), d=lum(texture2D(uMain,v+vec2(.5,.5)*uPx).rgb);
      float lo=min(M,min(min(a,b),min(c,d))), hi=max(M,max(max(a,b),max(c,d)));
      if(hi-lo<max(.03,hi*.1)) return m;
      vec2 dir=vec2((c+d)-(a+b), (a+c)-(b+d));
      float k=1./(min(abs(dir.x),abs(dir.y))+max((a+b+c+d)*.03,.008));
      dir=clamp(dir*k,-6.,6.)*uPx;
      vec3 n=.5*(texture2D(uMain,v-dir/6.).rgb+texture2D(uMain,v+dir/6.).rgb);
      vec3 w=.5*n+.25*(texture2D(uMain,v-dir*.5).rgb+texture2D(uMain,v+dir*.5).rgb);
      float L=lum(w);
      return (L<lo||L>hi)?n:w;
    }
    void main(){
      vec3 c=smoothEdges();
      float z=texture2D(uDepth,v).r, d=lin(z);
      c=mix(c,texture2D(uSoft,v).rgb, smoothstep(24.,80.,d)*step(z,.99999)*.5);
      vec4 a=vec4(0.); float ws=0.;
      for(int i=0;i<2;i++) for(int j=0;j<2;j++){
        vec2 o=(vec2(i,j)-.5)*uVpx; float dd=lin(texture2D(uDepth,v+o).r);
        float w=1./(.02+abs(dd-d)/d*8.);
        a+=texture2D(uVol,v+o)*w; ws+=w;
      }
      a/=ws;
      float ao=mix(a.a, 1., smoothstep(14.,55.,d));
      ao=mix(ao,1.,clamp(dot(c,vec3(.33))-.6,0.,.6));
      c*=mix(1.,ao,uAO);
      c+=a.rgb*(1.-clamp(dot(c,vec3(.33))*.8,0.,.7));
      c+=texture2D(uBloom,v).rgb*uBloomK;
      c*=uExp*.95;
      c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
      float l=dot(c,vec3(.2126,.7152,.0722));
      c=mix(c,l*uMono,uMonoAmt)+uTint*(1.-l);
      c=mix(c,c*c*(3.-2.*c),uCon);
      c=pow(max(c,0.),vec3(1./2.2));
      vec2 q=v-.5;
      c*=1.-uVig*smoothstep(.14,.62,dot(q,q));
      float g=fract(sin(dot(gl_FragCoord.xy+fract(uTime*7.)*91.,vec2(12.9898,78.233)))*43758.5453);
      c+=(g-.5)*uGrain*(1.-l*.6);
      gl_FragColor=vec4(c,1.);
    }`, comp);

  const size = new THREE.Vector2();
  let cw = 0, ch = 0;
  function sizeTargets() {
    renderer.getDrawingBufferSize(size);
    const w = Math.max(4, size.x), h = Math.max(4, size.y);
    if (w === cw && h === ch) return;
    cw = w; ch = h;
    main.setSize(w, h);
    comp.uPx.value.set(1 / w, 1 / h);
    const vw = Math.max(2, Math.round(Math.min(w / 2, high ? 600 : 360))), vh = Math.max(2, Math.round(vw * h / w));
    vol.setSize(vw, vh); volB.setSize(vw, vh); air.uPx.value.set(1 / vw, 1 / vh); blurU.px.value.set(1 / vw, 1 / vh); comp.uVpx.value.set(1 / vw, 1 / vh);
    soft.setSize(w >> 1, h >> 1);
    let x = w, y = h;
    for (const b of bloom) { x = Math.max(2, x >> 1); y = Math.max(2, y >> 1); b.setSize(x, y); }
  }

  function apply(s, yaw = 0) {
    copyState(s, state); heading = yaw;
    const az = state.sunAz * Math.PI / 180 - heading, el = state.sunEl * Math.PI / 180;
    sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    col(sun.color, state.sunColor); sun.intensity = state.sunInt;
    col(hemi.color, state.hemiSky); col(hemi.groundColor, state.hemiGround); hemi.intensity = state.hemiInt;
    scene.environmentIntensity = state.envInt;
    const A = loadSky(state.sky), B = loadSky(state.sky2 || state.sky), m = state.sky2 && state.sky2 !== state.sky ? state.skyMix : 0;
    const E = (m > 0.5 ? B : A).env; if (E && scene.environment !== E) scene.environment = E;
    col(skyU.uZen.value, state.zenith); col(skyU.uHor.value, state.horizon); col(skyU.uSunC.value, state.sunColor);
    col(skyU.uTint.value, state.skyTint); col(skyU.uLow.value, state.skyLow); skyU.uRamp.value = state.skyRamp;
    skyU.uA.value = A.tex || blank; skyU.uB.value = B.tex || blank; skyU.uMix.value = m;
    const offset = (k, name) => k.off - ((Math.PI / 180 * (HOME[name] || 0) - Math.PI / 2) / (Math.PI * 2) + 0.5);
    skyU.uOffA.value = offset(A, state.sky); skyU.uOffB.value = offset(B, state.sky2 || state.sky);
    const photo = A.tex ? state.photo : 0;
    skyU.uPhoto.value = photo;
    // the ground haze takes its colour from the photographed horizon
    col(scene.fog.color, state.fogColor);
    if (photo > 0) scene.fog.color.lerp(tmpC.copy(A.horizon).lerp(B.horizon, m).multiply(tmpL.copy(skyU.uTint.value).lerp(skyU.uLow.value, state.skyRamp)), 0.75 * photo);
    // fog is air, not a hiding place: in the open, 30 m keeps its contrast
    const open = state.photo > 0.85;
    scene.fog.density = open ? Math.min(state.fogDensity, 0.0055) : state.fogDensity;
    skyU.uFogC.value.copy(scene.fog.color);
    skyU.uStars.value = state.stars; skyU.uGlow.value = state.glow; skyU.uHaze.value = scene.fog.density;
    FOG[0] = open ? Math.min(state.mist, 0.012) : state.mist; FOG[1] = state.floorY; FOG[2] = state.mistH; FOG[3] = time;
    FOG[4] = sunDir.x; FOG[5] = sunDir.y; FOG[6] = sunDir.z; FOG[7] = state.glow;
    const c = skyU.uSunC.value; FOG[8] = c.r; FOG[9] = c.g; FOG[10] = c.b; FOG[11] = 0.985;
    FOG[12] = 0.2 * Math.min(1, state.sunInt / 3) * state.cloudAmt; FOG[13] = wind.x; FOG[14] = wind.z;
    air.uCol.value.copy(c).multiplyScalar(state.shaft * state.sunInt / 3);
    comp.uExp.value = state.exposure; comp.uBloomK.value = state.bloom; comp.uTint.value.fromArray(state.shadowTint);
    comp.uMono.value.fromArray(state.mono); comp.uMonoAmt.value = state.monoAmt; comp.uCon.value = state.contrast;
    comp.uGrain.value = state.grain; comp.uVig.value = state.vignette;
  }

  function mix(a, b, t) {
    const A = typeof a === 'string' ? PRESETS[a] : a, B = typeof b === 'string' ? PRESETS[b] : b;
    const out = pool[poolAt = (poolAt + 1) % pool.length];
    t = Math.min(1, Math.max(0, t));
    const sa = A.sky2 && A.skyMix > 0.5 ? A.sky2 : A.sky, sb = B.sky2 && B.skyMix > 0.5 ? B.sky2 : B.sky;
    out.sky = sa; out.sky2 = sb; out.skyMix = t;
    for (const k in base) {
      if (k === 'sky' || k === 'sky2' || k === 'skyMix') continue;
      if (Array.isArray(base[k])) for (let i = 0; i < 3; i++) out[k][i] = A[k][i] + (B[k][i] - A[k][i]) * t;
      else if (k === 'sunAz') out[k] = A[k] + ((((B[k] - A[k]) % 360) + 540) % 360 - 180) * t;
      else out[k] = A[k] + (B[k] - A[k]) * t;
    }
    return out;
  }

  const fwd = new THREE.Vector3(), centre = new THREE.Vector3(), lx = new THREE.Vector3(), ly = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  // target (optional): the finished, display-encoded image goes there instead of the screen
  function render(dt = 0, out = null) {
    time += dt; clock.value = time; FOG[3] = time; air.uTime.value = comp.uTime.value = time;
    skyU.uTime.value = time;
    sizeTargets();
    camera.updateMatrixWorld();
    // the shadow box travels ahead of the view, snapped to texels so edges do not swim
    camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
    camera.getWorldPosition(centre).addScaledVector(fwd, R * 0.55); centre.y = 2;
    lx.crossVectors(Y, sunDir).normalize(); ly.crossVectors(sunDir, lx);
    const texel = 2 * R / SIZE;
    const u = centre.dot(lx), w = centre.dot(ly);
    centre.addScaledVector(lx, Math.round(u / texel) * texel - u).addScaledVector(ly, Math.round(w / texel) * texel - w);
    sun.target.position.copy(centre); sun.position.copy(centre).addScaledVector(sunDir, 70);
    sun.target.updateMatrixWorld(); sun.updateMatrixWorld();

    renderer.setRenderTarget(main);
    renderer.render(scene, camera);
    // draw-call and triangle numbers of the scene itself, for budgets
    stats.calls = renderer.info.render.calls; stats.triangles = renderer.info.render.triangles;
    comp.uNear.value = camera.near; comp.uFar.value = camera.far;
    const shafts = state.shaft > 0.01 && sun.shadow.map && sun.shadow.map.depthTexture;
    air.uShafts.value = shafts ? 1 : 0;
    if (sun.shadow.map) { air.uShadow.value = sun.shadow.map.depthTexture; air.uShadowM.value.copy(sun.shadow.matrix); }
    air.uCam.value.setFromMatrixPosition(camera.matrixWorld);
    air.uInv.value.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
    air.uProj.value.copy(camera.projectionMatrix); air.uProjInv.value.copy(camera.projectionMatrixInverse);
    blurU.uNear.value = camera.near; blurU.uFar.value = camera.far;
    draw(volMat, vol);
    blurU.t.value = vol.texture; draw(blur, volB);
    downU.t.value = main.texture; downU.px.value.set(1 / cw, 1 / ch); downU.th.value = 0; draw(down, soft);
    let src = soft;
    for (let i = 0; i < bloom.length; i++) {
      downU.t.value = src.texture; downU.px.value.set(1 / src.width, 1 / src.height); downU.th.value = i ? 0 : state.bloomTh;
      draw(down, bloom[i]); src = bloom[i];
    }
    const auto = renderer.autoClear; renderer.autoClear = false;
    for (let i = bloom.length - 1; i > 0; i--) {
      upU.t.value = bloom[i].texture; upU.px.value.set(1 / bloom[i].width, 1 / bloom[i].height);
      draw(up, bloom[i - 1]);
    }
    renderer.autoClear = auto;
    draw(compMat, out);
    renderer.setRenderTarget(null);
  }

  function resize(w, h, dpr = 1) {
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    sizeTargets();
  }

  const stats = { calls: 0, triangles: 0 };
  apply(PRESETS.evening);
  return { presets: PRESETS, mix, apply, render, resize, sun, hemi, sky, stats, ready, state, wind };
}
