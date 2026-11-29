import * as THREE from './model/vendor/three.module.js';
import { OrbitControls } from './model/vendor/OrbitControls.js';

const $ = id => document.getElementById(id);
const room = { width: 112, length: 135, height: 89.75 };
const storage = { width: 112, length: 43 };
const shedDepth = 120;
const shedLength = 192;
// Infer the partition from the two clear interior depths and the schematic shell.
const shellThickness = (shedDepth - room.width) / 2;
const partitionSouth = shellThickness + room.length;
const partitionNorth = shedLength - shellThickness - storage.length;
const partitionThickness = partitionNorth - partitionSouth;
const partitionCenter = (partitionSouth + partitionNorth) / 2;
const priorPlanRearOffset = 18 * 12;
const formerFenceFromAlley = 26 * 12;
const rearOffset = formerFenceFromAlley - shedDepth;
const walls = {
  west: { label: 'West · alley', span: room.length, corner: 'south' },
  east: { label: 'East · garden', span: room.length, corner: 'south' },
  south: { label: 'South', span: room.width, corner: 'west' },
  north: { label: 'North · storage partition', span: room.width, corner: 'west' },
};
const opposite = { west: 'east', east: 'west', south: 'north', north: 'south' };
const outdoorWalls = {
  west: { label: 'West · alley', span: shedLength, corner: 'south', yaw: -Math.PI / 2 },
  east: { label: 'East · garden', span: shedLength, corner: 'south', yaw: Math.PI / 2 },
  south: { label: 'South', span: shedDepth, corner: 'west', yaw: 0 },
  north: { label: 'North · storage end', span: shedDepth, corner: 'west', yaw: Math.PI },
};
const condenserWidth = 34;
const condenserHeight = 28;
const condenserDepth = 14;
const condenserOffset = 14;
const gradeY = -3;
const layerNames = ['west', 'east', 'south', 'northEnd', 'north', 'roof'];
const layerInputs = [...document.querySelectorAll('[data-layer]')];
const presets = [
  ['42 in privacy transom', 42.5, 12.5], ['48 in clear transom', 48, 12],
  ['60 in clear transom', 60, 12], ['18 in shed transom', 18.25, 10.25],
];
const initial = {
  first: 12, studs: true, dimensions: true, layers: { interior: {}, exterior: {} },
  condenser: { wall: 'west', center: 27, bottom: 18 }, items: [
    { id: 'window-1', kind: 'window', wall: 'west', w: 42.5, h: 12.5, center: 84, bottom: 68 },
    { id: 'mini', kind: 'mini', wall: 'west', w: 36.5, h: 12, center: 24.25, bottom: 72 },
  ],
};
const storageKey = 'adu-shed-explorer-v1';
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const number = (value, fallback) => typeof value === 'number' && Number.isFinite(value) ? value : fallback;
const sanitizeLayers = input => Object.fromEntries(layerNames
  .filter(layer => typeof input?.[layer] === 'boolean').map(layer => [layer, input[layer]]));

function fitCondenser(input = {}) {
  const wall = Object.hasOwn(outdoorWalls, input?.wall) ? input.wall : initial.condenser.wall;
  return {
    wall,
    center: clamp(number(input?.center, initial.condenser.center), condenserWidth / 2,
      outdoorWalls[wall].span - condenserWidth / 2),
    bottom: clamp(number(input?.bottom, initial.condenser.bottom), 0, room.height - gradeY - condenserHeight),
  };
}

function fit(item) {
  const span = walls[item.wall].span;
  item.w = clamp(number(item.w, 18), 4, span);
  item.h = clamp(number(item.h, 10), 4, room.height);
  item.center = clamp(number(item.center, span / 2), item.w / 2, span - item.w / 2);
  item.bottom = clamp(number(item.bottom, 68), 0, room.height - item.h);
  return item;
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    const items = saved?.items?.filter(item => item && Object.hasOwn(walls, item.wall) &&
      (item.kind === 'window' || item.kind === 'mini') && typeof item.id === 'string');
    if (items?.filter(item => item.kind === 'mini').length === 1) {
      return {
        first: clamp(number(saved.first, 12), 0, 24), studs: saved.studs !== false,
        items: items.map(fit), condenser: fitCondenser(saved.condenser),
        dimensions: saved.dimensions !== false,
        layers: { interior: sanitizeLayers(saved.layers?.interior), exterior: sanitizeLayers(saved.layers?.exterior) },
      };
    }
  } catch { /* A fresh layout also works when storage is unavailable. */ }
  return structuredClone(initial);
}

