/* =========================================================
   Yarn-level macro models of the sock's fabric.
   Each course (row) of knitting is one yarn, swept as a tube
   through hand-shaped loop control points:
     legs in front, heads and sinkers behind (technical face).
   - ribPatch(): 1×1 rib — knit wales forward, purl wales back.
     open (0 → 1) stretches the rib so the hidden purl wales and
     the yarn path appear; one course is "your thread".
   - terryPatch(): jersey base with a pile of terry loops on the
     inside; press (0 → 1) squashes the pile like a heel landing.
   ========================================================= */
import * as THREE from 'three';
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// A copy of assets/js/gl/yarn.js for this page, drawn finer (more segments, a sharper ply texture) and with shadows.

/* ---------- yarn surface: two twisted plies + fuzz ---------- */
let plyTex = null;
function plyNormal() {
  if (plyTex) return plyTex;
  const W = 256, H = 256, c = canvas(W, H), g = c.getContext('2d');
  const img = g.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // u (x) runs along the yarn, v (y) around it: two plies twisting → diagonal grooves
    const ph = (x / W + y / H * 2) * Math.PI * 2 * 2 + Math.sin(x * 0.9 + y * 1.7) * 0.18;
    const h = Math.sin(ph);
    const dhdx = Math.cos(ph) * 0.9 + (Math.random() - 0.5) * 0.5;
    const i = (y * W + x) * 4;
    img.data[i] = 128 + dhdx * -70; img.data[i + 1] = 128 + h * -18 + (Math.random() - 0.5) * 30; img.data[i + 2] = 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  plyTex = new THREE.CanvasTexture(c);
  plyTex.wrapS = plyTex.wrapT = THREE.RepeatWrapping;
  plyTex.colorSpace = THREE.NoColorSpace;
  plyTex.anisotropy = 16; plyTex.generateMipmaps = true;
  return plyTex;
}
export function yarnMaterial(hex = '#f3f2ee', { sheen = '#ffffff', repeat = 90 } = {}) {
  const t = plyNormal().clone(); t.needsUpdate = true; t.repeat.set(repeat, 1);
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(hex), roughness: 0.78, metalness: 0,
    sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(sheen),
    normalMap: t, normalScale: new THREE.Vector2(1.25, 1.25)
  });
}

/* ---------- one loop: control points relative to the wale centre ---------- */
// x across, y up, z out of the fabric. Legs in front of the head of the loop below.
const LOOP = [
  [-0.50, -0.03, -0.09],   // sinker, between wales (behind)
  [-0.15, 0.08, 0.11],     // left leg, bottom — the legs converge into a V (front)
  [-0.25, 0.38, 0.06],
  [-0.31, 0.64, -0.03],
  [-0.26, 0.86, -0.11],    // head, behind the V of the loop above
  [0.00, 0.98, -0.13],
  [0.26, 0.86, -0.11],
  [0.31, 0.64, -0.03],
  [0.25, 0.38, 0.06],
  [0.15, 0.08, 0.11]       // right leg, bottom
];
function coursePoints(wales, y0, { pitch = 1, flip = null, depth = null, sway = 0, row = 0 } = {}) {
  const pts = [];
  for (let i = 0; i < wales; i++) {
    const cx = (i - (wales - 1) / 2) * pitch;
    const f = flip ? flip(i) : 1, dz = depth ? depth(i) : 0;
    for (const [x, y, z] of LOOP) {
      const jx = Math.sin((i * 7.1 + row * 3.3) + y * 2) * sway;
      pts.push(new THREE.Vector3(cx + x * Math.min(1, pitch * 1.05) + jx, y0 + y, z * f + dz));
    }
  }
  const last = (wales - 1 - (wales - 1) / 2) * pitch;
  pts.push(new THREE.Vector3(last + 0.5 * Math.min(1, pitch * 1.05), y0 - 0.04, -0.07 * (flip ? flip(wales - 1) : 1) + (depth ? depth(wales - 1) : 0)));
  return pts;
}

/** Update a tube geometry in place from new control points (same counts). */
function tubeFrom(points, radius, tubular, radial) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.5);
  return new THREE.TubeGeometry(curve, tubular, radius, radial, false);
}
function refresh(mesh, points) {
  const fresh = tubeFrom(points, mesh.userData.radius, mesh.userData.tubular, mesh.userData.radial);
  mesh.geometry.attributes.position.array.set(fresh.attributes.position.array);
  mesh.geometry.attributes.normal.array.set(fresh.attributes.normal.array);
  mesh.geometry.attributes.position.needsUpdate = true;
  mesh.geometry.attributes.normal.needsUpdate = true;
  fresh.dispose();
}

