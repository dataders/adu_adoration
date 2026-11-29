import * as THREE from '../model/vendor/three.module.js';
import { OrbitControls } from '../model/vendor/OrbitControls.js';
import { SITE, shapes, fenceLayout } from './geometry.mjs';

export function createView(container, { interactive = true } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor('#edf0e5'); container.append(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, .1, 500);
  camera.position.set(62, 42, 62);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enabled = interactive;
  controls.target.set(24, 0, 23); controls.maxPolarAngle = Math.PI / 2.05; controls.minDistance = 15; controls.maxDistance = 210;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x81916d, 2.6));
  const light = new THREE.DirectionalLight(0xfffaf0, 3); light.position.set(50, 100, 60); scene.add(light);
  const dynamic = new THREE.Group(); scene.add(dynamic);
  function box(parent, x, north, z, width, depth, height, color) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), new THREE.MeshStandardMaterial({ color, roughness: .85 }));
    mesh.position.set(x, z + height / 2, 45 - north); parent.add(mesh); return mesh;
  }
  function groundPolygon(points, color, opacity = 1) {
    const path = new THREE.Shape(); points.forEach(([x, y], i) => i ? path.lineTo(x, y) : path.moveTo(x, y)); path.closePath();
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(path), new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, side: THREE.DoubleSide }));
    mesh.rotation.x = -Math.PI / 2; mesh.position.set(0, .09, 45); dynamic.add(mesh);
  }
  const ground = box(scene, 74, 22.5, -.45, 148, 45, .4, '#b7c49d');
  const alley = box(scene, -5, 22.5, -.45, 10, 53, .4, '#c3c2b5');
  box(scene, 99, 22.5, 0, 48, 27, 10, '#cec9b9');
  box(scene, 70.5, 16.5, 0, 9, 15, 1.3, '#b4a184');
  box(scene, 17, 12, 0, 18, 12, 7, '#b6b4a1');
  box(scene, 17, 12, 7, 19, 13, .35, '#8e9180');
  const boundary = new THREE.BufferGeometry().setFromPoints([[0, 0], [148, 0], [148, 45], [0, 45], [0, 0]].map(([x, n]) => new THREE.Vector3(x, .08, 45 - n)));
  scene.add(new THREE.Line(boundary, new THREE.LineBasicMaterial({ color: '#657b51' })));
  const gridPoints = [];
  for (let x = 0; x <= 75; x += 5) gridPoints.push(new THREE.Vector3(x, .02, 0), new THREE.Vector3(x, .02, 45));
  for (let z = 0; z <= 45; z += 5) gridPoints.push(new THREE.Vector3(0, .02, z), new THREE.Vector3(75, .02, z));
  const grid = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(gridPoints), new THREE.LineBasicMaterial({ color: '#a4b78e' })); scene.add(grid);
  function update(s) {
    while (dynamic.children.length) { const child = dynamic.children[0]; child.traverse(o => { o.geometry?.dispose(); if (Array.isArray(o.material)) o.material.forEach(m => m.dispose()); else o.material?.dispose(); }); dynamic.remove(child); }
    const p = shapes(s);
    if (s.showZones) { groundPolygon(p.front, '#267a81', .6); groundPolygon(p.side, '#c9933e', .6); }
    if (s.showGuide) {
      const g = new THREE.BufferGeometry().setFromPoints([[s.guide, 0], [s.guide, 45 - s.guide], [148, 45 - s.guide]].map(([x, y]) => new THREE.Vector3(x, .12, 45 - y)));
      dynamic.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: '#b29258' })));
    }
    if (!s.fenceRemoved) {
      const f = fenceLayout(s), h = s.fenceHeight;
      const timber = '#a38166', frame = '#71563d', gate = '#bc9d77';
      function panel(start, end, isGate = false) {
        const span = end - start; if (span < .05) return;
        // Chest-height horizontal boards and distinct top/bottom framing.
        const rows = Math.max(3, Math.round(h / .55));
        for (let i = 0; i < rows; i++) box(dynamic, f.x, (start + end) / 2, .15 + i * (h - .25) / rows, .14, span - .08, (h - .25) / rows - .035, isGate ? gate : timber);
        for (const z of [.3, h - .25]) box(dynamic, f.x + .11, (start + end) / 2, z, .16, span, .16, frame);
        if (isGate) {
          for (const n of [start + .1, end - .1]) box(dynamic, f.x + .11, n, .25, .16, .17, h - .35, frame);
          const dz = h - .8, dn = span - .4;
          const brace = box(dynamic, f.x + .2, (start + end) / 2, h / 2 - Math.hypot(dz, dn) / 2, .14, .15, Math.hypot(dz, dn), frame);
          brace.rotation.x = Math.atan2(dn, dz);
          // Dark hinges on south post and latch at the north edge.
          for (const z of [.7, h - .7]) box(dynamic, f.x + .25, start + .35, z, .1, .55, .12, '#34382e');
          box(dynamic, f.x + .26, end - .25, h * .58, .14, .28, .2, '#34382e');
        }
      }
      for (const [start, end] of f.panels) {
        panel(start, end);
        const bays = Math.ceil((end - start) / 6);
        for (let i = 0; i <= bays; i++) {
          const north = bays ? start + (end - start) * i / bays : start;
          box(dynamic, f.x, north, 0, .32, .32, h + .15, frame);
        }
      }
      panel(f.gateSouth + .12, f.gateNorth - .12, true);
    }
    else {
      const g = new THREE.BufferGeometry().setFromPoints(SITE.fence.map(([x, y]) => new THREE.Vector3(x, .13, 45 - y)));
      const line = new THREE.Line(g, new THREE.LineDashedMaterial({ color: '#a38166', dashSize: .5, gapSize: .7 })); line.computeLineDistances(); dynamic.add(line);
    }
    // Group local x = outward through French doors; local -z = viewer-right.
    // Heights are illustrative (8-ft eave, 10-ft ridge), not seller measurements.
    const building = new THREE.Group(); building.position.set(s.x, 0, 45 - s.y); building.rotation.y = s.angle * Math.PI / 180; dynamic.add(building);
    function part(x, y, z, w, h, d, color) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: .8 })); mesh.position.set(x, y, z); building.add(mesh); return mesh;
    }
    part(0, 4, 0, s.depth, 8, s.width, '#a5b0a1');
    // Narrow vertical battens and corner trim reflect the supplied shed photos.
    for (let z = -s.width / 2 + .5; z < s.width / 2; z += 1) {
      if (Math.abs(z - s.storage / 2) > 2.8) part(s.depth / 2 + .025, 4, z, .06, 7.9, .045, '#8c998d');
    }
    for (const x of [-s.depth / 2, s.depth / 2]) for (const z of [-s.width / 2, s.width / 2]) part(x, 4, z, .14, 8.1, .18, '#eeeade');
    // White trim and blue glass make the French-door facade readable.
    const doorWidth = Math.min(5, s.width - s.storage - 1), storageWidth = Math.min(5, s.depth - 1);
    part(s.depth / 2 + .07, 3.5, s.storage / 2, .12, 7, doorWidth + .4, '#f8f4e9');
    part(s.depth / 2 + .15, 3.7, s.storage / 2, .1, 6, doorWidth - .2, '#387a81');
    part(s.depth / 2 + .23, 3.5, s.storage / 2, .09, 7, .16, '#f8f4e9');
    part(0, 3.3, -s.width / 2 - .08, storageWidth + .35, 6.6, .15, '#f8f4e9');
    part(0, 3.2, -s.width / 2 - .18, .06, 6.2, .06, '#a97c36');
    part(s.depth / 2 + .5, .2, s.storage / 2, 1, .4, doorWidth + 1, '#d7cfba');
    if (s.showRoof) {
      const e = s.overhang, d = s.depth / 2 + e, w = s.width / 2 + e;
      const vertices = [-d,8,-w, d,8,-w, 0,10,-w, -d,8,w, d,8,w, 0,10,w];
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3)); geo.setIndex([0,2,1,3,4,5,0,3,5,0,5,2,1,2,5,1,5,4,0,1,4,0,4,3]); geo.computeVertexNormals();
      building.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#77766b', roughness: 1, flatShading: true, side: THREE.DoubleSide })));
    }
    render();
  }
  function render() { const w = container.clientWidth, h = container.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); controls.update(); renderer.render(scene, camera); }
  function setTheme(dark) {
    renderer.setClearColor(dark ? '#17231f' : '#edf0e5');
    ground.material.color.set(dark ? '#40533c' : '#b7c49d');
    alley.material.color.set(dark ? '#484e46' : '#c3c2b5');
    grid.material.color.set(dark ? '#526349' : '#a4b78e');
    render();
  }
  function snapshot() { render(); return renderer.domElement.toDataURL('image/png'); }
  function dispose() { observer.disconnect(); controls.dispose(); scene.traverse(o => { o.geometry?.dispose(); if (Array.isArray(o.material)) o.material.forEach(m => m.dispose()); else o.material?.dispose(); }); renderer.dispose(); renderer.domElement.remove(); }
  controls.addEventListener('change', () => renderer.render(scene, camera)); const observer = new ResizeObserver(render); observer.observe(container); render();
  return { update, setTheme, snapshot, dispose };
}
