import * as THREE from 'three';
import { rnd, cyl, ball, box, ring, part, join } from './shapes.js';
import { THEMES } from './themes.js';

/* ---------- Settings that are easy to change ---------- */
const ROUND = 60; // seconds
const LEVELS = {
  rookie:  { name: 'Rookie',  size: 1.3,  speed: 0.75, gap: 0.95, pad: 0.16, beam: 11, prickle: 0.05, color: '#7fe0d0' },
  regular: { name: 'Regular', size: 1.0,  speed: 1.0,  gap: 0.75, pad: 0.09, beam: 5,  prickle: 0.11, color: '#ffcf5c' },
  pro:     { name: 'Pro',     size: 0.75, speed: 1.4,  gap: 0.6,  pad: 0.03, beam: 0.8, prickle: 0.17, color: '#ff8a73' },
};
const POINTS = { balloon: 15, saucer: 40, star: 100, prickle: -30 };
const BOLT_SPEED = 60, COOLDOWN = 0.13;
const PANE = { cols: 8, rows: 5, w: 3.2, h: 1.9 }; // the window, in metres, when it is 2 m away

/* ---------- Scene ---------- */
const $ = id => document.getElementById(id);
const say = t => { $('say').textContent = t; };
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, stencil: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setClearColor(0x000000, 0); // clear, so the real room shows through
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.xr.setFoveation(0.6);
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.05, 200);
scene.add(camera);
// Everything but the player and blasters is in `world`, so it can be turned to face the player.
const world = new THREE.Group();
scene.add(world);
const air = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight();
sun.position.set(-4, 6, 8);
world.add(air, sun);

// `beyond` marks what is outside the window: it is drawn only where the window has been opened.
const beyond = m => Object.assign(m, { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc });
const lit = beyond(new THREE.MeshLambertMaterial({ vertexColors: true }));
const glow = beyond(new THREE.MeshBasicMaterial({ vertexColors: true }));
const nearLit = new THREE.MeshLambertMaterial({ vertexColors: true });

/* ---------- Themes ---------- */
let theme = THEMES[0]; // the look in use; setTheme changes it
function makeSky(t) {
  const g = new THREE.SphereGeometry(120, 32, 32), p = g.attributes.position, c = [];
  const stops = t.sky.map(([y, k]) => [y, new THREE.Color(k)]), k = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 120;
    let s = 1;
    while (s < stops.length - 1 && y > stops[s][0]) s++;
    const [a, ca] = stops[s - 1], [b, cb] = stops[s];
    k.copy(ca).lerp(cb, THREE.MathUtils.clamp((y - a) / (b - a), 0, 1));
    c.push(k.r, k.g, k.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const sky = new THREE.Mesh(g, beyond(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false })));
  sky.renderOrder = -10;
  return sky;
}
function makeDots({ color, count, low, near }) { // stars, or bubbles when they are near
  const at = [];
  for (let i = 0; i < count; i++) {
    const a = rnd(0, Math.PI * 2), y = rnd(low, 1), r = Math.sqrt(1 - y * y), d = near ? rnd(14, 60) : 110;
    at.push(Math.cos(a) * r * d, y * d, Math.sin(a) * r * d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  return new THREE.Points(g, beyond(new THREE.PointsMaterial({ color, size: near ? 3 : 2.2, sizeAttenuation: false })));
}
// Everything a theme needs is built once, while the page loads, so changing theme mid-game is instant.
function buildTheme(t) {
  const place = new THREE.Group(), { s, l, drift, height, speed, count = 9, face } = t.scenery();
  place.add(makeSky(t), makeDots(t.dots), new THREE.Mesh(join(s), lit), new THREE.Mesh(join(l), glow));
  const geo = join(drift), movers = [];
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, lit), a = i / count * 6.28 + 0.3, d = rnd(32, 48);
    m.position.set(Math.sin(a) * d, rnd(...height), Math.cos(a) * d);
    m.scale.setScalar(rnd(1, 1.9));
    if (!face) m.rotation.y = a;
    movers.push(m); place.add(m);
  }
  place.visible = false;
  world.add(place);
  return Object.assign(t, { place, movers, speed, shapes: t.targets() });
}

/* ---------- Words drawn on signs ---------- */
const FONT = 'Lilita, "Arial Black", sans-serif';
class Sign {
  constructor(w, h, near = false, px = 128) {
    this.c = document.createElement('canvas');
    this.c.width = w * px; this.c.height = h * px;
    this.g = this.c.getContext('2d');
    this.t = new THREE.CanvasTexture(this.c);
    this.t.colorSpace = THREE.SRGBColorSpace;
    this.t.anisotropy = 4;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.t, transparent: true }));
    if (!near) beyond(this.mesh.material);
  }
  board(fill, edge, thick = 0.05) {
    const { g, c } = this, e = c.height * thick;
    g.clearRect(0, 0, c.width, c.height);
    g.beginPath(); g.roundRect(e, e, c.width - e * 2, c.height - e * 2, c.height * 0.16);
    g.fillStyle = fill; g.fill();
    g.lineWidth = e * 1.3; g.strokeStyle = edge; g.stroke();
  }
  text(s, x, y, size, color, align = 'center') { // x, y, size are fractions of the sign
    const { g, c } = this;
    g.font = `${size * c.height}px ${FONT}`;
    g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
    g.fillText(s, x * c.width, y * c.height);
  }
  done() { this.t.needsUpdate = true; }
}
const board = new Sign(7, 2.4);
world.add(board.mesh);
const big = new Sign(3, 1.5);
big.mesh.visible = false;
world.add(big.mesh);


/* ---------- The window in your room ---------- */
let dist = 2; // metres from the player to the window; the thumbstick changes it
let zoom = 1; // the window grows with distance, so the view through it stays as wide
let high = 1.65; // height of the middle of the window
const near = new THREE.Group(); // things on the room's side
world.add(near);
const CELLS = PANE.cols * PANE.rows, cw = PANE.w / PANE.cols, ch = PANE.h / PANE.rows;
const cells = [...Array(CELLS)].map((_, i) => ({ open: false, grow: 1, wait: 0,
  x: (i % PANE.cols + 0.5) * cw - PANE.w / 2, y: (Math.floor(i / PANE.cols) + 0.5) * ch - PANE.h / 2 }));
// An invisible sheet over each open cell. It marks where the outside world may be drawn.
const holeMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthFunc: THREE.AlwaysDepth,
  stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
