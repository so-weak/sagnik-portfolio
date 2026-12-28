// The painted steel pier both sides of the Bahaus > Parkview cut share. All detail is worked out from the
// geometry's own coordinates in metres, so it needs no textures and no UVs.
//   pierMaterial(THREE, { x, z, half })   x, z: the pier's centre line in geometry space; half: half its face width
export function pierMaterial(THREE, { x = 0, z = 0, half = 0.45 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0x343b40, roughness: 0.55, metalness: 0.35, envMapIntensity: 0.5 });
  const u = { uPier: { value: new THREE.Vector3(x, z, half) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec3 vPN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vPN = normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vP; varying vec3 vPN; uniform vec3 uPier;
        float pHash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float pNoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(pHash(i),pHash(i+vec2(1,0)),f.x), mix(pHash(i+vec2(0,1)),pHash(i+vec2(1,1)),f.x), f.y); }
        float pHeight, pRust, pRun, pEdge;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          float h = abs(vPN.x)>.5 ? vP.z-uPier.y : vP.x-uPier.x;
          vec2 q = vec2(h, vP.y);
          // two rows of rivets inside each edge, and a welded splice every 1.1 m
          float col = abs(abs(h)-(uPier.z-.09));
          float d = length(vec2(col, (fract(q.y/.16)-.5)*.16));
          float rivet = 1.-smoothstep(.012,.02,d);
          float wy = (fract(q.y/1.1+.37)-.5)*1.1 + (pNoise(vec2(h*60.,3.))-.5)*.006;
          float weld = 1.-smoothstep(.006,.016,abs(wy));
          pHeight = rivet*sqrt(max(0.,1.-d*d/.0004))*.011 + weld*(.004+.002*pNoise(q*140.)) + pNoise(q*55.)*.0007;
          float blot = pNoise(q*7.)*.6 + pNoise(q*31.)*.4;
          pRust = smoothstep(.65,.84, blot + (1.-smoothstep(.012,.05,d))*.22 + (1.-smoothstep(.01,.06,abs(wy)))*.18);
          pRun = smoothstep(.55,.85, pNoise(vec2(h*38., q.y*1.7))) * (.4+.6*pNoise(vec2(h*9.,q.y*.6)));
          pEdge = 1.-smoothstep(0.,.035, uPier.z-abs(h));
          diffuseColor.rgb *= .82 + .36*pNoise(q*2.3) + .12*(pNoise(q*90.)-.5);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*.55, pRun*.6);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.14,.055,.022)*(.6+.8*pNoise(q*120.)), pRust*.65);
          diffuseColor.rgb += vec3(.09,.11,.12)*pEdge + vec3(.035)*rivet*smoothstep(-.012,.012, fract(q.y/.16)-.5);
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + pRust*.4 - pRun*.18 + (pNoise(vP.xy*13.)-.5)*.2, .2, 1.);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx);
          float det=dot(sx,r1);
          normal = normalize(abs(det)*normal - sign(det)*(dFdx(pHeight)*r1 + dFdy(pHeight)*r2)); }`);
  };
  m.customProgramCacheKey = () => 'walk-pier';
  return m;
}