let state = load();
let selected = state.items[0].id;
let view = 'interior';
let itemDrag;
const elevation = $('shed-elevation');
const elevationScale = wall => 245 / walls[wall].span;
const choice = () => state.items.find(item => item.id === selected);
const layerMode = () => view === 'interior' ? 'interior' : 'exterior';
function isLayerVisible(layer) {
  const mode = layerMode();
  const override = state.layers[mode][layer];
  if (typeof override === 'boolean') return override;
  if (mode === 'exterior') return layer !== 'north';
  const cutawayWall = opposite[choice().wall];
  return layer !== 'roof' && layer !== cutawayWall && !(layer === 'northEnd' && cutawayWall === 'north');
}
const rect = item => ({
  left: item.center - item.w / 2, right: item.center + item.w / 2,
  bottom: item.bottom, top: item.bottom + item.h,
});
const overlap = (a, b) => a.left < b.right && a.right > b.left && a.bottom < b.top && a.top > b.bottom;
const position = n => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n);
const wallWindows = wall => state.items.filter(item => item.kind === 'window' && item.wall === wall);
const studPositions = () => Array.from({ length: 6 }, (_, i) => state.first + i * 24)
  .filter(x => x > 0 && x < room.length);
const studCuts = item => studPositions().filter(x => x + .75 > rect(item).left && x - .75 < rect(item).right);
const door = {
  wall: 'east', w: 65, h: 82, bottom: 0,
  northInset: 12, leafHeight: 77,
  get center() { return room.length - this.northInset - this.w / 2; },
};

function options(element, values) {
  element.replaceChildren(...values.map(([value, label]) => new Option(label, value)));
}
function name(item) {
  return item.kind === 'mini' ? 'Mini-split' : `Window ${state.items.filter(i => i.kind === 'window').indexOf(item) + 1}`;
}

const fields = ['w', 'h', 'center', 'bottom'];
options($('wall'), Object.entries(walls).map(([key, wall]) => [key, wall.label]));
options($('condenser-wall'), Object.entries(outdoorWalls).map(([key, wall]) => [key, wall.label]));
options($('preset'), [['', 'Choose a size'], ...presets.map(([label], i) => [i, label])]);

function sync() {
  const item = choice();
  options($('item'), state.items.map(candidate => [candidate.id, name(candidate)]));
  $('item').value = item.id;
  $('wall').value = item.wall;
  for (const field of fields) $(field).value = item[field];
  $('w').max = walls[item.wall].span;
  $('h').max = room.height;
  $('center').max = walls[item.wall].span;
  $('bottom').max = room.height;
  const presetIndex = presets.findIndex(([, w, h]) => item.w === w && item.h === h);
  $('preset').value = presetIndex < 0 ? '' : String(presetIndex);
  $('preset-label').hidden = item.kind === 'mini';
  $('preset-label').style.display = item.kind === 'mini' ? 'none' : '';
  $('remove').disabled = item.kind !== 'window';
  $('center-label').textContent = `Center from ${walls[item.wall].corner} corner (in)`;
  $('framing').hidden = item.wall !== 'west';
  $('studs').checked = state.studs;
  $('studs').disabled = view === 'wall' && item.wall !== 'west';
  $('stud-note').hidden = !state.studs || (view === 'wall' ? item.wall !== 'west' : !isLayerVisible('west'));
  $('first').value = state.first;
  const { wall, center, bottom } = state.condenser;
  $('condenser-wall').value = wall;
  $('condenser-center').min = condenserWidth / 2;
  $('condenser-center').max = outdoorWalls[wall].span - condenserWidth / 2;
  $('condenser-center').value = center;
  $('condenser-bottom').max = room.height - gradeY - condenserHeight;
  $('condenser-bottom').value = bottom;
  $('condenser-center-label').textContent = `Condenser center from ${outdoorWalls[wall].corner} outside corner (in)`;
  $('dimensions').checked = state.dimensions;
  for (const input of layerInputs) {
    input.disabled = view === 'wall';
    input.checked = isLayerVisible(input.dataset.layer);
  }
}