holeMat.onBeforeCompile = sh => { // it also resets depth to "far away", so nothing in the room hides the outside
  sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.z = gl_Position.w * 0.99999;');
};
const holes = new THREE.InstancedMesh(new THREE.PlaneGeometry(cw, ch), holeMat, CELLS);
holes.renderOrder = -20; holes.frustumCulled = false;
const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(cw * 0.95, ch * 0.95, 0.06), new THREE.MeshLambertMaterial(), CELLS);
tiles.frustumCulled = false;
const W = PANE.w / 2 + 0.05, H = PANE.h / 2 + 0.05;
function makeFrame(t) {
  const p = [];
  for (const k of [-1, 1]) p.push(part(box(W * 2 + 0.1, 0.1, 0.12), t.frame, [0, k * H, 0]), part(box(0.1, H * 2 + 0.1, 0.12), t.frame, [k * W, 0, 0]));
  for (let i = 0; i <= 16; i++) for (const k of [-1, 1]) p.push(part(ball(0.028, 8, 6), t.bulb, [(i / 8 - 1) * W, k * H, 0.07]));
  for (let i = 1; i < 10; i++) for (const k of [-1, 1]) p.push(part(ball(0.028, 8, 6), t.bulb, [k * W, (i / 5 - 1) * H, 0.07]));
  return join(p);
}
const frame = new THREE.Mesh(new THREE.BufferGeometry(), nearLit);
const hint = new Sign(2.6, 0.42, true, 256);
hint.mesh.position.set(0, H + 0.32, 0.05);
near.add(holes, tiles, frame, hint.mesh);

function setTheme(id) {
  if (theme.place) theme.place.visible = false;
  theme = THEMES.find(t => t.id === id) || THEMES[0];
  theme.place.visible = true;
  const [up, down, much, sunny, bright] = theme.light;
  air.color.set(up); air.groundColor.set(down); air.intensity = much;
  sun.color.set(sunny); sun.intensity = bright;
  frame.geometry = theme.frameShape;
  for (let i = 0; i < CELLS; i++) tiles.setColorAt(i, tone.set(theme.tiles[(i * 7 + Math.floor(i / PANE.cols) * 3) % 5]));
  tiles.instanceColor.needsUpdate = true;
  hint.board(theme.ui.fill, theme.ui.edge); hint.text('Shoot the wall to open it!', 0.5, 0.52, 0.5, theme.ui.edge); hint.done();
  save('lantern-theme', theme.id);
}

// A pretend room, for a computer screen or a headset that can't show the real one.
const room = new THREE.Group();
{
  const p = [part(box(7, 3.2, 0.1), '#5d7fa3', [0, 1.6, -2.1]), part(box(0.1, 3.2, 5.4), '#527294', [-3.5, 1.6, 0.6]), part(box(0.1, 3.2, 5.4), '#527294', [3.5, 1.6, 0.6]),
    part(box(7, 3.2, 0.1), '#527294', [0, 1.6, 3.3]), part(box(7, 0.1, 5.4), '#8a5a44', [0, -0.05, 0.6]), part(box(7, 0.1, 5.4), '#c9d3df', [0, 3.25, 0.6]),
    part(box(6.9, 0.12, 0.04), '#fff4dc', [0, 0.06, -2.03]), part(cyl(1.5, 1.5, 0.02, 32), '#e8b15c', [0, 0.01, -0.3]), part(cyl(1.2, 1.2, 0.02, 32), '#d9674f', [0, 0.016, -0.3]),
    part(cyl(0.02, 0.02, 1.5, 8), '#2f3b57', [-2.5, 0.75, -1.6]), part(cyl(0.16, 0.26, 0.32, 18), '#ffe3a3', [-2.5, 1.6, -1.6]), part(cyl(0.18, 0.18, 0.03, 18), '#2f3b57', [-2.5, 0.02, -1.6]),
    part(cyl(0.2, 0.15, 0.36, 14), '#fff4dc', [2.5, 0.18, -1.6]),
    part(box(1.7, 0.4, 0.5), '#3f9c8f', [0, 0.25, -1.75]), part(box(0.8, 0.12, 0.46), '#58b9aa', [-0.42, 0.5, -1.73]), part(box(0.8, 0.12, 0.46), '#58b9aa', [0.42, 0.5, -1.73])];
  for (let i = 0; i < 9; i++) p.push(part(ball(0.12, 8, 6), i % 2 ? '#3f9c6c' : '#57b57f', [2.5 + Math.cos(i * 2.4) * 0.2, 0.55 + i * 0.07, -1.6 + Math.sin(i * 2.4) * 0.2], [0, i, 0.5], [0.7, 1.7, 0.7]));
  const m = new THREE.Mesh(join(p), nearLit);
  m.renderOrder = -30; // before the window, which then cuts through it
  room.add(m); world.add(room);
}

function stepWindow(dt) {
  near.position.set(0, high, -dist); near.scale.setScalar(zoom); room.scale.setScalar(zoom);
  hint.mesh.visible = game.state === 'break';
  cells.forEach((c, i) => {
    if (c.wait > 0) c.wait -= dt;
    c.grow = c.open ? 0 : c.wait > 0 ? c.grow : Math.min(1, c.grow + dt * 5);
    dummy.rotation.set(0, 0, 0); dummy.position.set(c.x, c.y, 0);
    dummy.scale.setScalar(Math.max(0.0001, c.grow)); dummy.updateMatrix(); tiles.setMatrixAt(i, dummy.matrix);
    dummy.scale.setScalar(c.grow < 1 ? 1 : 0); dummy.updateMatrix(); holes.setMatrixAt(i, dummy.matrix);
  });
  tiles.instanceMatrix.needsUpdate = holes.instanceMatrix.needsUpdate = true;
}
function openCell(c) {
  c.open = true;
  roomSparks.burst(hitAt.set(c.x * zoom, high + c.y * zoom, -dist + 0.05), theme.shard, 7);
}
function seal() { // close the wall again, ready for the next player
  clearTargets();
  for (const c of cells) if (c.open) { c.open = false; c.grow = 0; c.wait = rnd(0, 0.5); }
  big.mesh.visible = false;
  game.state = 'break'; drawBoard();
}
// A bolt reaches the window's surface. True means the wall stopped it.
function strikeWall(at, bolt) {
  const x = (at.x) / zoom, y = (at.y - high) / zoom, pan = THREE.MathUtils.clamp(x / 2, -1, 1);
  if (Math.abs(x) > PANE.w / 2 || Math.abs(y) > PANE.h / 2) { roomSparks.burst(at, '#fff4dc', 5); return true; }
  const c = cells[Math.min(PANE.rows - 1, Math.floor((y + PANE.h / 2) / ch)) * PANE.cols + Math.min(PANE.cols - 1, Math.floor((x + PANE.w / 2) / cw))];
  if (c.open) return false;
  for (const o of cells) if (!o.open && Math.hypot(o.x - x, o.y - y) < 0.48) openCell(o);
  sound.crunch(pan); buzz(bolt.src, 0.9, 90);
  if (game.state === 'break' && cells.filter(o => o.open).length >= CELLS * 0.55) {
    for (const o of cells) if (!o.open) openCell(o);
    sound.star(0); buzz(null, 1, 200); toMenu();
  }
  return true;
}

