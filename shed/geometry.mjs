// Feet; x east from alley, y north from south line. Existing conditions match
// plan/generate_site_plan.py and images/02-handdrawn-siteplan-back-half.png.
export const SITE = {
  length: 148, width: 45,
  existing: [[8, 6], [26, 6], [26, 18], [8, 18]],
  house: [[125, 36], [75, 36], [75, 24], [66, 24], [66, 9], [123, 9], [123, 23.6], [125, 23.6]],
  // Fence alignment inferred from sketch, not a surveyed fence position.
  fence: [[26, 18], [26, 45]],
};
export const DEFAULT = {
  x: 12, y: 32, width: 16, depth: 8, angle: 0,
  storage: 3, overhang: 0.75, approach: 3, guide: 5,
  fenceModelVersion: 2, fenceRemoved: false, fenceHeight: 4, gateOffset: 6, gateWidth: 4,
  showZones: true, showRoof: true, showGuide: true,
};
export function sanitize(input = {}) {
  const state = { ...DEFAULT };
  const ranges = { x: [-50, 198], y: [-50, 95], width: [6, 40], depth: [6, 30], angle: [0, 360], storage: [1, 8], overhang: [0, 3], approach: [1, 12], guide: [0, 20], fenceHeight: [2, 8], gateOffset: [0, 25], gateWidth: [2, 8] };
  for (const [key, [min, max]] of Object.entries(ranges)) {
    if (typeof input[key] === 'number' && Number.isFinite(input[key])) state[key] = Math.min(max, Math.max(min, input[key]));
  }
  for (const key of ['fenceRemoved', 'showZones', 'showRoof', 'showGuide']) if (typeof input[key] === 'boolean') state[key] = input[key];
  // Older saved layouts defaulted to demolition before a physical fence existed.
  if (input.fenceModelVersion !== 2) state.fenceRemoved = false;
  state.storage = Math.min(state.storage, state.width - 3);
  state.gateOffset = Math.min(state.gateOffset, 27 - state.gateWidth);
  state.angle %= 360;
  return state;
}
export function fenceLayout(s) {
  const x = SITE.fence[0][0], south = SITE.fence[0][1], north = SITE.fence[1][1];
  const gateSouth = south + s.gateOffset, gateNorth = gateSouth + s.gateWidth;
  return { x, south, north, gateSouth, gateNorth, panels: [[south, gateSouth], [gateNorth, north]] };
}
// u goes to the viewer's RIGHT when looking at the French doors. v goes out
// through the French doors. At 0°, French doors face east; storage faces north.
export function world(s, u, v) {
  const a = s.angle * Math.PI / 180;
  return [s.x + v * Math.cos(a) - u * Math.sin(a), s.y + v * Math.sin(a) + u * Math.cos(a)];
}
export function localRect(s, u0, v0, u1, v1) {
  return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => world(s, u, v));
}
export function shapes(s) {
  const w = s.width / 2, d = s.depth / 2, e = s.overhang;
  const frontCenter = -s.storage / 2;
  const frenchWidth = Math.min(5, s.width - s.storage - 1);
  const storageWidth = Math.min(5, s.depth - 1);
  return {
    body: localRect(s, -w, -d, w, d),
    roof: localRect(s, -w - e, -d - e, w + e, d + e),
    storage: localRect(s, w - s.storage, -d, w, d),
    front: localRect(s, frontCenter - frenchWidth / 2, d, frontCenter + frenchWidth / 2, d + s.approach),
    side: localRect(s, w, -storageWidth / 2, w + s.approach, storageWidth / 2),
    frenchDoor: [world(s, frontCenter - frenchWidth / 2, d), world(s, frontCenter + frenchWidth / 2, d)],
    storageDoor: [world(s, w, -storageWidth / 2), world(s, w, storageWidth / 2)],
  };
}
export function bounds(poly) {
  return { minX: Math.min(...poly.map(p => p[0])), maxX: Math.max(...poly.map(p => p[0])), minY: Math.min(...poly.map(p => p[1])), maxY: Math.max(...poly.map(p => p[1])) };
}
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const edges = p => p.map((a, i) => [a, p[(i + 1) % p.length]]);
function onSegment(p, a, b) { return Math.abs(cross(a, b, p)) < 1e-8 && p[0] >= Math.min(a[0], b[0]) - 1e-8 && p[0] <= Math.max(a[0], b[0]) + 1e-8 && p[1] >= Math.min(a[1], b[1]) - 1e-8 && p[1] <= Math.max(a[1], b[1]) + 1e-8; }
export function intersects(a, b, c, d) {
  return (cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0) || onSegment(c, a, b) || onSegment(d, a, b) || onSegment(a, c, d) || onSegment(b, c, d);
}
export function inside(point, poly) {
  let result = false;
  for (const [a, b] of edges(poly)) {
    if (onSegment(point, a, b)) return true;
    if ((a[1] > point[1]) !== (b[1] > point[1]) && point[0] < (b[0] - a[0]) * (point[1] - a[1]) / (b[1] - a[1]) + a[0]) result = !result;
  }
  return result;
}
export function overlap(a, b) { return a.some(p => inside(p, b)) || b.some(p => inside(p, a)) || edges(a).some(([p, q]) => edges(b).some(([r, t]) => intersects(p, q, r, t))); }
export function crossesFence(poly) { return SITE.fence.some(p => inside(p, poly)) || edges(poly).some(([a, b]) => intersects(a, b, ...SITE.fence)); }
function pointDistance(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
export function distance(a, b) {
  if (overlap(a, b)) return 0;
  return Math.min(...a.flatMap(p => edges(b).map(([r, t]) => pointDistance(p, r, t))), ...b.flatMap(p => edges(a).map(([r, t]) => pointDistance(p, r, t))));
}
export function outside(poly) { const b = bounds(poly); return b.minX < -1e-8 || b.maxX > SITE.length + 1e-8 || b.minY < -1e-8 || b.maxY > SITE.width + 1e-8; }
export function analyze(s) {
  const p = shapes(s), b = bounds(p.body), r = bounds(p.roof), issues = [];
  if (outside(p.body)) issues.push('Shed walls cross a property line.');
  else if (outside(p.roof)) issues.push('Assumed roof overhang crosses a property line.');
  for (const [name, building] of [['existing shed', SITE.existing], ['house / deck', SITE.house]]) {
    if (overlap(p.body, building)) issues.push(`Shed touches or overlaps the ${name}.`);
    else if (overlap(p.roof, building)) issues.push(`Assumed roof reaches the ${name} footprint.`);
  }
  if (b.minY < 18) issues.push('Part of the new shed is south of the existing shed’s north wall.');
  if (b.minX < s.guide - 1e-8) issues.push('Rear wall offset is below your planning guide.');
  if (45 - b.maxY < s.guide - 1e-8) issues.push('North wall offset is below your planning guide.');
  for (const [label, zone] of [['French-door', p.front], ['Storage-door', p.side]]) {
    if (outside(zone)) issues.push(`${label} approach crosses a property line.`);
    if (overlap(zone, SITE.existing) || overlap(zone, SITE.house)) issues.push(`${label} approach reaches an existing building.`);
    if (!s.fenceRemoved && crossesFence(zone)) issues.push(`${label} approach crosses the cross-yard fence.`);
  }
  if (!s.fenceRemoved && crossesFence(p.roof)) issues.push('Shed or assumed roof crosses the cross-yard fence.');
  return { rear: b.minX, north: 45 - b.maxY, gap: distance(p.body, SITE.existing), roofRear: r.minX, roofNorth: 45 - r.maxY, issues, bounds: b };
}
export function setOffset(s, key, value) {
  const b = bounds(shapes(s).body);
  if (key === 'rear') s.x += value - b.minX;
  if (key === 'north') s.y += 45 - b.maxY - value;
  return s;
}
export function preset(s, name) {
  const next = { ...s, angle: name === 'south' ? 270 : 0 };
  setOffset(next, 'north', 5);
  setOffset(next, 'rear', name === 'aligned' ? 26 - next.depth : name === 'south' ? 5 : 8);
  return next;
}