function updateStatus() {
  const item = choice();
  const others = state.items.filter(other => other.wall === item.wall && other !== item);
  const conflicts = others.filter(other => overlap(rect(item), rect(other))).map(name);
  if (item.wall === door.wall && overlap(rect(item), rect(door))) conflicts.push('French-door trim');
  const messages = [];
  if (item.wall === 'west' && item.kind === 'window') {
    const cuts = studCuts(item);
    messages.push(cuts.length
      ? `${cuts.length} assumed stud ${cuts.length === 1 ? 'crossing' : 'crossings'} at ${cuts.map(position).join(' and ')} in from south.`
      : 'This opening crosses no assumed studs.');
  }
  if (item.kind === 'mini') messages.push(`${position(room.height - rect(item).top)} in from cabinet top to modeled wall top.`);
  if (conflicts.length) messages.push(`Overlaps ${conflicts.join(', ')}.`);
  $('layout-status').dataset.warning = conflicts.length > 0;
  $('layout-status').textContent = messages.join(' ');
}

function showElevation() {
  const item = choice();
  const wall = walls[item.wall];
  const scale = elevationScale(item.wall);
  const x = inches => 42 + scale * inches;
  const y = inches => 30 + scale * (room.height - inches);
  const floor = y(0);
  elevation.setAttribute('viewBox', `0 0 320 ${floor + 32}`);
  elevation.setAttribute('aria-label', `${wall.label} schematic elevation with ${name(item)} selected`);
  const markup = [
    `<text x="42" y="18" font-size="12" fill="#465846">${wall.label} · interior elevation</text>`,
    `<rect x="42" y="30" width="245" height="${floor - 30}" fill="#eaf0e6" stroke="#a2ae9c"/>`,
  ];
  const westCuts = wallWindows('west').flatMap(studCuts);
  if (item.wall === 'west' && state.studs) {
    for (const center of studPositions()) {
      markup.push(`<path d="M${x(center)} 30V${floor}" stroke="${westCuts.includes(center) ? '#a6573d' : '#9caa96'}" stroke-dasharray="3 2"/>`);
    }
  }
  const objects = state.items.filter(other => other.wall === item.wall);
  if (item.wall === 'east') objects.unshift(door);
  let highlight = '';
  for (const other of objects) {
    const { left, top } = rect(other);
    const isDoor = other === door;
    const fill = isDoor ? '#96a8a1' : other.kind === 'window' ? '#6f9d9e' : '#efe8d4';
    const dragTarget = !isDoor
      ? ` data-movable="${state.items.indexOf(other)}" tabindex="0" role="button" aria-label="${name(other)}. Center ${position(other.center)} inches, bottom ${position(other.bottom)} inches. Use arrow keys to move." aria-pressed="${other === item}"`
      : '';
    markup.push(`<rect x="${x(left)}" y="${y(top)}" width="${other.w * scale}" height="${other.h * scale}" fill="${fill}" stroke="${other === item ? '#243b32' : '#71817a'}" stroke-width="${other === item ? 2 : 1}"${dragTarget}/>`);
    if (isDoor) {
      markup.push(`<line x1="${x(door.center)}" x2="${x(door.center)}" y1="${y(door.leafHeight)}" y2="${floor}" stroke="#f5f4ed"/>`);
      if (state.dimensions) markup.push(`<text x="${x(door.center)}" y="${y(door.h - 12)}" text-anchor="middle" font-size="9" fill="#152c25" data-dimension>65 × 82 in trim</text>`);
    }
    if (other === item) {
      highlight = `<text x="${x(item.center)}" y="${y(top) + item.h * scale / 2 + 3}" text-anchor="middle" font-size="10" fill="#152c25" data-dimension>${position(item.w)} × ${position(item.h)}</text>`;
    }
  }
  if (item.wall === 'west' && state.studs) {
    for (const window of wallWindows('west')) {
      for (const center of studCuts(window)) {
        markup.push(`<path d="M${x(center)} ${y(rect(window).top)}V${y(window.bottom)}" stroke="#a6573d" stroke-width="1.4" stroke-dasharray="2 2"/>`);
      }
    }
  }
  if (state.dimensions) {
    markup.push(highlight, `<text x="42" y="${floor + 17}" font-size="10" fill="#465846" data-dimension>0 in · ${wall.corner} corner</text>`,
      `<text x="287" y="${floor + 17}" text-anchor="end" font-size="10" fill="#465846" data-dimension>${wall.span} in${item.wall === 'east' ? ' · north corner' : ''}</text>`);
  }
  elevation.innerHTML = markup.join('');
}