/* ---------- Targets ---------- */
const RADIUS = { balloon: 0.4, saucer: 0.42, star: 0.42, prickle: 0.42 };

let targets = [];
let eye = 1.6; // the player's eye height, so targets suit a child, an adult, or someone sitting down
function addTarget(kind) {
  const L = LEVELS[game.level], side = Math.random() < 0.5 ? -1 : 1;
  const S = theme.shapes, b = S.balloon[Math.random() * S.balloon.length | 0];
  const mesh = new THREE.Mesh(kind === 'balloon' ? b.geo : S[kind], lit);
  const t = { kind, mesh, side, age: 0, phase: rnd(0, 6.28), size: L.size, r: (RADIUS[kind] || 0.6) * L.size, tint: kind === 'balloon' ? b.color : theme.tint[kind],
    x: rnd(-5.5, 5.5), y: eye + rnd(-0.6, 1.9), z: rnd(-11, -7), v: L.speed * rnd(0.85, 1.2), life: 99 };
  if (kind === 'star') t.life = 3 / L.speed;
  if (kind === 'saucer') t.z = rnd(-13, -10);
  mesh.scale.setScalar(0.001);
  moveTarget(t, 0);
  world.add(mesh);
  targets.push(t);
  if (kind === 'star') sound.sparkle();
}
function moveTarget(t, dt) {
  t.age += dt;
  const a = t.age, m = t.mesh;
  let grow = Math.min(1, a / 0.2 + 0.01), over = a > t.life;
  if (t.kind === 'disc') {
    const x = -8 + a * 2.6 * t.v;
    m.position.set(t.side * x, t.y + Math.sin(a * 1.6 + t.phase) * 0.35, t.z);
    over = x > 8; grow = Math.min(grow, (8.2 - x) * 2);
  } else if (t.kind === 'balloon' || t.kind === 'prickle') {
    const y = -2.5 + a * 1.5 * t.v;
    m.position.set(t.x + Math.sin(a * 1.3 + t.phase) * 0.5, y, t.z);
    if (t.kind === 'prickle') m.rotation.z = Math.sin(a * 3) * 0.25;
    over = y > eye + 4;
    grow = Math.min(grow, (eye + 4.2 - y) * 2);
  } else if (t.kind === 'saucer') {
    const x = -9 + a * 4.2 * t.v;
    m.position.set(t.side * x, t.y + 0.6 + Math.sin(a * 3.2 + t.phase) * 0.9, t.z);
    m.rotation.set(0.25, a * 3, 0);
    over = x > 9; grow = Math.min(grow, (9.2 - x) * 2);
  } else if (t.kind === 'star') {
    m.position.set(t.x, t.y + 0.3 + Math.sin(a * 4) * 0.12, t.z);
    m.rotation.y = Math.sin(a * 5) * 0.7;
    grow = Math.min(grow, (t.life - a) * 4);
  }
  if (t.kind !== 'sign') m.scale.setScalar(Math.max(0.001, grow) * t.size);
  return over;
}
function removeTarget(t) {
  world.remove(t.mesh);
  targets.splice(targets.indexOf(t), 1);
}

/* Signs on the menu are targets too: shoot one to start. */
const menuSigns = Object.entries(LEVELS).map(([id, L], i) => {
  const s = new Sign(1.9, 1.1);
  return { kind: 'sign', id, L, s, mesh: s.mesh, x: (i - 1) * 2.25, up: -0.1, half: [0.95, 0.55], tint: L.color, act: () => startRound(id) };
});
const themeSigns = THEMES.map((look, i) => {
  const s = new Sign(1.55, 0.72);
  return { kind: 'sign', look, s, mesh: s.mesh, x: (i - (THEMES.length - 1) / 2) * 1.75, up: -1.35, half: [0.775, 0.36], tint: look.ui.edge,
    act: () => { setTheme(look.id); toMenu(); sound.star(0); } };
});
// Put signs up to be shot. `up` is their height above or below the player's eyes.
function hang(signs) {
  for (const t of signs) { t.mesh.position.set(t.x, eye + t.up, -6); world.add(t.mesh); targets.push(t); }
}
function makeSign(name, w, h, x, up, act) {
  const s = new Sign(w, h);
  return { kind: 'sign', name, s, mesh: s.mesh, x, up, half: [w / 2, h / 2], act };
}
function paint(t, size = 0.5, name = t.name) {
  const { fill, edge } = theme.ui;
  t.s.board(fill, edge); t.s.text(name, 0.5, 0.52, size, edge); t.s.done(); t.tint = edge;
}
const scoresSign = makeSign('High scores', 2.3, 0.5, 0, -2.1, () => showScores(null));
function drawThemeSigns() { // each sign wears its own theme's colours, and the chosen one is filled in
  for (const { s, look } of themeSigns) {
    const on = look === theme, { fill, edge } = look.ui;
    s.board(on ? edge : fill, on ? '#ffffff' : edge);
    s.text(look.name, 0.5, 0.52, 0.42, on ? fill : edge);
    s.done();
  }
}
function showMenu() {
  drawThemeSigns();
  paint(scoresSign, 0.56);
  for (const m of menuSigns) {
    m.s.board(theme.ui.fill, m.L.color);
    m.s.text(m.L.name, 0.5, 0.4, 0.34, m.L.color);
    m.s.text(best(m.id) ? `Best ${best(m.id)}` : { rookie: 'Big and slow', regular: 'Just right', pro: 'Small and fast' }[m.id], 0.5, 0.73, 0.17, '#fff4dc');
    m.s.done();
  }
  hang([...menuSigns, ...themeSigns, scoresSign]);
}

