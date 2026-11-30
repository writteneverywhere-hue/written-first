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
     4  Colour        configurator (colourways, drag to spin)
   Progress comes from ScrollTrigger (state.progress); the DOM layer
   reads state.chapter / state.step for captions.
   ========================================================= */
import * as THREE from 'three';
import { createSock } from './sock.js';
import { ribPatch, terryPatch } from './yarn.js';
import { gemMaterial, gemGeometry } from './materials.js';
import { THREADS, SOCK_BASES } from '../data.js';
import { damp, lerp, clamp, smoothstep, isSmall, makeShadow, reduceMotion } from './engine.js';

// timeline (fractions of the pinned section)
const P = {
  toEmb: [0.06, 0.13], stitch: [0.14, 0.31], macro: [0.31, 0.41],
  toCush: [0.41, 0.47], cush: [0.47, 0.63],
  toRibs: [0.63, 0.68], ribs: [0.68, 0.86],
  toColour: [0.86, 0.92]
};
const seg = (p, [a, b]) => clamp((p - a) / (b - a), 0, 1);
const ease = x => x * x * (3 - 2 * x);
const LOGO_C = [470, 205], DIAMOND = [922, 210];      // logo viewBox points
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

  const sock = await createSock('white', 'royal-blue', isSmall() ? 0.75 : 1);
  const spin = new THREE.Group(), pose = new THREE.Group();
  spin.add(sock); pose.add(spin); scene.add(pose);
  const shadow = makeShadow(3.2, 0.28); shadow.position.y = -1.75; scene.add(shadow);
  sock.userData.setStitch(0);

  // macro yarn models
  const terry = terryPatch(); const rib = ribPatch();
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
  const bDummy = new THREE.Object3D(); let burstT = 99;
  const white = new THREE.Color('#ffffff');
  for (let i = 0; i < BURST; i++) { bDummy.scale.setScalar(0); bDummy.updateMatrix(); burst.setMatrixAt(i, bDummy.matrix); burst.setColorAt(i, white); }
  function fireBurst(threadKey) {
    const origin = sock.userData.embPoint(...DIAMOND, new THREE.Vector3());
    const c = new THREE.Color(THREADS[threadKey].hex);
    for (let i = 0; i < BURST; i++) {
      bP[i * 3] = origin.x; bP[i * 3 + 1] = origin.y; bP[i * 3 + 2] = origin.z;
      const a = Math.random() * Math.PI * 2, up = 1.5 + Math.random() * 2.5, out = 1.2 + Math.random() * 2.2;
      bV[i * 3] = Math.cos(a) * out; bV[i * 3 + 1] = up; bV[i * 3 + 2] = Math.sin(a) * out + 1.2;
      bS[i] = 0.05 + Math.random() * 0.07; bR[i * 2] = Math.random() * 6; bR[i * 2 + 1] = (Math.random() - 0.5) * 14;
      burst.setColorAt(i, c);
    }
    burst.instanceColor.needsUpdate = true; burstT = 0; burst.visible = true;
  }

  const state = {
    progress: 0, smooth: 0, chapter: -1, step: 0,
    dragVel: 0, dragOffset: 0, dragging: false,
    colourSpin: 0, colourTarget: 0,
    hold: false, zoom: 0, leading: false
  };

  /* ---------- input: drag to spin (overview / colour), press & hold to zoom (embroidery) ---------- */
  let lastX = 0, holdTimer = 0, downX = 0, downY = 0;
  const inEmb = () => state.smooth > P.toEmb[1] - 0.02 && state.smooth < P.toCush[0] + 0.01;
  el.addEventListener('pointerdown', e => {
    if (e.target.closest('button,a,input,label,select')) return;
    downX = e.clientX; downY = e.clientY;
    if (inEmb()) { clearTimeout(holdTimer); holdTimer = setTimeout(() => { state.hold = true; }, e.pointerType === 'mouse' ? 0 : 220); return; }
    state.dragging = true; lastX = e.clientX; el.setPointerCapture?.(e.pointerId);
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

  function setColour(base, thread) {
    if (base === sock.userData.base && thread === sock.userData.thread) return;
    state.colourTarget += Math.PI * 2;
    sock.userData.setColorway(base, thread, !reduceMotion);
    fireBurst(thread);
    const yarnBase = base === 'black' ? '#2b2b30' : '#f3f2ee';
    rib.userData.setColours(yarnBase, THREADS[thread].hex);
    terry.userData.setColours(yarnBase, base === 'black' ? '#3a3a40' : '#f7f6f2');
  }

  /* ---------- framing helpers ---------- */
  const tmp = new THREE.Vector3(), focus = new THREE.Vector3(), camTarget = new THREE.Vector3();
  const logoC = new THREE.Vector3(), diaW = new THREE.Vector3(), heelW = new THREE.Vector3(), legW = new THREE.Vector3();
  const geo = sock.userData.geo;
  // detail points on the sock (group-local, recomputed into world each frame)
  const heelLocal = geo.surfaceAt(0.5, 0.56, new THREE.Vector3()).sub(sock.userData.centre);
  const legLocal = geo.surfaceAt(0.32, 0.28, new THREE.Vector3()).sub(sock.userData.centre);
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
      const poses = [
        { x: 1.25 * side, y: small ? -0.75 : 0, ry: -0.32, rx: 0.1, s: 1 },
        { x: 0, y: 0, ry: 0, rx: 0.04, s: 1 },
        { x: -0.45 * side, y: small ? 0.5 : -0.05, ry: 0.85, rx: 0.3, s: small ? 0.0001 : 0.72 },
        { x: -0.45 * side, y: small ? 0.5 : 0.0, ry: 1.35, rx: 0.08, s: small ? 0.0001 : 0.72 },
        { x: 1.3 * side, y: small ? 0.95 : 0, ry: Math.PI * 2 - 0.6, rx: 0.12, s: 1 }
      ];
      const chain = [kEmb, kCush, kRibs, kCol];
      let ps = { ...poses[0] };
      chain.forEach((k, i) => { const b = poses[i + 1]; for (const key of Object.keys(ps)) ps[key] = lerp(ps[key], b[key], k); });
      // drag / idle spin only where it makes sense
      const free = p < P.toEmb[0] || p > P.toColour[0];
      if (!state.dragging) { state.dragOffset += state.dragVel; state.dragVel *= Math.pow(0.9, dt * 60); state.dragOffset = damp(state.dragOffset, 0, free && p > 0.9 ? 0 : 1.2, dt); }
      const idle = (p > 0.93 && !reduceMotion) ? t * 0.25 : 0;
      state.colourSpin = damp(state.colourSpin, state.colourTarget, 4.5, dt);
      pose.position.set(ps.x, ps.y, 0);
      pose.rotation.set(ps.rx, ps.ry, 0);
      pose.scale.setScalar(ps.s);
      spin.rotation.y = (free ? state.dragOffset : 0) + idle + state.colourSpin;
      pose.updateMatrixWorld(true);
      shadow.position.set(ps.x, -1.75 * ps.s + ps.y, 0); shadow.scale.setScalar(ps.s); shadow.visible = ps.s > 0.05;
      sock.visible = ps.s > 0.01;

      // ---------- embroidery: stitch + macro ----------
      sock.userData.setStitch(p < P.toEmb[0] ? 0 : stitch);
      sock.userData.embPoint(...LOGO_C, logoC);
      sock.userData.embPoint(...DIAMOND, diaW);
      state.zoom = damp(state.zoom, state.hold && inEmb() ? 1 : 0, 5, dt);

      // ---------- camera ----------
      // per-phase framing: [focus point, ndc offset, distance]
      const f0 = { pt: tmp.set(0, 0, 0).clone(), nx: 0, ny: 0, d: 9.5 };
      const embFocus = logoC.clone().lerp(diaW, macro * 0.85);
      const f1 = { pt: embFocus, nx: small ? 0 : lerp(0.3, 0.05, macro), ny: small ? lerp(-0.22, -0.05, macro) : 0, d: lerp(small ? 2.5 : 1.75, small ? 0.5 : 0.3, macro) };
      const f2 = { pt: new THREE.Vector3(small ? 0 : 0.3, small ? -0.2 : 0, 0), nx: 0, ny: 0, d: small ? 10.5 : 8.2 };
      const f3 = { pt: new THREE.Vector3(small ? 0 : 0.3, small ? -0.2 : 0, 0), nx: 0, ny: 0, d: small ? 10.5 : 8.2 };
      const f4 = { pt: new THREE.Vector3(0, 0, 0), nx: 0, ny: 0, d: 9.0 };
      const F = [f0, f1, f2, f3, f4];
      let fp = f0.pt.clone(), fnx = f0.nx, fny = f0.ny, fd = f0.d;
      chain.forEach((k, i) => { const b = F[i + 1]; fp.lerp(b.pt, k); fnx = lerp(fnx, b.nx, k); fny = lerp(fny, b.ny, k); fd = lerp(fd, b.d, k); });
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
      const sway = 1 - Math.max(macro, state.zoom) * 0.85;
      camera.position.set(camTarget.x + engine.pointer.nx * 0.15 * sway, camTarget.y + 0.25 * (fd / 9.5) + engine.pointer.ny * 0.1 * sway, camTarget.z + fd);
      camera.lookAt(camTarget.x, camTarget.y, camTarget.z);
      // light sweeps across the satin during the macro so the threads glint
      key.position.set(lerp(3, -2.5, macro) + Math.sin(t * 0.6) * 0.4 * macro, 5, 6);

      // ---------- the needle stitches the logo ----------
      const WT = window.WrittenThread;
      const stitching = p > P.stitch[0] - 0.005 && p < P.stitch[1] + 0.005 && stitch > 0 && stitch < 1 && sock.visible;
      if (WT && stitching && WT.signDone) {
        const pen = WT.penAt(stitch);
        if (pen) {
          const w = sock.userData.embPoint(pen.x, pen.y, tmp.set(0, 0, 0), 0.004).project(camera);
          WT.lead(rect.left + (w.x * 0.5 + 0.5) * rect.width, rect.top + (-w.y * 0.5 + 0.5) * rect.height);
          state.leading = true;
        }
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

      // ---------- colour burst ----------
      if (burstT < 2.2) {
        burstT += dt;
        const life = Math.max(0, 1 - burstT / 2.2);
        for (let i = 0; i < BURST; i++) {
          bV[i * 3 + 1] -= 6.5 * dt;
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
