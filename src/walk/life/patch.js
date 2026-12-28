// sway / cloth / ripples: patches on built-in materials that chain with any earlier onBeforeCompile
// (look.js fog, chapter patches). Shadows: a matching depth and distance material per source material.
import * as THREE from 'three';
import { WIND_GLSL } from './wind.js';

const DEFAULT_KEY = THREE.Material.prototype.customProgramCacheKey;

export function chain(material, key, fn) {
  const prev = material.onBeforeCompile;
  const prevKey = material.customProgramCacheKey;
  const base = prevKey === DEFAULT_KEY ? prev.toString() : null;
  material.onBeforeCompile = function (shader, renderer) {
    if (prev) prev.call(this, shader, renderer);
    fn(shader, renderer);
  };
  material.customProgramCacheKey = function () { return (base === null ? prevKey.call(this) : base) + '|' + key; };
  material.needsUpdate = true;
}

// world-space helpers for the vertex stage; lifeM is object-to-world including instancing
const HEAD = `
mat3 lifeM; vec3 lifeW;
void lifeSetup(vec3 p){
  lifeM=mat3(modelMatrix); vec4 q=vec4(p,1.);
  #ifdef USE_INSTANCING
    lifeM=lifeM*mat3(instanceMatrix); q=instanceMatrix*q;
  #endif
  lifeW=(modelMatrix*q).xyz;
}
vec3 lifeToObject(vec3 w){ return (w*lifeM)/vec3(dot(lifeM[0],lifeM[0]),dot(lifeM[1],lifeM[1]),dot(lifeM[2],lifeM[2])); }
`;

function vertexPatch(shader, uniforms, decl, body) {
  Object.assign(shader.uniforms, uniforms);
  let v = shader.vertexShader;
  if (!v.includes('void lifeSetup(')) v = v.replace('void main()', WIND_GLSL + HEAD + 'void main()');
  v = v.replace('void main()', decl + '\nvoid main()');
  shader.vertexShader = v.replace('#include <project_vertex>', `{\n${body}\n}\n#include <project_vertex>`);
}


export function swayPatch(wind, { amount = 0.08, stiffness = 0.5, scale = 1, base } = {}) {
  // with `base` given, height is read in the geometry's own frame (per instance); without, in the mesh
  const u = { ...wind.uniforms, uSway: { value: new THREE.Vector4(amount, stiffness, scale || 1, base ?? 0) }, uOwn: { value: base === undefined ? 0 : 1 } };
  return {
    key: 'life-sway',
    apply(shader) {
      vertexPatch(shader, u, 'uniform vec4 uSway; uniform float uOwn;', `
        lifeSetup(position);
        float h=position.y;
        #ifdef USE_INSTANCING
          h=mix((instanceMatrix*vec4(position,1.)).y, position.y*length(instanceMatrix[1].xyz), uOwn);
        #endif
        float k=clamp((h-uSway.w)/uSway.z,0.,1.); k=pow(k,1.+uSway.y);
        float g=lifeGust(lifeW)*uWindGust, ph=lifeW.x*.83+lifeW.z*1.07+lifeW.y*.31;
        float f=1.3+uSway.y*2.2;
        float osc=sin(uWindTime*f+ph)+.4*sin(uWindTime*f*2.31+ph*1.7);
        vec3 side=vec3(-uWindDir.z,0.,uWindDir.x);
        vec3 off=(uWindDir*(.22+1.1*g+.34*osc)+side*.3*sin(uWindTime*f*.77+ph*2.))*uWindStr;
        off+=vec3(sin(uWindTime*9.3+ph*7.),.7*sin(uWindTime*11.1+ph*9.),cos(uWindTime*8.2+ph*8.))*(.04+.22*g);
        off*=uSway.x*k;
        off.y-=.18*length(off.xz);
        transformed+=lifeToObject(off);`);
    },
  };
}

const PINS = { top: '1.-uv.y', bottom: 'uv.y', left: 'uv.x', right: '1.-uv.x', ends: 'sin(uv.x*3.14159)', none: '1.' };

