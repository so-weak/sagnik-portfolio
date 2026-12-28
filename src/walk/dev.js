// Test material (ENGINE): stand-ins while look.js / materials.js / life.js are missing, and two stub
// chapters for checking the chaining (`node tools/walk-shot.mjs --chapter stubA,stubB`).
import * as THREE from 'three';

export const createStandInLife = () => ({ sway() {}, cloth() {}, ripples() {}, update() {}, wind: {} });

// a straight walk, then one that swings aside and climbs back; both must chain without a jump
const stub = (key, len, turn, presetA, presetB) => ({
  key,
  async build({ kit, look, mats }) {
    const group = new THREE.Group();
    const endX = turn ? -6 : 0;
    const path = kit.path(turn
      ? [[0, 0, 1.65, 0], [0.12, 0, 1.65, -0.12 * len], [0.6, -2, 2.2, -0.6 * len], [0.88, endX, 1.65, -0.88 * len], [1, endX, 1.65, -len]]
      : [[0, 0, 1.65, 0], [1, 0, 1.65, -len]], { vh: 700 });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(18, 0.2, len), await mats.get('wetpaving'));
    floor.position.set(0, -0.1, -len / 2); floor.receiveShadow = true;
    const list = [];
    for (let z = 3; z < len; z += 6) for (const x of [-4.5, 4.5]) list.push(new THREE.Matrix4().makeTranslation(x, 3, -z));
    group.add(floor, kit.instances(new THREE.BoxGeometry(0.7, 6, 0.7), await mats.get('steelblack'), list));
    group.add(kit.redLine([[0, 0], [0, -0.6 * len], [endX, -0.88 * len], [endX, -len]]), kit.reflectFloor({ x0: -9, x1: 9, z0: -len, z1: 0 }, { roughness: 0.3 }));
    const plan = kit.planLines([[[-4, -8], [4, -8], [4, -20], [-4, -20], [-4, -8]]]);
    const flock = kit.birds(20); flock.position.set(0, 9, -30);
    const box = kit.edges(new THREE.BoxGeometry(3, 3, 3), { color: 0xffffff }); box.position.set(3, 1.5, -26);
    const tag = kit.label('A', { bubble: true }); tag.position.set(-1.6, 1.2, -9);
    group.add(plan, flock, box, tag);
    const a = new THREE.Vector3();
    return {
      group,
      cam(p, out) {
        path(p, out.pos);
        path(Math.min(1, p + 0.002), out.look).sub(path(Math.max(0, p - 0.002), a)).setY(0).normalize().multiplyScalar(10).add(out.pos);
        out.fov = 55;
      },
      look: (p) => look.mix(presetA, presetB, kit.smooth(0.1, 0.9, p)),
      update(p) { plan.draw = kit.smooth(0.05, 0.5, p); },
    };
  },
});
export const stubA = stub('stubA', 84, true, 'evening', 'teal');
export const stubB = stub('stubB', 84, false, 'teal', 'rose');
