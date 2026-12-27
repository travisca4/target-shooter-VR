/* Every look the game can have. A theme changes colours, scenery, target shapes and the blaster sound.
   Target sizes, speeds and points stay the same in all of them, so scores can be compared. */
import * as THREE from 'three';
import { rnd, cyl, ball, box, cone, ring, slab, part, join } from './shapes.js';

const starPoints = [...Array(10)].map((_, i) => {
  const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? 0.2 : 0.46;
  return [Math.cos(a) * r, Math.sin(a) * r];
});

/* ---------- Targets the themes share ---------- */
const disc = colors => join(colors.map((c, i) => part(cyl(0.6 - i * 0.12, 0.6 - i * 0.12, 0.08, 28), c, [0, 0, i * 0.012], [Math.PI / 2, 0, 0])));
const eyes = (x, y, z, r = 0.07) => [-1, 1].flatMap(k => [
  part(ball(r, 8, 6), '#ffffff', [k * x, y, z]), part(ball(r / 2, 8, 6), '#17264d', [k * (x - 0.01), y - 0.01, z + r * 0.85])]);
const star = color => join([part(slab(starPoints, 0.1), color)]);
// The one not to hit always has spikes and an angry face, whatever the theme.
const prickle = (body, spike) => join([part(ball(0.32), body), ...eyes(0.11, 0.08, 0.28),
  part(box(0.16, 0.03, 0.03), '#17264d', [-0.12, 0.17, 0.3], [0, 0, -0.45]), part(box(0.16, 0.03, 0.03), '#17264d', [0.12, 0.17, 0.3], [0, 0, 0.45]),
  ...[...Array(22)].map((_, i) => {
    const y = 1 - (i + 0.5) / 11, r = Math.sqrt(1 - y * y), a = i * 2.4;
    const d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d));
    return part(cone(0.06, 0.2, 5), spike, d.multiplyScalar(0.38).toArray(), [e.x, e.y, e.z]);
  }).filter(p => { p.geo.computeBoundingBox(); return p.geo.boundingBox.max.z < 0.42; })]);
const saucer = (hull, dome, a, b) => join([part(ball(0.55), hull, [0, 0, 0], [0, 0, 0], [1, 0.28, 1]), part(ball(0.27), dome, [0, 0.12, 0]),
  ...[...Array(8)].map((_, i) => part(ball(0.06, 8, 6), i % 2 ? a : b, [Math.cos(i * Math.PI / 4) * 0.52, 0, Math.sin(i * Math.PI / 4) * 0.52]))]);
// Wide ground whose far edge fades into the sky.
const ground = (y, from, to) => [...Array(8)].map((_, i) => {
  const r = 10 + (7 - i) ** 1.6 * 4.3;
  return part(cyl(r, r, 0.1, 40), new THREE.Color(from).lerp(new THREE.Color(to), (7 - i) / 7), [0, y + i * 0.06, 0]);
});

