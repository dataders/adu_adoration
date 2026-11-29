import { SITE, DEFAULT, sanitize, shapes, world, analyze, setOffset, preset, fenceLayout } from './geometry.mjs';

const $ = id => document.getElementById(id);
const svg = $('plan');
const NS = 'http://www.w3.org/2000/svg';
const storageKey = 'adu-interim-shed-v1';
let state = { ...DEFAULT }, saved = [], view = 'yard', threeView, drag;
let dark = true;
try { dark = localStorage.getItem('shed-theme') !== 'light'; } catch { /* Dark is the initial preference for this study. */ }
document.documentElement.dataset.theme = dark ? 'dark' : 'light';
try {
  const persisted = JSON.parse(localStorage.getItem(storageKey) || '{}');
  state = sanitize(persisted.state);
  saved = Array.isArray(persisted.saved) ? persisted.saved.slice(0, 8).map(sanitize) : [];
  if (location.hash.startsWith('#layout=')) state = sanitize(JSON.parse(decodeURIComponent(location.hash.slice(8))));
} catch { /* Invalid or unavailable storage leaves a usable default. */ }
const feet = n => `${Math.abs(n) < .005 ? 0 : +n.toFixed(2)} ft`;
const direction = angle => ['east', 'northeast', 'north', 'northwest', 'west', 'southwest', 'south', 'southeast'][Math.round(((angle % 360) + 360) % 360 / 45) % 8];
function persist() {
  if (location.hash.startsWith('#layout=')) history.replaceState(null, '', `${location.pathname}${location.search}#layout=${encodeURIComponent(JSON.stringify(state))}`);
  try { localStorage.setItem(storageKey, JSON.stringify({ state, saved })); } catch { $('notice').textContent = 'Browser storage is unavailable. Copy a layout link to keep this layout.'; }
}
function el(tag, attrs = {}, parent = svg, text) {
  const element = document.createElementNS(NS, tag);
  const night = { '#edf0e5': '#24362b', '#ddded4': '#34403b', '#d7decb': '#49604d', '#718066': '#8ba285', '#51624c': '#c4d4bb', '#d3d0c3': '#777c6f', '#506d49': '#c5dab8' };
  Object.entries(attrs).forEach(([key, value]) => element.setAttribute(key, dark && ['fill','stroke'].includes(key) ? (night[value] || value) : value));
  if (text !== undefined) element.textContent = text;
  parent.append(element); return element;
}
const pts = poly => poly.map(([x, y]) => `${x},${-y}`).join(' ');
const poly = (points, attrs, parent) => el('polygon', { points: pts(points), ...attrs }, parent);
const line = (a, b, attrs = {}, parent) => el('line', { x1: a[0], y1: -a[1], x2: b[0], y2: -b[1], ...attrs }, parent);
const text = (p, label, attrs = {}, parent) => el('text', { x: p[0], y: -p[1], class: 'map-label', ...attrs }, parent, label);
function dimension(a, b, label) {
  line(a, b, { stroke: '#718362', 'stroke-width': .1, 'stroke-dasharray': '.3 .3' });
  for (const p of [a, b]) el('circle', { cx: p[0], cy: -p[1], r: .17, fill: '#718362' });
  text([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + .7], label, { class: 'dimension', 'text-anchor': 'middle' });
}
function draw() {
  svg.querySelectorAll(':scope > :not(title):not(desc)').forEach(e => e.remove());
  svg.setAttribute('viewBox', view === 'lot' ? '-12 -65 174 84' : '-10 -53 92 62');
  const defs = el('defs');
  const pattern = el('pattern', { id: 'grid', width: 5, height: 5, patternUnits: 'userSpaceOnUse' }, defs);
  el('path', { d: 'M 5 0 L 0 0 0 5', fill: 'none', stroke: '#d7decb', 'stroke-width': .07 }, pattern);
  el('rect', { x: -8, y: -49, width: 8, height: 53, fill: '#ddded4' });
  el('rect', { x: 0, y: -45, width: 148, height: 45, fill: 'url(#grid)', stroke: '#718066', 'stroke-width': .22 });
  text([-4, 21], 'ALLEY / REAR', { transform: 'rotate(-90 -4 -21)', 'text-anchor': 'middle', 'letter-spacing': '.25' });
  text([35, 47], 'NORTH PROPERTY LINE', { 'text-anchor': 'middle', 'letter-spacing': '.18', 'font-size': '.9' });
  text([35, -3], 'SOUTH PROPERTY LINE', { 'text-anchor': 'middle', 'letter-spacing': '.18', 'font-size': '.9' });
  text([151, 22], 'W 29TH ST', { transform: 'rotate(-90 151 -22)', 'text-anchor': 'middle' });
  if (state.showGuide) {
    el('path', { d: `M ${state.guide} 0 V ${-45 + state.guide} H 148`, stroke: '#b09c6c', 'stroke-width': .13, 'stroke-dasharray': '.6 .6', fill: 'none' });
    text([43, 45 - state.guide - 1.4], `${feet(state.guide)} planning guide`, { fill: '#948154', 'font-size': '.85' });
  }
  poly(SITE.house, { fill: '#d3d0c3', stroke: '#9a9c8c', 'stroke-width': .18 });
  el('rect', { x: 66, y: -24, width: 9, height: 15, fill: '#c3b294', stroke: '#a2977f', 'stroke-width': .12 });
  text([99, 23], 'EXISTING HOUSE', { 'text-anchor': 'middle', 'font-size': '1.8' });
  text([70.5, 16], 'DECK', { 'text-anchor': 'middle', 'font-size': '.9' });
  poly(SITE.existing, { fill: '#bcbba6', stroke: '#8a8e78', 'stroke-width': .22 });
  line([8, 12], [26, 12], { stroke: '#9fa08b', 'stroke-width': .1 });
  text([17, 13.5], 'EXISTING SHED', { 'text-anchor': 'middle', 'font-size': '1.15' });
  text([17, 11], '18 × 12 ft · stays', { 'text-anchor': 'middle', 'font-size': '.95' });
  line(...SITE.fence, { stroke: '#aa7663', 'stroke-width': state.fenceRemoved ? .15 : .35, 'stroke-dasharray': state.fenceRemoved ? '.4 .7' : 'none', opacity: state.fenceRemoved ? .6 : 1 });
  if (!state.fenceRemoved) {
    const f = fenceLayout(state);
    line([f.x, f.gateSouth], [f.x, f.gateNorth], { stroke: '#edf0e5', 'stroke-width': .65 });
    line([f.x, f.gateSouth], [f.x, f.gateNorth], { stroke: '#6d4931', 'stroke-width': .5 });
    for (const n of [f.south, f.gateSouth, f.gateNorth, f.north]) el('rect', { x: f.x - .3, y: -n - .3, width: .6, height: .6, fill: '#6d4931' });
    // Dashed quarter-circle shows a possible gate swing, not a measured hinge side.
    el('path', { d: `M ${f.x} ${-f.gateNorth} A ${state.gateWidth} ${state.gateWidth} 0 0 1 ${f.x + state.gateWidth} ${-f.gateSouth}`, fill: 'none', stroke: '#9b6d5b', 'stroke-width': .1, 'stroke-dasharray': '.3 .3' });
    text([f.x + 1, f.gateNorth + .9], `${feet(state.gateWidth)} GATE · approx.`, { class: 'line-label', fill: '#6d4931' });
  }
  text([27.4, 20], state.fenceRemoved ? 'FENCE REMOVED · assumed alignment' : 'FENCE + GATE · assumed alignment', { class: 'line-label', fill: '#9b6d5b', transform: 'rotate(-90 27.4 -20)' });
  const p = shapes(state), a = analyze(state);
  if (state.showZones) {
    poly(p.front, { fill: '#3a9ba333', stroke: '#267a81', 'stroke-width': .13, 'stroke-dasharray': '.4 .3' });
    poly(p.side, { fill: '#d7a14833', stroke: '#ad762b', 'stroke-width': .13, 'stroke-dasharray': '.4 .3' });
  }
  if (state.showRoof) poly(p.roof, { fill: '#4b65440a', stroke: '#668459', 'stroke-width': .12, 'stroke-dasharray': '.4 .35' });
  const shed = el('g', { class: 'move-target', tabindex: '0', role: 'button', 'aria-label': 'Move new shed with arrow keys; Shift moves one foot. R rotates 15 degrees.', 'data-action': 'move' });
  poly(p.body, { fill: '#56765b', stroke: '#2e503a', 'stroke-width': .22 }, shed);
  poly(p.storage, { fill: '#86966c', stroke: '#d9e1c1', 'stroke-width': .1 }, shed);
  text([state.x, state.y + .6], 'ULRICH', { class: 'shed-name' }, shed);
  text([state.x, state.y - 1.1], `${state.width} × ${state.depth} ft`, { class: 'shed-name', style: 'font-size:.95px' }, shed);
  line(...p.frenchDoor, { stroke: '#64d1d5', 'stroke-width': .48, 'pointer-events': 'none' });
  line(...p.storageDoor, { stroke: '#ffc677', 'stroke-width': .48, 'pointer-events': 'none' });
  const front = world(state, -state.storage / 2, state.depth / 2 + state.approach + 1.3);
  const side = world(state, state.width / 2 + state.approach + 1.3, 0);
  text(front, 'FRENCH', { class: 'line-label', fill: '#267a81', 'text-anchor': 'middle' });
  text(side, 'STORAGE', { class: 'line-label', fill: '#9e6d24', 'text-anchor': 'middle' });
  // Rotation handle sits behind the building, away from both entrance labels.
  const handle = world(state, 0, -state.depth / 2 - 3);
  line(world(state, 0, -state.depth / 2), handle, { stroke: '#426851', 'stroke-width': .14 });
  el('circle', { cx: handle[0], cy: -handle[1], r: .8, fill: '#faf9f5', stroke: '#426851', 'stroke-width': .2, class: 'rotate-target', 'data-action': 'rotate', role: 'button', tabindex: 0, 'aria-label': 'Rotate shed. Arrow keys change rotation by 5 degrees.' });
  const west = p.body.reduce((v, q) => q[0] < v[0] ? q : v), north = p.body.reduce((v, q) => q[1] > v[1] ? q : v);
  dimension([0, west[1]], west, feet(a.rear));
  dimension(north, [north[0], 45], feet(a.north));
  if (a.bounds.minY >= 18 && a.bounds.maxX >= 8 && a.bounds.minX <= 26) {
    const x = Math.min(26, Math.max(8, state.x));
    if (state.angle % 90 === 0) dimension([x, 18], [x, a.bounds.minY], feet(a.bounds.minY - 18));
  }
  line([52, 2], [62, 2], { stroke: '#51624c', 'stroke-width': .22 });
  line([52, 1.6], [52, 2.4], { stroke: '#51624c', 'stroke-width': .15 });
  line([62, 1.6], [62, 2.4], { stroke: '#51624c', 'stroke-width': .15 });
  text([57, 3], '10 ft', { 'text-anchor': 'middle', 'font-size': '.9' });
  line([72, 39], [72, 44], { stroke: '#51624c', 'stroke-width': .2 });
  poly([[72, 44.8], [71.4, 43.4], [72.6, 43.4]], { fill: '#51624c' });
  text([72, 46], 'N', { 'text-anchor': 'middle', 'font-size': '1.5' });
}
const fields = ['width', 'depth', 'storage', 'overhang', 'approach', 'guide', 'angle', 'fenceHeight', 'gateOffset', 'gateWidth'];
const toggles = ['fenceRemoved', 'showZones', 'showRoof', 'showGuide'];
function render(updateFields = true) {
  state = sanitize(state);
  const a = analyze(state);
  if (updateFields) {
    fields.forEach(key => { if (document.activeElement !== $(key)) $(key).value = +state[key].toFixed(2); });
    for (const key of ['rear', 'north']) if (document.activeElement !== $(key)) $(key).value = +a[key].toFixed(2);
    toggles.forEach(key => { $(key).checked = state[key]; });
    $('fenceVisible').checked = !state.fenceRemoved;
    $('rotation').value = state.angle;
  }
  $('orientation').textContent = `French doors → ${direction(state.angle)} · storage → ${direction(state.angle + 90)}`;
  for (const key of ['rear', 'north', 'gap']) $(`metric-${key}`).textContent = feet(a[key]);
  $('roof-rear').textContent = `${feet(a.roofRear)} to assumed roof edge`;
  $('roof-north').textContent = `${feet(a.roofNorth)} to assumed roof edge`;
  $('assessment').className = a.issues.length ? 'warning' : '';
  $('assessment').replaceChildren();
  const summary = document.createElement('p');
  summary.textContent = a.issues.length ? 'Things to adjust in this layout' : 'Walls, roof envelope, and door approaches clear the modeled obstacles.';
  $('assessment').append(summary);
  if (a.issues.length) { const ul = document.createElement('ul'); a.issues.forEach(issue => { const li = document.createElement('li'); li.textContent = issue; ul.append(li); }); $('assessment').append(ul); }
  const note = document.createElement('small'); note.textContent = `${state.fenceRemoved ? 'Cross-yard fence shown removed.' : 'Cross-yard fence retained.'} Clearances use the current assumptions; they do not verify setbacks or delivery access.`; $('assessment').append(note);
  $('fenceVisible').parentElement.classList.toggle('fence-off', state.fenceRemoved);
  draw(); threeView?.update(state); persist();
}
$('fenceVisible').addEventListener('change', () => { state.fenceRemoved = !$('fenceVisible').checked; render(); });
function applyTheme() {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('theme-toggle').textContent = dark ? '☀ Light mode' : '☾ Dark mode';
  $('theme-toggle').setAttribute('aria-pressed', String(dark));
  threeView?.setTheme(dark); draw();
  try { localStorage.setItem('shed-theme', dark ? 'dark' : 'light'); } catch { /* Optional preference storage. */ }
}
$('theme-toggle').onclick = () => { dark = !dark; applyTheme(); };
fields.forEach(key => $(key).addEventListener('input', () => { if ($(key).value === '' || !Number.isFinite($(key).valueAsNumber)) return; state[key] = $(key).valueAsNumber; render(); }));
for (const key of ['rear', 'north']) $(key).addEventListener('input', () => { if ($(key).value !== '' && Number.isFinite($(key).valueAsNumber)) { setOffset(state, key, $(key).valueAsNumber); render(); } });
for (const key of [...fields, 'rear', 'north']) $(key).addEventListener('blur', () => { $(key).value = +(key === 'rear' || key === 'north' ? analyze(state)[key] : state[key]).toFixed(2); });
toggles.forEach(key => $(key).addEventListener('change', () => { state[key] = $(key).checked; render(); }));
function rotate(delta) { state.angle = (state.angle + delta + 360) % 360; render(); }
$('rotation').addEventListener('input', () => { state.angle = +$('rotation').value; render(); });
$('left').onclick = () => rotate(15); $('right').onclick = () => rotate(-15); $('quarter').onclick = () => rotate(90);
document.querySelectorAll('[data-preset]').forEach(button => button.onclick = () => { state = preset(state, button.dataset.preset); render(); });
function pointer(event) { const pt = svg.createSVGPoint(); pt.x = event.clientX; pt.y = event.clientY; const p = pt.matrixTransform(svg.getScreenCTM().inverse()); return [p.x, -p.y]; }
svg.addEventListener('pointerdown', event => {
  const target = event.target.closest('[data-action]'); if (!target) return;
  event.preventDefault(); const p = pointer(event);
  drag = { action: target.dataset.action, start: p, x: state.x, y: state.y };
  svg.setPointerCapture(event.pointerId); svg.classList.add('dragging');
});
svg.addEventListener('pointermove', event => {
  if (!drag) return; const p = pointer(event);
  if (drag.action === 'move') { const snap = event.altKey ? 100 : 4; state.x = Math.round((drag.x + p[0] - drag.start[0]) * snap) / snap; state.y = Math.round((drag.y + p[1] - drag.start[1]) * snap) / snap; }
  else state.angle = (Math.round(Math.atan2(p[1] - state.y, p[0] - state.x) * 180 / Math.PI - 180) + 360) % 360;
  render();
});
function endDrag() { drag = null; svg.classList.remove('dragging'); }
svg.addEventListener('pointerup', endDrag); svg.addEventListener('pointercancel', endDrag);
svg.addEventListener('keydown', event => {
  const action = event.target.dataset.action; if (!action || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'r', 'R'].includes(event.key)) return;
  event.preventDefault();
  if (action === 'rotate' || event.key.toLowerCase() === 'r') rotate(['ArrowRight', 'ArrowDown'].includes(event.key) ? -5 : 5);
  else { const step = event.shiftKey ? 1 : .25; if (event.key === 'ArrowUp') state.y += step; if (event.key === 'ArrowDown') state.y -= step; if (event.key === 'ArrowLeft') state.x -= step; if (event.key === 'ArrowRight') state.x += step; render(); }
  svg.querySelector(`[data-action=${action}]`).focus();
});
async function setView(next) {
  view = next;
  ['yard', 'lot', 'three'].forEach(key => $(key).setAttribute('aria-pressed', key === view));
  svg.toggleAttribute('hidden', view === 'three'); $('three-view').hidden = view !== 'three';
  $('canvas-help').textContent = view === 'three' ? 'Drag to orbit · scroll to zoom · use controls to move the shed' : 'Drag shed to move · round handle to rotate · arrow keys move selected shed';
  if (view === 'three') {
    try { if (!threeView) { const { createView } = await import('./three-view.mjs'); threeView = createView($('three-view')); } threeView.setTheme(dark); threeView.update(state); }
    catch { $('notice').textContent = '3D is unavailable in this browser; the placement plan is fully usable.'; setView('yard'); }
  } else draw();
}
['yard', 'lot', 'three'].forEach(key => $(key).onclick = () => setView(key));
function renderSaved() {
  $('saved').replaceChildren();
  if (!saved.length) { const p = document.createElement('p'); p.className = 'empty'; p.textContent = 'Keep a few layouts here to compare offsets and door directions.'; $('saved').append(p); }
  saved.forEach((layout, index) => {
    const a = analyze(layout), row = document.createElement('div'), description = document.createElement('div'), title = document.createElement('strong'), detail = document.createElement('small'), actions = document.createElement('div');
    row.className = 'saved-layout'; actions.className = 'saved-actions'; title.textContent = `Layout ${index + 1} · doors ${direction(layout.angle)}`;
    detail.textContent = `${layout.width} × ${layout.depth} ft · rear ${feet(a.rear)} · north ${feet(a.north)} · gap ${feet(a.gap)}${a.issues.length ? ' · review conflicts' : ''}`;
    description.append(title, detail);
    for (const [label, handler] of [['Load', () => { state = { ...layout }; render(); }], ['×', () => { saved.splice(index, 1); renderSaved(); persist(); }]]) { const button = document.createElement('button'); button.textContent = label; button.setAttribute('aria-label', `${label === '×' ? 'Delete' : 'Load'} layout ${index + 1}`); button.onclick = handler; actions.append(button); }
    row.append(description, actions); $('saved').append(row);
  });
  $('save').disabled = saved.length >= 8;
}
$('save').onclick = () => { if (saved.length >= 8) return; saved.push({ ...state }); renderSaved(); persist(); $('notice').textContent = `Layout ${saved.length} saved. Change the placement to compare another.`; };
$('share').onclick = async () => {
  const url = new URL(location.href); url.hash = `layout=${encodeURIComponent(JSON.stringify(state))}`;
  history.replaceState(null, '', url);
  try { await navigator.clipboard.writeText(url.href); $('notice').textContent = 'Layout link copied. A localhost link opens only on this computer.'; }
  catch { $('notice').textContent = 'Layout is in the address bar. Copy that URL to keep it; localhost links work only on this computer.'; }
};
$('reset').onclick = () => { state = { ...DEFAULT }; history.replaceState(null, '', location.pathname); render(); $('notice').textContent = 'Placement reset; your saved comparisons are still here.'; };
$('export').onclick = () => {
  const clone = svg.cloneNode(true); clone.setAttribute('xmlns', NS); clone.setAttribute('viewBox', '-12 -61 174 80'); clone.setAttribute('width', '1740'); clone.setAttribute('height', '800'); clone.removeAttribute('hidden');
  const css = document.createElementNS(NS, 'style'); css.textContent = '.map-label{font:1.1px Arial;fill:#51624c}.dimension{font:1.3px Arial;fill:#506d49}.shed-name{font:1.2px Arial;fill:white;text-anchor:middle}.line-label{font:.95px Arial}'; clone.prepend(css);
  const a = analyze(state);
  el('rect', { x: -12, y: -61, width: 174, height: 80, fill: '#edf0e5' }, clone); clone.insertBefore(clone.lastChild, clone.firstChild);
  text([0, 56], `ULRICH ${state.width} × ${state.depth} FT — INTERIM PLACEMENT STUDY`, { 'font-size': '2.2', style: 'font:2.2px Arial' }, clone);
  text([0, -8], `Rear ${feet(a.rear)} | North ${feet(a.north)} | Existing shed ${feet(a.gap)} | French doors ${direction(state.angle)} | Fence ${state.fenceRemoved ? 'removed' : 'retained'}`, {}, clone);
  text([0, -11], `Assumptions: roof overhang ${feet(state.overhang)}; approach ${feet(state.approach)}; storage bay ${feet(state.storage)}. Field verification required.`, {}, clone);
  text([0, -14], a.issues.length ? `Review: ${a.issues.join(' ')}` : 'No modeled conflicts. Planning study only; not a setback or delivery determination.', { 'font-size': '.8' }, clone);
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml' })); const link = document.createElement('a'); link.href = url; link.download = 'ulrich-shed-placement.svg'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  $('notice').textContent = 'Downloaded a whole-lot SVG with placement dimensions and assumptions.';
};
window.addEventListener('hashchange', () => { try { if (location.hash.startsWith('#layout=')) { state = sanitize(JSON.parse(decodeURIComponent(location.hash.slice(8)))); render(); } } catch { $('notice').textContent = 'That layout link could not be read.'; } });
async function buildGallery() {
  try {
    const { createView } = await import('./three-view.mjs');
    const stage = document.createElement('div'); stage.className = 'render-stage'; document.body.append(stage);
    const renderer = createView(stage, { interactive: false });
    const options = [
      ['rear', '01 / Near the alley', 'French doors face east. A strip of yard separates the doors from the retained fence.'],
      ['aligned', '02 / Fronts aligned', 'French doors face east, at the cross-yard fence. The fence is shown in place to expose the conflict; this option needs fence removal or relocation.'],
      ['south', '03 / Turned toward the old shed', 'French doors face south; storage faces east. Pulled to a 5-ft rear offset to leave approach space before the fence.'],
    ];
    for (const [name, title, description] of options) {
      const layout = preset({ ...DEFAULT, fenceRemoved: false, showGuide: false }, name);
      renderer.update(layout);
      const source = renderer.snapshot(), a = analyze(layout);
      const card = document.createElement('article'); card.className = 'placement-card';
      const img = document.createElement('img'); img.src = source; img.alt = `${title}: 3D shed placement showing the retained cross-yard fence and gate`; img.width = 1200; img.height = 800;
      const heading = document.createElement('h3'); heading.textContent = title;
      const dimensions = document.createElement('p'); dimensions.className = 'placement-dimensions'; dimensions.textContent = `Rear ${feet(a.rear)} · north ${feet(a.north)} · shed gap ${feet(a.gap)}`;
      const copy = document.createElement('p'); copy.textContent = description;
      const status = document.createElement('p'); status.className = a.issues.length ? 'placement-warning' : 'placement-clear'; status.textContent = a.issues.length ? 'Fence conflict — removal / relocation needed' : 'Fence retained · no modeled conflicts';
      const actions = document.createElement('div'); actions.className = 'placement-actions';
      const load = document.createElement('button'); load.textContent = 'Explore this placement'; load.onclick = async () => { state = { ...layout }; render(); await setView('three'); $('three-view').scrollIntoView({ block: 'center', behavior: 'smooth' }); };
      const download = document.createElement('a'); download.href = source; download.download = `ulrich-placement-${name}.png`; download.textContent = 'PNG ↓';
      actions.append(load, download); card.append(img, heading, dimensions, copy, status, actions); $('placement-cards').append(card);
    }
    renderer.dispose(); stage.remove();
  } catch { $('placement-cards').textContent = '3D previews need WebGL. Use the placement buttons above to compare in plan view.'; }
}
render(); renderSaved(); applyTheme(); setView('three'); buildGallery();
