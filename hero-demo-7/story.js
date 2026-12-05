/* =========================================================
   Section 2: inside the sock, one scroll at a time.
   Scroll 1  Softness   the heel under a magnifier: terry loops stand up, a heel lands on them, they spring back
   Scroll 2  Weaving    the leg under the magnifier: the rib knits itself row by row, stretches open, snaps back
   The page snaps from one to the next; each plays once when it arrives (it is not tied to the scroll position).
   ========================================================= */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ribPatch, terryPatch } from './yarn.js';

const root = document.getElementById('story'), stage = document.getElementById('storyStage');
const lens = document.getElementById('lens'), cv = document.getElementById('lensGL');
const photo = document.getElementById('storySock'), svg = document.getElementById('storyLink');
const ring = svg.querySelector('circle'), link = svg.querySelector('path');
const chaps = [...root.querySelectorAll('.chap')], dots = [...root.querySelectorAll('.story__rail i')];
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = window.matchMedia('(pointer: coarse)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k;
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const back = x => { x = clamp(x); const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const spring = x => { x = clamp(x); return x === 0 ? 0 : x === 1 ? 1 : Math.pow(2, -9 * x) * Math.sin((x * 10 - 0.75) * (2 * Math.PI) / 3) + 1; };

// where on the sock photo each chapter looks (fractions of the image)
const SPOT = [[0.70, 0.672], [0.515, 0.43]];

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) { renderer = null; }

if (!renderer) { root.classList.add('no-gl'); chapsOn(0); }
else init();

function chapsOn(i) { chaps.forEach((c, j) => c.classList.toggle('is-on', j === i)); dots.forEach((d, j) => d.classList.toggle('is-on', j === i)); }
function threadColour() { const b = document.querySelector('.sw[aria-pressed="true"]'); const c = b && b.style.getPropertyValue('--c').trim(); return c && c !== '#17171a' ? c : '#0b6b47'; }

function init() {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = !coarse; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.035).texture; pm.dispose();
  scene.environmentIntensity = 0.42;
  const key = new THREE.DirectionalLight(0xffffff, 1.95); key.position.set(3.2, 5, 6); scene.add(key);
  const fill = new THREE.DirectionalLight(0xdfe4ff, 0.4); fill.position.set(-5, 1, 2); scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffffff, 1.2); rim.position.set(-2, 4, -6); scene.add(rim);
  key.castShadow = !coarse; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; key.shadow.radius = 3;
  Object.assign(key.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5, near: 1, far: 20 }); key.shadow.camera.updateProjectionMatrix();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50); camera.position.set(0, 0, 6);

  // scroll 1: terry
  const terry = terryPatch(coarse ? { wales: 11, courses: 14 } : { wales: 14, courses: 18 });
  const terryHolder = new THREE.Group(); terryHolder.add(terry); scene.add(terryHolder);
  const pad = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32),
    new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.35, clearcoat: 0.6, sheen: 1, sheenColor: '#c9d4ff', transparent: true, opacity: 0.5, depthWrite: false }));
  pad.scale.set(3.6, 2.6, 0.8); terry.add(pad);
  const terryRows = terry.userData.fabric.children;

  // scroll 2: rib
  const N = coarse ? 12 : 15;
  const rib = ribPatch({ wales: coarse ? 13 : 16, courses: N, accentRow: Math.floor(N / 2), accent: threadColour() });
  const ribHolder = new THREE.Group(); ribHolder.add(rib); scene.add(ribHolder);
  const ribRows = rib.userData.rows, accentMesh = ribRows[rib.userData.accentRow];
  // a bright bead runs along the one coloured yarn, so the eye can follow a single thread through the knit
  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 16), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  const beadLight = new THREE.PointLight(0xffffff, 0, 3.2, 1.6); bead.add(beadLight); rib.add(bead);
  const tmp = new THREE.Vector3();
  function ringCentre(mesh, u, out) {       // the centre line of a yarn, read back from its tube
    const { tubular, radial } = mesh.userData, pos = mesh.geometry.attributes.position, i = Math.round(clamp(u) * tubular), w = radial + 1;
    out.set(0, 0, 0); for (let j = 0; j < radial; j++) { tmp.fromBufferAttribute(pos, i * w + j); out.add(tmp); } return out.multiplyScalar(1 / radial);
  }
  function draw(mesh, f) { const n = mesh.geometry.index.count; mesh.geometry.setDrawRange(0, Math.floor(n * clamp(f) / 6) * 6); mesh.visible = f > 0.001; }
  function setThread() { const c = threadColour(); rib.userData.setColours('#f3f2ee', c); bead.material.color.set(c).lerp(new THREE.Color('#ffffff'), 0.35); beadLight.color.set(c); }
  setThread();
  document.querySelectorAll('.sw').forEach(b => b.addEventListener('click', () => setTimeout(setThread, 0)));

  /* ---------- which scroll we are on ---------- */
  let step = -1, prev = -1, t0 = 0, inView = false, raf = 0, hold = 0, holdT = 0, dragging = false, dragX = 0, pull = 0, pullT = 0;
  function measure() {
    const r = root.getBoundingClientRect(), vh = window.innerHeight;
    inView = r.top < vh * 0.98 && r.bottom > vh * 0.02;
    const want = r.top > vh * 0.55 ? -1 : (-r.top / vh < 0.5 ? 0 : 1);
    if (want !== step) { prev = step; step = want; t0 = performance.now(); chapsOn(step); root.dataset.step = step; }
    if (inView && !raf) raf = requestAnimationFrame(frame);
  }
  window.addEventListener('scroll', measure, { passive: true }); window.addEventListener('resize', () => { size(); measure(); });

  function size() {
    const w = lens.clientWidth, dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w < 2) return;
    renderer.setPixelRatio(dpr); renderer.setSize(w, w, false);
  }

  /* ---------- touch: press the loops, pull the rib ---------- */
  lens.addEventListener('pointerdown', e => { dragging = true; dragX = e.clientX; holdT = 1; lens.setPointerCapture(e.pointerId); });
  lens.addEventListener('pointermove', e => { if (dragging && step === 1) pullT = clamp(Math.abs(e.clientX - dragX) / (lens.clientWidth * 0.45)); });
  const up = () => { dragging = false; holdT = 0; pullT = 0; };
  lens.addEventListener('pointerup', up); lens.addEventListener('pointercancel', up);

  /* ---------- the ring on the sock and the thread to the magnifier ---------- */
  const spot = { x: 0, y: 0, on: 0 };
  function linkUp(dt, lensK) {
    const s = stage.getBoundingClientRect(), p = photo.getBoundingClientRect(), l = lens.getBoundingClientRect();
    const i = Math.max(0, step), tx = p.left - s.left + SPOT[i][0] * p.width, ty = p.top - s.top + SPOT[i][1] * p.height;
    const k = 1 - Math.exp(-dt * 7);
    if (!spot.on) { spot.x = tx; spot.y = ty; } spot.x += (tx - spot.x) * k; spot.y += (ty - spot.y) * k;
    spot.on += ((step >= 0 ? 1 : 0) - spot.on) * k;
    const rr = Math.max(14, p.width * 0.075);
    ring.setAttribute('cx', spot.x.toFixed(1)); ring.setAttribute('cy', spot.y.toFixed(1)); ring.setAttribute('r', (rr * (0.6 + 0.4 * spot.on)).toFixed(1));
    const cx = l.left - s.left + l.width / 2, cy = l.top - s.top + l.height / 2, dx = cx - spot.x, dy = cy - spot.y, L = Math.hypot(dx, dy) || 1;
    const ax = spot.x + dx / L * rr, ay = spot.y + dy / L * rr, bx = cx - dx / L * (l.width / 2), by = cy - dy / L * (l.width / 2);
    const sag = Math.min(60, L * 0.12);
    link.setAttribute('d', `M${ax.toFixed(1)} ${ay.toFixed(1)} Q${((ax + bx) / 2).toFixed(1)} ${((ay + by) / 2 + sag).toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}`);
    svg.style.opacity = (spot.on * clamp(lensK * 1.4)).toFixed(3);
    link.style.stroke = ring.style.stroke = threadColour();
  }

  let last = performance.now();
  function frame(now) {
    raf = 0; const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = now / 1000;
    let s = (now - t0) / 1000; if (reduce) s = 99;
    hold += (holdT - hold) * (1 - Math.exp(-dt * 9)); pull += (pullT - pull) * (1 - Math.exp(-dt * 9));

    // the magnifier arrives with the first scroll, blinks as it moves to the leg, leaves when we scroll back up
    const sw = prev >= 0 && step >= 0 && s < 0.5;                 // changing between the two
    const showT = (sw && s < 0.26) ? prev : step;                  // which fabric is under the glass
    let lensK = step < 0 ? 1 - ease(s / 0.35) : (prev < 0 ? back((s - 0.15) / 0.6) : 1 - 0.14 * Math.sin(Math.PI * clamp(s / 0.5)));
    if (reduce) lensK = step < 0 ? 0 : 1;
    lens.style.transform = `scale(${Math.max(0.001, lensK).toFixed(4)})`; lens.style.opacity = clamp(lensK * 1.6).toFixed(3);
    linkUp(dt, lensK);

    terryHolder.visible = showT === 0; ribHolder.visible = showT === 1;
    const a = showT === step ? (sw ? s - 0.26 : s) : 99;         // seconds this fabric has been playing

    if (terryHolder.visible) {
      // 1 the base knits in, 2 the pile stands up in a wave, 3 a heel lands twice, 4 it springs back
      const knit = ease((a - 0.35) / 1.2), rise = clamp((a - 1.15) / 1.1);
      terryRows.forEach((m, j) => draw(m, clamp(knit * 1.6 - (j / terryRows.length) * 0.6)));
      const pk = clamp((a - 2.7) / 2.9);
      let press = pk > 0 && pk < 1 ? (1 - Math.cos(pk * Math.PI * 4)) / 2 : 0;
      const engage = clamp(pk * 6) * (1 - clamp((pk - 0.9) / 0.1));
      press = Math.max(press, hold * 0.95);
      const eng = Math.max(engage, hold);
      terry.userData.pileMesh.visible = rise > 0.001;
      terry.userData.setPress(press, t, rise >= 1 ? 1 : back(rise) );
      pad.visible = eng > 0.002;
      pad.position.set(0.2, 0.3, 0.8 + 0.08 + 0.62 * (1 - 0.62 * press) + 0.55 * (1 - press) + 2.6 * (1 - eng));
      pad.material.opacity = 0.42 * eng;
      terryHolder.scale.setScalar(0.66);
      terryHolder.rotation.set(-0.95 + 0.04 * Math.sin(t * 0.3), lerp(-0.34, 0.2, ease(a / 6)) + Math.sin(t * 0.22) * 0.03, 0);
      terryHolder.position.set(0, -0.15, 0);
    }
    if (ribHolder.visible) {
      // 1 the rib knits itself, row after row; 2 it is pulled open; 3 it snaps back; 4 it turns to show its depth
      const knit = clamp((a - 0.2) / 2.5), n = ribRows.length;
      ribRows.forEach((m, j) => draw(m, clamp((knit * (n + 3.5) - j) / 3.5)));
      const o1 = ease((a - 3.0) / 1.0), rel = spring((a - 4.5) / 1.0);
      let open = o1 * (1 - 0.72 * rel) + (a > 5.5 ? 0.035 * Math.sin((a - 5.5) * 0.9) : 0);
      open = clamp(Math.max(open, pull));
      rib.userData.setOpen(open);
      const turn = ease((a - 5.4) / 1.8) * (1 - pull);
      ribHolder.scale.setScalar(0.5 - 0.1 * open);
      ribHolder.rotation.set(lerp(0.04, 0.36, turn), lerp(-0.1, -0.82, turn) + Math.sin(t * 0.4) * 0.025, 0);
      ribHolder.position.set(0, 0, 0);
      // the bead: it leads the coloured yarn while it is knitted, then keeps travelling along it
      const fA = clamp((knit * (n + 3.5) - rib.userData.accentRow) / 3.5);
      const u = fA < 1 ? fA : (0.5 + 0.5 * Math.sin((a - 2.7) * 0.55));
      bead.visible = fA > 0.01; if (bead.visible) { ringCentre(accentMesh, clamp(u, 0.01, 0.99), bead.position); bead.position.z += 0.12; }
      beadLight.intensity = bead.visible ? 2.2 : 0;
      bead.scale.setScalar(0.85 + 0.15 * Math.sin(t * 6));
    }
    renderer.render(scene, camera);
    if (inView) raf = requestAnimationFrame(frame);
  }
  if ('ResizeObserver' in window) new ResizeObserver(() => { size(); if (!raf) raf = requestAnimationFrame(frame); }).observe(lens);
  size(); measure();
}
