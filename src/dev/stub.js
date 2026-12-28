// Stand-in model for testing the kit before the real ones land.
export default function build(kit) {
  const { THREE } = kit;
  const group = new THREE.Group();
  const base = kit.part('base', { width: 1.3 });
  base.box(16, 0.6, 11, 0, 0, 0, { tone: 1 });
  base.box(7, 6, 5, -3.5, 0.6, -1, { tone: 0 });
  base.box(7.6, 0.4, 5.6, -3.5, 6.6, -1, { tone: 2 });
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) base.box(0.9, 1.1, 0.15, -6 + i * 1.6, 1.3 + j * 1.8, 1.56, { tone: 7 });
  base.extrude([[0, -2], [6, -3], [7, 2], [2, 4]], 3.2, 0, 0.6, 0, { tone: 8 });
  base.cyl(1.4, 1.4, 5, 24, 5.5, 0.6, -3.5, { tone: 0 });
  base.cyl(0, 2, 2, 24, 5.5, 5.6, -3.5, { tone: 6 });
  base.tube([[-8, 1, 5], [-4, 3, 5.4], [0, 1.5, 5], [4, 3, 4.6], [8, 1, 4]], 0.18, { tone: 3 });
  for (let i = 0; i <= 6; i++) base.beam([-7 + i, 0.6, 3.5], [-7 + i, 2.2, 3.5], 0.14, 0.14, { tone: 2 });
  base.beam([-7, 2.2, 3.5], [-1, 2.2, 3.5], 0.18, 0.12, { tone: 5 });
  base.geo(new THREE.IcosahedronGeometry(1.5, 0), new THREE.Matrix4().makeTranslation(4.5, 5.3, 2), { tone: 4 });
  base.geo(new THREE.SphereGeometry(1.1, 24, 16), new THREE.Matrix4().makeTranslation(1, 5, 1.5), { tone: 0 });
  base.circle(9.5, 0, 0.02, 0);
  base.line([[-11, 0.02, 7], [11, 0.02, 7]]);
  base.build();
  group.add(base.group);
  return {
    group,
    cams: [{ p: 0, pos: [22, 17, 30], look: [0, 2.6, 0] }, { p: 1, pos: [0, 34, 14], look: [0, 1, 0] }],
    labels: [{ text: 'Base', part: 'base', at: [5.5, 7.6, -3.5], show: [0, 1], side: 'right' }],
    update({ enter }) {
      base.draw = kit.smooth(0, 0.7, enter);
      base.fill = kit.smooth(0.4, 1, enter);
    },
  };
}
