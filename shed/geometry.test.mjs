import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT, SITE, analyze, shapes, world, setOffset, preset, sanitize, distance, overlap, crossesFence } from './geometry.mjs';
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} != ${b}`);
test('16 × 8 starter retains old shed with 8-ft rear, 5-ft north, 6-ft separation', () => {
  const a = analyze(DEFAULT); near(a.rear, 8); near(a.north, 5); near(a.gap, 6); near(a.roofRear, 7.25); near(a.roofNorth, 4.25); assert.deepEqual(a.issues, []);
});
test('storage remains viewer-right through all cardinal orientations', () => {
  for (const angle of [0, 90, 180, 270]) {
    const s = { ...DEFAULT, angle }, front = world(s, 0, 1), right = world(s, 1, 0);
    const f = [front[0] - s.x, front[1] - s.y], r = [right[0] - s.x, right[1] - s.y];
    near(f[0] * r[1] - f[1] * r[0], 1);
  }
});
test('rear and north offsets use rotated extremities, not centers', () => {
  for (const angle of [15, 45, 90, 137, 270]) { const s = { ...DEFAULT, angle }; setOffset(s, 'rear', 3); setOffset(s, 'north', 4); const a = analyze(s); near(a.rear, 3); near(a.north, 4); }
});
test('true polygon distance handles diagonal gap and intersection', () => {
  const a = [[0,0],[2,0],[2,2],[0,2]], b = [[5,6],[7,6],[7,8],[5,8]]; near(distance(a,b), 5);
  assert.ok(overlap(a, [[1,1],[3,1],[3,3],[1,3]])); near(distance(a, a), 0);
  assert.equal(overlap(a, [[5,0],[7,0],[7,2],[5,2]]), false);
});
test('aligned-front layout conflicts with retained fence; removal resolves it', () => {
  const s = preset(DEFAULT, 'aligned'); near(analyze(s).rear, 18);
  assert.ok(analyze({ ...s, fenceRemoved: false }).issues.some(i => i.includes('fence')));
  assert.equal(analyze({ ...s, fenceRemoved: true }).issues.length, 0);
});
test('outside roof and blocked approaches detected even when their layers hidden', () => {
  const s = { ...DEFAULT, showRoof: false, showZones: false }; setOffset(s, 'north', .5);
  const issues = analyze(s).issues; assert.ok(issues.some(i => i.includes('roof overhang'))); assert.ok(issues.some(i => i.includes('Storage-door approach')));
});
test('shed collision and fence segment crossing are detected', () => {
  assert.ok(analyze({ ...DEFAULT, x: 17, y: 12 }).issues.some(i => i.includes('overlaps the existing shed')));
  assert.ok(crossesFence([[25,20],[27,20],[27,22],[25,22]])); assert.equal(crossesFence(shapes(DEFAULT).body), false);
  assert.equal(distance(SITE.existing, SITE.existing), 0);
});
test('persisted and shared values cannot create invalid geometry', () => {
  const s = sanitize({ x: Infinity, y: null, width: -1, depth: '8', angle: NaN, storage: 8, fenceRemoved: 'false' });
  assert.equal(s.x, DEFAULT.x); assert.equal(s.width, 6); assert.equal(s.storage, 3); assert.equal(s.fenceRemoved, false); assert.equal(s.depth, DEFAULT.depth);
});
test('old default-demolition links migrate to visible fence; explicit new removal survives', () => {
  assert.equal(sanitize({ fenceRemoved: true }).fenceRemoved, false);
  assert.equal(sanitize({ ...DEFAULT, fenceRemoved: true }).fenceRemoved, true);
});
test('south-facing standard placement clears fence with its storage approach', () => {
  const s = preset(DEFAULT, 'south'); near(analyze(s).rear, 5); near(analyze(s).north, 5); near(analyze(s).gap, 14); assert.deepEqual(analyze(s).issues, []);
});