/* ---------- Lantern sky ---------- */
const carnival = {
  id: 'carnival', name: 'Carnival', title: 'Lantern Sky Range',
  sky: [[-1, '#4a3a6b'], [-0.25, '#b9617c'], [0.02, '#ffa877'], [0.16, '#d86f86'], [0.42, '#4b4a8f'], [1, '#14224a']],
  dots: { color: '#fff4dc', count: 420, low: 0.3 },
  light: ['#cfdcff', '#d9805f', 2.1, '#ffd9a8', 1.8],
  ui: { fill: '#17264d', edge: '#ffcf5c', label: '#7fe0d0' },
  tiles: ['#ffe1d2', '#ffc9b0', '#ffd98a', '#ffb7a1', '#fff4dc'], frame: '#e8505b', bulb: '#ffcf5c', shard: '#ffd2b5',
  pew: [980, 240, 'triangle'],
  tint: { saucer: '#9fdcff', star: '#ffcf5c', prickle: '#c77be8' },
  targets: () => ({
    disc: disc(['#e8505b', '#fff4dc', '#3d8fd1', '#fff4dc', '#ffcf5c']),
    saucer: saucer('#9fb4d8', '#7fe0d0', '#ffcf5c', '#e8505b'), star: star('#ffc933'), prickle: prickle('#7b3fa0', '#c77be8'),
    balloon: ['#e8505b', '#3d8fd1', '#7fe0d0', '#f2994a', '#f7a8c4'].map(c => ({ color: c, geo: join([
      part(ball(0.36, 18, 14), c, [0, 0, 0], [0, 0, 0], [1, 1.18, 1]), part(cone(0.07, 0.1), c, [0, -0.46, 0]),
      part(ball(0.07, 8, 6), '#ffffff', [-0.13, 0.17, 0.27]), part(cyl(0.008, 0.008, 0.7, 4), '#fff4dc', [0, -0.85, 0])]) })),
  }),
  scenery() {
    const s = [], l = [], cols = ['#ffcf5c', '#ff8a73', '#7fe0d0', '#fff4dc'];
    for (let i = 0; i <= 48; i++) l.push(part(ball(0.13, 10, 8), cols[i % 4], [(i / 24 - 1) * 10, 7.4 - Math.abs(Math.sin(i / 16 * Math.PI)) * 1.1, -13.5]));
    const isle = (x, y, z, r, tent) => {
      s.push(part(cyl(r, r * 0.92, r * 0.18, 14), '#4fae8b', [x, y, z]), part(cyl(r * 0.9, r * 0.12, r * 1.3, 9), '#7a4f78', [x, y - r * 0.72, z]));
      if (tent) {
        for (let i = 0; i < 12; i++) {
          const a = i / 12 * Math.PI * 2, w = Math.PI / 6;
          s.push(part(new THREE.CylinderGeometry(r * 0.42, r * 0.42, r * 0.4, 1, 1, true, a, w), i % 2 ? '#fff4dc' : tent, [x, y + r * 0.29, z]));
          s.push(part(new THREE.CylinderGeometry(0.01, r * 0.54, r * 0.42, 1, 1, true, a, w), i % 2 ? '#fff4dc' : tent, [x, y + r * 0.69, z]));
        }
        l.push(part(ball(r * 0.06, 8, 6), '#ffcf5c', [x, y + r * 0.93, z]));
      }
      for (let i = 0; i < 4; i++) {
        const a = rnd(0, 6.28), d = r * 0.75;
        s.push(part(cone(r * 0.1, r * 0.36, 6), '#2f8374', [x + Math.cos(a) * d, y + r * 0.26, z + Math.sin(a) * d]));
      }
    };
    isle(-17, -2.5, -25, 5, '#e8505b'); isle(18, -1, -28, 5.5, '#3d8fd1'); isle(1, -8, -34, 8, '#f2994a');
    isle(-33, 4, -36, 5, '#7b61c4'); isle(34, 7, -40, 5); isle(-26, -3, 12, 6, '#3d8fd1'); isle(24, -2, 16, 6, '#e8505b'); isle(0, -5, 32, 7);
    const puff = [part(ball(1.6), '#ffe1d2', [0, 0, 0], [0, 0, 0], [1, 0.6, 1]), part(ball(1.2), '#ffd3cb', [1.7, -0.12, 0.2], [0, 0, 0], [1, 0.6, 1]), part(ball(1.1), '#ffd3cb', [-1.6, -0.15, 0], [0, 0, 0], [1, 0.6, 1]),
      part(ball(0.8), '#ffc4c2', [2.9, -0.27, 0], [0, 0, 0], [1, 0.6, 1]), part(ball(0.7), '#ffc4c2', [-2.7, -0.27, 0], [0, 0, 0], [1, 0.6, 1])];
    return { s, l, drift: puff, height: [-9, 1], speed: 0.25 };
  },
};

