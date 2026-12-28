// Drafting linework: screen-space strokes of set pen weights that draw themselves and sink into haze.
import * as THREE from 'three';

export const WHITE = 0xe9e5da, OCHRE = 0xd2a457, PALE = 0x9c9a95, BLUE = 0x6aa6da, RED = 0xd65a46;

export class Pen {
  constructor() { this.a = []; this.b = []; this.t = []; this.w = []; this.c = []; this.col = new THREE.Color(); }
  // t: 0..1 moment in the drawing at which this stroke is laid
  line(p, q, { w = 1, c = WHITE, t = 0, dt = 0.08 } = {}) {
    this.a.push(p[0], p[1], p[2]); this.b.push(q[0], q[1], q[2]); this.t.push(t, dt); this.w.push(w);
    this.col.setHex(c); this.c.push(this.col.r, this.col.g, this.col.b);
  }
  poly(pts, o) { for (let i = 0; i < pts.length - 1; i++) this.line(pts[i], pts[i + 1], o); }
  box(x0, y0, z0, x1, y1, z1, o = {}) {
    const P = (x, y, z) => [x, y, z];
    for (const y of [y0, y1]) this.poly([P(x0, y, z0), P(x1, y, z0), P(x1, y, z1), P(x0, y, z1), P(x0, y, z0)], o);
    for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) this.line(P(x, y0, z), P(x, y1, z), o);
  }
  circle(cx, cy, cz, r, plane, o, n = 28) {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2, u = Math.cos(a) * r, v = Math.sin(a) * r;
      pts.push(plane === 'y' ? [cx + u, cy, cz + v] : plane === 'x' ? [cx, cy + v, cz + u] : [cx + u, cy + v, cz]);
    }
    this.poly(pts, o);
  }
  dashDot(p, q, o) {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    const at = (s) => [0, 1, 2].map((i) => p[i] + (q[i] - p[i]) * Math.min(1, s / L));
    for (let s = 0; s < L; s += 1.1) { this.line(at(s), at(s + 0.72), o); if (s + 0.86 < L) this.line(at(s + 0.86), at(s + 0.94), o); }
  }
  build({ near = 16, far = 62 } = {}) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(this.a), 3));
    g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(this.b), 3));
    g.setAttribute('iT', new THREE.InstancedBufferAttribute(new Float32Array(this.t), 2));
    g.setAttribute('iW', new THREE.InstancedBufferAttribute(new Float32Array(this.w), 1));
    g.setAttribute('iC', new THREE.InstancedBufferAttribute(new Float32Array(this.c), 3));
    g.instanceCount = this.w.length;
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uDraw: { value: 1 }, uRes: { value: new THREE.Vector2(1440, 900) }, uDpr: { value: 1 }, uAlpha: { value: 1 }, uNear: { value: near }, uFar: { value: far } },
      vertexShader: `
        attribute vec3 iA, iB, iC; attribute vec2 iT; attribute float iW;
        uniform vec2 uRes; uniform float uDraw, uDpr;
        varying vec3 vC; varying float vSide, vHalf, vD;
        void main(){
          float k=clamp((uDraw*1.1-iT.x)/iT.y,0.,1.);
          vec4 a=modelViewMatrix*vec4(iA,1.), b=modelViewMatrix*vec4(mix(iA,iB,k),1.);
          if(k<=0.||(a.z>-.1&&b.z>-.1)){ gl_Position=vec4(2.,2.,2.,1.); return; }
          if(a.z>-.1) a.xyz=mix(a.xyz,b.xyz,(a.z+.1)/(a.z-b.z));
          if(b.z>-.1) b.xyz=mix(b.xyz,a.xyz,(b.z+.1)/(b.z-a.z));
          vec4 ca=projectionMatrix*a, cb=projectionMatrix*b;
          vec2 d=(cb.xy/cb.w-ca.xy/ca.w)*uRes*.5; d/=max(length(d),1e-4);
          vec4 c=mix(ca,cb,position.x);
          float dist=-mix(a.z,b.z,position.x);
          // pen weight holds far off and swells a little close to the eye
          float w=max(iW*.55*clamp(9./dist,.8,1.5),.55)*uDpr;
          float half_=w*.5+2.5*uDpr;
          vec2 n=vec2(-d.y,d.x);
          c.xy+=(n*position.y*half_+d*(position.x*2.-1.)*w*.4)/(uRes*.5)*c.w;
          gl_Position=c; vC=iC; vSide=position.y*half_; vHalf=w*.5; vD=dist;
        }`,
      fragmentShader: `
        uniform float uAlpha, uNear, uFar, uDpr; varying vec3 vC; varying float vSide, vHalf, vD;
        void main(){
          float e=abs(vSide);
          float core=clamp(vHalf-e+.5,0.,1.);
          float glow=exp(-max(e-vHalf,0.)/(.8*uDpr))*.07;
          float haze=1.-smoothstep(uNear,uFar,vD)*.93;
          float a=(core+glow*(1.-core))*haze*uAlpha*smoothstep(.15,.9,vD);
          if(a<.004) discard;
          gl_FragColor=vec4(vC*1.12,a);
        }`,
    });
    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false; mesh.renderOrder = 4;
    const size = new THREE.Vector2();
    mesh.onBeforeRender = (r) => {
      const t = r.getRenderTarget();
      if (t) mat.uniforms.uRes.value.set(t.width, t.height); else mat.uniforms.uRes.value.copy(r.getDrawingBufferSize(size));
      mat.uniforms.uDpr.value = r.getPixelRatio();
    };
    return mesh;
  }
}

// stroke letters for the grid bubbles, unit box centred on the origin
export const GLYPH = {
  A: [[[-0.3, -0.45], [0, 0.45], [0.3, -0.45]], [[-0.18, -0.1], [0.18, -0.1]]],
  B: [[[-0.25, -0.45], [-0.25, 0.45], [0.12, 0.45], [0.27, 0.25], [0.12, 0.03], [-0.25, 0.03]], [[0.12, 0.03], [0.3, -0.2], [0.14, -0.45], [-0.25, -0.45]]],
  C: [[[0.28, 0.3], [0.08, 0.45], [-0.16, 0.4], [-0.3, 0.12], [-0.3, -0.15], [-0.15, -0.4], [0.1, -0.45], [0.28, -0.3]]],
  1: [[[-0.18, 0.25], [0.04, 0.45], [0.04, -0.45]], [[-0.18, -0.45], [0.25, -0.45]]],
  2: [[[-0.26, 0.25], [-0.1, 0.45], [0.16, 0.43], [0.27, 0.23], [0.18, 0.02], [-0.28, -0.45], [0.3, -0.45]]],
  3: [[[-0.26, 0.45], [0.26, 0.45], [-0.02, 0.08], [0.22, 0.0], [0.28, -0.22], [0.12, -0.43], [-0.12, -0.45], [-0.28, -0.32]]],
  4: [[[0.14, -0.45], [0.14, 0.45], [-0.3, -0.16], [0.3, -0.16]]],
  5: [[[0.24, 0.45], [-0.2, 0.45], [-0.24, 0.04], [0.08, 0.1], [0.27, -0.07], [0.25, -0.3], [0.06, -0.45], [-0.25, -0.38]]],
  6: [[[0.2, 0.45], [-0.08, 0.28], [-0.25, -0.02], [-0.27, -0.25], [-0.1, -0.45], [0.14, -0.45], [0.28, -0.26], [0.22, -0.05], [0.0, 0.05], [-0.24, -0.08]]],
};
