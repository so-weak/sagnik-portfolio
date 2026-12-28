import * as THREE from 'three';
import { BG_VERT, BG_FRAG } from './shaders.js';

export function createBackground(globals) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    vertexShader: BG_VERT, fragmentShader: BG_FRAG, uniforms: globals.uniforms, depthTest: false, depthWrite: false,
  }));
  m.frustumCulled = false;
  m.renderOrder = -1000;
  return m;
}