/* ---------- 1×1 rib ---------- */
export function ribPatch({ wales = 10, courses = 9, base = '#f3f2ee', accent = '#2342d4', accentRow = 4, radius = 0.1 } = {}) {
  const group = new THREE.Group();
  const H = 0.6, R = radius;
  const matBase = yarnMaterial(base), matAccent = yarnMaterial(accent, { sheen: '#bcd0ff' });
  const rows = [];
  const build = (open) => {
    const pitch = 0.5 + 0.55 * open;              // relaxed rib draws in; stretched it opens
    const flip = i => (i % 2 ? -1 : 1);            // purl wales are knit wales seen from behind
    const depth = i => (i % 2 ? -0.34 + 0.12 * open : 0.06);
    return Array.from({ length: courses }, (_, j) => coursePoints(wales, (j - (courses - 1) / 2) * H, { pitch, flip, depth, sway: 0.015, row: j }));
  };
  const init = build(0);
  init.forEach((pts, j) => {
    const tubular = pts.length * 9, radial = 14;
    const m = new THREE.Mesh(tubeFrom(pts, R, tubular, radial), j === accentRow ? matAccent : matBase);
    m.userData = { radius: R, tubular, radial }; m.castShadow = m.receiveShadow = true;
    group.add(m); rows.push(m);
  });
  let lastOpen = 0;
  group.userData = {
    accentMaterial: matAccent, baseMaterial: matBase, rows, accentRow,
    /** 0 = relaxed rib, 1 = stretched open */
    setOpen(o) {
      if (Math.abs(o - lastOpen) < 0.002) return;
      lastOpen = o;
      build(o).forEach((pts, j) => refresh(rows[j], pts));
    },
    setColours(baseHex, accentHex) { matBase.color.set(baseHex); matAccent.color.set(accentHex); matAccent.sheenColor.set(accentHex).lerp(new THREE.Color('#ffffff'), 0.7); }
  };
  return group;
}

/* ---------- terry: jersey base + loop pile on the inside ---------- */
export function terryPatch({ wales = 9, courses = 7, base = '#f3f2ee', pile = '#f7f6f2' } = {}) {
  const group = new THREE.Group();
  const H = 0.62, R = 0.08;
  const matBase = yarnMaterial(base), matPile = yarnMaterial(pile, { repeat: 40 });
  // base fabric lies flat (x across, y along the foot), face down: we look at the inside
  const fabric = new THREE.Group();
  for (let j = 0; j < courses; j++) {
    const pts = coursePoints(wales, (j - (courses - 1) / 2) * H, { pitch: 1, sway: 0.02, row: j });
    const fm = new THREE.Mesh(tubeFrom(pts, R, pts.length * 7, 10), matBase); fm.castShadow = fm.receiveShadow = true; fabric.add(fm);
  }
  group.add(fabric);
  // pile: one tall loop per stitch, rising from the sinkers toward the viewer (+z)
  const pileLoops = [];
  const loopGeo = (() => {
    const pts = [[-0.22, 0, -0.02], [-0.25, 0.06, 0.25], [-0.16, 0.1, 0.52], [0, 0.12, 0.62], [0.16, 0.1, 0.52], [0.25, 0.06, 0.25], [0.22, 0, -0.02]]
      .map(([x, y, z]) => new THREE.Vector3(x, y, z));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 56, 0.082, 12, false);
  })();
  const pileMesh = new THREE.InstancedMesh(loopGeo, matPile, wales * courses * 2);
  const d = new THREE.Object3D();
  let n = 0;
  for (let j = 0; j < courses; j++) for (let i = 0; i < wales; i++) for (let k = 0; k < 2; k++) {
    const x = (i - (wales - 1) / 2) + (k ? 0.5 : 0) + (Math.random() - 0.5) * 0.12;
    const y = (j - (courses - 1) / 2) * H + (k ? 0.31 : 0) + (Math.random() - 0.5) * 0.1;
    pileLoops.push({ x, y, rz: (Math.random() - 0.5) * 0.9, rx: (Math.random() - 0.5) * 0.35, s: 0.85 + Math.random() * 0.3 });
    n++;
  }
  pileMesh.count = n; pileMesh.castShadow = pileMesh.receiveShadow = true;
  group.add(pileMesh);
  // every loop is its own little spring: the glass pushes it down where it touches, and it wobbles back up when let go
  pileLoops.forEach(p => { p.h = 1; p.v = 0; });
  function pose(pad, t = 0, rise = 1, dt = 0) {
    const steps = dt > 0 ? 3 : 0, h = dt / 3;
    pileLoops.forEach((p, i) => {
      let cap = 1.5, nx = 0, ny = 0;
      if (pad) {
        const ex = (p.x - pad.x) / pad.a, ey = (p.y - pad.y) / pad.b, q = ex * ex + ey * ey;
        if (q < 1) cap = Math.max(0.16, (pad.z - pad.c * Math.sqrt(1 - q) - 0.16) / (0.62 * p.s));
        const l = Math.hypot(ex, ey) || 1; nx = ex / l; ny = ey / l;
      }
      for (let k = 0; k < steps; k++) {
        p.v += (300 * (1 - p.h) - 8 * p.v) * h; p.h += p.v * h;
        if (p.h > cap) { p.h = cap; if (p.v > 0) p.v = 0; }
      }
      if (!steps) { p.h = Math.min(1, cap); p.v = 0; }
      const lean = Math.max(0, 1 - p.h) * 0.85;
      d.position.set(p.x, p.y, 0.06);
      d.rotation.set(p.rx - ny * lean, nx * lean, p.rz + Math.sin(t * 0.8 + i) * 0.02);
      const up = Math.min(1, Math.max(0, rise * 1.6 - ((p.x + 7) / 14) * 0.6));       // the pile stands up in a wave across the patch
      d.scale.set(p.s, p.s, p.s * p.h * (up * up * (3 - 2 * up)) + 0.0001);
      d.updateMatrix(); pileMesh.setMatrixAt(i, d.matrix);
    });
    pileMesh.instanceMatrix.needsUpdate = true;
  }
  pose(null);
  group.userData = {
    fabric, pileMesh,
    /** 0 = loops standing, 1 = squashed under a footstep */
    setPad(pad, t, rise, dt) { pose(pad, t, rise, dt); },
    setColours(baseHex, pileHex) { matBase.color.set(baseHex); matPile.color.set(pileHex); }
  };
  return group;
}