function movableTarget(event) {
  const target = event.target.closest('[data-movable]');
  return target ? state.items[Number(target.dataset.movable)] : undefined;
}

function elevationPoint(event) {
  const matrix = elevation.getScreenCTM();
  return matrix && new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
}

const snapQuarter = inches => Math.round(inches * 4) / 4;
elevation.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0 || itemDrag) return;
  const item = movableTarget(event);
  const start = item && elevationPoint(event);
  if (!start) return;
  event.preventDefault();
  selected = item.id;
  itemDrag = { item, start, center: item.center, bottom: item.bottom, pointerId: event.pointerId };
  elevation.setPointerCapture(event.pointerId);
  elevation.classList.add('is-dragging');
  render({ save: false });
});
elevation.addEventListener('pointermove', event => {
  if (itemDrag?.pointerId !== event.pointerId) return;
  const point = elevationPoint(event);
  if (!point) return;
  const { item, start, center, bottom } = itemDrag;
  const scale = elevationScale(item.wall);
  const previousCenter = item.center;
  const previousBottom = item.bottom;
  item.center = snapQuarter(center + (point.x - start.x) / scale);
  item.bottom = snapQuarter(bottom - (point.y - start.y) / scale);
  fit(item);
  if (item.center !== previousCenter || item.bottom !== previousBottom) render({ save: false });
});
function endItemDrag(event) {
  if (itemDrag?.pointerId !== event.pointerId) return;
  const { item, center, bottom } = itemDrag;
  itemDrag = undefined;
  if (event.type !== 'pointerup') Object.assign(item, { center, bottom });
  elevation.classList.remove('is-dragging');
  render();
}
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  elevation.addEventListener(type, endItemDrag);
}
elevation.addEventListener('keydown', event => {
  const item = movableTarget(event);
  const moves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowDown: [0, -1], ArrowUp: [0, 1], Enter: [0, 0], ' ': [0, 0] };
  if (!item || !Object.hasOwn(moves, event.key)) return;
  event.preventDefault();
  const [x, y] = moves[event.key];
  const step = event.shiftKey ? 1 : .25;
  item.center += x * step;
  item.bottom += y * step;
  selected = item.id;
  fit(item);
  render();
  elevation.querySelector(`[data-movable="${state.items.indexOf(item)}"]`)?.focus();
});

