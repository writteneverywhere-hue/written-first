/* =========================================================
   Section 2: inside the sock, one scroll at a time.
   Scroll 1  Softness   the heel under a magnifier: terry loops stand up, a heel lands on them, they spring back
   Scroll 2  Weaving    the leg under the magnifier: the rib knits itself row by row, stretches open, snaps back
   The page snaps from one to the next; each plays once when it arrives (it is not tied to the scroll position).
   ========================================================= */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { STROKES, DIAMOND, T_SCRIPT } from './pen.js';
import { ribPatch, terryPatch, yarnMaterial } from './yarn.js';

const root = document.getElementById('story'), stage = document.getElementById('storyStage');
const lens = document.getElementById('lens'), cv = document.getElementById('lensGL');
const mag = document.getElementById('mag');   // the small magnifier's glass: an enlarged view of the logo on the sock
const loupe = document.getElementById('loupe'), loupeHi = document.getElementById('loupeHi');   // the round magnifier the rib step is shown in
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
const SPOT = [[0.70, 0.672], [0.515, 0.43]], LOGO = [0.48, 0.232];   // heel, leg, and the Written logo on the photo
const T_MOVE = 5.9, T_WRITE = 7.5, D_SCRIPT = 4.8, D_DIA = 1.1;      // step 2: when the magnifier travels to the logo, and how long the writing takes
let logoK = 0;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) { renderer = null; }