/* ---------- Coral reef ---------- */
const reef = {
  id: 'reef', name: 'Reef', title: 'Coral Reef Range',
  sky: [[-1, '#0d4f73'], [-0.12, '#0f6f93'], [0.02, '#1c93b0'], [0.35, '#3fc4cf'], [0.75, '#a5f0e4'], [1, '#e6fff4']],
  dots: { color: '#d8fff6', count: 260, low: -0.15, near: true },
  light: ['#d6fff8', '#2f7f96', 2.4, '#fff3c9', 1.4],
  ui: { fill: '#0b3a55', edge: '#ff9e80', label: '#8ff0df' },
  tiles: ['#7fd6cf', '#a4e8dc', '#5cc0c7', '#f6dfb0', '#8fd9e8'], frame: '#ff7f6a', bulb: '#fff2cf', shard: '#a4e8dc',
  pew: [330, 1050, 'sine'],
  tint: { saucer: '#ffd84a', star: '#ffb03a', prickle: '#ff5d8f' },
  targets: () => ({
    disc: disc(['#ff7f6a', '#fff2cf', '#0f7f9c', '#fff2cf', '#ffd84a']),
    // a little submarine
    saucer: join([part(ball(0.36), '#ffd84a', [0, 0, 0], [0, 0, 0], [1.5, 0.85, 0.85]), part(cyl(0.12, 0.15, 0.2, 14), '#ffb03a', [0, 0.34, 0]), part(cyl(0.02, 0.02, 0.2, 6), '#e6fff4', [0.05, 0.5, 0]),
      ...[-0.25, 0, 0.25].flatMap(x => [1, -1].map(k => part(ball(0.085, 10, 8), '#8ff0ff', [x, 0.03, k * (0.29 - Math.abs(x) * 0.12)]))),
      part(box(0.04, 0.4, 0.1), '#ff7f6a', [-0.58, 0, 0]), part(box(0.04, 0.1, 0.4), '#ff7f6a', [-0.58, 0, 0])]),
    star: star('#ffa62b'), prickle: prickle('#5b2a86', '#ff5d8f'),
    // jellyfish
    balloon: ['#ff9ecb', '#c8a2ff', '#fff2a8', '#ffb38a'].map(c => ({ color: c, geo: join([
      part(new THREE.SphereGeometry(0.38, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), c, [0, -0.02, 0], [0, 0, 0], [1, 1.1, 1]), part(cyl(0.38, 0.33, 0.06, 18), '#ffffff', [0, -0.05, 0]), ...eyes(0.12, 0.12, 0.33, 0.055),
      ...[...Array(7)].map((_, i) => part(cyl(0.028, 0.012, 0.5 + (i % 3) * 0.12, 5), c, [Math.cos(i * 0.9) * 0.22, -0.34, Math.sin(i * 0.9) * 0.22], [0, 0, (i % 2 ? 1 : -1) * 0.12]))]) })),
  }),
  scenery() {
    const s = [], l = ground(-7, '#e9cf9c', '#138199');
    const coral = (x, z, h, c) => { // branching coral
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4, t = 0.18 + (i % 3) * 0.17, k = h * (0.55 + (i % 4) * 0.14);
        s.push(part(cyl(h * 0.035, h * 0.075, k, 7).translate(0, k / 2, 0), c, [x, -6.7, z], [Math.cos(a) * t, 0, Math.sin(a) * t]));
        const top = new THREE.Vector3(0, k, 0).applyEuler(new THREE.Euler(Math.cos(a) * t, 0, Math.sin(a) * t));
        s.push(part(ball(h * 0.075, 8, 6), c, [x + top.x, -6.7 + top.y, z + top.z]));
      }
    };
    const kelp = (x, z, h) => { for (let i = 0; i < h; i++) s.push(part(ball(0.6, 8, 6), i % 2 ? '#2fa36b' : '#48bf7c', [x + Math.sin(i * 0.9) * 0.4, -6.4 + i * 1.05, z], [0, 0, i % 2 ? 0.4 : -0.4], [0.45, 1.15, 0.25])); };
    const rock = (x, z, r) => s.push(part(new THREE.DodecahedronGeometry(r), '#4f7f94', [x, -6.8 + r * 0.3, z], [x, z, 0], [1.2, 0.8, 1]), part(new THREE.DodecahedronGeometry(r * 0.6), '#6b9aa8', [x + r, -6.8, z + r * 0.5], [z, 0, x]));
    const cs = ['#ff6f7d', '#ff9e5e', '#d676d9', '#ffd166', '#ff8fb8'];
    [[-11, -19, 6], [-5, -24, 4], [4, -20, 3.4], [11, -22, 6.5], [18, -28, 7], [-19, -29, 8], [0, -31, 7], [-28, -18, 7], [29, -16, 6], [-12, 16, 6], [14, 18, 7]].forEach(([x, z, h], i) => coral(x, z, h, cs[i % 5]));
    [[-15, -24, 13], [-14, -25.5, 9], [14.5, -26, 14], [16, -27, 10], [-24, -34, 17], [25, -34, 16], [7, -36, 12], [20, 14, 12], [-20, 14, 12]].forEach(k => kelp(...k));
    [[-8, -26, 2.6], [8, -28, 3.2], [22, -24, 3], [-22, -23, 3.4], [2, -40, 5]].forEach(k => rock(...k));
    // treasure chest
    s.push(part(box(2.6, 1.3, 1.7), '#9a5b34', [0.5, -6, -18]), part(cyl(0.85, 0.85, 2.6, 14), '#b56f3f', [0.5, -5.1, -18.6], [0, 0, Math.PI / 2], [1, 1, 0.8]),
      ...[-1, 0, 1].map(k => part(box(0.16, 1.36, 1.76), '#ffd166', [0.5 + k * 1.1, -6, -18])));
    for (let i = 0; i < 16; i++) l.push(part(cyl(0.2, 0.2, 0.06, 12), '#ffe27a', [0.5 + rnd(-1.1, 1.1), -5.25 + rnd(0, 0.15), -17.5 + rnd(-0.2, 0.5)], [rnd(0.6, 1.8), 0, rnd(-1, 1)]));
    // a school of fish
    const drift = [];
    [[0, 0, 0], [-1.5, 0.7, 0.4], [-1.6, -0.6, -0.4], [-3, 0.1, 0.5], [-3.2, 1.2, -0.2], [-4.4, -0.6, 0.1]].forEach(([x, y, z], i) => {
      const c = i % 2 ? '#ffd84a' : '#ff8a4c';
      drift.push(part(ball(0.5, 10, 8), c, [x, y, z], [0, 0, 0], [1, 0.6, 0.35]), part(cone(0.32, 0.5, 4), c, [x - 0.6, y, z], [0, 0, -Math.PI / 2], [1, 1, 0.3]),
        part(ball(0.06, 6, 5), '#0b3a55', [x + 0.3, y + 0.08, z + 0.16]), part(ball(0.06, 6, 5), '#0b3a55', [x + 0.3, y + 0.08, z - 0.16]));
    });
    return { s, l, drift, height: [-3, 9], speed: 1.1, face: true };
  },
};

