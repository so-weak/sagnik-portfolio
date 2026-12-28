// materials.js (OPENING): shared PBR materials from scanned CC0 textures (assets/3d/shared).
//   const stone = await mats.get('limestone', { repeat: 1, tint: 0xffffff, local: false })
// Names: limestone plaster concrete wetpaving cobbles asphalt gravel soil brick timber steelblack steelgrey brass glass
// Mapping is by world position in metres (dominant axis), so boxes of any size tile at true scale, with slow
// staining and colour drift across a facade, damp darker feet and paler weathered tops (floor y = 0).
//   local: true  -> map by the object's own coordinates (for things that move or turn).
//   repeat       -> texture repeats multiplier. tint multiplies the colour.
// Same arguments return the same instance, so do not mutate it; mats.make(name, opts) gives your own copy.
import * as THREE from 'three';

const ASSETS = () => (globalThis.__ASSET_BASE || 'assets/3d/') + 'shared/tex/';
const loader = new THREE.TextureLoader();
const sets = new Map(), cache = new Map();

function noise(n = 256) {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const data = new Uint8Array(n * n * 4);
  for (let ch = 0; ch < 4; ch++) {
    const out = new Float32Array(n * n);
    for (const [cells, amp] of [[4, 0.46], [8, 0.26], [16, 0.15], [32, 0.08], [64, 0.05]]) {
      const g = new Float32Array(cells * cells).map(rnd);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const fx = x / n * cells, fy = y / n * cells, ix = fx | 0, iy = fy | 0;
        let tx = fx - ix, ty = fy - iy; tx *= tx * (3 - 2 * tx); ty *= ty * (3 - 2 * ty);
        const a = g[iy * cells + ix], b = g[iy * cells + (ix + 1) % cells];
        const c = g[((iy + 1) % cells) * cells + ix], d = g[((iy + 1) % cells) * cells + (ix + 1) % cells];
        out[y * n + x] += amp * ((a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty);
      }
    }
    for (let i = 0; i < n * n; i++) data[i * 4 + ch] = out[i] * 255;
  }
  const t = new THREE.DataTexture(data, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
export const NOISE = noise();
// drives the ripples on puddles; look.render advances it
export const clock = { value: 0 };

const one = (url, srgb) => loader.loadAsync(url).then((t) => {
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
});
export function loadSet(name) {
  if (!sets.has(name)) sets.set(name, (async () => {
    const base = ASSETS() + name;
    const [map, nor, rough] = await Promise.all([name === 'steel' ? null : one(base + '_d.webp', true), one(base + '_n.webp'), one(base + '_r.webp')]);
    const mean = new THREE.Color(1, 1, 1);
    if (map) {
      const c = Object.assign(document.createElement('canvas'), { width: 8, height: 8 });
      const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(map.image, 0, 0, 8, 8);
      const d = g.getImageData(0, 0, 8, 8).data, s = [0, 0, 0];
      for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += d[i + k] / 64;
      mean.setRGB(s[0] / 255, s[1] / 255, s[2] / 255, THREE.SRGBColorSpace);
    }
    return { map, nor, rough, mean };
  })());
  return sets.get(name);
}

// set: texture set; o.toSet / o.to / o.progress turn one surface into another (used by the opening)
export function surface(set, o = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, side: o.side ?? THREE.FrontSide });
  const to = o.toSet || set;
  const u = {
    uNoise: { value: NOISE }, uClock: clock,
    uMap: { value: set.map || NOISE }, uNor: { value: set.nor }, uRough: { value: set.rough },
    uMapB: { value: to.map || NOISE }, uNorB: { value: to.nor }, uRoughB: { value: to.rough },
    uMean: { value: set.mean }, uMeanB: { value: to.mean },
    uTint: { value: new THREE.Color(o.tint ?? 0xffffff) }, uTo: { value: new THREE.Color(o.to ?? 0xffffff) },
    uCon: { value: o.flat ? 0 : o.contrast ?? 1 }, uConB: { value: o.toFlat ? 0 : o.toContrast ?? 1 },
    uFlat: { value: o.flat ? 1 : 0 }, uFlatB: { value: o.toFlat ? 1 : 0 },
    uR: { value: o.rough ?? 1 }, uToR: { value: o.toRough ?? o.rough ?? 1 },
    uM: { value: o.metal ?? 0 }, uToM: { value: o.toMetal ?? o.metal ?? 0 },
    uLayers: { value: o.toLayers ?? 0 },
    uScale: { value: o.scale ?? 0.4 }, uScaleB: { value: o.toScale ?? o.scale ?? 0.4 },
    uBump: { value: o.bump ?? 1 }, uWet: { value: o.wet ?? 0 }, uAge: { value: o.age ?? 0.3 },
    uJoint: { value: new THREE.Vector3(...(o.joint ?? [1, 1, 0])) }, // block length, course height, strength
    uOff: { value: o.offset || new THREE.Vector3() }, uP: o.progress || { value: 0 }, uStart: { value: o.start ?? 0 }, uStagger: { value: o.stagger ?? 0 }, uDur: { value: o.dur ?? 1 },
  };
  const defs = [o.to !== undefined ? '#define MORPH' : '', o.free ? '#define FREE' : ''].join('\n');
  m.userData.uniforms = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN; uniform vec3 uOff;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 wp=vec4(transformed,1.); vec3 wn=objectNormal;
          #ifdef USE_INSTANCING
            wp=instanceMatrix*wp; wn=mat3(instanceMatrix)*wn;
          #endif
          ${o.local ? 'vW=wp.xyz; vWN=normalize(wn);' : 'vW=(modelMatrix*wp).xyz+uOff; vWN=normalize(mat3(modelMatrix)*wn);'} }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        ${defs}
        varying vec3 vW; varying vec3 vWN;
        uniform float uP,uStart,uStagger,uDur,uR,uToR,uM,uToM,uScale,uScaleB,uBump,uCon,uConB,uFlat,uFlatB,uWet,uAge,uClock,uLayers;
        uniform vec3 uTint,uTo,uMean,uMeanB,uJoint;
        uniform sampler2D uMap,uNor,uRough,uMapB,uNorB,uRoughB,uNoise;
        float gB, gWet, gPud; vec2 gUv, gUvB, gDx, gDy;
        #ifdef FREE
          vec2 gOa, gOb; float gK;
          vec4 tex(sampler2D t){ return mix(textureGrad(t,gUv+gOa,gDx,gDy), textureGrad(t,gUv+gOb,gDx,gDy), gK); }
        #else
          vec4 tex(sampler2D t){ return textureGrad(t,gUv,gDx,gDy); }
        #endif`)
      .replace('#include <map_fragment>', `
        vec3 an=abs(vWN);
        vec2 wp=(an.y>.62? vW.xz : (an.x>an.z? vW.zy : vW.xy));
        float side=step(an.y,.62);
        gUv=wp*uScale; gUvB=wp*uScaleB; gDx=dFdx(gUv); gDy=dFdy(gUv);
        #ifdef FREE
          { float k=texture2D(uNoise,gUv*.071).r*9.; float i=floor(k); gK=smoothstep(.3,.7,fract(k)); gOa=sin(vec2(3.,7.)*i); gOb=sin(vec2(3.,7.)*(i+1.)); }
        #endif
        gB=0.;
        #ifdef MORPH
          { float bi=max((-6.-vW.z)/4.2-.5,0.); gB=smoothstep(0.,1.,clamp((uP-uStart-bi*uStagger)/uDur,0.,1.)); }
        #endif
        vec3 big=texture2D(uNoise,wp*.041+vec2(.31,.17)).rgb;
        vec3 mid=texture2D(uNoise,wp*.23+vec2(.7,.2)).rgb;
        vec3 ca=mix(mix(uMean,tex(uMap).rgb,uCon), vec3(1.), uFlat)*uTint;
        // fine ashlar joints, barely there, as on rendered stone
        if(uJoint.z>0. && side>.5){
          float row=floor(wp.y/uJoint.y);
          vec2 q=vec2(wp.x/uJoint.x+fract(row*.618), wp.y/uJoint.y);
          vec2 e=min(fract(q),1.-fract(q))*uJoint.xy, fw=fwidth(wp)+.004;
          float line=max(1.-smoothstep(0.,fw.x*1.3,e.x), 1.-smoothstep(0.,fw.y*1.3,e.y));
          float block=fract(sin(dot(floor(q),vec2(12.9,78.2)))*43758.5);
          ca*=1.-uJoint.z*line*(.5+mid.g)*(1.-gB);
          ca*=1.+(block-.5)*uJoint.z*.5*(1.-gB);
        }
        // weather: rain streaks, grey-black blooms, rose staining, drift across the facade
        float streak=texture2D(uNoise,vec2(wp.x*.37,wp.y*.031)).a*.65+texture2D(uNoise,vec2(wp.x*1.3,wp.y*.07)).g*.35;
        float run=smoothstep(.5,.72,streak)*smoothstep(.34,.66,big.g)*side;
        float soot=smoothstep(.54,.76,big.r*.6+mid.b*.4);
        float age=uAge*(1.-.85*gB);
        ca=mix(ca, ca*vec3(.42,.41,.40), clamp(run*age,0.,.9));
        ca=mix(ca, ca*vec3(.56,.55,.54), soot*age*.75);
        ca=mix(ca, ca*vec3(1.07,.9,.85), smoothstep(.5,.7,big.b)*age*.6);
        ca*=1.+(big.r-.5)*.35*max(uAge,.3)+(mid.r-.5)*.16;
        vec3 col=ca;
        #ifdef MORPH
          if(gB>0.){ vec2 k0=gUv, a=gDx, b=gDy; gUv=gUvB; gDx=dFdx(gUvB); gDy=dFdy(gUvB);
            vec3 cb=mix(mix(uMeanB,tex(uMapB).rgb,uConB), vec3(1.), uFlatB)*uTo*(.92+.16*big.b); gUv=k0; gDx=a; gDy=b;
            // fine earth layers, where the new surface has them
            cb*=1.+uLayers*(2.*texture2D(uNoise,vec2(.37,floor(wp.y/.23+mid.r*.25)*.137)).r-1.)*side;
            col=mix(ca,cb,gB); }
        #endif
        // damp dark foot with a little green, paler weathered tops
        float foot=1.-smoothstep(0.,.5+1.1*big.g*mid.r*2., vW.y);
        col*=mix(vec3(1.), vec3(.56,.55,.5), foot*side*clamp(.45+uAge,0.,1.)*(1.-.6*gB));
        col*=1.+.07*smoothstep(3.,14.,vW.y);
        gWet=0.; gPud=0.;
        if(uWet>0.){
          gPud=smoothstep(.5,.6,texture2D(uNoise,vW.xz*.045).g*.8+mid.r*.2)*step(.62,an.y);
          gWet=uWet*mix(.4,1.,gPud);
          col*=1.-.42*gWet;
        }
        diffuseColor.rgb*=col;
      `)
      .replace('#include <roughnessmap_fragment>', `
        float roughnessFactor=tex(uRough).g*uR;
        #ifdef MORPH
          if(gB>0.) roughnessFactor=mix(roughnessFactor, textureGrad(uRoughB,gUvB,dFdx(gUvB),dFdy(gUvB)).g*uToR, gB);
        #endif
        roughnessFactor=clamp(mix(roughnessFactor,.05,gWet*gWet),.05,1.);
      `)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mix(uM,uToM,gB);')
      .replace('#include <normal_fragment_maps>', `
        vec3 mN=tex(uNor).xyz*2.-1.;
        #ifdef MORPH
          if(gB>0.) mN=mix(mN, textureGrad(uNorB,gUvB,dFdx(gUvB),dFdy(gUvB)).xyz*2.-1., gB);
        #endif
        mN.xy*=uBump*(1.-.8*gWet*gWet);
        // raindrop rings and a breeze across the puddles
        if(gPud>0.){
          vec2 ripple=vec2(texture2D(uNoise,vW.xz*.9+uClock*vec2(.021,.013)).r, texture2D(uNoise,vW.zx*1.1-uClock*vec2(.017,.024)).g)-.5;
          vec2 g=vW.xz*1.7, id=floor(g); float h=fract(sin(dot(id,vec2(41.3,289.1)))*43758.5);
          vec2 o=fract(g)-.5-(vec2(h,fract(h*13.))-.5)*.4; float t=fract(uClock*(.18+h*.2)+h*7.), r=length(o);
          float ring=sin((r-t*.45)*55.)*exp(-pow((r-t*.45)*18.,2.))*(1.-t)*step(.62,h);
          mN.xy+=(ripple*.12+o/(r+.02)*ring*.35)*gPud;
        }
        { vec3 q0=dFdx(-vViewPosition), q1=dFdy(-vViewPosition); vec2 s0=gDx, s1=gDy;
          vec3 q1p=cross(q1,normal), q0p=cross(normal,q0);
          vec3 T=q1p*s0.x+q0p*s1.x, B=q1p*s0.y+q0p*s1.y;
          float det=max(dot(T,T),dot(B,B)); float sc=det==0.?0.:inversesqrt(det);
          normal=normalize(T*sc*mN.x+B*sc*mN.y+normal*mN.z); }
      `);
  };
  m.customProgramCacheKey = () => 'walk-surface' + defs + (o.local ? 'L' : '');
  return m;
}