/* ---------- Best scores and the chosen theme, kept in this browser ---------- */
const memory = {};
const load = key => { try { return localStorage.getItem(key) ?? memory[key]; } catch { return memory[key]; } };
const save = (key, v) => { memory[key] = v; try { localStorage.setItem(key, v); } catch { /* private mode */ } };
const best = id => +load('lantern-best-' + id) || 0;
const saveBest = (id, n) => save('lantern-best-' + id, n);

/* ---------- High scores, with three initials like an old arcade machine ---------- */
const KEEP = 5; // scores kept for each level
const panel = new Sign(9, 3.6);
panel.mesh.visible = false;
world.add(panel.mesh);
function readScores() {
  let all = {};
  try { all = JSON.parse(load('lantern-scores')) || {}; } catch { /* none yet */ }
  for (const id in LEVELS) {
    if (!Array.isArray(all[id])) all[id] = best(id) ? [{ who: '???', score: best(id) }] : []; // a best from before there were initials
  }
  return all;
}
const makesTable = (id, score) => { const list = readScores()[id]; return score > 0 && (list.length < KEEP || score > list[KEEP - 1].score); };
function addScore(id, who, score) { // returns the row it landed on
  const all = readScores(), entry = { who, score };
  // After equal scores, so whoever got there first stays ahead.
  const at = all[id].findIndex(e => e.score < score), row = at < 0 ? all[id].length : at;
  all[id].splice(row, 0, entry);
  all[id].length = Math.min(KEEP, all[id].length);
  save('lantern-scores', JSON.stringify(all));
  return row;
}
const backSign = makeSign('', 2.3, 0.56, 0, -2.3, () => (game.fresh ? seal() : toMenu()));
function showScores(fresh) { // fresh: { id, row } of a score just added, or {} after a round without one
  clearTargets();
  game.state = 'scores'; game.fresh = fresh; game.wait = 12;
  const all = readScores(), { fill, edge, label } = theme.ui;
  panel.board(fill, edge, 0.02);
  Object.entries(LEVELS).forEach(([id, L], i) => {
    const x = 0.5 + (i - 1) * 0.31;
    panel.text(L.name, x, 0.14, 0.12, L.color);
    for (let row = 0; row < KEEP; row++) {
      const e = all[id][row], y = 0.3 + row * 0.13, mine = fresh?.id === id && fresh.row === row, c = mine ? edge : e ? '#fff4dc' : label;
      if (mine) { panel.g.fillStyle = '#ffffff33'; panel.g.fillRect((x - 0.14) * panel.c.width, (y - 0.062) * panel.c.height, 0.28 * panel.c.width, 0.124 * panel.c.height); }
      panel.text(row + 1, x - 0.115, y, 0.09, label);
      panel.text(e ? e.who : '---', x - 0.03, y, 0.105, c);
      panel.text(e ? e.score : '0', x + 0.125, y, 0.105, c, 'right');
    }
  });
  panel.done(); panel.mesh.visible = true;
  paint(backSign, 0.5, fresh ? 'Next player' : 'Back');
  hang([backSign]);
  drawBoard();
}

let typed = '';
const slots = new Sign(2.2, 0.75);
slots.mesh.visible = false;
world.add(slots.mesh);
const recent = () => (load('lantern-names') || '').split(',').filter(Boolean);
const keys = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'DEL'].map((k, i) =>
  makeSign(k, 0.72, 0.6, (i % 9 - 4) * 0.8, -0.3 - Math.floor(i / 9) * 0.68, () => {
    if (k === 'DEL') typed = typed.slice(0, -1);
    else if (typed.length < 3) typed += k;
    drawSlots();
  }));
const endKey = makeSign('END', 1.4, 0.75, 1.15, 0.5, () => { if (typed) enterName(); });
const nameSigns = [...Array(5)].map((_, i) => {
  const t = makeSign('', 1.25, 0.5, 0, -2.3, () => { typed = t.name; drawSlots(); });
  return t;
});
function drawSlots() {
  const { fill, edge, label } = theme.ui;
  slots.board(fill, '#ffffff');
  for (let i = 0; i < 3; i++) slots.text(typed[i] || '_', 0.22 + i * 0.28, typed[i] ? 0.54 : 0.36, 0.74, typed[i] ? edge : label);
  slots.done();
}
function askName() {
  clearTargets();
  game.state = 'name'; typed = '';
  for (const k of keys) paint(k, k.name === 'DEL' ? 0.42 : 0.66);
  paint(endKey, 0.55);
  // Names used lately can be picked with one shot.
  const names = recent().slice(0, 5), quick = nameSigns.slice(0, names.length);
  quick.forEach((t, i) => { t.name = names[i]; t.x = (i - (names.length - 1) / 2) * 1.4; paint(t, 0.6); });
  hang([...keys, endKey, ...quick]);
  slots.mesh.position.set(-0.8, eye + 0.5, -6); slots.mesh.visible = true;
  drawSlots(); drawBoard();
}
function keepName() {
  const who = typed.padEnd(3, ' ').trim() || '???', row = addScore(game.level, who, game.last.score);
  if (who !== '???') save('lantern-names', [who, ...recent().filter(n => n !== who)].slice(0, 5).join(','));
  return { id: game.level, row };
}
function enterName() { sound.finish(); buzz(null, 0.8, 150); showScores(keepName()); }