export function clothPatch(wind, { pin = 'top', amount = 0.14 } = {}) {
  const u = { ...wind.uniforms, uCloth: { value: amount } };
  const w = PINS[pin] || PINS.top;
  return {
    key: 'life-cloth-' + (PINS[pin] ? pin : 'top'),
    apply(shader, depthOnly) {
      vertexPatch(shader, u, 'uniform float uCloth;' + (depthOnly ? '' : ' varying float vFold;'), `
        lifeSetup(position);
        float w=max(0.,${w});
        float g=lifeGust(lifeW)*uWindGust, ph=lifeW.x*.71+lifeW.z*.93;
        vec3 n=normalize(lifeM*normal);
        float rip=sin(uv.x*6.1+uv.y*2.3-uWindTime*2.6+ph)+.55*sin(uv.y*9.7-uv.x*3.1-uWindTime*4.3+ph*2.);
        float push=dot(uWindDir,n)*(.25+1.3*g+.2*sin(uWindTime*.9+ph));
        float d=pow(w,1.25)*uCloth*uWindStr;
        vec3 off=n*d*(push+rip*(.36+.6*g));
        off+=uWindDir*d*.3*g;
        off.y+=d*w*(.12+.35*g);
        ${depthOnly ? '' : 'vFold=rip*w;'}
        transformed+=lifeToObject(off);`);
      if (!depthOnly) {
        shader.fragmentShader = 'varying float vFold;\n' + shader.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          {
            vec3 fn=normalize(cross(dFdx(-vViewPosition),dFdy(-vViewPosition)));
            if(dot(fn,normal)<0.) fn=-fn;
            normal=normalize(mix(normal,fn,.65));
          }`).replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb*=1.+.05*vFold;');
      }
    },
  };
}

// still water and wet paving: a faint tremble, drizzle rings (uRain) and single drops (uDrops: x, z, age, strength)
export function ripplePatch(water, { tremble = 1, rain = 1 } = {}) {
  const u = { ...water, uRipple: { value: new THREE.Vector2(tremble, rain) } };
  return {
    key: 'life-ripples',
    apply(shader) {
      if (!shader.fragmentShader.includes('#include <normal_fragment_maps>')) return;
      Object.assign(shader.uniforms, u);
      shader.vertexShader = shader.vertexShader.replace('void main()', 'varying vec3 vLifeW;\nvoid main()').replace('#include <project_vertex>', `
        { vec4 q=vec4(transformed,1.);
          #ifdef USE_INSTANCING
            q=instanceMatrix*q;
          #endif
          vLifeW=(modelMatrix*q).xyz; }
        #include <project_vertex>`);
      shader.fragmentShader = `uniform float uWindTime, uWindStr, uRain; uniform vec4 uDrops[3]; uniform vec2 uRipple; varying vec3 vLifeW;
        float lifeH(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
        vec2 lifeRings(vec2 p, float cell, float speed, float seed){
          vec2 i=floor(p/cell); float h=lifeH(i+seed);
          float cyc=uWindTime*speed+h*7., k=floor(cyc), a=fract(cyc);
          vec2 c=(i+.3+.4*vec2(lifeH(i+k+seed),lifeH(i-k+seed+19.)))*cell;
          vec2 r=p-c; float d=length(r)+1e-4, x=d-a*cell*.3;
          float on=step(lifeH(i+k*3.1+seed),uRain);
          return r/d*sin(x*140.)*exp(-abs(x)*55.)*(1.-a)*(1.-a)*on;
        }
        ` + shader.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          {
            vec2 p=vLifeW.xz; float t=uWindTime;
            vec2 g=vec2(
              sin(p.x*7.3+p.y*2.9+t*2.1)+sin(p.x*3.1-p.y*8.7-t*2.7),
              sin(p.y*6.7-p.x*4.3+t*1.8)+sin(p.y*2.3+p.x*9.1-t*3.1))*.006*uWindStr*uRipple.x;
            if(uRain>.001) g+=(lifeRings(p,.42,1.3,1.)+lifeRings(p+vec2(.19,.23),.55,1.05,41.))*.5*uRipple.y;
            for(int i=0;i<3;i++){
              vec4 dr=uDrops[i]; if(dr.w<=0.) continue;
              vec2 r=p-dr.xy; float d=length(r)+1e-4, x=d-dr.z*.42;
              if(x<0.) g+=r/d*sin(x*38.)*exp(x*5.)*exp(-dr.z*.8)*dr.w*.35;
            }
            normal=normalize(normal+(viewMatrix*vec4(g.x,0.,g.y,0.)).xyz);
          }`);
    },
  };
}

export function createPatcher() {
  const seen = new WeakMap();      // material -> Set of patch keys
  const shadows = new WeakMap();   // source material -> { depth, distance }
  const moving = new WeakMap();    // source material -> vertex patches (sway, cloth)

  function add(material, patch, moves) {
    if (Array.isArray(material)) { material.forEach((m) => add(m, patch, moves)); return material; }
    if (!material || material.isShaderMaterial) return material;
    const done = seen.get(material) || new Set();
    const kind = patch.key.split('-')[1];
    if (done.has(kind)) return material;
    done.add(kind); seen.set(material, done);
    chain(material, patch.key, (s) => patch.apply(s, false));
    if (moves) {
      if (!moving.has(material)) moving.set(material, []);
      moving.get(material).push(patch);
      let sh = shadows.get(material);
      if (!sh) shadows.set(material, sh = { depth: new THREE.MeshDepthMaterial(), distance: new THREE.MeshDistanceMaterial() });
      // alphaMap, map, alphaTest and side are copied over by three's shadow pass
      for (const m of [sh.depth, sh.distance]) chain(m, patch.key, (s) => patch.apply(s, true));
    }
    return material;
  }

  function attach(object) {
    object.traverse((o) => {
      if (!o.isMesh) return;
      const m = Array.isArray(o.material) ? o.material.find((x) => shadows.has(x)) : o.material;
      const sh = m && shadows.get(m);
      if (sh && !o.customDepthMaterial) { o.customDepthMaterial = sh.depth; o.customDistanceMaterial = sh.distance; }
    });
  }

  return { add, attach };
}
