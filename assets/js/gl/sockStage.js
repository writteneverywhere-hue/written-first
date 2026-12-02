/* =========================================================
   The High Crew Sock — a pinned, scroll-driven 3D story.
     0  Overview      the sock, drag to spin
     1  Embroidery    the needle stitches the logo onto the sock,
                      then the camera dives into the satin threads
                      (press & hold anywhere to zoom further)
     2  Cushioning    the heel, magnified to the yarn: terry loops
                      that squash and spring back under a footstep
     3  Ribs          the leg, magnified: rib knit that stretches open
                      and turns to its side so you see the yarn path
     4  Colour        configurator: the logo side faces you; every colour
                      change glides the camera onto the Written + diamond,
                      the dye line stitches the new colour through, then
                      it pulls back to the whole sock (drag to spin)
   The sock is shaped as worn, on an invisible leg (like a ghost-mannequin product shot).
   Progress comes from ScrollTrigger (state.progress); the DOM layer
   reads state.chapter / state.step for captions.
   ========================================================= */
import * as THREE from 'three';
import { createSock, EMB_DIA, embDiamondPoint, S as SOCK_S, TIPTOE_TILT } from './sock.js';
import { ribPatch, terryPatch } from './yarn.js';
import { gemMaterial, gemGeometry } from './materials.js';
import { THREADS, SOCK_BASES, THEME } from '../data.js';
import { damp, lerp, clamp, smoothstep, isSmall, makeShadow, reduceMotion } from './engine.js';

// Scroll map of the pinned section, in vh of scrolling on desktop. Every stretch moves something:
// a breath on the sock, the fly-in to the logo, the needle stitching it, the dive into the satin,
// the heel's terry loops pressing, the ribs opening and turning, then the configurator.
// The total is the section's pinned length: .sock height in style.css = SOCK_PIN_VH + 100vh
// (phones use the same fractions over a shorter section).
const LEN = { look: 6, toEmb: 40, stitch: 60, macro: 50, toCush: 32, cush: 60, toRibs: 28, ribs: 75, toColour: 32, end: 12 };
export const SOCK_PIN_VH = Object.values(LEN).reduce((a, b) => a + b, 0);      // 395
/** phase → [start, end] as fractions of the pinned scroll */
export const P = (() => {
  const o = {}; let at = 0;
  for (const [k, v] of Object.entries(LEN)) { o[k] = [at / SOCK_PIN_VH, (at + v) / SOCK_PIN_VH]; at += v; }
  return o;
})();
const seg = (p, [a, b]) => clamp((p - a) / (b - a), 0, 1);
const TAU = Math.PI * 2;
const ease = x => x * x * (3 - 2 * x);
const LOGO_C = [470, 205], DIAMOND = EMB_DIA.c;      // logo viewBox points (the embroidered diamond's centre)
/** which caption (chapter 0–2, or -1) and which step of the rail (0–4) belong to a progress */
export function sockPhase(p) {
  const chapter = p < P.toEmb[1] - 0.03 ? -1 : p < P.toCush[0] + 0.02 ? 0 : p < P.toRibs[0] + 0.01 ? 1 : p < P.toColour[0] + 0.01 ? 2 : -1;
  const step = p < P.toEmb[0] + 0.02 ? 0 : p < P.toCush[0] + 0.02 ? 1 : p < P.toRibs[0] + 0.01 ? 2 : p < P.toColour[0] + 0.01 ? 3 : 4;
  return { chapter, step };
}

