/* Small helpers for building coloured shapes. */
import * as THREE from 'three';

export const rnd = (a, b) => a + Math.random() * (b - a);
export const cyl = (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n);
export const ball = (r, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b);
export const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
export const cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n);
export const ring = (r, t, n = 24) => new THREE.TorusGeometry(r, t, 8, n);
// A flat outline, given as [x, y] points, made `depth` thick.
export function slab(points, depth) {
  const s = new THREE.Shape();
  points.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y));
  return new THREE.ExtrudeGeometry(s, { depth, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 }).translate(0, 0, -depth / 2);
}

export function part(geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale));
  return { geo: (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(m), color: new THREE.Color(color) };
}
// Join coloured shapes into one mesh, which keeps the headset fast.
export function join(parts) {
  const count = parts.reduce((n, p) => n + p.geo.attributes.position.count, 0);
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), col = new Float32Array(count * 3);
  let at = 0;
  for (const { geo, color } of parts) {
    pos.set(geo.attributes.position.array, at * 3);
    nor.set(geo.attributes.normal.array, at * 3);
    for (let i = 0; i < geo.attributes.position.count; i++) color.toArray(col, (at + i) * 3);
    at += geo.attributes.position.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
