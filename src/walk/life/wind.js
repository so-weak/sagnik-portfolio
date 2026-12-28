// Wind shared by foliage, cloth, mist particles and creatures: slow breathing base plus gusts that
// travel across the world. The same gust field exists in GLSL (WIND_GLSL) and in JS (gustAt).
import * as THREE from 'three';

export function createWind(rng, live) {
  const u = {
    uWindDir: { value: new THREE.Vector3(1, 0, -0.35).normalize() },
    uWindStr: { value: live ? 0.7 : 0 },
    uWindGust: { value: live ? 0.3 : 0 },
    uWindTime: { value: 0 },
  };
  const gusts = { next: 3 + rng() * 6, start: -100, power: 0 };
  const p0 = rng() * 100, base = Math.atan2(u.uWindDir.value.z, u.uWindDir.value.x) + (rng() - 0.5);

  const wind = {
    uniforms: u,
    direction: u.uWindDir, strength: u.uWindStr, gust: u.uWindGust, time: u.uWindTime,
    // 0..1 gust at a world position
    gustAt(x, z) {
      const d = u.uWindDir.value, t = u.uWindTime.value;
      const s = x * d.x + z * d.z, c = x * d.z - z * d.x;
      const a = Math.sin(s * 0.23 - t * 1.31 + 1.7 * Math.sin(c * 0.11 + t * 0.13));
      const b = Math.sin(s * 0.097 - t * 0.53 + c * 0.061 + 2.1);
      const k = Math.min(1, Math.max(0, (a + b) / 1.7));
      return k * k * (3 - 2 * k);
    },
    // local wind speed in metres per second
    speedAt(x, z) { return u.uWindStr.value * (0.5 + 3.2 * u.uWindGust.value * wind.gustAt(x, z)); },
    blow(power = 1) { gusts.start = u.uWindTime.value; gusts.power = Math.min(1.4, power); },
    update(t) {
      if (!live) return;
      u.uWindTime.value = t;
      if (t > gusts.next) { wind.blow(0.3 + rng() * 0.6); gusts.next = t + 6 + rng() * 14; }
      const a = t - gusts.start;
      const env = a < 0 ? 0 : a < 1.5 ? a / 1.5 : Math.exp(-(a - 1.5) / 2.8);
      u.uWindStr.value = 0.72 + 0.16 * Math.sin(t * 0.37 + p0) + 0.11 * Math.sin(t * 0.131 + p0 * 2.3) + 0.2 * env * gusts.power;
      u.uWindGust.value = 0.28 + 0.72 * env * gusts.power;
      const ang = base + 0.28 * Math.sin(t * 0.043 + p0) + 0.12 * Math.sin(t * 0.117);
      u.uWindDir.value.set(Math.cos(ang), 0, Math.sin(ang));
    },
  };
  return wind;
}

export const WIND_GLSL = `
uniform vec3 uWindDir; uniform float uWindStr, uWindGust, uWindTime;
float lifeGust(vec3 p){
  float s=dot(p.xz,uWindDir.xz), c=p.x*uWindDir.z-p.z*uWindDir.x;
  float a=sin(s*.23-uWindTime*1.31+1.7*sin(c*.11+uWindTime*.13));
  float b=sin(s*.097-uWindTime*.53+c*.061+2.1);
  return smoothstep(0.,1.7,a+b);
}
`;