export async function createSockStage(engine, el, { calloutSvg } = {}) {
  const scene = new THREE.Scene();
  scene.environment = engine.envMap;
  scene.environmentIntensity = 0.6;
  const camera = new THREE.PerspectiveCamera(28, 1, 0.02, 100);
  const key = new THREE.DirectionalLight(0xffffff, 1.7); key.position.set(3, 5, 6); scene.add(key);
  const fill = new THREE.DirectionalLight(0xdfe4ff, 0.45); fill.position.set(-5, 1, 2); scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffffff, 1.1); rim.position.set(-2, 4, -6); scene.add(rim);

  const sock = await createSock('white', THEME.thread, isSmall() ? 0.75 : 1);
  const spin = new THREE.Group(), pose = new THREE.Group();
  spin.add(sock); pose.add(spin); scene.add(pose);
  const shadow = makeShadow(3.2, 0.28); shadow.position.y = -1.75; scene.add(shadow);
  sock.userData.setStitch(0);

  // macro yarn models
  const terry = terryPatch(); const rib = ribPatch();
  // the followable yarn starts in the sock's default thread (the site accent when that thread is plain black)
  rib.userData.setColours('#f3f2ee', THEME.thread === 'black' ? THEME.accent : THREADS[THEME.thread].hex);
  const terryHolder = new THREE.Group(), ribHolder = new THREE.Group();
  terryHolder.add(terry); ribHolder.add(rib); scene.add(terryHolder, ribHolder);
  terryHolder.visible = ribHolder.visible = false;
  // a soft heel pad that comes down on the terry
  const pad = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24),
    new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.35, clearcoat: 0.6, sheen: 1, sheenColor: '#c9d4ff', transparent: true, opacity: 0.5, depthWrite: false }));
  pad.scale.set(3.3, 2.3, 0.8); terry.add(pad);
  const yarnMeshes = (g) => { const out = []; g.traverse(c => { if (c.isMesh && !c.isInstancedMesh && c.geometry.type === 'TubeGeometry') out.push(c); }); return out; };

  // a burst of little diamonds in the new thread colour whenever the colour changes
  const BURST = 26;
  const burstMat = gemMaterial(engine.envCube, { tint: '#ffffff', glow: 1.1 });
  const burst = new THREE.InstancedMesh(gemGeometry(), burstMat, BURST);
  burst.frustumCulled = false; burst.instanceMatrix.setUsage(THREE.DynamicDrawUsage); burst.visible = false;
  scene.add(burst);
  const bP = new Float32Array(BURST * 3), bV = new Float32Array(BURST * 3), bS = new Float32Array(BURST), bR = new Float32Array(BURST * 2);
  const bDummy = new THREE.Object3D(); let burstT = 99, burstK = 1;
  const white = new THREE.Color('#ffffff');
  for (let i = 0; i < BURST; i++) { bDummy.scale.setScalar(0); bDummy.updateMatrix(); burst.setMatrixAt(i, bDummy.matrix); burst.setColorAt(i, white); }
  // k scales the burst to the camera distance, so it reads the same zoomed in on the logo or pulled back
  function fireBurst(threadKey, k = 1) {
    const origin = sock.userData.embPoint(...DIAMOND, new THREE.Vector3(), 0.01);
    const c = new THREE.Color(THREADS[threadKey].hex);
    burstK = k;
    for (let i = 0; i < BURST; i++) {
      bP[i * 3] = origin.x; bP[i * 3 + 1] = origin.y; bP[i * 3 + 2] = origin.z;
      const a = Math.random() * Math.PI * 2, up = 1.5 + Math.random() * 2.5, out = 1.2 + Math.random() * 2.2;
      bV[i * 3] = Math.cos(a) * out * k; bV[i * 3 + 1] = up * k; bV[i * 3 + 2] = (Math.sin(a) * out + 1.2) * k;
      bS[i] = (0.05 + Math.random() * 0.07) * k; bR[i * 2] = Math.random() * 6; bR[i * 2 + 1] = (Math.random() - 0.5) * 14;
      burst.setColorAt(i, c);
    }
    burst.instanceColor.needsUpdate = true; burstT = 0; burst.visible = true;
  }

  const state = {
    progress: 0, smooth: 0, chapter: -1, step: 0,
    dragVel: 0, dragOffset: 0, dragging: false,
    idleT: 9, focusHold: 0, focusW: 0, burstFor: null, camDist: 9, penInit: false,
    hold: false, zoom: 0, leading: false
  };

  /* ---------- input: drag to spin (overview / colour), press & hold to zoom (embroidery) ---------- */
  let lastX = 0, holdTimer = 0, downX = 0, downY = 0;
  const inEmb = () => state.smooth > P.toEmb[1] - 0.02 && state.smooth < P.toCush[0] + 0.01;
  el.addEventListener('pointerdown', e => {
    if (e.target.closest('button,a,input,label,select')) return;
    downX = e.clientX; downY = e.clientY;
    if (inEmb()) { clearTimeout(holdTimer); holdTimer = setTimeout(() => { state.hold = true; }, e.pointerType === 'mouse' ? 0 : 220); return; }
    state.dragging = true; state.idleT = 0; lastX = e.clientX; el.setPointerCapture?.(e.pointerId);
  });
  el.addEventListener('pointermove', e => {
    if (!state.hold && Math.hypot(e.clientX - downX, e.clientY - downY) > 12) clearTimeout(holdTimer);
    if (!state.dragging) return;
    const dx = e.clientX - lastX; lastX = e.clientX;
    state.dragVel = dx * 0.012; state.dragOffset += state.dragVel;
  });
  const release = () => { state.dragging = false; state.hold = false; clearTimeout(holdTimer); };
  el.addEventListener('pointerup', release); el.addEventListener('pointercancel', release); el.addEventListener('pointerleave', () => { if (!state.dragging) release(); });
  el.addEventListener('contextmenu', e => { if (state.hold) e.preventDefault(); });

  const diaS = geo => geo.logoToUS(...DIAMOND).s;
  function setColour(base, thread) {
    if (base === sock.userData.base && thread === sock.userData.thread) return;
    // in the configurator: turn the logo side to the camera and glide in on the Written + diamond,
    // then let the dye line stitch the new colour through once the camera has arrived
    const inCol = state.smooth > P.toColour[0] && !reduceMotion;
    const lead = inCol ? (state.focusW > 0.6 ? 0.12 : 0.55) : 0;
    if (inCol) { state.focusHold = 2.7; state.dragVel = 0; }
    sock.userData.setColorway(base, thread, !reduceMotion, lead);
    state.burstFor = thread;              // fires as the dye line crosses the diamond
    const yarnBase = base === 'black' ? '#2b2b30' : '#f3f2ee';
    rib.userData.setColours(yarnBase, THREADS[thread].hex);
    terry.userData.setColours(yarnBase, base === 'black' ? '#3a3a40' : '#f7f6f2');
  }

  /* ---------- framing helpers ---------- */
  const tmp = new THREE.Vector3(), focus = new THREE.Vector3(), camTarget = new THREE.Vector3();
  const logoC = new THREE.Vector3(), diaW = new THREE.Vector3(), heelW = new THREE.Vector3(), legW = new THREE.Vector3();
  const penPt = new THREE.Vector3(), penSmooth = new THREE.Vector3();
  const geo = sock.userData.geo;
  const diamondS = diaS(geo);
  // detail points on the sock (group-local, recomputed into world each frame)
  const heelLocal = geo.surfaceAt(0.56, SOCK_S.heel + 0.01, new THREE.Vector3()).sub(sock.userData.centre);
  const legLocal = geo.surfaceAt(0.68, SOCK_S.leg + 0.08, new THREE.Vector3()).sub(sock.userData.centre);
  // the camera looks straight down -z at `camTarget` from `dist`; a world point can be placed at an NDC offset
  function placeAt(world, ndcX, ndcY, dist, aspect) {
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist, halfW = halfH * aspect;
    return camTarget.set(world.x - ndcX * halfW, world.y - ndcY * halfH, world.z);
  }
  // knit-in: reveal each course of yarn along its length
  function knitIn(group, k) {
    yarnMeshes(group).forEach((m, j, arr) => {
      const f = clamp(k * 1.5 - (j / arr.length) * 0.5, 0, 1);
      const cnt = m.geometry.index.count;
      m.geometry.setDrawRange(0, Math.floor(cnt * f / 6) * 6);
      m.visible = f > 0;
    });
  }

  const line = calloutSvg?.querySelector('line'), ring = calloutSvg?.querySelector('circle');

  const view = {
    el, scene, camera,
    update(t, dt, rect) {
      state.smooth = damp(state.smooth, state.progress, 6, dt);
      const p = state.smooth, small = isSmall(), aspect = rect.width / rect.height;

      // ---------- phase weights ----------
      const kEmb = ease(seg(p, P.toEmb)), kCush = ease(seg(p, P.toCush)), kRibs = ease(seg(p, P.toRibs)), kCol = ease(seg(p, P.toColour));
      const macro = ease(seg(p, P.macro));
      const stitch = reduceMotion ? (p > P.stitch[0] ? 1 : 0) : seg(p, P.stitch);
      Object.assign(state, sockPhase(p));

      // ---------- sock pose: overview → embroidery → cushion → ribs → colour ----------
      const side = small ? 0 : 1;
      // (the sock is centred on itself). The logo side stays toward the camera in every chapter.
      const poses = [
        // (ry = π shows the logo side: the foot points left, as in the product mockup; tilt = on tiptoe)
        { x: 1.45 * side, y: small ? -1.02 : -0.2, ry: Math.PI + 0.16, rx: 0.05, s: small ? 0.76 : 1, tilt: 1 },
        { x: 0, y: 0, ry: Math.PI, rx: 0.04, s: 1, tilt: 0 },
        { x: -0.1 * side, y: small ? 0.5 : -0.2, ry: Math.PI + 0.45, rx: 0.2, s: small ? 0.0001 : 0.7, tilt: 1 },
        { x: -0.2 * side, y: small ? 0.5 : -0.18, ry: Math.PI - 0.1, rx: 0.08, s: small ? 0.0001 : 0.7, tilt: 1 },
        // colour: the logo side faces the camera (the diamond square on, the foot turned a little toward you)
        { x: small ? -0.05 : -0.2, y: small ? 0.68 : -0.2, ry: Math.PI + 0.16, rx: 0.05, s: small ? 0.66 : 1, tilt: 1 }
      ];
      const chain = [kEmb, kCush, kRibs, kCol];
      let ps = { ...poses[0] };
      chain.forEach((k, i) => { const b = poses[i + 1]; for (const key of Object.keys(ps)) ps[key] = lerp(ps[key], b[key], k); });
      // drag to spin in the overview and the configurator; it always comes back to the logo side
      const free = p < P.toEmb[0] || p > P.toColour[0];
      if (state.focusHold > 0) state.focusHold = kCol > 0.6 ? state.focusHold - dt : 0;
      state.focusW = damp(state.focusW, state.focusHold > 0 ? 1 : 0, state.focusHold > 0 ? 3.4 : 2.1, dt);
      const wF = ease(clamp(state.focusW, 0, 1)) * kCol;        // camera on the logo after a colour change
      if (!state.dragging) {
        state.dragOffset += state.dragVel; state.dragVel *= Math.pow(0.9, dt * 60);
        state.idleT += dt;
        const home = Math.round(state.dragOffset / TAU) * TAU;
        const rate = !free ? 3 : state.focusHold > 0 ? 6 : state.idleT > 2.2 ? 1.4 : 0;
        if (rate) state.dragOffset = damp(state.dragOffset, home, rate, dt);
      }
      // a slow sway in the configurator instead of a full spin, so the Written + diamond never turn away
      const sway = reduceMotion ? 0 : Math.sin(t * 0.5) * 0.2 * kCol * (1 - wF);
      pose.position.set(ps.x, ps.y, 0);
      pose.rotation.set(ps.rx, ps.ry, 0);
      pose.scale.setScalar(ps.s);
      sock.rotation.z = -TIPTOE_TILT * ps.tilt * (1 - 0.6 * wF);   // up on tiptoe: the leg leans over the toes (less in the logo close-up)
      spin.rotation.y = state.dragOffset + sway;
      pose.updateMatrixWorld(true);
      shadow.position.set(ps.x, -1.75 * ps.s + ps.y, 0); shadow.scale.setScalar(ps.s); shadow.visible = ps.s > 0.05;
      sock.visible = ps.s > 0.01;

      // ---------- embroidery: stitch + macro ----------
      sock.userData.setStitch(p < P.toEmb[0] ? 0 : stitch);
      sock.userData.embPoint(...LOGO_C, logoC);
      sock.userData.embPoint(...DIAMOND, diaW);
      state.zoom = damp(state.zoom, state.hold && inEmb() ? 1 : 0, 5, dt);

      // ---------- where the needle is stitching ----------
      const WT = window.WrittenThread;
      const pen = (WT && WT.penAt && stitch > 0 && stitch < 1) ? WT.penAt(stitch) : null;
      // the needle path traces the drawn logo's diamond; the embroidered one is bigger
      if (pen && stitch >= (WT.tScript || 0.893)) [pen.x, pen.y] = embDiamondPoint(pen.x, pen.y);
      const penW = pen ? sock.userData.embPoint(pen.x, pen.y, penPt, 0.004) : null;
      if (penW) { penSmooth.lerp(penW, state.penInit ? 1 - Math.exp(-5 * dt) : 1); state.penInit = true; }

      // ---------- camera ----------
      // per-phase framing: [focus point, ndc offset, distance]
      const f0 = { pt: tmp.set(0, 0, 0).clone(), nx: 0, ny: 0, d: small ? 9.5 : 10 };
      const embFocus = logoC.clone().lerp(diaW, macro * 0.85);
      // while stitching, the camera drifts after the needle and eases in, so every bit of scroll moves the frame
      const follow = state.penInit ? Math.sin(Math.PI * clamp(stitch, 0, 1)) * (1 - macro) : 0;
      if (follow > 0.001) embFocus.lerp(penSmooth, 0.28 * follow);
      const embD = lerp(small ? 2.5 : 1.75, small ? 2.15 : 1.45, ease(clamp(stitch, 0, 1)));
      const f1 = { pt: embFocus, nx: small ? 0 : lerp(0.3, 0.05, macro), ny: small ? lerp(-0.22, -0.05, macro) : 0, d: lerp(embD, small ? 0.5 : 0.3, macro) };
      const f2 = { pt: new THREE.Vector3(small ? 0 : 0.3, small ? -0.2 : 0, 0), nx: 0, ny: 0, d: small ? 10.5 : 8.2 };
      const f3 = { pt: new THREE.Vector3(small ? 0 : 0.3, small ? -0.2 : 0, 0), nx: 0, ny: 0, d: small ? 10.5 : 8.2 };
      const f4 = { pt: new THREE.Vector3(0, 0, 0), nx: 0, ny: 0, d: small ? 9.2 : 9.4 };
      const F = [f0, f1, f2, f3, f4];
      let fp = f0.pt.clone(), fnx = f0.nx, fny = f0.ny, fd = f0.d;
      chain.forEach((k, i) => { const b = F[i + 1]; fp.lerp(b.pt, k); fnx = lerp(fnx, b.nx, k); fny = lerp(fny, b.ny, k); fd = lerp(fd, b.d, k); });
      // colour change: glide in on the Written + diamond (clear of the buy panel), hold, pull back
      if (wF > 0.001) {
        fp.lerp(logoC.clone().lerp(diaW, 0.55), wF);
        fnx = lerp(fnx, small ? 0 : -0.14, wF); fny = lerp(fny, small ? 0.4 : 0.1, wF);
        fd = lerp(fd, small ? 2.0 : 1.55, wF);
      }
      state.camDist = fd;
      // press & hold: dive toward the pointer over the logo
      if (state.zoom > 0.001) {
        const ptr = engine.pointer;
        const ndcPX = ((ptr.x - rect.left) / rect.width) * 2 - 1, ndcPY = -((ptr.y - rect.top) / rect.height) * 2 + 1;
        const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * fd, halfW = halfH * aspect;
        const under = new THREE.Vector3(fp.x - fnx * halfW + ndcPX * halfW, fp.y - fny * halfH + ndcPY * halfH, fp.z);
        fp.lerp(under, 0.8 * state.zoom); fnx = lerp(fnx, 0, state.zoom); fny = lerp(fny, 0, state.zoom);
        fd *= 1 - 0.62 * state.zoom;
      }
      placeAt(fp, fnx, fny, fd, aspect);
      const drift = 1 - Math.max(macro, state.zoom, wF) * 0.85;
      camera.position.set(camTarget.x + engine.pointer.nx * 0.15 * drift, camTarget.y + 0.25 * (fd / 9.5) + engine.pointer.ny * 0.1 * drift, camTarget.z + fd);
      camera.lookAt(camTarget.x, camTarget.y, camTarget.z);
      // light sweeps across the satin during the macro (and the colour close-up) so the threads glint
      const glint = Math.max(macro, wF * 0.7);
      key.position.set(lerp(3, -2.5, glint) + Math.sin(t * 0.6) * 0.4 * glint, 5, 6);

      // ---------- the needle stitches the logo ----------
      const stitching = p > P.stitch[0] - 0.005 && p < P.stitch[1] + 0.005 && stitch > 0 && stitch < 1 && sock.visible;
      if (WT && stitching && WT.signDone && penW) {
        const w = tmp.copy(penW).project(camera);
        WT.lead(rect.left + (w.x * 0.5 + 0.5) * rect.width, rect.top + (-w.y * 0.5 + 0.5) * rect.height);
        // the thread wears what it stitches: the word's colour, then the diamond's
        WT.setInk?.(stitch < (WT.tScript || 0.893) ? SOCK_BASES[sock.userData.base].ink : null);
        state.leading = true;
      } else if (WT && state.leading) { WT.release(); state.leading = false; }

      // ---------- macro yarn models ----------
      const cushK = seg(p, P.cush), ribK = seg(p, P.ribs);
      const terryOn = kCush > 0.01 && kRibs < 0.99, ribOn = kRibs > 0.01 && kCol < 0.99;
      terryHolder.visible = terryOn; ribHolder.visible = ribOn;
      if (terryOn) {
        const appear = ease(clamp(seg(p, [P.toCush[0] + 0.02, P.cush[0] + 0.05]), 0, 1)) * (1 - ease(seg(p, P.toRibs)));
        knitIn(terry, appear);
        const pile = terry.children.find(c => c.isInstancedMesh); pile.visible = appear > 0.2;
        const pressK = clamp((cushK - 0.28) / 0.72, 0, 1);
        const press = pressK > 0 ? (1 - Math.cos(pressK * Math.PI * 4)) / 2 : 0;
        terry.userData.setPress(press, t);
        pad.visible = pressK > 0.001;
        const engage = clamp(pressK * 6, 0, 1);
        pad.position.set(0, 0, 0.8 + 0.08 + 0.62 * (1 - 0.62 * press) + 0.55 * (1 - press) + 2.6 * (1 - engage));
        pad.material.opacity = 0.42 * engage;
        terryHolder.position.set(small ? 0 : 2.0, small ? -0.75 : -0.15, 0);
        terryHolder.scale.setScalar((small ? 0.33 : 0.29) * (0.85 + 0.15 * appear));
        terryHolder.rotation.set(-1.12 + 0.06 * Math.sin(t * 0.3), lerp(-0.4, 0.3, cushK), 0);
      }
      if (ribOn) {
        const appear = ease(seg(p, [P.toRibs[0] + 0.02, P.ribs[0] + 0.05])) * (1 - kCol);
        knitIn(rib, appear);
        const open = ease(clamp((ribK - 0.22) / 0.33, 0, 1));
        const turn = ease(clamp((ribK - 0.58) / 0.38, 0, 1));
        rib.userData.setOpen(open);
        ribHolder.position.set(small ? 0 : 2.0, small ? -0.75 : 0, 0);
        ribHolder.scale.setScalar((small ? 0.36 : 0.26) * (0.85 + 0.15 * appear));
        ribHolder.rotation.set(lerp(0.05, 0.42, turn), lerp(-0.12, -1.05, turn) + Math.sin(t * 0.4) * 0.03, 0);
      }

      // ---------- callout: a ring on the sock, a line to the magnified yarn ----------
      if (calloutSvg) {
        const on = !small && ((terryOn && kRibs < 0.5 && kCush > 0.9) || (ribOn && kRibs > 0.9 && kCol < 0.1));
        calloutSvg.classList.toggle('is-on', on);
        if (on) {
          const from = (terryOn && kRibs < 0.5 ? heelLocal : legLocal).clone().applyMatrix4(sock.matrixWorld).project(camera);
          const holder = terryOn && kRibs < 0.5 ? terryHolder : ribHolder;
          const to = holder.position.clone().add(new THREE.Vector3(-1.3, 0.1, 0)).project(camera);
          const fx = (from.x * 0.5 + 0.5) * rect.width, fy = (-from.y * 0.5 + 0.5) * rect.height;
          const tx = (to.x * 0.5 + 0.5) * rect.width, ty = (-to.y * 0.5 + 0.5) * rect.height;
          ring.setAttribute('cx', fx.toFixed(1)); ring.setAttribute('cy', fy.toFixed(1));
          const dx = tx - fx, dy = ty - fy, L = Math.hypot(dx, dy) || 1;
          line.setAttribute('x1', (fx + dx / L * 26).toFixed(1)); line.setAttribute('y1', (fy + dy / L * 26).toFixed(1));
          line.setAttribute('x2', tx.toFixed(1)); line.setAttribute('y2', ty.toFixed(1));
        }
      }

      // ---------- colour burst: as the dye line crosses the diamond ----------
      if (state.burstFor && sock.userData.sweep >= diamondS + 0.015) {
        // sized for where the camera is headed (the close-up on the logo, or the whole sock)
        const toward = state.focusHold > 0 ? (small ? 2.0 : 1.55) * 1.25 : state.camDist;
        fireBurst(state.burstFor, clamp(toward / 9.4, 0.14, 1));
        state.burstFor = null;
      }
      if (burstT < 2.2) {
        burstT += dt;
        const life = Math.max(0, 1 - burstT / 2.2);
        for (let i = 0; i < BURST; i++) {
          bV[i * 3 + 1] -= 6.5 * burstK * dt;
          bP[i * 3] += bV[i * 3] * dt; bP[i * 3 + 1] += bV[i * 3 + 1] * dt; bP[i * 3 + 2] += bV[i * 3 + 2] * dt;
          bR[i * 2] += bR[i * 2 + 1] * dt;
          bDummy.position.set(bP[i * 3], bP[i * 3 + 1], bP[i * 3 + 2]);
          bDummy.rotation.set(bR[i * 2], bR[i * 2] * 0.7, 0);
          bDummy.scale.setScalar(bS[i] * Math.min(1, burstT * 6) * life);
          bDummy.updateMatrix(); burst.setMatrixAt(i, bDummy.matrix);
        }
        burst.instanceMatrix.needsUpdate = true; burstMat.uniforms.uTime.value = t;
        if (burstT >= 2.2) burst.visible = false;
      }
    },
    onVisibility(on) { if (!on && state.leading) { window.WrittenThread?.release(); state.leading = false; } }
  };
  engine.add(view);
  return { view, state, setColour, sock };
}