/* ---------- Game flow ---------- */
const game = { state: 'break', level: 'regular', left: ROUND, score: 0, streak: 0, top: 0, shots: 0, hits: 0, spawn: 0, wait: 0, last: null, id: 0 };
const times = () => game.streak >= 20 ? 4 : game.streak >= 10 ? 3 : game.streak >= 5 ? 2 : 1;
function drawBoard() {
  const b = board, { fill, edge, label } = theme.ui;
  b.board(fill, edge);
  if (game.state === 'play' || game.state === 'count') {
    b.text('Score', 0.17, 0.24, 0.13, label); b.text(game.score, 0.17, 0.6, 0.36, '#fff4dc');
    b.text('Time', 0.5, 0.24, 0.13, label); b.text(Math.ceil(game.left), 0.5, 0.6, 0.46, game.left <= 10 ? '#ff8a73' : edge);
    b.text('Streak ' + game.streak, 0.83, 0.24, 0.13, label); b.text('x' + times(), 0.83, 0.6, 0.36, '#fff4dc');
  } else if (game.state === 'name') {
    b.text(`${game.last.score} points`, 0.5, 0.36, 0.3, edge);
    b.text('Shoot 3 letters, then END', 0.5, 0.73, 0.15, '#fff4dc');
  } else if (game.state === 'scores') {
    b.text('High scores', 0.5, 0.5, 0.36, edge);
  } else if (game.last) {
    const l = game.last;
    b.text(l.record ? 'New best!' : 'Time’s up!', 0.5, 0.2, 0.17, l.record ? edge : label);
    b.text(`${l.score} points`, 0.5, 0.5, 0.31, '#fff4dc');
    b.text(`${l.name}   Hits ${l.acc}%   Top streak ${l.top}`, 0.5, 0.8, 0.12, edge);
  } else {
    b.text(theme.title, 0.5, 0.36, 0.29, edge);
    b.text('Shoot a theme, then a level', 0.5, 0.72, 0.15, '#fff4dc');
  }
  b.done();
}
function placeBoards() {
  board.mesh.position.set(0, eye + 3.35, -12.5);
  board.mesh.rotation.x = 0.18;
  big.mesh.position.set(0, eye + 0.3, -6);
  high = eye + 0.05; zoom = dist / 2;
  for (const t of targets) if (t.kind === 'sign') t.mesh.position.y = eye + t.up;
  panel.mesh.position.set(0, eye - 0.75, -8);
}
function clearTargets() { // also puts away the high score screens
  panel.mesh.visible = slots.mesh.visible = false;
  while (targets.length) removeTarget(targets[0]);
}
function toMenu() {
  clearTargets();
  game.state = 'menu';
  big.mesh.visible = false;
  showMenu(); drawBoard();
}
function startRound(level) {
  clearTargets();
  Object.assign(game, { state: 'count', level, left: ROUND, score: 0, streak: 0, top: 0, shots: 0, hits: 0, spawn: 0, wait: 3, id: game.id + 1 });
  for (const b of blasters) b.beam.scale.z = LEVELS[level].beam;
  showBig('3'); sound.tick(440); drawBoard();
}
function showBig(s) {
  big.g.clearRect(0, 0, big.c.width, big.c.height);
  big.g.lineJoin = 'round'; big.g.lineWidth = 22; big.g.strokeStyle = '#17264d';
  big.g.font = `${0.7 * big.c.height}px ${FONT}`; big.g.textAlign = 'center'; big.g.textBaseline = 'middle';
  big.g.strokeText(s, big.c.width / 2, big.c.height / 2);
  big.text(s, 0.5, 0.5, 0.7, theme.ui.edge);
  big.done(); big.mesh.visible = true;
}
function endRound() {
  const L = LEVELS[game.level], record = game.score > best(game.level);
  if (record) saveBest(game.level, game.score);
  game.last = { score: game.score, name: L.name, record, top: game.top, acc: game.shots ? Math.round(game.hits / game.shots * 100) : 0 };
  for (const t of targets) burst(t.mesh.position, t.tint || '#fff4dc', 5);
  clearTargets();
  game.state = 'over'; game.wait = 3.5; // time to read the score, and for late shots to land
  for (const b of blasters) b.beam.scale.z = 8;
  sound.finish(); buzz(null, 0.7, 250); drawBoard();
}
function pickKind() {
  if (Math.random() < LEVELS[game.level].prickle) return 'prickle';
  const r = Math.random();
  return r < 0.05 ? 'star' : r < 0.24 ? 'saucer' : r < 0.6 ? 'disc' : 'balloon';
}
function step(dt) {
  if (game.state === 'count') {
    const was = Math.ceil(game.wait);
    game.wait -= dt;
    const now = Math.ceil(game.wait);
    if (game.wait <= 0) { game.state = 'play'; big.mesh.visible = false; sound.tick(880); drawBoard(); }
    else if (now !== was) { showBig(String(now)); sound.tick(440); }
  } else if (game.state === 'play') {
    const was = Math.ceil(game.left);
    game.left = Math.max(0, game.left - dt);
    if (Math.ceil(game.left) !== was) {
      drawBoard();
      if (game.left <= 10 && game.left > 0) sound.tick(620);
    }
    game.spawn -= dt;
    if (game.spawn <= 0 && targets.length < 14) {
      addTarget(pickKind());
      game.spawn = LEVELS[game.level].gap * (1.15 - 0.45 * (1 - game.left / ROUND)) * rnd(0.7, 1.3);
    }
    if (game.left <= 0) endRound();
  } else if (game.state === 'over') {
    game.wait -= dt;
    if (game.wait <= 0) { if (makesTable(game.level, game.last.score)) askName(); else showScores({}); }
  } else if (game.state === 'scores' && game.fresh) {
    game.wait -= dt; // after a round it moves on by itself
    if (game.wait <= 0) seal();
  }
  for (const t of [...targets]) if (t.kind !== 'sign' && moveTarget(t, dt)) removeTarget(t);
}

/* ---------- Hits ---------- */
function hit(t, at, bolt) {
  const pan = THREE.MathUtils.clamp(at.x / 8, -1, 1);
  if (t.kind === 'sign') {
    burst(at, t.tint, 16); sound.pop(pan); buzz(bolt.src, 0.8, 80);
    t.act();
    return;
  }
  removeTarget(t);
  game.hits++;
  if (t.kind === 'prickle') {
    game.score = Math.max(0, game.score + POINTS.prickle);
    game.streak = 0;
    label(String(POINTS.prickle), '#e3a6ff', at); burst(at, t.tint, 14);
    sound.boo(pan); buzz(bolt.src, 1, 220);
  } else {
    game.streak++; game.top = Math.max(game.top, game.streak);
    let pts = POINTS[t.kind], bull = false;
    if (t.kind === 'disc') {
      const d = Math.hypot(at.x - t.mesh.position.x, at.y - t.mesh.position.y) / t.r;
      bull = d < 0.34;
      pts = bull ? 50 : d < 0.67 ? 25 : 10;
      t.tint = bull ? theme.ui.edge : theme.frame;
    }
    const n = pts * times();
    game.score += n;
    label('+' + n, bull || t.kind === 'star' ? '#ffcf5c' : '#ffffff', at);
    burst(at, t.tint, bull || t.kind === 'star' ? 26 : 14);
    if (t.kind === 'balloon') sound.pop(pan); else if (t.kind === 'star') sound.star(pan); else sound.ding(pan, bull);
    buzz(bolt.src, bull || t.kind === 'star' ? 1 : 0.6, bull || t.kind === 'star' ? 120 : 60);
  }
  drawBoard();
}
const seg = new THREE.Vector3(), rel = new THREE.Vector3(), hitAt = new THREE.Vector3();
// Where along this step of the bolt's path (0 to 1) it meets the target, or null.
function meets(t, from, to) {
  const p = t.mesh.position, pad = LEVELS[game.level].pad;
  seg.subVectors(to, from);
  if (t.kind === 'sign' || t.kind === 'disc') {
    if (from.z < p.z || to.z > p.z || seg.z === 0) return null;
    const k = (p.z - from.z) / seg.z, dx = from.x + seg.x * k - p.x, dy = from.y + seg.y * k - p.y;
    return (t.half ? Math.abs(dx) < t.half[0] && Math.abs(dy) < t.half[1] : Math.hypot(dx, dy) < t.r + pad) ? k : null;
  }
  rel.subVectors(p, from);
  const k = THREE.MathUtils.clamp(rel.dot(seg) / seg.lengthSq(), 0, 1);
  return rel.addScaledVector(seg, -k).length() < t.r + pad ? k : null;
}