/* ---------- Deep space ---------- */
const space = {
  id: 'space', name: 'Space', title: 'Deep Space Range',
  sky: [[-1, '#0a0b22'], [-0.3, '#1a1240'], [0, '#3a1b5e'], [0.2, '#2a1a56'], [0.5, '#120f33'], [1, '#07081a']],
  dots: { color: '#ffffff', count: 1300, low: -1 },
  light: ['#c9d2ff', '#5a3f8f', 1.9, '#fff0d6', 2.4],
  ui: { fill: '#120f33', edge: '#59e3ff', label: '#ff9af0' },
  tiles: ['#aeb8d6', '#8f9bc2', '#c9d0e6', '#7b87b3', '#a0e8f5'], frame: '#59508f', bulb: '#59e3ff', shard: '#c9d0e6',
  pew: [1700, 180, 'sawtooth'],
  tint: { saucer: '#7dffb0', star: '#ffe45c', prickle: '#ff6a4d' },
  targets: () => ({
    disc: disc(['#ff4fa3', '#f4f6ff', '#4b5bff', '#f4f6ff', '#59e3ff']),
    saucer: saucer('#d5dcf2', '#7dffb0', '#ff4fa3', '#ffe45c'), star: star('#ffe45c'), prickle: prickle('#454a63', '#ff6a4d'),
    // small ringed planets
    balloon: [['#ff8f5a', '#ffd9a0'], ['#5ab8ff', '#e3f3ff'], ['#b57bff', '#ffc2f4'], ['#6fe39a', '#f3ffb8']].map(([c, r]) => ({ color: c, geo: join([
      part(ball(0.36, 18, 14), c), part(cyl(0.363, 0.363, 0.07, 18), r, [0, 0.03, 0]), part(ring(0.5, 0.035, 28), r, [0, 0, 0], [Math.PI / 2 - 0.35, 0.25, 0], [1, 1, 0.5])]) })),
  }),
  scenery() {
    const s = [], l = [];
    // ringed giant, moon and a far blue world
    s.push(part(ball(11, 32, 24), '#e58a5f', [27, 13, -62]), ...[[-6, '#f4b27f'], [-1.5, '#c96a57'], [3, '#f7c795'], [7, '#d97b5b']].map(([y, c]) =>
      part(cyl(Math.sqrt(122.5 - (y + 0.7) ** 2), Math.sqrt(122.5 - (y - 0.7) ** 2), 1.4, 32), c, [27, 13 + y, -62])),
    part(ring(16, 0.9, 48), '#ffdcae', [27, 13, -62], [1.25, 0.25, 0], [1, 1, 0.15]), part(ring(18.6, 0.6, 48), '#c79bd6', [27, 13, -62], [1.25, 0.25, 0], [1, 1, 0.15]));
    s.push(part(ball(5, 24, 18), '#b9bfd6', [-26, 12, -46]), ...[[-1.5, 2, 1.1], [1.6, 0.4, 0.8], [-0.6, -1.9, 0.9], [2, 2.6, 0.6], [-3, -0.3, 0.6]].map(([x, y, r]) => {
      const d = new THREE.Vector3(x, y, Math.sqrt(25 - x * x - y * y));
      return part(ball(r, 12, 8), '#8f96b5', [-26 + d.x * 0.93, 12 + d.y * 0.93, -46 + d.z * 0.93]);
    }), part(ball(7, 28, 20), '#3d7fe0', [-20, -18, -52]), part(ball(7.2, 9, 7), '#58c48a', [-20.3, -18, -52.4], [0.5, 0.4, 0.3]), part(ball(8, 24, 18), '#8d63d6', [25, 0, 48]));
    // space station
    const at = (x, y, z) => [x * 0.8 - 1, y * 0.8 - 5.6, z * 0.8 - 27];
    const st = (g, c, p, r) => s.push(part(g, c, at(...p), r, [0.8, 0.8, 0.8]));
    st(cyl(1.3, 1.3, 7, 18), '#e3e8f7', [0, 0, 0], [0, 0, Math.PI / 2]); st(cyl(1.36, 1.36, 0.5, 18), '#ff4fa3', [1.6, 0, 0], [0, 0, Math.PI / 2]); st(cyl(1.36, 1.36, 0.5, 18), '#4b5bff', [-1.6, 0, 0], [0, 0, Math.PI / 2]);
    st(ball(1.7), '#c9d0e6', [0, 0, 0]); st(cone(1.3, 1.6, 18), '#c9d0e6', [4.3, 0, 0], [0, 0, -Math.PI / 2]); st(cyl(0.12, 0.12, 5, 8), '#c9d0e6', [0, 3, 0]);
    for (const k of [-1, 1]) { st(box(0.2, 0.2, 9), '#c9d0e6', [k * 2.6, 0, 0]); for (const z of [-1, 1]) for (let i = 0; i < 3; i++) st(box(2.4, 0.08, 1.05), i % 2 ? '#3f63d9' : '#3552bd', [k * 2.6, 0, z * (2.4 + i * 1.15)], [0.6, 0, 0]); }
    st(ring(4.2, 0.28, 36), '#f4f6ff', [0, 0, 0], [0, Math.PI / 2, 0]);
    for (let i = 0; i < 6; i++) l.push(part(ball(0.2, 8, 6), '#ffe45c', at(-2.5 + i, 0.3, 1.25)));
    l.push(part(ball(0.32, 8, 6), '#ff4fa3', at(0, 5.6, 0)));
    // rocks
    const rocks = (x, y, z, r) => s.push(part(new THREE.DodecahedronGeometry(r), '#7a6a8f', [x, y, z], [x, y, z], [1.2, 0.85, 1]), part(new THREE.DodecahedronGeometry(r * 0.55), '#94839f', [x + r * 0.7, y + r * 0.4, z], [y, x, 0]));
    [[-15, -3, -24, 2.2], [15, -4, -22, 2], [-10, 7.5, -30, 1.3], [20, 3, -34, 1.8], [-21, 2, -32, 1.6], [10, -9, -28, 2.6], [-18, 4, 18, 3], [16, -4, 20, 3]].forEach(r => rocks(...r));
    // a drifting rocket
    const drift = [part(cyl(0.5, 0.5, 2, 14), '#f4f6ff', [0, 0, 0], [0, 0, Math.PI / 2]), part(cone(0.5, 1, 14), '#ff4fa3', [1.5, 0, 0], [0, 0, -Math.PI / 2]), part(ball(0.26, 10, 8), '#59e3ff', [0.4, 0.1, 0.36]),
      part(box(0.8, 1.7, 0.1), '#4b5bff', [-0.9, 0, 0]), part(box(0.8, 0.1, 1.7), '#4b5bff', [-0.9, 0, 0]), part(cone(0.34, 1.4, 10), '#ffb03a', [-1.8, 0, 0], [0, 0, Math.PI / 2])];
    return { s, l, drift, height: [-12, 14], speed: 1.6, count: 5, face: true };
  },
};