function makeScene(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor('#e8ece4');
  container.append(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 1, 9000);
  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.minDistance = 24;
  orbit.maxDistance = 3800;
  const overlay = $('shed-dimensions-3d');
  function dimensionLines() {
    if (view === 'interior') {
      const lines = [
        [[23, 1, -shellThickness], [23, 1, -partitionSouth], `${room.length} in finished`],
        [[23, 1, -partitionNorth], [23, 1, -shedLength + shellThickness], `${storage.length} in storage`],
        [[shellThickness, 1, -53], [shedDepth - shellThickness, 1, -53], `${room.width} in clear`],
      ];
      const item = choice();
      if (isLayerVisible(item.wall)) {
        const { left, right, top } = rect(item);
        const point = u => ({
          west: [7, top + 4, -shellThickness - u],
          east: [shedDepth - 7, top + 4, -shellThickness - u],
          south: [shellThickness + u, top + 4, -7],
          north: [shellThickness + u, top + 4, -partitionSouth + 3],
        })[item.wall];
        lines.push([point(left), point(right), `${position(item.w)} × ${position(item.h)} in`]);
      }
      return lines;
    }
    if (view === 'outdoor') {
      const { x, y, z, yaw } = condenserPosition();
      const edge = (offset, height) => [x + Math.cos(yaw) * offset, height, z - Math.sin(yaw) * offset];
      return [
        [edge(-condenserWidth / 2, y + condenserHeight + 3), edge(condenserWidth / 2, y + condenserHeight + 3), `${condenserWidth} in cabinet · schematic`],
        [edge(23, gradeY), edge(23, y), `${position(state.condenser.bottom)} in above grade`],
      ];
    }
    const lines = [
      [[0, 2, 19], [shedDepth, 2, 19], `${shedDepth / 12} ft`],
      [[-42, 2, 0], [-42, 2, -shedLength], `${shedLength / 12} ft`],
    ];
    if (view === 'yard') lines.push([[-rearOffset, 2, 27], [0, 2, 27], `≈ ${rearOffset / 12} ft rear`]);
    return lines;
  }
  function draw() {
    renderer.render(scene, camera);
    const width = container.clientWidth;
    const height = container.clientHeight;
    overlay.toggleAttribute('hidden', !state.dimensions);
    if (!state.dimensions || !width || !height) return;
    overlay.setAttribute('viewBox', `0 0 ${width} ${height}`);
    const project = point => {
      const p = new THREE.Vector3(...point).project(camera);
      return { x: (p.x + 1) * width / 2, y: (1 - p.y) * height / 2, z: p.z };
    };
    const markup = [];
    for (const [start, end, label] of dimensionLines()) {
      const a = project(start);
      const b = project(end);
      if ([a, b].some(p => !Number.isFinite(p.z) || p.z < -1 || p.z > 1)) continue;
      const x = (a.x + b.x) / 2;
      const y = (a.y + b.y) / 2;
      if (x < 48 || x > width - 48 || y < 22 || y > height - 12) continue;
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      if (length < 12) continue;
      const dx = 4 * (a.y - b.y) / length;
      const dy = 4 * (b.x - a.x) / length;
      markup.push(`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`,
        ...[a, b].map(p => `<line x1="${p.x - dx}" y1="${p.y - dy}" x2="${p.x + dx}" y2="${p.y + dy}"/>`),
        `<text x="${x}" y="${y - 7}">${label}</text>`);
    }
    overlay.innerHTML = markup.join('');
  }
  orbit.addEventListener('change', draw);
  new ResizeObserver(() => {
    if (!container.clientWidth || !container.clientHeight) return;
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight, false);
    draw();
  }).observe(container);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x717c65, 2.35));
  const sun = new THREE.DirectionalLight(0xfff6e2, 2.25);
  sun.position.set(-150, 400, 210);
  scene.add(sun);
  const yard = new THREE.Group();
  const parts = new THREE.Group();
  scene.add(yard, parts);

  function box(group, x, y, z, w, h, d, color) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: .84 }));
    mesh.position.set(x, y, z);
    group.add(mesh);
  }

  // The yard geometry uses the prior plan's origin. Rebase it to the shed's
  // new west wall while keeping the east wall on the former fence alignment.
  yard.position.x = priorPlanRearOffset - rearOffset;
  box(yard, 672, -7, 18, 1776, 8, 540, '#a6b18b');
  box(yard, -276, -7, 18, 120, 8, 540, '#ada99b');
  box(scene, 60, -4, -96, 145, 4, 211, '#a8a495');
  box(yard, -12, 40, 144, 216, 84, 144, '#b1ad9e');
  box(yard, -12, 83, 144, 226, 7, 152, '#75776a');
  box(yard, 864, 59, 18, 744, 122, 300, '#c6bcab');
  const outline = new THREE.BufferGeometry().setFromPoints(
    [[-216, 288], [1560, 288], [1560, -252], [-216, -252], [-216, 288]]
      .map(([x, z]) => new THREE.Vector3(x, -2, z)),
  );
  yard.add(new THREE.Line(outline, new THREE.LineBasicMaterial({ color: '#677358' })));
  const formerFenceX = formerFenceFromAlley - priorPlanRearOffset;
  const fenceGuide = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(formerFenceX, -2, 72),
      new THREE.Vector3(formerFenceX, -2, -252),
    ]),
    new THREE.LineDashedMaterial({ color: '#755738', dashSize: 9, gapSize: 5 }),
  );
  fenceGuide.computeLineDistances();
  yard.add(fenceGuide);

  function wallBox(wall, u, y, width, height, depth, color, offset = 0) {
    if (wall === 'west' || wall === 'east') {
      const x = wall === 'west' ? shellThickness / 2 + offset : shedDepth - shellThickness / 2 - offset;
      box(parts, x, y, -shellThickness - u, depth, height, width, color);
    } else {
      const z = wall === 'south' ? -shellThickness / 2 - offset : -partitionCenter + offset;
      box(parts, shellThickness + u, y, z, width, height, depth, color);
    }
  }

  function solidWall(wall, bounds, openings, color) {
    const xs = [...new Set([...bounds, ...openings.flatMap(({ left, right }) => [left, right])])].sort((a, b) => a - b);
    const ys = [...new Set([0, room.height, ...openings.flatMap(({ bottom, top }) => [bottom, top])])].sort((a, b) => a - b);
    for (let a = 1; a < xs.length; a++) {
      for (let b = 1; b < ys.length; b++) {
        const u = (xs[a] + xs[a - 1]) / 2;
        const y = (ys[b] + ys[b - 1]) / 2;
        if (openings.some(o => u > o.left && u < o.right && y > o.bottom && y < o.top)) continue;
        const thickness = wall === 'north' ? partitionThickness : shellThickness;
        wallBox(wall, u, y, xs[a] - xs[a - 1], ys[b] - ys[b - 1], thickness, color);
      }
    }
  }

  function addWestStudGuides() {
    const openings = wallWindows('west').map(rect);
    for (const center of studPositions()) {
      const cuts = openings.filter(opening => center + .75 > opening.left && center - .75 < opening.right);
      const bounds = [...new Set([0, room.height, ...cuts.flatMap(cut => [cut.bottom, cut.top])])].sort((a, b) => a - b);
      for (let i = 1; i < bounds.length; i++) {
        const height = bounds[i] - bounds[i - 1];
        const middle = (bounds[i] + bounds[i - 1]) / 2;
        if (cuts.some(cut => middle > cut.bottom && middle < cut.top)) continue;
        for (const direction of [-1, 1]) {
          wallBox('west', center, middle, 1.5, height, .2,
            cuts.length ? '#b6673d' : '#907f63', direction * (shellThickness / 2 + .12));
        }
      }
    }
  }

  function fixture(item) {
    const y = item.bottom + item.h / 2;
    const { wall, center, w, h } = item;
    if (item.kind === 'mini') {
      wallBox(wall, center, y, w, h, 8.5, '#f7f5ee', 6.25);
      wallBox(wall, center, y - h / 2 + 2, w - 4, 2, .5, '#697775', 10.7);
      return;
    }
    if (item === door) {
      const threshold = 1;
      const trimWidth = 2.5;
      const leafWidth = (w - 2 * trimWidth) / 2;
      const leafY = threshold + door.leafHeight / 2;
      const trim = '#eee8d9';
      const frame = '#faf6e9';
      const header = h - threshold - door.leafHeight;
      wallBox(wall, center, h - header / 2, w, header, 5.5, trim);
      wallBox(wall, center, threshold / 2, w, threshold, 5.2, '#9c9a8e');
      for (const side of [-1, 1]) {
        const leafCenter = center + side * leafWidth / 2;
        wallBox(wall, center + side * (w - trimWidth) / 2, h / 2, trimWidth, h, 5.5, trim);
        wallBox(wall, leafCenter, leafY, leafWidth, door.leafHeight, 3.6, frame);
        wallBox(wall, leafCenter, leafY + 6, leafWidth - 6, door.leafHeight - 23, 3.9, '#507a7c');
        wallBox(wall, leafCenter - side * (leafWidth / 2 - 2.8), leafY - 4, 1, 3.2, 4.9, '#4d514a');
      }
      return;
    }
    wallBox(wall, center, y, w - .25, h - .25, 1, '#659b9f');
    for (const edge of [-1, 1]) {
      wallBox(wall, center + edge * (w / 2 - .65), y, 1.3, h, 5.4, '#ede7d6');
      wallBox(wall, center, y + edge * (h / 2 - .65), w, 1.3, 5.4, '#ede7d6');
    }
  }

  function condenserPosition() {
    const { wall, center } = state.condenser;
    const wallEdge = {
      west: [0, -center], east: [shedDepth, -center],
      south: [center, 0], north: [center, -shedLength],
    };
    const [x, z] = wallEdge[wall];
    const { yaw } = outdoorWalls[wall];
    return {
      x: x + condenserOffset * Math.sin(yaw), y: gradeY + state.condenser.bottom,
      z: z + condenserOffset * Math.cos(yaw), yaw,
    };
  }

  function addCondenser() {
    const { x, y, z, yaw } = condenserPosition();
    const unit = new THREE.Group();
    unit.position.set(x, y, z);
    unit.rotation.y = yaw;
    for (const side of [-1, 1]) {
      const leg = side * (condenserWidth / 2 - 5);
      box(unit, leg, -6, -condenserOffset + .75, 2.5, 14, 1.5, '#5b6560');
      box(unit, leg, -1, -condenserOffset / 2 + 2.5, 2.5, 2, condenserOffset + 5, '#5b6560');
    }
    box(unit, 0, condenserHeight / 2, 0, condenserWidth, condenserHeight, condenserDepth, '#d7dad2');
    box(unit, 0, condenserHeight, 0, condenserWidth + .8, .8, condenserDepth + .8, '#e5e6de');
    const grille = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 1, 32),
      new THREE.MeshStandardMaterial({ color: '#3f4a46', roughness: .85 }));
    grille.position.set(-4, 14, 7.4);
    grille.rotation.x = Math.PI / 2;
    unit.add(grille);
    for (let slat = 6; slat <= 22; slat += 2) {
      const halfSpan = Math.sqrt(100 - (slat - 14) ** 2);
      box(unit, -4, slat, 8, halfSpan * 2, .55, .35, '#8b9790');
    }
    parts.add(unit);
  }

  function update({ cutaway }) {
    while (parts.children.length) {
      const part = parts.children[0];
      parts.remove(part);
      part.traverse(mesh => {
        mesh.geometry?.dispose();
        mesh.material?.dispose();
      });
    }
    const color = cutaway ? '#e8dcc3' : '#929f91';
    box(parts, shedDepth / 2, -2, -shedLength / 2, shedDepth, 4, shedLength, '#b99e7e');
    if (cutaway) {
      box(parts, shedDepth / 2, .03, -partitionNorth - storage.length / 2,
        storage.width, .06, storage.length, '#8e8c7f');
    }
    if (isLayerVisible('northEnd')) {
      box(parts, shedDepth / 2, room.height / 2, -shedLength + shellThickness / 2,
        storage.width, room.height, shellThickness, color);
    }
    for (const wall of Object.keys(walls)) {
      if (!isLayerVisible(wall)) continue;
      const side = wall === 'west' || wall === 'east';
      const bounds = [-shellThickness, (side ? shedLength : shedDepth) - shellThickness];
      const windows = wallWindows(wall);
      const windowsAndDoor = wall === 'east' ? [...windows, door] : windows;
      solidWall(wall, bounds, windowsAndDoor.map(rect), color);
      windowsAndDoor.forEach(fixture);
      state.items.filter(item => item.wall === wall && item.kind === 'mini').forEach(fixture);
    }
    if (state.studs && isLayerVisible('west')) addWestStudGuides();
    if (isLayerVisible('roof')) {
      const shape = new THREE.Shape();
      shape.moveTo(-7, room.height); shape.lineTo(60, 119); shape.lineTo(127, room.height); shape.closePath();
      const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 204, bevelEnabled: false }),
        new THREE.MeshStandardMaterial({ color: '#555e53', roughness: .93 }));
      roof.position.z = -198;
      parts.add(roof);
    }
    addCondenser();
    draw();
  }

  function cameraFor(mode, focalWall = 'west') {
    const poses = {
      exterior: [[-278, 155, 74], [40, 53, -86]],
      garden: [[345, 140, 36], [74, 49, -95]],
      yard: [[-308, 360, 450], [172, 22, -10]],
    };
    if (mode === 'outdoor') {
      const { x, y, z, yaw } = condenserPosition();
      const sin = Math.sin(yaw);
      const cos = Math.cos(yaw);
      poses.outdoor = [[x + 142 * sin + 56 * cos, y + 78, z + 142 * cos - 56 * sin], [x, y + 13, z]];
    }
    const interiorEyes = { west: [305, 251, 55], east: [-208, 251, 58], north: [166, 163, 176], south: [160, 160, -322] };
    const [eye, target] = mode === 'interior' ? [interiorEyes[focalWall], [55, 43, -85]] : poses[mode];
    camera.position.set(...eye);
    orbit.target.set(...target);
    orbit.update();
    draw();
  }
  cameraFor('interior');
  return { update, cameraFor };
}

