// Drizzle, a single drop, moths round a lamp, and a bird made of thin drawn lines.
import * as THREE from 'three';

const zero = new THREE.Matrix4().makeScale(0, 0, 0);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const envelope = (age, dur, inT, outT) => smooth(0, inT, age) * smooth(0, outT, dur - age);

function instancedQuads(n, rng) {
  const g = new THREE.InstancedBufferGeometry();
  const base = new THREE.PlaneGeometry(1, 1);
  g.index = base.index; g.setAttribute('position', base.attributes.position);
  const seed = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) seed[i] = rng();
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 3));
  g.instanceCount = n;
  return g;
}

export function createAir(scene, camera, wind, water, rng, quality) {
  const high = quality !== 'low';

  // ---------------- drizzle: fine streaks and rings on the ground, all in the shader
  const du = {
    uCentre: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(18, 9, 18) }, uFloor: { value: 0 },
    uAlpha: { value: 0 }, uTime: wind.uniforms.uWindTime, uWindDir: wind.uniforms.uWindDir, uWindStr: wind.uniforms.uWindStr,
    uColor: { value: new THREE.Color(0xd5dde4) },
  };
  const streaks = new THREE.Mesh(instancedQuads(high ? 900 : 450, rng), new THREE.ShaderMaterial({
    uniforms: du, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aSeed; uniform vec3 uCentre,uBox,uWindDir; uniform float uFloor,uTime,uWindStr; varying vec2 vU; varying float vA;
      void main(){
        float speed=6.5+aSeed.z*2., h=uBox.y;
        float fall=fract(aSeed.y+uTime*speed/h);
        vec3 p=vec3(uCentre.x+(aSeed.x-.5)*uBox.x, uFloor+h*(1.-fall), uCentre.z+(fract(aSeed.z*13.7+aSeed.x*5.3)-.5)*uBox.z);
        vec3 v=normalize(vec3(uWindDir.x*uWindStr*1.4,-speed,uWindDir.z*uWindStr*1.4));
        p.xz+=uWindDir.xz*uWindStr*1.4*fall*h/speed;
        vec3 view=cameraPosition-p; float d=length(view);
        vec3 side=normalize(cross(v,view));
        float px=d*.0011;
        p+=side*position.x*max(.0035,px)+v*position.y*(.16+.12*aSeed.x);
        vU=position.xy; vA=(.35+.65*aSeed.z)*smoothstep(.6,2.5,d)*(1.-smoothstep(14.,30.,d))*smoothstep(0.,.08,fall);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `uniform float uAlpha; uniform vec3 uColor; varying vec2 vU; varying float vA;
      void main(){
        float a=(1.-abs(vU.x)*2.)*(1.-vU.y*vU.y*4.);
        gl_FragColor=vec4(uColor, a*vA*uAlpha*.72);
        #include <colorspace_fragment>
      }`,
  }));
  const rings = new THREE.Mesh(instancedQuads(high ? 220 : 110, rng), new THREE.ShaderMaterial({
    uniforms: du, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    vertexShader: `attribute vec3 aSeed; uniform vec3 uCentre,uBox; uniform float uFloor,uTime; varying vec2 vU; varying float vA;
      float h(float n){ return fract(sin(n)*43758.5453); }
      void main(){
        float cyc=uTime*(1.2+aSeed.z*.7)+aSeed.y*9., k=floor(cyc), a=fract(cyc);
        vec3 p=vec3(uCentre.x+(h(aSeed.x*91.+k*7.3)-.5)*uBox.x*.8, uFloor+.014, uCentre.z+(h(aSeed.z*57.+k*3.1)-.5)*uBox.z*.8);
        p.xz+=position.xy*(.03+a*.17)*(.6+aSeed.x);
        vU=position.xy*2.; vA=(1.-a)*(1.-a)*(1.-smoothstep(10.,24.,length(cameraPosition-p)));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `uniform float uAlpha; uniform vec3 uColor; varying vec2 vU; varying float vA;
      void main(){
        float d=length(vU); float w=fwidth(d);
        float a=smoothstep(.16+w,0.,abs(d-.82));
        gl_FragColor=vec4(uColor, a*vA*uAlpha*.5);
        #include <colorspace_fragment>
      }`,
    side: THREE.DoubleSide,
  }));
  for (const m of [streaks, rings]) { m.frustumCulled = false; m.visible = false; m.renderOrder = 5; scene.add(m); }
  const ahead = new THREE.Vector3();
  let rainBusy = false;

  function drizzle(from, floor, { area, duration } = {}, follow = false) {
    if (rainBusy) return null;
    rainBusy = true;
    du.uCentre.value.copy(from); du.uFloor.value = floor;
    du.uBox.value.set(...(area || [18, 9, 18]));
    let age = 0, dur = duration || 22 + rng() * 18;
    streaks.visible = rings.visible = true;
    return {
      update(dt) {
        age += dt;
        const a = envelope(age, dur, 4, 4);
        if (follow) {
          // no `from`: the shower is wherever the walker is, a little ahead
          camera.getWorldDirection(ahead).setY(0).normalize();
          du.uCentre.value.setFromMatrixPosition(camera.matrixWorld).addScaledVector(ahead, du.uBox.value.z * 0.3);
        }
        du.uAlpha.value = a; water.uRain.value = a * 0.75;
        if (age < dur) return true;
        streaks.visible = rings.visible = false; water.uRain.value = 0; rainBusy = false;
        return false;
      },
      end() { dur = Math.min(dur, age + 3); },
    };
  }

  // ---------------- one drop with expanding rings
  const dropMat = new THREE.MeshStandardMaterial({ color: 0xdbe6ee, roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.85 });
  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), dropMat);
  const ringGeo = new THREE.RingGeometry(0.955, 1, 72); ringGeo.rotateX(-Math.PI / 2);
  const ringList = [0, 1, 2].map(() => {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xe8eef2, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    m.visible = false; m.renderOrder = 6; scene.add(m); return m;
  });
  bead.visible = false; scene.add(bead);
  let dropBusy = false, dropSlot = 0;

  function drop(from, floor) {
    if (dropBusy) return null;
    dropBusy = true;
    const start = from.clone(), h = Math.max(0.3, start.y - floor), tHit = Math.sqrt(2 * h / 9.8);
    const slot = water.uDrops.value[dropSlot = (dropSlot + 1) % 3];
    let age = 0, ended = false;
    bead.visible = true;
    return {
      update(dt) {
        age += dt;
        if (age < tHit) {
          const v = 9.8 * age;
          bead.position.set(start.x, start.y - 4.9 * age * age, start.z);
          bead.scale.set(1, 1 + v * 0.55, 1);
        } else {
          bead.visible = false;
          const a = age - tHit;
          slot.set(start.x, start.z, a, Math.max(0, 1 - a / 4.5));
          for (let i = 0; i < 3; i++) {
            const k = a - i * 0.28, m = ringList[i];
            m.visible = k > 0;
            if (k <= 0) continue;
            m.position.set(start.x, floor + 0.016, start.z);
            m.scale.setScalar(0.03 + 0.42 * k * (1 - Math.min(k, 4) * 0.07));
            m.material.opacity = 0.38 * Math.exp(-k * 1.1) * (1 - i * 0.22) * smooth(0, 0.08, k);
          }
        }
        if (age < tHit + 4.5 && !ended) return true;
        bead.visible = false; for (const m of ringList) m.visible = false;
        slot.w = 0; dropBusy = false;
        return false;
      },
      end() { ended = true; },
    };
  }

  // ---------------- moths: erratic orbits round a light
  const MOTHS = 24;
  const mg = new THREE.BufferGeometry();
  // two wings, |x| drives the flap
  mg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.008, -0.026, 0, -0.012, -0.018, 0, 0.012, 0, 0, -0.008, 0.026, 0, -0.012, 0.018, 0, 0.012, 0, 0, -0.008, -0.018, 0, 0.012, 0, 0, 0.01, 0, 0, -0.008, 0, 0, 0.01, 0.018, 0, 0.012], 3));
  const mothMat = new THREE.MeshBasicMaterial({ color: 0xf1dcae, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false });
  const mothMesh = new THREE.InstancedMesh(mg, mothMat, MOTHS);
  mothMesh.frustumCulled = false; mothMesh.visible = false; mothMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < MOTHS; i++) mothMesh.setMatrixAt(i, zero);
  scene.add(mothMesh);
  const moths = Array.from({ length: MOTHS }, (_, id) => ({ id, used: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), home: new THREE.Vector3(), seed: 0, r: 0.3 }));
  let mothLive = 0;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), s = new THREE.Vector3(), p = new THREE.Vector3();

  function mothsAt(from, to, { count, area, duration } = {}) {
    const mine = [];
    const r = area ? area[0] / 2 : 0.4;
    for (const m of moths) {
      if (mine.length >= (count ?? 7)) break;
      if (m.used) continue;
      m.used = true; m.seed = rng() * 100; m.r = r * (0.5 + rng() * 0.8);
      // with `to` the moths share two lamps
      m.home.copy(to && mine.length % 2 ? to : from);
      m.pos.set(m.home.x + (rng() - 0.5) * r * 6, m.home.y - rng() * r * 3, m.home.z + (rng() - 0.5) * r * 6);
      m.vel.set(0, 0, 0);
      mine.push(m);
    }
    mothLive += mine.length;
    let age = 0, dur = duration || 25 + rng() * 20;
    return {
      update(dt, t) {
        age += dt;
        const a = envelope(age, dur, 2, 3);
        for (const m of mine) {
          const i = m.id;
          const k = m.seed;
          // spring to a wandering point beside the lamp, with sudden jerks
          p.set(Math.sin(t * 2.3 + k) + 0.6 * Math.sin(t * 5.1 + k * 3), 0.6 * Math.sin(t * 3.7 + k * 2) + 0.3 * Math.sin(t * 7.9 + k), Math.cos(t * 2.9 + k * 5) + 0.5 * Math.sin(t * 6.3 + k * 7)).multiplyScalar(m.r).add(m.home);
          p.sub(m.pos);
          m.vel.addScaledVector(p, 14 * dt);
          m.vel.x += (rng() - 0.5) * 14 * dt; m.vel.y += (rng() - 0.5) * 11 * dt; m.vel.z += (rng() - 0.5) * 14 * dt;
          m.vel.multiplyScalar(Math.exp(-2.4 * dt));
          if (age > dur - 3) { m.vel.y -= 1.5 * dt; }
          m.pos.addScaledVector(m.vel, dt);
          const flap = Math.sin(t * 38 + k * 9);
          e.set(0.5 * Math.sin(t * 4 + k), Math.atan2(-m.vel.x, -m.vel.z), 0.4 * Math.sin(t * 6 + k));
          // beating wings seen as changing width
          s.set((0.35 + 0.65 * Math.abs(flap)) * a, a, a);
          m4.compose(m.pos, q.setFromEuler(e), s);
          mothMesh.setMatrixAt(i, m4);
        }
        mothMesh.visible = true; mothMesh.instanceMatrix.needsUpdate = true;
        if (age < dur) return true;
        for (const m of mine) { m.used = false; mothMesh.setMatrixAt(m.id, zero); }
        mothLive -= mine.length; mine.length = 0;
        if (!mothLive) mothMesh.visible = false;
        return false;
      },
      end() { dur = Math.min(dur, age + 2); },
    };
  }

  // ---------------- a bird made only of thin drawn lines, inked as it flies
  // template: polylines [x = span, y, z]; |x| beyond the root flaps
  const T = [];
  const line = (pts) => { for (let i = 0; i < pts.length - 1; i++) T.push(pts[i], pts[i + 1]); };
  line([[0, 0.02, -0.5], [0.05, 0.06, -0.38], [0.09, 0.05, -0.15], [0.08, 0, 0.12], [0.02, 0, 0.3]]);
  line([[0, 0.02, -0.5], [-0.05, 0.06, -0.38], [-0.09, 0.05, -0.15], [-0.08, 0, 0.12], [-0.02, 0, 0.3]]);
  line([[0.02, 0, 0.3], [0.2, 0, 0.62], [0, 0, 0.54], [-0.2, 0, 0.62], [-0.02, 0, 0.3]]);
  for (const d of [-1, 1]) {
    const lead = [[0.08, -0.16], [0.4, -0.24], [0.75, -0.26], [1.15, -0.14], [1.55, 0.08]];
    const trail = [[0.08, 0.16], [0.4, 0.18], [0.75, 0.13], [1.15, 0.1], [1.55, 0.08]];
    line(lead.map(([x, z]) => [d * x, 0, z]));
    line(trail.map(([x, z]) => [d * x, 0, z]));
    for (let i = 1; i < 4; i++) line([[d * lead[i][0], 0, lead[i][1]], [d * trail[i][0], 0, trail[i][1]]]);
    // construction lines, as on a drawing sheet
    line([[d * 0.08, 0, 0], [d * 1.75, 0, 0]]);
  }
  line([[0, 0, -0.75], [0, 0, 0.8]]);
  const lg = new THREE.BufferGeometry();
  const lpos = new Float32Array(T.length * 3);
  lg.setAttribute('position', new THREE.BufferAttribute(lpos, 3).setUsage(THREE.DynamicDrawUsage));
  const lineMat = new THREE.LineBasicMaterial({ color: 0xf1e6cd, transparent: true, opacity: 0, depthWrite: false });
  const lineBird = new THREE.LineSegments(lg, lineMat);
  lineBird.frustumCulled = false; lineBird.visible = false; lineBird.name = 'life-linebird';
  scene.add(lineBird);
  let lineBusy = false;

  function linebird(from, to, { duration, scale } = {}) {
    if (lineBusy) return null;
    lineBusy = true;
    const a = from.clone(), b = to.clone(), size = scale || 0.65;
    let age = 0, phase = 0, dur = duration || Math.max(7, a.distanceTo(b) / 2.6);
    // fly head first, but turned so the walker sees the plan of the wings, as drawn on a sheet
    const zAxis = a.clone().sub(b).normalize(), yAxis = new THREE.Vector3(), xAxis = new THREE.Vector3(), basis = new THREE.Matrix4(), eye = new THREE.Vector3();
    lineBird.scale.setScalar(size);
    lineBird.visible = true;
    return {
      update(dt) {
        age += dt;
        const u = age / dur;
        const glide = Math.sin(age * 1.3) > 0.4;
        phase += dt * (glide ? 1 : 2.1) * 6.283;
        const amp = glide ? 0.12 : 0.6;
        const a1 = amp * Math.sin(phase) + 0.08, a2 = amp * 0.7 * Math.sin(phase - 1.1);
        for (let i = 0; i < T.length; i++) {
          let [x, y, z] = T[i];
          const d = Math.abs(x) - 0.08;
          if (d > 0) {
            const d0 = Math.min(d, 0.65), d1 = Math.max(0, d - 0.65);
            x = Math.sign(x) * (0.08 + d0 * Math.cos(a1) + d1 * Math.cos(a1 + a2));
            y += d0 * Math.sin(a1) + d1 * Math.sin(a1 + a2);
          }
          lpos[i * 3] = x; lpos[i * 3 + 1] = y; lpos[i * 3 + 2] = z;
        }
        lg.attributes.position.needsUpdate = true;
        lineBird.position.lerpVectors(a, b, u);
        lineBird.position.y += Math.sin(u * 7) * 0.25 - Math.sin(phase) * amp * 0.06;
        eye.setFromMatrixPosition(camera.matrixWorld).sub(lineBird.position).normalize();
        yAxis.set(0, 0.35, 0).addScaledVector(eye, 1);
        yAxis.addScaledVector(zAxis, -yAxis.dot(zAxis)).normalize();
        xAxis.crossVectors(yAxis, zAxis);
        lineBird.quaternion.setFromRotationMatrix(basis.makeBasis(xAxis, yAxis, zAxis));
        lineBird.rotateZ(0.15 * Math.sin(age * 0.8));
        lg.setDrawRange(0, Math.floor(smooth(0, 0.28, u) * T.length / 2) * 2);
        lineMat.opacity = 0.9 * smooth(0, 0.05, u) * smooth(0, 0.18, 1 - u);
        if (u < 1) return true;
        lineBird.visible = false; lineBusy = false;
        return false;
      },
      end() { dur = Math.min(dur, age + 1.5); },
    };
  }

  return { drizzle, drop, moths: mothsAt, linebird };
}