/* ---------- Spooky night ---------- */
const spooky = {
  id: 'spooky', name: 'Spooky', title: 'Spooky Night Range',
  sky: [[-1, '#170f2e'], [-0.1, '#2b1a4d'], [0.01, '#6b3f8f'], [0.14, '#4c2f7d'], [0.45, '#241a52'], [1, '#0d0b26']],
  dots: { color: '#e9ddff', count: 380, low: 0.2 },
  light: ['#c7b8ff', '#5b3f86', 2.2, '#fff0c2', 1.5],
  ui: { fill: '#231541', edge: '#ff9a3d', label: '#b6f56b' },
  tiles: ['#6f5a9c', '#8671b5', '#5d4a88', '#9a86c7', '#ff9a3d'], frame: '#3c2a66', bulb: '#b6f56b', shard: '#9a86c7',
  pew: [620, 150, 'square'],
  tint: { saucer: '#b08cff', star: '#ffd45c', prickle: '#a6e84f' },
  targets: () => ({
    disc: disc(['#ff8a2b', '#fff3d6', '#6a3fb5', '#fff3d6', '#b6f56b']),
    // a spinning witch's hat
    saucer: join([part(cyl(0.55, 0.55, 0.05, 24), '#7a52d1', [0, -0.18, 0]), part(cone(0.32, 0.7, 20), '#8d63e6', [0, 0.18, 0]), part(cyl(0.3, 0.325, 0.12, 20), '#ff8a2b', [0, -0.1, 0]), part(box(0.16, 0.14, 0.04), '#ffd45c', [0, -0.1, 0.32])]),
    // a crescent moon
    star: join([part(slab([...[...Array(17)].map((_, i) => { const a = 0.9 + i / 16 * 4.48; return [Math.cos(a) * 0.46 + 0.08, Math.sin(a) * 0.46]; }),
      ...[...Array(11)].map((_, i) => { const a = 5.05 - i / 10 * 3.82; return [Math.cos(a) * 0.36 + 0.24, Math.sin(a) * 0.36]; })], 0.1), '#ffd45c')]),
    prickle: prickle('#3f7a2c', '#a6e84f'),
    // friendly ghosts
    balloon: ['#ffffff', '#d9ccff', '#c9fff0', '#ffd9ec'].map(c => ({ color: c, geo: join([
      part(ball(0.34, 18, 14), c, [0, 0.08, 0]), part(cyl(0.34, 0.38, 0.4, 18), c, [0, -0.14, 0]),
      ...[...Array(6)].map((_, i) => part(ball(0.125, 8, 6), c, [Math.cos(i * Math.PI / 3) * 0.26, -0.35, Math.sin(i * Math.PI / 3) * 0.26])),
      part(ball(0.13, 8, 6), c, [-0.38, -0.02, 0.1]), part(ball(0.13, 8, 6), c, [0.38, -0.02, 0.1]),
      part(ball(0.06, 10, 8), '#231541', [-0.12, 0.13, 0.3], [0, 0, 0], [1, 1.4, 0.6]), part(ball(0.06, 10, 8), '#231541', [0.12, 0.13, 0.3], [0, 0, 0], [1, 1.4, 0.6]),
      part(ball(0.05, 10, 8), '#ff7aa8', [0, -0.02, 0.335], [0, 0, 0], [1.4, 0.8, 0.5])]) })),
  }),
  scenery() {
    const s = [], l = ground(-6, '#3d6b52', '#5a357d');
    l.push(part(ball(8, 32, 24), '#fff0bd', [-24, 23, -72]), part(ball(1.5, 12, 8), '#f0d99a', [-26, 26, -65.1]), part(ball(1, 12, 8), '#f0d99a', [-21, 21, -64.6]), part(ball(0.8, 12, 8), '#f0d99a', [-27.5, 20.5, -65.4]));
    const hill = (x, z, r, c = '#4a7d5c') => s.push(part(ball(r, 20, 12), c, [x, -6.4, z], [0, 0, 0], [1.4, 0.45, 1]));
    const house = (x, y, z, k, wall, roof) => { // crooked, with warm windows
      const b = (g, c, p, r = [0, 0, 0], list = s) => list.push(part(g, c, [x + p[0] * k, y + p[1] * k, z + p[2] * k], r, [k, k, k]));
      b(box(3, 2.6, 2.4), wall, [0, 1.3, 0], [0, 0, 0.03]); b(cone(2.5, 1.7, 4), roof, [0, 3.4, 0], [0, Math.PI / 4, 0.03]);
      b(box(1.3, 4.6, 1.3), wall, [1.7, 2.3, 0.4], [0, 0, -0.06]); b(cone(1.2, 2.2, 4), roof, [1.85, 5.6, 0.4], [0, Math.PI / 4, -0.1]);
      b(box(0.5, 1.3, 0.5), wall, [-0.9, 3.9, 0]); b(box(0.7, 1.2, 0.1), '#231541', [-0.2, 0.6, 1.22]);
      for (const [wx, wy, wz] of [[-1, 1.6, 1.24], [0.6, 1.7, 1.24], [1.75, 3.6, 1.08], [1.7, 1.6, 1.08]]) b(box(0.5, 0.65, 0.06), '#ffc14d', [wx, wy, wz], [0, 0, 0.05], l);
    };
    const tree = (x, y, z, k) => {
      s.push(part(cyl(0.16 * k, 0.36 * k, 3.4 * k, 7), '#3a2550', [x, y + 1.7 * k, z], [0, 0, 0.08]));
      for (const [h, a, n] of [[2, 1, 1.8], [2.5, -0.9, 1.9], [3.1, 0.5, 1.5], [3.1, -0.4, 1.4], [1.6, -1.2, 1.2]])
        s.push(part(cyl(0.03 * k, 0.12 * k, n * k, 5).translate(0, n * k / 2, 0), '#3a2550', [x - h * 0.08 * k, y + h * k, z], [0, 0, a]));
    };
    const pumpkin = (x, y, z, r) => {
      for (let i = 0; i < 6; i++) s.push(part(ball(r * 0.6, 10, 8), i % 2 ? '#ff8a2b' : '#f27a1a', [x + Math.cos(i * 1.047) * r * 0.45, y, z + Math.sin(i * 1.047) * r * 0.45], [0, 0, 0], [1, 1.25, 1]));
      s.push(part(cyl(r * 0.09, r * 0.14, r * 0.5, 6), '#5c8a3a', [x, y + r * 0.9, z], [0, 0, 0.3]));
      for (const k of [-1, 1]) l.push(part(cone(r * 0.2, r * 0.32, 3), '#ffe27a', [x + k * r * 0.32, y + r * 0.2, z + r * 1.02], [0, 0, 0], [1, 1, 0.3]));
      l.push(part(box(r * 0.75, r * 0.14, r * 0.1), '#ffe27a', [x, y - r * 0.25, z + r * 1.04]));
    };
    hill(-16, -28, 8); hill(17, -30, 9); hill(0, -42, 13, '#3f6b57'); hill(-30, -38, 9, '#3f6b57'); hill(32, -40, 10, '#3f6b57'); hill(-20, 20, 8); hill(18, 22, 8);
    house(-16.5, -3.1, -27, 1.15, '#6a4f9e', '#33225c'); house(17, -2.7, -30, 1.3, '#57628f', '#3a2145'); house(1, -1.2, -42, 1.1, '#6a4f9e', '#33225c'); house(18, -3, 22, 1.2, '#6a4f9e', '#33225c');
    [[-9, -6, -21, 1.3], [10.5, -6, -23, 1.5], [-23, -4, -30, 1.4], [25, -4, -32, 1.6], [7, -3, -40, 1.3], [-20, -4, 18, 1.5]].forEach(t => tree(...t));
    [[-5, -5, -17, 0.9], [-2.6, -5.2, -18.5, 0.6], [4.6, -4.9, -17.5, 1], [7.4, -5.2, -19, 0.65], [0.6, -5, -23, 0.9], [-12, -4.9, -19, 1]].forEach(p => pumpkin(...p));
    for (let i = 0; i < 9; i++) s.push(part(box(0.9, 1.3, 0.25), '#8b86ad', [-7 + i * 1.9, -5.3, -25 - (i % 3) * 1.6], [0, 0, (i % 3 - 1) * 0.12]), part(cyl(0.45, 0.45, 0.25, 14), '#8b86ad', [-7 + i * 1.9, -4.65, -25 - (i % 3) * 1.6], [Math.PI / 2, 0, 0]));
    // a flutter of bats
    const drift = [];
    const wing = [[0, 0.12], [0.5, 0.34], [1.05, 0.12], [0.8, -0.02], [0.62, -0.16], [0.42, -0.04], [0.24, -0.18], [0, -0.08]];
    [[0, 0, 0], [-2, 1, 0.5], [-2.3, -0.8, -0.5], [-4.2, 0.4, 0]].forEach(([x, y, z]) => {
      drift.push(part(ball(0.2, 8, 6), '#1b1033', [x, y, z]), part(cone(0.06, 0.18, 4), '#1b1033', [x - 0.1, y + 0.2, z]), part(cone(0.06, 0.18, 4), '#1b1033', [x + 0.1, y + 0.2, z]));
      for (const k of [1, -1]) drift.push(part(slab(wing, 0.02), '#1b1033', [x + k * 0.12, y, z], [0, k > 0 ? 0 : Math.PI, 0]));
      for (const k of [1, -1]) for (const f of [1, -1]) drift.push(part(ball(0.035, 6, 5), '#ffd45c', [x + k * 0.08, y + 0.05, z + f * 0.18]));
    });
    return { s, l, drift, height: [2, 15], speed: 1.3 };
  },
};

export const THEMES = [carnival, reef, space, spooky];