let model;
let lastInteriorWall;
try {
  model = makeScene($('shed-canvas'));
} catch {
  $('shed-canvas').textContent = '3D is unavailable in this browser. Use Wall elevation to continue planning.';
  for (const button of document.querySelectorAll('[data-view]:not([data-view="wall"])')) button.disabled = true;
  view = 'wall';
}

function chooseView(mode) {
  view = mode;
  for (const button of document.querySelectorAll('[data-view]')) {
    button.setAttribute('aria-pressed', String(button.dataset.view === mode));
  }
  $('shed-canvas').hidden = mode === 'wall';
  $('shed-elevation').toggleAttribute('hidden', mode !== 'wall');
  $('view-note').textContent = mode === 'wall' ? 'Drag a window or the mini-split to move it. Arrow keys nudge the focused item. Dashed orange lines mark assumed stud crossings.'
    : mode === 'yard' ? 'The dashed line marks the former fence alignment. The rear offset is estimated at 16 ft. Drag to orbit.'
    : mode === 'interior' ? 'The gray floor marks the 112 × 43 in unfinished storage bay. Drag to orbit and scroll or pinch to zoom.'
    : mode === 'outdoor' ? 'Wall-mounted condenser. Drag to orbit and scroll or pinch to zoom.'
    : mode === 'garden' ? 'East wall and measured French doors. Drag to orbit and scroll or pinch to zoom.'
    : 'View from the alley. Drag to orbit and scroll or pinch to zoom.';
  if (mode === 'interior') lastInteriorWall = undefined;
  else if (mode !== 'wall') model?.cameraFor(mode);
  render();
}