if (!renderer) {
  root.classList.add('no-gl');
  const follow = () => { const r = root.getBoundingClientRect(), vh = window.innerHeight; chapsOn(-r.top / vh < 0.5 ? 0 : 1); };
  window.addEventListener('scroll', follow, { passive: true }); window.addEventListener('resize', follow); follow();
}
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
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80); camera.position.set(0, 0, 6);
  // the swatches sit on a dark card in the thread colour, so the white yarn reads sharply against it
  const cardMat = new THREE.MeshStandardMaterial({ color: '#06140f', roughness: 0.78, metalness: 0 });
  function cardGeo(w, h, r = 0.45) {
    const sh = new THREE.Shape(), x = -w / 2, y = -h / 2;
    sh.moveTo(x + r, y); sh.lineTo(x + w - r, y); sh.quadraticCurveTo(x + w, y, x + w, y + r); sh.lineTo(x + w, y + h - r); sh.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    sh.lineTo(x + r, y + h); sh.quadraticCurveTo(x, y + h, x, y + h - r); sh.lineTo(x, y + r); sh.quadraticCurveTo(x, y, x + r, y);
    return new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3, curveSegments: 10 });
  }

  // scroll 1: terry
  const terry = terryPatch({ wales: 9, courses: 8 });
  const terryHolder = new THREE.Group(); terryHolder.add(terry); scene.add(terryHolder);
  // a glass heel: it drops onto the pile, sinks in, bounces and settles
  const PAD = { a: 2.7, b: 2.0, c: 0.9, x: 0.2, y: 0.1, z: 30, v: 0, on: false, lift: 0, done: false };
  // clear glass: almost invisible body, sharp highlights, and a bright rim where you look through its edge
  const glass = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.0, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.0, transparent: true, opacity: 0.17, depthWrite: false, envMapIntensity: 3.4, specularIntensity: 1, side: THREE.FrontSide });
  const glassIn = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tint: { value: new THREE.Color('#ffffff') } },
    vertexShader: 'varying vec3 n; varying vec3 v; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform vec3 tint; varying vec3 n; varying vec3 v; void main(){ float f = 1. - abs(dot(normalize(n), normalize(v))); float rim = pow(f, 2.6); float line = smoothstep(.62, .9, f) * (1. - smoothstep(.93, 1., f)); gl_FragColor = vec4(mix(tint, vec3(1.), .82), min(1., rim * .85 + line * .6)); }' });
  const pad = new THREE.Group(), padGeo = new THREE.SphereGeometry(1, 96, 48);
  const padIn = new THREE.Mesh(padGeo, glassIn), padOut = new THREE.Mesh(padGeo, glass); padIn.renderOrder = 2; padOut.renderOrder = 3;
  const padSh = new THREE.Mesh(padGeo, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); padSh.castShadow = !coarse;   // only its shadow
  pad.add(padIn, padOut, padSh); pad.scale.set(PAD.a, PAD.b, PAD.c); terry.add(pad);
  const terryRows = terry.userData.fabric.children;

  // scroll 2: rib
  const N = coarse ? 12 : 15, RW = coarse ? 13 : 16;
  const rib = ribPatch({ wales: RW, courses: N, accentRow: coarse ? N - 3 : N - 5, accent: threadColour() });   // the coloured row sits high, leaving the knit below it free for the signature
  const ribHolder = new THREE.Group(); ribHolder.add(rib); scene.add(ribHolder);

  const ribRows = rib.userData.rows, accentMesh = ribRows[rib.userData.accentRow];
  // a bright bead runs along the one coloured yarn, so the eye can follow a single thread through the knit
  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 16), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  const beadLight = new THREE.PointLight(0xffffff, 0, 3.2, 1.6); bead.add(beadLight); rib.add(bead);
  const tmp = new THREE.Vector3();
  // Written, drawn by the light itself: each pen stroke is a thin bright line with a soft glow around it, revealed in writing order
  const script = new THREE.Group(); rib.add(script);
  const LW = 5.0, PK = LW / 930, ZF = 0.32, RAD = 8, toV = p => new THREE.Vector3((p[0] - 483) * PK, -(p[1] - 204) * PK, ZF);
  const laser = [
    { r: 0.03, mat: new THREE.MeshBasicMaterial({ color: '#ffffff' }) },                                                               // hot core
    { r: 0.058, mat: new THREE.MeshBasicMaterial({ color: '#0b6b47', transparent: true, opacity: 0.4, depthWrite: false }) },         // glow
    { r: 0.105, mat: new THREE.MeshBasicMaterial({ color: '#0b6b47', transparent: true, opacity: 0.14, depthWrite: false }) }           // haze
  ];
  // the script is burnt in black, like the real logo; only the diamond takes the thread colour
  const inkL = [
    { r: 0.034, mat: new THREE.MeshBasicMaterial({ color: '#141416' }) },
    { r: 0.06, mat: new THREE.MeshBasicMaterial({ color: '#141416', transparent: true, opacity: 0.2, depthWrite: false }) },
    { r: 0.1, mat: new THREE.MeshBasicMaterial({ color: '#141416', transparent: true, opacity: 0.06, depthWrite: false }) }
  ];
  const capGeo = new THREE.SphereGeometry(0.03, 10, 8);
  const strokes = STROKES.concat([DIAMOND]).map((pp, k) => { const isDia = k === STROKES.length, pts = pp.map(toV), st = { t0: pp[0][2], t1: pp[pp.length - 1][2], seg: Math.max(12, pts.length * (isDia ? 10 : 7)), isDia, meshes: [] };
    st.curve = isDia ? new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0) : new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    (isDia ? laser : inkL).forEach((L, li) => { const m = new THREE.Mesh(new THREE.TubeGeometry(st.curve, st.seg, L.r, RAD), L.mat); m.renderOrder = 4 - li; m.geometry.setDrawRange(0, 0); script.add(m); st.meshes.push(m); });
    st.capA = new THREE.Mesh(capGeo, (isDia ? laser : inkL)[0].mat); st.capA.position.copy(pts[0]); st.capA.visible = false; script.add(st.capA); return st; });
  { let prev = 0; strokes.forEach(st => { if (!(st.t1 > st.t0)) st.t0 = Math.max(prev, st.t1 - 0.004); prev = st.t1; }); }   // a stroke with no time of its own gets a short slot
  const tip = new THREE.Vector3(), rowPos = new THREE.Vector3(), lastTip = new THREE.Vector3();
  function write(tau) {                     // tau 0..1 over script + diamond; returns true while the light is drawing
    let live = null;
    strokes.forEach(st => { const f = clamp((tau - st.t0) / Math.max(1e-4, st.t1 - st.t0)), n = Math.floor(f * st.seg) * RAD * 6; st.meshes.forEach(m => m.geometry.setDrawRange(0, n)); st.capA.visible = f > 0.001; if (tau >= st.t0) { live = st; live.f = f; } });
    if (tau <= 0 || tau >= 1 || !live) return false;
    live.curve.getPointAt(clamp(live.f), tip);
    return true;
  }

  function ringCentre(mesh, u, out) {       // the centre line of a yarn, read back from its tube
    const { tubular, radial } = mesh.userData, pos = mesh.geometry.attributes.position, i = Math.round(clamp(u) * tubular), w = radial + 1;
    out.set(0, 0, 0); for (let j = 0; j < radial; j++) { tmp.fromBufferAttribute(pos, i * w + j); out.add(tmp); } return out.multiplyScalar(1 / radial);
  }
  function draw(mesh, f) { const n = mesh.geometry.index.count; mesh.geometry.setDrawRange(0, Math.floor(n * clamp(f) / 6) * 6); mesh.visible = f > 0.001; }
  function setThread() { const c = threadColour(); rib.userData.setColours('#f3f2ee', c); { const h = {}; new THREE.Color(c).getHSL(h); laser[0].mat.color.setHSL(h.h, 1, 0.4); laser[1].mat.color.setHSL(h.h, 1, 0.55); laser[2].mat.color.setHSL(h.h, 1, 0.6); } { const hb = {}; bead.material.color.set(c).getHSL(hb); bead.material.color.setHSL(hb.h, 1, 0.5); bead.material.depthTest = false; bead.renderOrder = 7; }   /* the point of light at the tip: vivid, never grey */ beadLight.color.set(c); glassIn.uniforms.tint.value.set(c); }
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

  // the canvas covers the whole stage; the fabric sits where the (invisible) slot is, and is free to spill out of it
  let unit = 1, fit = 2;
  function setFov(v) { if (Math.abs(camera.fov - v) > 0.01) { camera.fov = v; camera.updateProjectionMatrix(); } }
  function size() {
    const W = stage.clientWidth, H = stage.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (W < 2 || H < 2) return;
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    const sr = stage.getBoundingClientRect(), l = lens.getBoundingClientRect();
    const cx = l.left - sr.left + l.width / 2, cy = l.top - sr.top + l.height / 2;
    camera.aspect = W / H; camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H); camera.updateProjectionMatrix();
    unit = l.width / H;
    fit = 2 * Math.min(W - cx - 12, l.width * 0.62) / H * 3.215;   // widest a swatch may be, in world units, and still sit whole on the stage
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
    const i = Math.max(0, step), lk2 = i === 1 ? logoK : 0, tx = p.left - s.left + lerp(SPOT[i][0], LOGO[0], lk2) * p.width, ty = p.top - s.top + lerp(SPOT[i][1], LOGO[1], lk2) * p.height;
    const k = 1 - Math.exp(-dt * 7);
    if (!spot.on) { spot.x = tx; spot.y = ty; } spot.x += (tx - spot.x) * k; spot.y += (ty - spot.y) * k;
    spot.on += ((step >= 0 ? 1 : 0) - spot.on) * k;
    const rr = Math.max(14, p.width * lerp(0.075, 0.125, lk2));
    if (mag) { const Z = 1.2, d = 2 * rr - 2; mag.style.width = mag.style.height = d + 'px'; mag.style.transform = `translate(${(spot.x - d / 2).toFixed(1)}px,${(spot.y - d / 2).toFixed(1)}px)`; mag.style.backgroundSize = `${(p.width * Z).toFixed(1)}px ${(p.height * Z).toFixed(1)}px`;
      mag.style.backgroundPosition = `${(d / 2 - (spot.x - (p.left - s.left)) * Z).toFixed(1)}px ${(d / 2 - (spot.y - (p.top - s.top)) * Z).toFixed(1)}px`; mag.style.opacity = (clamp((lk2 - 0.965) * 30) * spot.on).toFixed(3); /* the glass only appears once the ring has reached the logo */ }
    ring.setAttribute('cx', spot.x.toFixed(1)); ring.setAttribute('cy', spot.y.toFixed(1)); ring.setAttribute('r', Math.max(0, rr * (0.6 + 0.4 * spot.on)).toFixed(1));
    const inL = step === 1, cx = l.left - s.left + (inL ? loupe.offsetLeft : l.width / 2), cy = l.top - s.top + (inL ? loupe.offsetTop : l.height / 2), dx = cx - spot.x, dy = cy - spot.y, L = Math.hypot(dx, dy) || 1;
    const ax = spot.x + dx / L * rr, ay = spot.y + dy / L * rr, er = inL ? loupe.offsetWidth / 2 + 14 : l.width * 0.4, bx = cx - dx / L * er, by = cy - dy / L * er;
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

    const sw = prev >= 0 && step >= 0 && s < 0.5;                 // changing between the two
    const showT = (sw && s < 0.26) ? prev : step;                  // which fabric is on stage
    let lensK = step < 0 ? 1 - ease(s / 0.35) : (prev < 0 ? ease((s - 0.1) / 0.5) : 1 - Math.sin(Math.PI * clamp(s / 0.5)));
    if (reduce) lensK = step < 0 ? 0 : 1;
    cv.style.opacity = clamp(lensK).toFixed(3);
    // step 2 lives inside the magnifier: the canvas is cut to its circle and the dark glass sits behind it
    const inLoupe = showT === 1, lk = inLoupe ? Math.max(0.001, clamp(lensK)) : 0.001;
    loupe.style.transform = loupeHi.style.transform = `translate(-50%,-50%) scale(${lk.toFixed(4)})`;
    loupe.style.opacity = loupeHi.style.opacity = inLoupe ? clamp(lensK * 1.6).toFixed(3) : '0';
    if (inLoupe) {
      const sr = stage.getBoundingClientRect(), l = lens.getBoundingClientRect();
      cv.style.clipPath = `circle(${Math.max(0, loupe.offsetWidth / 2 * lk - 0.5).toFixed(1)}px at ${(l.left - sr.left + loupe.offsetLeft).toFixed(1)}px ${(l.top - sr.top + loupe.offsetTop).toFixed(1)}px)`;
    } else cv.style.clipPath = 'none';
    lens.style.setProperty('--blob', (showT === 0 && step === 0 ? clamp(lensK) : 0).toFixed(3));
    linkUp(dt, lensK);

    terryHolder.visible = showT === 0; ribHolder.visible = showT === 1;
    const a = showT === step ? (sw ? s - 0.26 : s) : 99;         // seconds this fabric has been playing

    if (terryHolder.visible) {
      // 1 the base knits in, 2 the pile stands up in a wave, 3 a heel lands twice, 4 it springs back
      const knit = ease((a - 0.35) / 1.2), rise = clamp((a - 1.15) / 1.1);
      terryRows.forEach((m, j) => draw(m, clamp(knit * 1.6 - (j / terryRows.length) * 0.6)));
      terry.userData.pileMesh.visible = rise > 0.001;
      // the glass: gravity, the pile pushing back, a little friction, so it lands, sinks, bounces and comes to rest
      if (a < 2.4) { PAD.done = false; if (hold < 0.3) { PAD.on = false; PAD.z = 30; } }
      if (a >= 2.4 && a < 90 && !PAD.done) { PAD.done = true; PAD.on = true; PAD.z = 6.2; PAD.v = 0; PAD.age = 0; PAD.lift = 4.2; }
      if (hold > 0.3 && !PAD.on) { PAD.on = true; PAD.z = 6.2; PAD.v = 0; PAD.age = 0; }
      if (hold > 0.3) PAD.lift = (PAD.age || 0) + 0.7;
      if (PAD.on) {
        PAD.age = (PAD.age || 0) + dt; const up = PAD.age > PAD.lift, n = 4, h = dt / n;
        for (let i = 0; i < n; i++) {
          const pen = 0.7 - (PAD.z - PAD.c); let acc = up ? 26 : -30 - 46 * hold;
          if (pen > 0) acc += 42 * pen * (1 + 3 * pen) - (PAD.v < 0 ? 16 : 2) * PAD.v;
          PAD.v += acc * h; PAD.z += PAD.v * h;
          if (PAD.z - PAD.c < 0.2) { PAD.z = PAD.c + 0.2; PAD.v = Math.max(0, PAD.v); }
        }
        if (PAD.z > 26) PAD.on = false;
      }
      pad.visible = PAD.on; pad.position.set(PAD.x, PAD.y, PAD.z);
      pad.rotation.set(0.05 * Math.sin(t * 1.3), 0.04 * Math.cos(t * 1.1), 0);
      terry.userData.setPad(PAD.on ? PAD : null, t, rise >= 1 ? 1 : back(rise), reduce ? 0 : dt);
      terryHolder.scale.setScalar(fit / 9.8);
      terryHolder.rotation.set(-0.9 + 0.03 * Math.sin(t * 0.3), lerp(-0.38, 0.16, ease(a / 7)) + Math.sin(t * 0.22) * 0.03, 0);
      terryHolder.position.set(0, -0.06 * unit, 0);
    }
    if (!ribHolder.visible) setFov(30);
    if (step !== 1) { logoK = 0; root.classList.remove('is-writing'); }
    if (ribHolder.visible) {
      // 1 the rib knits itself in white; 2 it is pulled open; 3 it snaps back; 4 the magnifier travels to the logo; 5 the light writes Written on the knit
      const knit = clamp((a - 0.2) / 2.5), n = ribRows.length;
      ribRows.forEach((m, j) => draw(m, clamp((knit * (n + 3.5) - j) / 3.5)));
      const o1 = ease((a - 3.0) / 1.0), rel = spring((a - 4.5) / 1.0);
      let open = o1 * (1 - 0.72 * rel);
      open = clamp(Math.max(open, pull)) * (1 - ease((a - 5.4) / 0.45));      // flat and still before anything is written on it
      logoK = ease((a - T_MOVE) / 0.9);
      root.classList.toggle('is-writing', a > 5.3);
      rib.userData.setOpen(open);
      const turn = 0;
      // inside the magnifier the camera opens up so that the circle covers exactly what the whole view used to: same framing, same perspective
      const f = loupe.offsetWidth / stage.clientHeight, wpp = 3.215 / loupe.offsetWidth;
      setFov(2 * Math.atan(Math.tan(Math.PI / 12) / f) * 180 / Math.PI);
      ribHolder.scale.setScalar(0.5 - 0.1 * open);
      ribHolder.rotation.set(lerp(0.04, 0.36, turn), lerp(-0.1, -0.82, turn) + Math.sin(t * 0.4) * 0.025, 0);
      ribHolder.position.set((loupe.offsetLeft - lens.clientWidth / 2) * wpp, -(loupe.offsetTop - lens.clientHeight / 2) * wpp, 0);
      // the light is the pen: it writes the script, then stitches the diamond
      const w = a - T_WRITE, tau = w <= 0 ? 0 : w < D_SCRIPT ? Math.pow(w / D_SCRIPT, 1.18) * T_SCRIPT : T_SCRIPT + clamp((w - D_SCRIPT) / D_DIA) * (1 - T_SCRIPT);
      // the light: it leads the coloured yarn as it is knitted and runs along it; then it drops down, signs Written, and goes back to the yarn
      const drawing = write(tau), END = D_SCRIPT + D_DIA, fA = clamp((knit * (n + 3.5) - rib.userData.accentRow) / 3.5);
      ringCentre(accentMesh, clamp(fA < 1 ? fA : 0.5 + 0.5 * Math.sin((a - 2.7) * 0.55), 0.01, 0.99), rowPos); rowPos.z += 0.12;
      if (reduce) bead.visible = false;
      else if (w < -0.6) { bead.visible = fA > 0.01; bead.position.copy(rowPos); }
      else if (w < 0) { bead.visible = true; strokes[0].curve.getPointAt(0, tip); tip.z += 0.1; bead.position.lerpVectors(rowPos, tip, ease((w + 0.6) / 0.6)); lastTip.copy(tip); }
      else if (drawing) { bead.visible = true; bead.position.copy(tip); bead.position.z += 0.1; lastTip.copy(bead.position); }
      else { bead.visible = true; bead.position.lerpVectors(lastTip, rowPos, ease((w - END) / 0.7)); }
      laser[1].mat.opacity = 0.4 + 0.06 * Math.sin(t * 9); laser[2].mat.opacity = 0.14 + 0.03 * Math.sin(t * 7 + 1);   // the line hums a little, like a beam
      beadLight.intensity = bead.visible ? 2.2 : 0;
      bead.scale.setScalar(0.85 + 0.15 * Math.sin(t * 6));
    }
    renderer.render(scene, camera);
    if (inView) raf = requestAnimationFrame(frame);
  }
  if ('ResizeObserver' in window) new ResizeObserver(() => { size(); if (!raf) raf = requestAnimationFrame(frame); }).observe(stage);
  size(); measure();
}
