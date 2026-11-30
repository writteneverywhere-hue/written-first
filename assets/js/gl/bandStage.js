/* =========================================================
   The Waistband: an elastic 3D band with the Written logo
   repeating around it. Grab any point and pull — it stretches
   (the logos stretch with it) and snaps back with a wobble.
   Simple spring physics on a ring of control points.
   ========================================================= */
import * as THREE from 'three';
import { canvas, ribNormal, logoImage } from './materials.js';
import { damp, clamp, isSmall, makeShadow, reduceMotion } from './engine.js';

const K = 28;          // control points
const M = 240;         // samples around the band
const ROWS = 7;        // rows on the outer face (gives the band a soft bulge)

export async function createBandStage(engine, el) {
  const scene = new THREE.Scene();
  scene.environment = engine.envMap;
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  scene.environmentIntensity = 0.8;
  const key = new THREE.DirectionalLight(0xffffff, 1.9); key.position.set(2, 6, 5); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffffff, 0.8); rim.position.set(-3, 3, -5); scene.add(rim);

  const group = new THREE.Group(); scene.add(group);
  const shadow = makeShadow(4.6, 0.22); shadow.position.y = -0.62; group.add(shadow);

  // ---- texture: white elastic, rib lines, stitched edges, repeating signature ----
  const img = await logoImage('#121214', '#1f3fd1');
  const TW = 4096, TH = 232;
  const c = canvas(TW, TH), g = c.getContext('2d');
  g.fillStyle = '#f4f4f1'; g.fillRect(0, 0, TW, TH);
  g.fillStyle = 'rgba(0,0,0,.035)';
  for (let x = 0; x < TW; x += 7) g.fillRect(x, 0, 2, TH);              // ribs
  g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = 2; g.setLineDash([9, 7]);
  for (const y of [12, TH - 12]) { g.beginPath(); g.moveTo(0, y); g.lineTo(TW, y); g.stroke(); }
  g.setLineDash([]);
  const reps = 5, lh = TH * 0.62, lw = lh * (img.width / img.height);
  for (let i = 0; i < reps; i++) {
    const cx = (i + 0.5) * TW / reps;
    g.save(); g.translate(cx, TH / 2); g.scale(-1, 1);              // outer face runs right-to-left
    g.drawImage(img, -lw / 2, -lh / 2, lw, lh); g.restore();
  }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const outerMat = new THREE.MeshPhysicalMaterial({
    map, normalMap: ribNormal(420, 1), normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.85, sheen: 0.4, sheenColor: new THREE.Color('#bdbdbd'), sheenRoughness: 0.6
  });
  const innerMat = new THREE.MeshPhysicalMaterial({ color: '#e7e7e3', roughness: 0.9, sheen: 0.6, normalMap: outerMat.normalMap, normalScale: new THREE.Vector2(0.2, 0.2) });

  // ---- geometry buffers (rebuilt every frame from the physics ring) ----
  const outerVerts = M * ROWS, innerVerts = M * 2, edgeVerts = M * 4;
  const total = outerVerts + innerVerts + edgeVerts;
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2);
  const idx = [];
  const ring = (start, rows, flip) => {
    for (let r = 0; r < rows - 1; r++) for (let i = 0; i < M; i++) {
      const a = start + r * M + i, b = start + r * M + ((i + 1) % M), c2 = a + M, d = b + M;
      if (flip) idx.push(a, c2, b, b, c2, d); else idx.push(a, b, c2, b, d, c2);
    }
  };
  ring(0, ROWS, false);
  const innerStart = outerVerts; ring(innerStart, 2, true);
  const topStart = innerStart + innerVerts; ring(topStart, 2, true);
  const botStart = topStart + M * 2; ring(botStart, 2, true);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const outerCount = (ROWS - 1) * M * 6;
  geo.addGroup(0, outerCount, 0);
  geo.addGroup(outerCount, idx.length - outerCount, 1);
  const band = new THREE.Mesh(geo, [outerMat, innerMat]);
  band.frustumCulled = false;
  group.add(band);

  // ---- physics ring ----
  const RX = 1.55, RZ = 1.15, H = 0.46, T = 0.07;
  const rest = [], p = [], v = [];
  for (let i = 0; i < K; i++) {
    const a = (i / K) * Math.PI * 2;
    rest.push(new THREE.Vector2(Math.cos(a) * RX, Math.sin(a) * RZ));
    p.push(rest[i].clone()); v.push(new THREE.Vector2());
  }
  const state = { grabbed: -1, target: new THREE.Vector2(), rotY: 0, stretch: 0, interacted: false, hint: 0 };

  // Catmull-Rom around the closed ring
  const cr = (p0, p1, p2, p3, t, out) => {
    const t2 = t * t, t3 = t2 * t;
    out.x = 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
    out.y = 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
    return out;
  };
  const S = Array.from({ length: M }, () => new THREE.Vector2());
  const Nn = Array.from({ length: M }, () => new THREE.Vector2());

  function rebuild() {
    for (let i = 0; i < M; i++) {
      const f = (i / M) * K, k = Math.floor(f), t = f - k;
      cr(p[(k - 1 + K) % K], p[k % K], p[(k + 1) % K], p[(k + 2) % K], t, S[i]);
    }
    let cx = 0, cz = 0; for (const s of S) { cx += s.x; cz += s.y; } cx /= M; cz /= M;
    for (let i = 0; i < M; i++) {
      const a = S[(i - 1 + M) % M], b = S[(i + 1) % M];
      const tx = b.x - a.x, tz = b.y - a.y; let nx = tz, nz = -tx;
      const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
      if (nx * (S[i].x - cx) + nz * (S[i].y - cz) < 0) { nx = -nx; nz = -nz; }   // outward
      Nn[i].set(nx, nz);
    }
    let w = 0, u2 = 0;
    const put = (vi, x, y, z, nx, ny, nz, uu, vv) => {
      pos[vi * 3] = x; pos[vi * 3 + 1] = y; pos[vi * 3 + 2] = z;
      nor[vi * 3] = nx; nor[vi * 3 + 1] = ny; nor[vi * 3 + 2] = nz;
      uv[vi * 2] = uu; uv[vi * 2 + 1] = vv;
    };
    // outer face with a gentle vertical bulge
    for (let r = 0; r < ROWS; r++) {
      const yy = (r / (ROWS - 1) - 0.5);            // -0.5..0.5
      const bulge = 0.022 * (1 - 4 * yy * yy);
      const slope = -0.022 * 8 * yy / H;            // d(bulge)/dy
      for (let i = 0; i < M; i++) {
        const n = Nn[i], s = S[i], out = T / 2 + bulge;
        const ny = -slope; const l = Math.hypot(1, ny);
        put(r * M + i, s.x + n.x * out, -yy * H, s.y + n.y * out, n.x / l, ny / l * -1, n.y / l, i / M, 1 - r / (ROWS - 1));
      }
    }
    for (let r = 0; r < 2; r++) for (let i = 0; i < M; i++) {       // inner face
      const n = Nn[i], s = S[i], y = (0.5 - r) * H;
      put(innerStart + r * M + i, s.x - n.x * T / 2, y, s.y - n.y * T / 2, -n.x, 0, -n.y, i / M * 6, r);
    }
    for (let r = 0; r < 2; r++) for (let i = 0; i < M; i++) {       // top edge
      const n = Nn[i], s = S[i], side = r === 0 ? 1 : -1;
      put(topStart + r * M + i, s.x + n.x * T / 2 * side, H / 2, s.y + n.y * T / 2 * side, 0, 1, 0, i / M * 6, r);
    }
    for (let r = 0; r < 2; r++) for (let i = 0; i < M; i++) {       // bottom edge
      const n = Nn[i], s = S[i], side = r === 0 ? -1 : 1;
      put(botStart + r * M + i, s.x + n.x * T / 2 * side, -H / 2, s.y + n.y * T / 2 * side, 0, -1, 0, i / M * 6, r);
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.normal.needsUpdate = true;
    if (!rebuild.uvDone) { geo.attributes.uv.needsUpdate = true; rebuild.uvDone = true; }
    // how stretched is it? (for the UI readout)
    let len = 0; for (let i = 0; i < M; i++) len += S[i].distanceTo(S[(i + 1) % M]);
    return len;
  }
  const restLen = rebuild();

  // rest edge lengths: each segment is an elastic spring
  const L0 = rest.map((r, i) => r.distanceTo(rest[(i + 1) % K]));
  const f = Array.from({ length: K }, () => new THREE.Vector2());
  function step(dt) {
    const sub = 4, h = Math.min(dt, 1 / 30) / sub;
    const held = state.grabbed >= 0;
    const kRest = held ? 3 : 18, kEdge = 70, kBend = 10, damp = held ? 0.9 : 0.93;
    for (let s = 0; s < sub; s++) {
      for (let i = 0; i < K; i++) {
        const fi = f[i].set((rest[i].x - p[i].x) * kRest, (rest[i].y - p[i].y) * kRest);
        const prev = (i - 1 + K) % K, next = (i + 1) % K;
        for (const [j, l0] of [[prev, L0[prev]], [next, L0[i]]]) {
          const dx = p[j].x - p[i].x, dz = p[j].y - p[i].y, len = Math.hypot(dx, dz) || 1e-6;
          const k = (len - l0) * kEdge / len;
          fi.x += dx * k; fi.y += dz * k;
        }
        fi.x += ((p[prev].x + p[next].x) / 2 - p[i].x) * kBend;
        fi.y += ((p[prev].y + p[next].y) / 2 - p[i].y) * kBend;
      }
      for (let i = 0; i < K; i++) {
        if (i === state.grabbed) { p[i].lerp(state.target, 0.35); v[i].set(0, 0); continue; }
        v[i].x = (v[i].x + f[i].x * h) * Math.pow(damp, h * 60);
        v[i].y = (v[i].y + f[i].y * h) * Math.pow(damp, h * 60);
        p[i].x += v[i].x * h; p[i].y += v[i].y * h;
      }
    }
  }

  // ---- interaction: grab nearest point on the band, pull on the floor plane ----
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  const local = (e) => {
    engine.rayFor(view, e.clientX, e.clientY, ray);
    if (!ray.ray.intersectPlane(plane, hit)) return null;
    const l = group.worldToLocal(hit.clone());
    return new THREE.Vector2(l.x, l.z);
  };
  el.addEventListener('pointerdown', e => {
    if (e.target.closest('button,a,input,label,select')) return;
    const q = local(e); if (!q) return;
    let best = -1, bd = 1e9;
    for (let i = 0; i < K; i++) { const d = p[i].distanceTo(q); if (d < bd) { bd = d; best = i; } }
    if (bd > 1.1) return;
    state.grabbed = best; state.target.copy(q); state.interacted = true;
    el.setPointerCapture(e.pointerId); el.classList.add('is-pulling');
  });
  el.addEventListener('pointermove', e => {
    if (state.grabbed < 0) return;
    const q = local(e); if (!q) return;
    const len = q.length(); if (len > 3.4) q.multiplyScalar(3.4 / len);
    state.target.copy(q);
  });
  const release = () => { if (state.grabbed >= 0) { state.grabbed = -1; el.classList.remove('is-pulling'); } };
  el.addEventListener('pointerup', release); el.addEventListener('pointercancel', release);

  // an automatic "ghost pull" invites people to try it
  function ghostPull(t) {
    if (state.interacted || reduceMotion) return;
    const cyc = (t % 5.5);
    if (cyc < 1.4) {
      const k = Math.sin((cyc / 1.4) * Math.PI);
      state.grabbed = 2; state.target.set(rest[2].x * (1 + 0.55 * k), rest[2].y * (1 + 0.55 * k));
      state.hint = k;
    } else if (state.grabbed === 2) { state.grabbed = -1; state.hint = 0; }
  }

  const view = {
    el, scene, camera, onVisibility: (on) => { if (!on && !state.interacted) state.grabbed = -1; },
    update(t, dt) {
      ghostPull(t);
      step(dt);
      const len = rebuild();
      state.stretch = Math.max(0, len / restLen - 1);
      const userHolding = state.interacted && state.grabbed >= 0;
      if (!userHolding) state.rotY += dt * (reduceMotion ? 0 : 0.25);
      const targetRot = Math.sin(state.rotY) * 0.35 - 0.2;
      group.rotation.y = userHolding ? group.rotation.y : damp(group.rotation.y, targetRot, 3, dt);
      const small = isSmall();
      group.position.set(small ? 0 : 0.85, 0, 0);
      group.scale.setScalar(small ? 0.74 : 1);
      camera.position.set(engine.pointer.nx * 0.3, small ? 4.2 : 2.9, small ? 9.2 : 5.6);
      camera.lookAt(0, small ? 0.3 : -0.15, 0);
      shadow.scale.setScalar(1 + state.stretch * 0.6);
    }
  };
  engine.add(view);
  return { view, state };
}
