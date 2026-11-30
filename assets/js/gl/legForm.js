/* =========================================================
   Leg form — the display mannequin the sock is worn on.
   It follows the sock's own centre curve and cross-section a
   hair inside the fabric (so the knit reads as filled and
   stretched, not an empty shell), carries on above the cuff
   into the calf, and ends in a filleted flat cut with a
   brushed-steel fitting, like a shop display leg.
   Built in the sock's curve space: add it to the sock group.
   ========================================================= */
import * as THREE from 'three';
import { smoothstep } from './engine.js';

const bump = (x, c, w) => Math.exp(-((x - c) * (x - c)) / (2 * w * w));
const TAU = Math.PI * 2;
const cache = new Map();
let legMat = null, steelMat = null, holeMat = null;

export const LEG_COLOUR = '#d6d1c8';

/** radius of the form above the cuff: rc = radius at the cuff for this angle, h = height above the cuff,
    th = angle around (0 = shin, π = calf, ±π/2 = sides) */
function profile(rc, h, above, th) {
  const k = h / above, c = Math.cos(th), sn = Math.sin(th);
  const back = Math.max(0, -c), front = Math.max(0, c);
  let r = rc + 0.03 * smoothstep(0, 0.5, k) - 0.02 * smoothstep(0.6, 1, k);              // swells, then eases toward the knee
  r += Math.pow(back, 1.4) * (0.036 * smoothstep(0, 0.18, k) + 0.065 * bump(k, 0.55, 0.26) * smoothstep(0.1, 0.45, k)); // calf
  r += 0.012 * sn * sn * bump(k, 0.5, 0.3) * smoothstep(0, 0.3, k);                       // a little wider at the sides
  r -= 0.012 * front * front * smoothstep(0, 0.4, k);                                     // flatter shin
  return r;
}

/**
 * geo: from sockGeometry()
 *   above   how far the form carries on above the cuff (the sock's leg is ~2.2 long)
 *   from    how deep inside the sock it starts (fraction of the sock's length)
 *   inset   gap to the fabric so the ribs never show the form through
 */