export const DEFS = {
  limestone: ['plaster', { tint: 0xd8d2c6, scale: 0.42, bump: 0.8, age: 1, joint: [1.05, 0.42, 0.13], contrast: 0.9, rough: 0.95, free: true }],
  plaster: ['plaster', { tint: 0xe9e6de, scale: 0.4, bump: 0.45, age: 0.25, contrast: 0.7, free: true }],
  concrete: ['concrete', { tint: 0xb9b7b0, scale: 0.35, age: 0.35, free: true }],
  wetpaving: ['paving', { tint: 0x9b968c, scale: 0.42, wet: 0.75, age: 0.3, contrast: 0.85 }],
  cobbles: ['cobbles', { tint: 0xa8a29a, scale: 0.5, wet: 0.55, age: 0.3 }],
  asphalt: ['asphalt', { tint: 0x8a8884, scale: 0.28, wet: 0.95, age: 0.2, free: true }],
  gravel: ['gravel', { tint: 0xb0a89a, scale: 0.5, age: 0.3, free: true }],
  soil: ['soil', { tint: 0x9a9080, scale: 0.45, age: 0.2, bump: 1.2, free: true }],
  brick: ['brick', { tint: 0xd0c4ba, scale: 0.5, age: 0.4 }],
  timber: ['timber', { tint: 0xc8b8a4, scale: 0.6, age: 0.2 }],
  steelblack: ['steel', { flat: true, tint: 0x17181b, rough: 0.9, metal: 0.55, scale: 0.6, bump: 0.3, age: 0.15 }],
  steelgrey: ['steel', { flat: true, tint: 0x7a7e82, rough: 0.85, metal: 0.7, scale: 0.6, bump: 0.3, age: 0.2 }],
  brass: ['steel', { flat: true, tint: 0xb89352, rough: 0.75, metal: 1, scale: 0.8, bump: 0.2, age: 0.35 }],
};

async function make(name, { repeat = 1, tint, local = false, side } = {}) {
  if (name === 'glass') {
    return new THREE.MeshStandardMaterial({ color: tint ?? 0x1c2a30, metalness: 0.75, roughness: 0.04, transparent: true, opacity: 0.55, envMapIntensity: 2.6, side: side ?? THREE.FrontSide, depthWrite: false });
  }
  const def = DEFS[name] || DEFS.plaster;
  const set = await loadSet(def[0]);
  const o = { ...def[1], local, side };
  o.scale *= repeat;
  if (tint !== undefined) o.tint = new THREE.Color(o.tint).multiply(new THREE.Color(tint));
  const m = surface(set, o);
  m.name = name;
  return m;
}

export const mats = {
  get(name, opts = {}) {
    const key = name + JSON.stringify(opts);
    if (!cache.has(key)) cache.set(key, make(name, opts));
    return cache.get(key);
  },
  make,
  surface,
  loadSet,
};
export const createMats = () => mats;
export default mats;
