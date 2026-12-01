/* =========================================================
   "Signed◆" — diamond rain in every Written thread colour.
   Gems fall, tumble, collide and pile up at the bottom of the
   section (simple sphere physics), the cursor sweeps them
   around, little star glints twinkle on the pile, and the big
   diamond that forms the full stop cycles through the colours.
   ========================================================= */
import * as THREE from 'three';
import { gemMaterial, gemGeometry } from './materials.js';
import { damp, isSmall, isTouch, reduceMotion } from './engine.js';
import { THREADS, THREAD_ORDER, THEME } from '../data.js';

function starTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.12, 'rgba(255,255,255,.55)'); grd.addColorStop(0.4, 'rgba(180,200,255,.08)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  g.globalCompositeOperation = 'lighter';
  for (const [w, h] of [[128, 5], [5, 128]]) {
    const l = g.createLinearGradient(64 - w / 2, 64 - h / 2, 64 + w / 2, 64 + h / 2);
    l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.5, 'rgba(255,255,255,.95)'); l.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = l; g.fillRect(64 - w / 2, 64 - h / 2, w, h);
  }
  return new THREE.CanvasTexture(c);
}

export function createSigned(engine, el, dotEl, { onColour, wordEl } = {}) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0, 14);
  const geo = gemGeometry();
  const palette = THREAD_ORDER.map(k => new THREE.Color(THREADS[k].hex));

  // ---------- the big diamond (the full stop) ----------
  const heroMat = gemMaterial(engine.envCube, { tint: THREADS[THEME.thread].hex, glow: 1.2 });
  const hero = new THREE.Mesh(geo, heroMat);
  scene.add(hero);
  const state = { progress: 0, colourIndex: -1, picked: null, started: false, focus: null };
  const heroColour = new THREE.Color(THREADS[THEME.thread].hex);

  // ---------- the rain ----------
  const N = isSmall() ? 70 : 170;
  const mat = gemMaterial(engine.envCube, { tint: '#ffffff', glow: 1.0 });
  const inst = new THREE.InstancedMesh(geo, mat, N);
  inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  inst.frustumCulled = false;
  scene.add(inst);
  const pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), rad = new Float32Array(N);
  const rot = Array.from({ length: N }, () => new THREE.Quaternion()), spin = new Float32Array(N * 3);
  const life = new Float32Array(N), resting = new Float32Array(N), shrink = new Float32Array(N), onLetter = new Uint8Array(N), catchable = new Uint8Array(N);
  const dummy = new THREE.Object3D(), q = new THREE.Quaternion(), ax = new THREE.Vector3(), eul = new THREE.Euler();
  let bounds = { w: 6, h: 4.4, floor: -4.2, z0: -2.4, z1: 1.4 };

  const pickColour = () => (state.focus !== null && Math.random() < 0.5) ? state.focus : Math.floor(Math.random() * palette.length);
  function spawn(i, high, colour) {
    rad[i] = (isSmall() ? 0.16 : 0.13) + Math.random() * (isSmall() ? 0.16 : 0.2);
    pos[i * 3] = (Math.random() * 2 - 1) * (bounds.w - 0.4);
    pos[i * 3 + 1] = bounds.h + 0.6 + Math.random() * (high ? 9 : 2.5);
    pos[i * 3 + 2] = bounds.z0 + Math.random() * (bounds.z1 - bounds.z0);
    vel[i * 3] = (Math.random() - 0.5) * 0.4; vel[i * 3 + 1] = -Math.random() * 1.5; vel[i * 3 + 2] = 0;
    for (let k = 0; k < 3; k++) spin[i * 3 + k] = (Math.random() - 0.5) * 6;
    rot[i].setFromEuler(eul.set(Math.random() * 6, Math.random() * 6, Math.random() * 6));
    life[i] = 7 + Math.random() * 11; resting[i] = 0; shrink[i] = 1; onLetter[i] = 0; catchable[i] = Math.random() < 0.45 ? 1 : 0;
    inst.setColorAt(i, palette[colour ?? pickColour()]);
  }
  for (let i = 0; i < N; i++) spawn(i, true);
  inst.instanceColor.needsUpdate = true;

  // ---------- glints ----------
  const G = isSmall() ? 18 : 42;
  const gPos = new Float32Array(G * 3), gSize = new Float32Array(G), gPhase = new Float32Array(G), gHost = new Uint16Array(G);
  for (let k = 0; k < G; k++) { gPhase[k] = Math.random() * 100; gHost[k] = Math.floor(Math.random() * N); }
  const gGeo = new THREE.BufferGeometry();
  gGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3).setUsage(THREE.DynamicDrawUsage));
  gGeo.setAttribute('size', new THREE.BufferAttribute(gSize, 1).setUsage(THREE.DynamicDrawUsage));
  const glints = new THREE.Points(gGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTex: { value: starTexture() } },
    vertexShader: 'attribute float size; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size / -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D uTex; void main(){ vec4 c = texture2D(uTex, gl_PointCoord); gl_FragColor = vec4(c.rgb * c.a, c.a); }'
  }));
  glints.frustumCulled = false;
  scene.add(glints);

  // ---------- ledges: the gems land on the letters of the big word ----------
  // Each glyph's top edge (from font metrics) and horizontal extent (from the DOM)
  // becomes a one-sided platform in the z = 0 plane, rescaled per gem depth.
  let ledgesPx = [], ledgesW = [];
  function measureLedges() {
    ledgesPx = [];
    if (!wordEl || !dotEl || isSmall()) return;      // phones: the word is too small to hold the rain
    const node = [...wordEl.childNodes].find(n => n.nodeType === 3); if (!node) return;
    const cs = getComputedStyle(wordEl), fs = parseFloat(cs.fontSize);
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.font = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
    const sr = el.getBoundingClientRect();                       // store relative to the section (it scrolls)
    const base = dotEl.getBoundingClientRect().bottom - sr.top;   // the dot sits on the baseline
    const text = node.textContent, range = document.createRange();
    for (let i = 0; i < text.length; i++) {
      range.setStart(node, i); range.setEnd(node, i + 1);
      const r = range.getBoundingClientRect(), m = ctx.measureText(text[i]);
      const inset = r.width * 0.09;
      ledgesPx.push({ x0: r.left - sr.left + inset, x1: r.right - sr.left - inset, top: base - m.actualBoundingBoxAscent * 0.98 });
    }
  }
  const tmpV = new THREE.Vector3();
  function toWorldZ0(px, py, rect) {
    tmpV.set(((px - rect.left) / rect.width) * 2 - 1, -((py - rect.top) / rect.height) * 2 + 1, 0.5).unproject(camera);
    tmpV.sub(camera.position).normalize();
    const k = -camera.position.z / tmpV.z;
    return [camera.position.x + tmpV.x * k, camera.position.y + tmpV.y * k];
  }
  function updateLedges(rect) {
    ledgesW = ledgesPx.map(L => { const a = toWorldZ0(rect.left + L.x0, rect.top + L.top, rect), b = toWorldZ0(rect.left + L.x1, rect.top + L.top, rect); return { x0: a[0], x1: b[0], y: a[1] }; });
  }

  // ---------- cursor: a moving sphere that sweeps the gems ----------
  const cursor = { x: 0, y: 0, vx: 0, vy: 0, active: false, r: isSmall() ? 0.7 : 0.95 };
  const ndc = new THREE.Vector3(), dir = new THREE.Vector3();
  el.addEventListener('pointerleave', () => { cursor.active = false; });

  function physics(dt) {
    const sub = 2, h = Math.min(dt, 1 / 30) / sub, g = 9.0;
    const { w, floor, z0, z1 } = bounds;
    for (let s = 0; s < sub; s++) {
      for (let i = 0; i < N; i++) {
        const o = i * 3;
        vel[o + 1] -= g * h;
        vel[o] *= 0.999; vel[o + 2] *= 0.999;
        pos[o] += vel[o] * h; pos[o + 1] += vel[o + 1] * h; pos[o + 2] += vel[o + 2] * h;
        const r = rad[i] * 0.86;
        if (pos[o + 1] - r < floor) {
          pos[o + 1] = floor + r;
          if (vel[o + 1] < 0) vel[o + 1] *= -0.22;
          vel[o] *= 0.86; vel[o + 2] *= 0.86;
          spin[o] *= 0.9; spin[o + 1] *= 0.9; spin[o + 2] *= 0.9;
        }
        // letters: land on the top edge of a glyph (only when arriving from above)
        const sz = (camera.position.z - pos[o + 2]) / camera.position.z;
        onLetter[i] = 0;
        for (let L = 0; catchable[i] && L < ledgesW.length; L++) {
          const lg = ledgesW[L], top = lg.y * sz;
          if (pos[o] < lg.x0 * sz - r * 0.3 || pos[o] > lg.x1 * sz + r * 0.3) continue;
          const pen = top - (pos[o + 1] - r);
          if (pen > 0 && pen < r * 1.2) {
            pos[o + 1] = top + r; onLetter[i] = 1;
            if (vel[o + 1] < 0) vel[o + 1] *= -0.25;
            vel[o] *= 0.92; vel[o + 2] *= 0.92;
            // gems near an edge tip over and slide off
            const edge = Math.min(pos[o] - lg.x0 * sz, lg.x1 * sz - pos[o]);
            if (edge < r * 0.6) vel[o] += (pos[o] - (lg.x0 + lg.x1) * 0.5 * sz > 0 ? 1 : -1) * 3.0 * h;
          }
        }
        if (pos[o] < -w + r) { pos[o] = -w + r; vel[o] *= -0.4; }
        if (pos[o] > w - r) { pos[o] = w - r; vel[o] *= -0.4; }
        if (pos[o + 2] < z0) { pos[o + 2] = z0; vel[o + 2] *= -0.4; }
        if (pos[o + 2] > z1) { pos[o + 2] = z1; vel[o + 2] *= -0.4; }
        if (cursor.active && !reduceMotion) {
          const dx = pos[o] - cursor.x, dy = pos[o + 1] - cursor.y, dz = pos[o + 2];
          const d2 = dx * dx + dy * dy + dz * dz * 0.25, R = r + cursor.r;
          if (d2 < R * R) {
            const d = Math.sqrt(d2) || 1e-4, nx = dx / d, ny = dy / d;
            pos[o] = cursor.x + nx * R; pos[o + 1] = cursor.y + ny * R;
            vel[o] = vel[o] * 0.4 + nx * 2.5 + cursor.vx * 0.6; vel[o + 1] = vel[o + 1] * 0.4 + ny * 2.5 + cursor.vy * 0.6;
            spin[o] += (Math.random() - 0.5) * 8; spin[o + 2] += (Math.random() - 0.5) * 8;
            resting[i] = 0;
          }
        }
      }
      for (let i = 0; i < N; i++) {
        const o = i * 3, ri = rad[i] * 0.86 * shrink[i];
        for (let j = i + 1; j < N; j++) {
          const p = j * 3, R = ri + rad[j] * 0.86 * shrink[j];
          const dx = pos[p] - pos[o]; if (dx > R || dx < -R) continue;
          const dy = pos[p + 1] - pos[o + 1]; if (dy > R || dy < -R) continue;
          const dz = pos[p + 2] - pos[o + 2];
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= R * R || d2 < 1e-8) continue;
          const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, nz = dz / d, pen = (R - d) * 0.5;
          pos[o] -= nx * pen; pos[o + 1] -= ny * pen; pos[o + 2] -= nz * pen;
          pos[p] += nx * pen; pos[p + 1] += ny * pen; pos[p + 2] += nz * pen;
          const rvx = vel[p] - vel[o], rvy = vel[p + 1] - vel[o + 1], rvz = vel[p + 2] - vel[o + 2];
          const vn = rvx * nx + rvy * ny + rvz * nz;
          if (vn < 0) {
            const jimp = -(1 + 0.18) * vn * 0.5;
            vel[o] -= nx * jimp; vel[o + 1] -= ny * jimp; vel[o + 2] -= nz * jimp;
            vel[p] += nx * jimp; vel[p + 1] += ny * jimp; vel[p + 2] += nz * jimp;
            const tx = rvx - vn * nx, ty = rvy - vn * ny, tz = rvz - vn * nz;
            vel[o] += tx * 0.06; vel[o + 1] += ty * 0.06; vel[o + 2] += tz * 0.06;
            vel[p] -= tx * 0.06; vel[p + 1] -= ty * 0.06; vel[p + 2] -= tz * 0.06;
            spin[o] += (ty * nz - tz * ny) * 2; spin[o + 2] += (tx * ny - ty * nx) * 2;
          }
        }
      }
    }
  }

  function layout(aspect) {
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    bounds = { w: halfH * aspect - 0.25, h: halfH, floor: -halfH + 0.12, z0: -2.4, z1: 1.4 };
  }

  const view = {
    el, scene, camera, clearColor: 0x0b0b0e,
    onAspect: (a) => { layout(a); measureLedges(); },
    onVisibility(on) {
      if (on) measureLedges();
      if (on && !state.started) { state.started = true; for (let i = 0; i < N; i++) spawn(i, true); inst.instanceColor.needsUpdate = true; }
    },
    update(t, dt, rect) {
      mat.uniforms.uTime.value = t; heroMat.uniforms.uTime.value = t;
      if (dotEl) {
        const r = dotEl.getBoundingClientRect();
        const x = ((r.left + r.width / 2 - rect.left) / rect.width) * 2 - 1;
        const y = -((r.top + r.height / 2 - rect.top) / rect.height) * 2 + 1;
        ndc.set(x, y, 0.5).unproject(camera);
        dir.copy(ndc).sub(camera.position).normalize();
        const dist = 9;
        hero.position.copy(camera.position).addScaledVector(dir, dist);
        const worldH = 2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        hero.scale.setScalar((r.height / rect.height) * worldH * 0.62);
      }
      hero.rotation.set(Math.sin(t * 0.5) * 0.2, t * 0.8, 0);
      const idx = state.picked !== null ? state.picked : Math.floor(t / 2.6) % palette.length;
      if (idx !== state.colourIndex) { state.colourIndex = idx; onColour && onColour(THREAD_ORDER[idx], state.picked !== null); }
      heroColour.lerp(palette[idx], 1 - Math.exp(-dt * 6));
      heroMat.uniforms.uTint.value.copy(heroColour);

      const p = engine.pointer;
      const inside = p.x >= rect.left && p.x <= rect.right && p.y >= rect.top && p.y <= rect.bottom;
      if (inside) {
        ndc.set(((p.x - rect.left) / rect.width) * 2 - 1, -((p.y - rect.top) / rect.height) * 2 + 1, 0.5).unproject(camera);
        dir.copy(ndc).sub(camera.position).normalize();
        const k = -camera.position.z / dir.z;
        const nx = camera.position.x + dir.x * k, ny = camera.position.y + dir.y * k;
        cursor.vx = damp(cursor.vx, (nx - cursor.x) / Math.max(dt, 1e-3), 10, dt);
        cursor.vy = damp(cursor.vy, (ny - cursor.y) / Math.max(dt, 1e-3), 10, dt);
        cursor.x = nx; cursor.y = ny; cursor.active = !isTouch;
      } else cursor.active = false;

      updateLedges(rect);
      if (state.started) physics(dt);
      let recolour = false;
      for (let i = 0; i < N; i++) {
        const o = i * 3;
        const speed = Math.abs(vel[o]) + Math.abs(vel[o + 1]) + Math.abs(vel[o + 2]);
        if (speed < 0.35) resting[i] += dt * (onLetter[i] ? 2.4 : 1);
        if (resting[i] > life[i]) shrink[i] -= dt * 1.6;
        if (shrink[i] <= 0) { spawn(i, false); recolour = true; }
        ax.set(spin[o], spin[o + 1], spin[o + 2]);
        const w = ax.length();
        if (w > 1e-4) { q.setFromAxisAngle(ax.multiplyScalar(1 / w), w * dt); rot[i].premultiply(q); }
        spin[o] *= 0.985; spin[o + 1] *= 0.985; spin[o + 2] *= 0.985;
        dummy.position.set(pos[o], pos[o + 1], pos[o + 2]);
        dummy.quaternion.copy(rot[i]);
        dummy.scale.setScalar(rad[i] * Math.max(0, shrink[i]));
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      if (recolour) inst.instanceColor.needsUpdate = true;

      for (let k = 0; k < G; k++) {
        const cyc = (t * 1.7 + gPhase[k]) % 3.0;
        if (cyc < 0.03) gHost[k] = Math.floor(Math.random() * N);
        const hi = gHost[k], ho = hi * 3;
        gPos[k * 3] = pos[ho]; gPos[k * 3 + 1] = pos[ho + 1] + rad[hi] * 0.3; gPos[k * 3 + 2] = pos[ho + 2] + rad[hi];
        const flash = cyc < 0.6 ? Math.sin((cyc / 0.6) * Math.PI) : 0;
        gSize[k] = flash * (900 + 600 * Math.sin(gPhase[k])) * shrink[hi] * (rect.height / 900);
      }
      gGeo.attributes.position.needsUpdate = true; gGeo.attributes.size.needsUpdate = true;

      camera.position.x = damp(camera.position.x, engine.pointer.nx * 0.25, 3, dt);
      camera.lookAt(0, 0, 0);
    }
  };
  engine.add(view);
  return {
    view, state,
    pick(threadKey) {
      const i = THREAD_ORDER.indexOf(threadKey);
      state.picked = i; state.focus = i;
      for (let k = 0; k < Math.round(N * 0.3); k++) spawn(Math.floor(Math.random() * N), false, i);
      inst.instanceColor.needsUpdate = true;
    },
    release() { state.picked = null; state.focus = null; }
  };
}