function render({ save = true } = {}) {
  sync();
  updateStatus();
  if (view === 'wall') showElevation();
  else {
    const focalWall = choice().wall;
    if (view === 'interior' && focalWall !== lastInteriorWall) {
      model?.cameraFor(view, focalWall);
      lastInteriorWall = focalWall;
    }
    model?.update({ cutaway: view === 'interior' });
  }
  if (save) {
    try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch { /* Storage is optional. */ }
  }
}

$('shed-form').addEventListener('submit', event => event.preventDefault());
$('dimensions').addEventListener('change', event => {
  state.dimensions = event.target.checked;
  render();
});
for (const input of layerInputs) {
  input.addEventListener('change', () => { state.layers[layerMode()][input.dataset.layer] = input.checked; render(); });
}
$('item').addEventListener('change', event => { selected = event.target.value; render(); });
$('wall').addEventListener('change', event => { choice().wall = event.target.value; fit(choice()); render(); });
for (const field of fields) {
  $(field).addEventListener('change', event => {
    choice()[field] = number(event.target.valueAsNumber, choice()[field]);
    fit(choice());
    render();
  });
}
$('preset').addEventListener('change', event => {
  if (!event.target.value) return;
  const [, w, h] = presets[Number(event.target.value)];
  Object.assign(choice(), { w, h });
  fit(choice());
  render();
});
$('studs').addEventListener('change', event => { state.studs = event.target.checked; render(); });
$('first').addEventListener('change', event => {
  state.first = clamp(number(event.target.valueAsNumber, state.first), 0, 24);
  render();
});
$('condenser-wall').addEventListener('change', event => {
  state.condenser = fitCondenser({ ...state.condenser, wall: event.target.value });
  if (view === 'outdoor') model?.cameraFor(view);
  render();
});
for (const field of ['center', 'bottom']) {
  $(`condenser-${field}`).addEventListener('change', event => {
    state.condenser = fitCondenser({
      ...state.condenser, [field]: number(event.target.valueAsNumber, state.condenser[field]),
    });
    if (view === 'outdoor') model?.cameraFor(view);
    render();
  });
}
$('add').addEventListener('click', () => {
  const wall = choice().wall;
  selected = `window-${crypto.randomUUID()}`;
  state.items.push(fit({ id: selected, kind: 'window', wall, w: 18.25, h: 10.25, center: walls[wall].span / 2, bottom: 68 }));
  render();
});
$('remove').addEventListener('click', () => {
  if (choice().kind !== 'window') return;
  state.items = state.items.filter(item => item.id !== selected);
  selected = state.items[0].id;
  render();
});
$('reset').addEventListener('click', () => {
  state = structuredClone(initial);
  selected = state.items[0].id;
  if (view === 'outdoor') model?.cameraFor(view);
  render();
});
for (const button of document.querySelectorAll('[data-view]')) {
  button.addEventListener('click', () => chooseView(button.dataset.view));
}
chooseView(view);