export function legFormGeometry(geo, { above = 1.0, from = 0.22, inset = 0.011, around = 96, fillet = 0.036 } = {}) {
  const key = `${geo.detail}|${above}|${from}|${inset}|${around}`;
  if (cache.has(key)) return cache.get(key);
  const T0 = geo.topTangent.clone().normalize();                 // points down the leg
  const up = T0.clone().negate();
  const N0 = new THREE.Vector3(-T0.y, T0.x, 0).normalize();      // front of the leg (same frame as the sock at the cuff)
  const Z = new THREE.Vector3(0, 0, 1);
  const top = geo.topPoint.clone();
  // per-angle radius of the cuff (the sock's top ring), pulled in by the fabric gap
  const rc = [], tmpV = new THREE.Vector3();
  for (let j = 0; j <= around; j++) rc.push(geo.surfaceAt(j / around, 0, tmpV).distanceTo(top) - inset);

  const rings = [];        // { pts: Vector3[around+1], ao }
  const P = new THREE.Vector3(), S = new THREE.Vector3(), d = new THREE.Vector3();
  // 1) inside the sock: the sock's smooth surface pulled in by `inset`
  const nIn = Math.max(12, Math.round(from / 0.005));
  for (let i = 0; i <= nIn; i++) {
    const s = from * (1 - i / nIn);
    geo.curve.getPointAt(s, P);
    const pts = [];
    for (let j = 0; j <= around; j++) {
      geo.surfaceAt(j / around, s, S);
      d.copy(S).sub(P); const len = d.length();
      pts.push(P.clone().addScaledVector(d, Math.max(0, len - inset) / len));
    }
    rings.push({ pts, ao: 0.5 });
  }
  // 2) above the cuff: calf, then a softened flat cut
  const dir = (th, out) => out.copy(N0).multiplyScalar(Math.cos(th)).addScaledVector(Z, Math.sin(th));
  const hTop = above - fillet, nUp = 44;
  for (let i = 1; i <= nUp; i++) {
    const h = hTop * i / nUp;
    P.copy(top).addScaledVector(up, h);
    const pts = [];
    for (let j = 0; j <= around; j++) {
      const th = (j / around) * TAU;
      pts.push(P.clone().addScaledVector(dir(th, d), profile(rc[j], h, above, th)));
    }
    rings.push({ pts, ao: 1 - 0.42 * (1 - smoothstep(0, 0.085, h)) });   // contact shadow above the welt
  }
  const nF = 9;
  for (let i = 1; i <= nF; i++) {
    const ph = (i / nF) * Math.PI / 2;
    P.copy(top).addScaledVector(up, hTop + fillet * Math.sin(ph));
    const pts = [];
    for (let j = 0; j <= around; j++) {
      const th = (j / around) * TAU;
      pts.push(P.clone().addScaledVector(dir(th, d), profile(rc[j], hTop, above, th) - fillet + fillet * Math.cos(ph)));
    }
    rings.push({ pts, ao: 1 });
  }
  const nT = 5;
  P.copy(top).addScaledVector(up, above);
  for (let i = 1; i <= nT; i++) {
    const f = 1 - i / nT;
    const pts = [];
    for (let j = 0; j <= around; j++) {
      const th = (j / around) * TAU;
      pts.push(P.clone().addScaledVector(dir(th, d), (profile(rc[j], hTop, above, th) - fillet) * f));
    }
    rings.push({ pts, ao: 1 });
  }

  const W = around + 1, N = rings.length * W;
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  rings.forEach((rg, i) => rg.pts.forEach((p, j) => {
    const k = (i * W + j) * 3;
    pos[k] = p.x; pos[k + 1] = p.y; pos[k + 2] = p.z;
    col[k] = col[k + 1] = col[k + 2] = rg.ao;
  }));
  const idx = [];
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < around; j++) {
    const a = i * W + j, b = a + W;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // winding must face outward (probe a ring just above the cuff)
  const probe = (nIn + 6) * W + Math.round(around / 4);
  const n0 = new THREE.Vector3().fromBufferAttribute(g.attributes.normal, probe);
  const p0 = new THREE.Vector3().fromBufferAttribute(g.attributes.position, probe);
  const axis = top.clone().addScaledVector(up, (6 / nUp) * hTop);
  if (n0.dot(p0.sub(axis)) < 0) {
    for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
    g.setIndex(idx); g.computeVertexNormals();
  }
  // weld normals across the seam
  const nrm = g.attributes.normal.array;
  for (let i = 0; i < rings.length; i++) {
    const a0 = i * W * 3, a1 = (i * W + around) * 3;
    for (let c = 0; c < 3; c++) { const m = (nrm[a0 + c] + nrm[a1 + c]) / 2; nrm[a0 + c] = nrm[a1 + c] = m; }
  }
  g.computeBoundingSphere();
  const out = { geometry: g, topCentre: P.clone(), up: up.clone(), above };
  cache.set(key, out);
  return out;
}

/** The form as a group: satin body + a brushed-steel fitting on the cut. */
export function createLegForm(geo, opts = {}) {
  const f = legFormGeometry(geo, opts);
  if (!legMat) {
    legMat = new THREE.MeshPhysicalMaterial({
      color: LEG_COLOUR, vertexColors: true, roughness: 0.4, metalness: 0,
      clearcoat: 0.45, clearcoatRoughness: 0.38, envMapIntensity: 0.95
    });
    steelMat = new THREE.MeshStandardMaterial({ color: '#c9ccd2', metalness: 1, roughness: 0.3, envMapIntensity: 1.1 });
    holeMat = new THREE.MeshStandardMaterial({ color: '#2a2b30', metalness: 0.6, roughness: 0.5 });
  }
  const group = new THREE.Group();
  group.name = 'legForm';
  const body = new THREE.Mesh(f.geometry, legMat);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), f.up);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.118, 0.012, 64), steelMat);
  plate.position.copy(f.topCentre).addScaledVector(f.up, 0.004); plate.quaternion.copy(q);
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.004, 32), holeMat);
  hole.position.copy(f.topCentre).addScaledVector(f.up, 0.0105); hole.quaternion.copy(q);
  group.add(body, plate, hole);
  group.userData = { body, plate, material: legMat };
  return group;
}