/* ---------- Bolts, sparks and floating points ---------- */
const bolts = [...Array(24)].map(() => {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.4, 3, 8).rotateX(Math.PI / 2), beyond(new THREE.MeshBasicMaterial()));
  m.visible = false; world.add(m);
  return { m, v: new THREE.Vector3(), life: 0, src: null, round: 0 };
});
const nextPos = new THREE.Vector3();
function missed(b) { if (game.state === 'play' && b.round === game.id && game.streak) { game.streak = 0; drawBoard(); } }
function stepBolts(dt) {
  for (const b of bolts) {
    if (!b.m.visible) continue;
    nextPos.copy(b.m.position).addScaledVector(b.v, dt);
    const from = b.m.position;
    if (from.z >= -dist && nextPos.z < -dist) {
      hitAt.lerpVectors(from, nextPos, (from.z + dist) / (from.z - nextPos.z));
      if (strikeWall(hitAt, b)) { b.m.visible = false; missed(b); continue; }
    }
    b.m.material.stencilWrite = nextPos.z < -dist; // outside, it is seen only through the window
    let first = null, k = 2;
    for (const t of targets) { const q = meets(t, b.m.position, nextPos); if (q !== null && q < k) { k = q; first = t; } }
    b.life -= dt;
    if (first) {
      hitAt.lerpVectors(b.m.position, nextPos, k);
      b.m.visible = false;
      hit(first, hitAt, b);
    } else if (b.life <= 0) {
      b.m.visible = false;
      missed(b);
    } else b.m.position.copy(nextPos);
  }
}
const dummy = new THREE.Object3D(), tone = new THREE.Color();
class Sparks {
  constructor(n, material, size) {
    this.n = n; this.next = 0;
    this.mesh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(size), material, n);
    this.mesh.frustumCulled = false;
    this.all = [...Array(n)].map(() => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0 }));
    for (let i = 0; i < n; i++) this.mesh.setColorAt(i, tone.set('#ffffff'));
    world.add(this.mesh);
  }
  burst(at, color, count) {
    tone.set(color);
    for (let i = 0; i < count; i++) {
      const s = this.all[this.next];
      s.p.copy(at); s.v.set(rnd(-1, 1), rnd(-0.6, 1.2), rnd(-0.2, 1)).multiplyScalar(rnd(1.2, 3.6)); s.life = rnd(0.4, 0.8);
      this.mesh.setColorAt(this.next, tone);
      this.next = (this.next + 1) % this.n;
    }
    this.mesh.instanceColor.needsUpdate = true;
  }
  step(dt) {
    this.all.forEach((s, i) => {
      if (s.life > 0) { s.life -= dt; s.v.y -= 6 * dt; s.p.addScaledVector(s.v, dt); }
      dummy.position.copy(s.p); dummy.rotation.set(s.life * 9, s.life * 7, 0);
      dummy.scale.setScalar(s.life > 0 ? Math.min(1.4, s.life * 3) : 0);
      dummy.updateMatrix(); this.mesh.setMatrixAt(i, dummy.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
const farSparks = new Sparks(180, beyond(new THREE.MeshBasicMaterial()), 0.075), roomSparks = new Sparks(160, new THREE.MeshBasicMaterial(), 0.04);
const burst = (at, color, n) => farSparks.burst(at, color, n);
const labels = [...Array(8)].map(() => { const s = new Sign(1.5, 0.6); s.mesh.visible = false; s.mesh.material.depthTest = false; s.mesh.renderOrder = 5; world.add(s.mesh); return { s, life: 0 }; });
let nextLabel = 0;
function label(str, color, at) {
  const l = labels[nextLabel++ % labels.length], { g, c } = l.s;
  g.clearRect(0, 0, c.width, c.height);
  g.font = `${0.8 * c.height}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.lineWidth = 10; g.strokeStyle = '#17264d'; g.strokeText(str, c.width / 2, c.height / 2);
  l.s.text(str, 0.5, 0.5, 0.8, color); l.s.done();
  l.s.mesh.position.copy(at); l.s.mesh.visible = true; l.life = 0.8;
}
function stepLabels(dt) {
  for (const l of labels) if (l.s.mesh.visible) {
    l.life -= dt; l.s.mesh.position.y += dt * 1.1;
    l.s.mesh.material.opacity = Math.min(1, l.life * 3);
    if (l.life <= 0) l.s.mesh.visible = false;
  }
}

/* ---------- Blasters ---------- */
function makeBlaster(color) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(join([
    part(box(0.05, 0.065, 0.17), color, [0, 0, 0.03]), part(ball(0.036), '#fff4dc', [0, 0.012, 0.115]),
    part(cyl(0.024, 0.028, 0.12, 14), '#fff4dc', [0, 0.005, -0.1], [Math.PI / 2, 0, 0]),
    part(ring(0.034, 0.01, 18), '#ffcf5c', [0, 0.005, -0.09]), part(ring(0.03, 0.01, 18), '#ffcf5c', [0, 0.005, -0.125]),
    part(cyl(0.032, 0.026, 0.035, 14), '#ff7a2f', [0, 0.005, -0.17], [Math.PI / 2, 0, 0]),
    part(box(0.036, 0.11, 0.045), '#fff4dc', [0, -0.075, 0.07], [0.3, 0, 0]), part(box(0.008, 0.022, 0.008), '#ff7a2f', [0, 0.043, -0.03])]), nearLit));
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 1, 5).rotateX(Math.PI / 2).translate(0, 0, -0.5),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.4, depthWrite: false }));
  beam.position.set(0, 0.005, -0.19); beam.scale.z = 5;
  g.add(beam);
  return Object.assign(g, { beam, color, kick: 0, cool: 0, src: null });
}
const blasters = [];
const COLORS = ['#e8505b', '#2f9fd0'];
for (let i = 0; i < 2; i++) {
  const c = renderer.xr.getController(i), b = makeBlaster(COLORS[i]);
  c.add(b); scene.add(c); blasters.push(b);
  c.addEventListener('connected', e => { b.src = e.data; b.visible = e.data.targetRayMode === 'tracked-pointer'; });
  c.addEventListener('disconnected', () => { b.src = null; b.visible = false; });
  c.addEventListener('selectstart', () => {
    if (!b.visible) return;
    c.updateWorldMatrix(true, false);
    const from = new THREE.Vector3(0, 0.005, -0.19).applyMatrix4(c.matrixWorld);
    fire(b, from, new THREE.Vector3(0, 0, -1).transformDirection(c.matrixWorld));
  });
  b.visible = false;
}
const deskBlaster = makeBlaster(COLORS[0]);
deskBlaster.beam.visible = false;

camera.add(deskBlaster);
blasters.push(deskBlaster);

function fire(b, from, dir) { // from and dir are in room space
  if (b.cool > 0) return;
  sound.start();
  const bolt = bolts.find(x => !x.m.visible);
  if (!bolt) return;
  b.cool = COOLDOWN; b.kick = 1;
  world.updateWorldMatrix(true, false);
  const inv = world.matrixWorld.clone().invert();
  bolt.m.position.copy(from).applyMatrix4(inv);
  bolt.v.copy(dir).transformDirection(inv).multiplyScalar(BOLT_SPEED);
  bolt.m.lookAt(from.clone().add(dir));
  bolt.m.material.color.set(b === blasters[1] ? '#9fe8ff' : '#fff08a');
  Object.assign(bolt, { life: 0.6, src: b.src, round: game.id });
  bolt.m.visible = true;
  if (game.state === 'play') game.shots++;
  sound.pew(b === blasters[1]); buzz(b.src, 0.35, 30);
}
function buzz(src, power, ms) { // src null means both hands
  for (const b of blasters) {
    if (!b.src || (src && b.src !== src)) continue;
    try { b.src.gamepad?.hapticActuators?.[0]?.pulse(power, ms)?.catch?.(() => {}); } catch { /* no rumble on this controller */ }
  }
}

/* ---------- Sound, made in the browser ---------- */
const sound = {
  on: true, ctx: null,
  start() {
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext();
        this.out = this.ctx.createGain(); this.out.gain.value = this.on ? 0.5 : 0;
        this.out.connect(this.ctx.createDynamicsCompressor()).connect(this.ctx.destination);
        const n = this.ctx.sampleRate * 0.3, d = (this.noise = this.ctx.createBuffer(1, n, this.ctx.sampleRate)).getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    } catch { /* play on without sound */ }
  },
  tone(f0, f1, dur, vol, type = 'sine', delay = 0, pan = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain(), p = this.ctx.createStereoPanner();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    p.pan.value = pan; o.connect(g).connect(p).connect(this.out); o.start(t); o.stop(t + dur);
  },
  hiss(dur, vol, freq, pan) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(), p = this.ctx.createStereoPanner();
    s.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = freq; p.pan.value = pan;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(p).connect(this.out); s.start(t); s.stop(t + dur);
  },
  pew(alt) { const [from, to, type] = theme.pew, k = alt ? 1.17 : 1; this.tone(from * k, to * k, 0.13, type === 'triangle' || type === 'sine' ? 0.24 : 0.09, type); },
  pop(pan) { this.hiss(0.12, 1, 1400, pan); this.tone(420, 130, 0.1, 0.4, 'sine', 0, pan); },
  crunch(pan) { this.hiss(0.25, 1, 500, pan); this.tone(190, 60, 0.2, 0.5, 'triangle', 0, pan); },
  ding(pan, bull) { this.tone(1320, 1310, 0.35, 0.3, 'sine', 0, pan); if (bull) this.tone(1980, 1970, 0.5, 0.3, 'sine', 0.07, pan); },
  star(pan) { [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, f, 0.3, 0.28, 'triangle', i * 0.06, pan)); },
  sparkle() { this.tone(2100, 2600, 0.2, 0.08); this.tone(2600, 3100, 0.2, 0.08, 'sine', 0.1); },
  boo(pan) { this.tone(220, 90, 0.4, 0.4, 'sawtooth', 0, pan); },
  tick(f) { this.tone(f, f, 0.14, 0.25, 'square'); },
  finish() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, i === 3 ? 0.7 : 0.2, 0.3, 'triangle', i * 0.14)); },
};
$('sound').onclick = () => {
  sound.on = !sound.on; sound.start();
  if (sound.out) sound.out.gain.value = sound.on ? 0.5 : 0;
  $('sound').textContent = sound.on ? 'Sound on' : 'Sound off';
  $('sound').setAttribute('aria-pressed', sound.on);
};

/* ---------- Mouse and touch ---------- */
const mouse = new THREE.Vector2(), ray = new THREE.Raycaster();
function aim(e) {
  mouse.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / renderer.domElement.clientHeight * 2);
}
renderer.domElement.addEventListener('pointermove', aim);
renderer.domElement.addEventListener('pointerdown', e => {
  if (renderer.xr.isPresenting) return;
  aim(e); poseDesk();
  ray.setFromCamera(mouse, camera);
  // Aim the bolt from the blaster at whatever is under the crosshair.
  let d = game.state === 'break' ? dist : 11, off = Infinity;
  const p = new THREE.Vector3();
  for (const t of targets) {
    t.mesh.getWorldPosition(p);
    const o = ray.ray.distanceToPoint(p) - (t.half ? t.half[0] : t.r);
    if (o < 0.1 && o < off) { off = o; d = p.distanceTo(camera.position); }
  }
  const from = deskBlaster.localToWorld(new THREE.Vector3(0, 0.005, -0.19));
  fire(deskBlaster, from, ray.ray.at(d, p).sub(from).normalize());
});
const look = new THREE.Vector3();
function poseDesk() {
  const w = Math.min(0.4, 0.24 * camera.aspect);
  deskBlaster.position.set(w, -0.3, -0.6);
  camera.updateMatrixWorld();
  ray.setFromCamera(mouse, camera);
  look.copy(ray.ray.direction).multiplyScalar(11).add(camera.position);
  camera.worldToLocal(look);
  deskBlaster.rotation.set(Math.atan2(look.y + 0.3, -look.z), -Math.atan2(look.x - w, -look.z), 0, 'YXZ');
  deskBlaster.updateMatrixWorld();
}
function resize() {
  if (renderer.xr.isPresenting) return;
  const tall = Math.max(120, innerHeight - $('bar').offsetHeight);
  camera.aspect = innerWidth / tall;
  // Narrow screens need a taller view to fit the whole window.
  camera.fov = Math.min(110, Math.max(68, 2 * Math.atan(0.92 / camera.aspect) * 180 / Math.PI));
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, tall);
}
addEventListener('resize', resize);
new ResizeObserver(resize).observe($('bar'));
function deskView() {
  world.position.set(0, 0, 0); world.rotation.y = 0; eye = 1.6; dist = 2; room.visible = true;
  camera.position.set(0, 1.6, 0); camera.rotation.set(0.13, 0, 0); camera.scale.setScalar(1);
  deskBlaster.visible = true;
  resize(); placeBoards();
}

/* ---------- VR ---------- */
let face = 0; // frames to wait before turning the range to face the player
let paused = false;
const blockedText = 'This link can’t open in a headset, so it’s mouse mode only here. Use the game’s own web link in your headset.';
const mouseText = 'Mouse mode: click to shoot the wall open.';
async function setupVR() {
  const ar = $('ar'), vr = $('vr');
  if (!navigator.xr) return say(isSecureContext ? mouseText + ' To play in your own room, open this page in your headset’s browser.' : 'Headsets need a link that starts with https.');
  let hasAR, hasVR;
  try {
    const policy = document.permissionsPolicy || document.featurePolicy;
    if (policy?.features?.().includes('xr-spatial-tracking') && !policy.allowsFeature('xr-spatial-tracking')) return say(blockedText);
    hasAR = await navigator.xr.isSessionSupported('immersive-ar');
    hasVR = await navigator.xr.isSessionSupported('immersive-vr');
  } catch (e) { return say(e.name === 'SecurityError' ? blockedText : 'The headset could not start here: ' + e.message); }
  if (!hasAR && !hasVR) return say(mouseText + ' No headset found on this device.');
  ar.hidden = !hasAR; vr.hidden = !hasVR;
  say(hasAR ? 'Headset ready. Play in my room keeps your real room around you.' : 'This headset can’t show your real room here, so the game brings a pretend one.');
  ar.onclick = () => enter('immersive-ar');
  vr.onclick = () => enter('immersive-vr');
}
async function enter(mode) {
  const both = [$('ar'), $('vr')];
  sound.start(); both.forEach(b => { b.disabled = true; });
  try {
    const s = await navigator.xr.requestSession(mode, { requiredFeatures: ['local-floor'] });
    s.addEventListener('visibilitychange', () => { paused = s.visibilityState !== 'visible'; });
    deskBlaster.visible = false;
    room.visible = mode !== 'immersive-ar';
    await renderer.xr.setSession(s);
    renderer.xr.getReferenceSpace().addEventListener('reset', () => { face = 2; });
    if (s.supportedFrameRates?.includes(90)) s.updateTargetFrameRate?.(90).catch(() => {});
    face = 5; game.last = null;
    seal();
  } catch (e) {
    deskView();
    say(e.name === 'SecurityError' ? blockedText : `The headset view did not start (${e.name}). If it asked for permission, choose Allow and try again.`);
  }
  both.forEach(b => { b.disabled = false; });
}
renderer.xr.addEventListener('sessionend', () => {
  paused = false; face = 0;
  if (game.state === 'over') typed = '';
  if (game.state === 'name' || (game.state === 'over' && makesTable(game.level, game.last.score))) keepName(); // do not lose a score
  if (game.state !== 'menu') game.last = null;
  deskView(); seal();
});
const pPos = new THREE.Vector3(), pDir = new THREE.Vector3(), pRot = new THREE.Quaternion();
function facePlayer(frame) {
  const pose = frame.getViewerPose(renderer.xr.getReferenceSpace());
  if (!pose) return false;
  const { position: p, orientation: q } = pose.transform;
  pPos.set(p.x, p.y, p.z); pDir.set(0, 0, -1).applyQuaternion(pRot.set(q.x, q.y, q.z, q.w));
  world.position.set(p.x, 0, p.z);
  if (Math.hypot(pDir.x, pDir.z) > 0.2) world.rotation.y = Math.atan2(-pDir.x, -pDir.z);
  eye = THREE.MathUtils.clamp(p.y, 0.8, 2);
  placeBoards();
  return true;
}

/* ---------- Every frame ---------- */
let then = 0;
renderer.setAnimationLoop((now, frame) => {
  const dt = Math.min(0.05, (now - then) / 1000 || 0);
  then = now;
  if (renderer.xr.isPresenting && frame) {
    if (face > 0 && --face === 0 && !facePlayer(frame)) face = 5;
    for (const b of blasters) { // A or X puts the window in front of you; the thumbstick moves it nearer or further
      const down = !!b.src?.gamepad?.buttons[4]?.pressed;
      if (down && !b.held) facePlayer(frame);
      b.held = down;
      const push = -(b.src?.gamepad?.axes[3] || 0);
      if (Math.abs(push) > 0.3) { dist = THREE.MathUtils.clamp(dist + push * dt * 1.5, 1.3, 4); placeBoards(); }
    }
  } else poseDesk();
  if (!paused) {
    step(dt); stepBolts(dt); farSparks.step(dt); roomSparks.step(dt); stepLabels(dt); stepWindow(dt);
    for (const m of theme.movers) m.position.x = (m.position.x + dt * theme.speed + 60) % 120 - 60;
  }
  for (const b of blasters) {
    b.cool -= dt; b.kick = Math.max(0, b.kick - dt * 9);
    b.children[0].position.z = b.kick * 0.03;
  }
  renderer.render(scene, camera);
});

await Promise.race([document.fonts.load('40px Lilita').catch(() => {}), new Promise(r => setTimeout(r, 2500))]);
for (const t of THEMES) buildTheme(t).frameShape = makeFrame(t);
setTheme(load('lantern-theme'));
save('lantern-scores', JSON.stringify(readScores())); // carries old best scores over before the first round
deskView(); seal(); setupVR();
if (location.hash === '#test') self.range = { game, THEMES, setTheme, addTarget, getTheme: () => theme.id, readScores, addScore, showScores, getTyped: () => typed, cells, room, getDist: () => dist, camera, world, renderer, blasters, targets: () => targets, THREE };
