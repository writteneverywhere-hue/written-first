/* =========================================================
   Procedural 3D crew sock
   A tube swept along an L-shaped curve (leg → heel → foot → toe)
   with a varying, elliptical cross-section and a heel cup.

   The surface is a procedural knit shader (no baked textures):
   a folded welt cuff, 32 deep ribs down the leg, V-shaped knit
   stitches, terry cushioning on heel / sole / toe, a mesh panel
   on the instep, linking seams, and the Written signature as
   raised satin-stitch embroidery with the diamond in the thread
   colour. Colourway changes are just uniforms, so they can be
   animated as a dye line that sweeps down the sock.
   ========================================================= */
import * as THREE from 'three';
import { ribNormal } from './materials.js';
import { smoothstep } from './engine.js';
import { SOCK_BASES, THREADS } from '../data.js';

const bump = (x, c, w) => Math.exp(-((x - c) * (x - c)) / (2 * w * w));
const RIBS = 40;

/* Side profile of a sock on an invisible foot standing on tiptoe (as in the product mockup): a straight leg,
   the heel raised, the foot sloping down to the ball, the toes bent back up to lie flat on the ground
   (tilt the whole sock TIPTOE_TILT forward and they do). x = forward, y = up. */
export const TIPTOE_TILT = 0.29;
const PROFILE = [
  [0, 2.2], [0, 1.6], [0, 1.05], [0.012, 0.8], [0.06, 0.58], [0.18, 0.39], [0.37, 0.25], [0.6, 0.1], [0.86, -0.01], [1.05, -0.07], [1.22, -0.045], [1.4, 0.03], [1.58, 0.115]
];
const CURVE = new THREE.CatmullRomCurve3(PROFILE.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
const sNear = (x, y) => {                       // arc-length fraction of the profile point nearest (x, y)
  let best = 0, bd = 1e9; const p = new THREE.Vector3();
  for (let i = 0; i <= 2000; i++) { CURVE.getPointAt(i / 2000, p); const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; best = i / 2000; } }
  return best;
};
/** landmarks along the sock (s: 0 = cuff edge → 1 = toe tip) */
export const S = {
  welt: sNear(0, 1.94),         // bottom of the folded cuff
  ankle: sNear(0, 0.84),        // the line where the leg ribs end
  heel: sNear(0.1, 0.5),        // the turn of the heel
  arch: sNear(0.5, 0.14),       // middle of the arch
  ball: sNear(1.05, -0.07),     // where the toes bend
  toe: sNear(1.3, -0.01)        // the toe seam
};
S.band = S.ankle + 0.022;       // plain band under the ribs
S.heelEnd = S.heel + 0.085;     // where the heel pocket runs out under the foot
S.leg = (S.welt + S.ankle) / 2;
const LEG0 = S.welt, LEG1 = S.ankle;
// the embroidery sits high on the outer side of the leg; seen from that side the foot points left, as in the mockup
export const LOGO = { u: 0.75, s: sNear(0, 1.6), hu: 0.1 };    // embroidery centre (u around, s along) and half-width in u
/** the embroidered diamond is bigger than the drawn logo's (as on the real socks): scale k about the drawn
    diamond's centre c0, moved by (dx, dy) — viewBox units; keep in step with tools/bake_embroidery.py */
export const EMB_DIA = { k: 2.15, dx: 27, dy: -3, c0: [921.97, 209.66] };
EMB_DIA.c = [EMB_DIA.c0[0] + EMB_DIA.dx, EMB_DIA.c0[1] + EMB_DIA.dy];
/** a point of the drawn diamond → the same point of the embroidered one */
export const embDiamondPoint = (x, y) => [EMB_DIA.c[0] + (x - EMB_DIA.c0[0]) * EMB_DIA.k, EMB_DIA.c[1] + (y - EMB_DIA.c0[1]) * EMB_DIA.k];

const geoCache = new Map();                // one geometry per detail level

// the shape formulas are written against fixed landmarks (K): map the real s onto them piecewise
const K = { welt: 0.064, ankle: 0.457, heel: 0.56, ball: 0.8, toe: 0.893 };
const KS = [[0, 0], [S.welt, K.welt], [S.ankle, K.ankle], [S.heel, K.heel], [S.ball, K.ball], [1, 1]];
function toK(s) {
  for (let i = 1; i < KS.length; i++) if (s <= KS[i][0] || i === KS.length - 1) {
    const [a0, b0] = KS[i - 1], [a1, b1] = KS[i];
    return b0 + (b1 - b0) * Math.min(1, Math.max(0, (s - a0) / (a1 - a0)));
  }
  return 1;
}

function radiusAt(s) {
  const k = toK(s);
  let r = 0.35 - 0.045 * smoothstep(0.1, 0.44, k);           // the leg narrows a little to the ankle
  r += 0.011 * (1 - smoothstep(K.welt - 0.012, K.welt + 0.008, k));   // the folded cuff is thicker
  r -= 0.012 * Math.pow(1 - smoothstep(0.0, 0.014, k), 2);   // its top edge rolls in
  r += 0.012 * bump(k, 0.56, 0.06);                          // heel fullness
  r -= 0.022 * smoothstep(0.62, 0.74, k);                    // the foot is a little slimmer than the leg
  r += 0.006 * bump(k, 0.8, 0.08);                           // ball of the foot
  r -= 0.03 * smoothstep(0.78, 1.0, k);
  const toeK = k > 0.88 ? (k - 0.88) / 0.12 : 0;
  return r * Math.pow(Math.max(0, 1 - toeK * toeK), 0.42);   // rounded toe cap
}

/* The sock as worn on a foot: one cross-section function shared by the mesh and surfaceAt.
   th = 0 is the front (shin, then the top of the foot), π the back (calf, heel, sole), π/2 the outer side. */
const Zax = new THREE.Vector3(0, 0, 1);
const heelDir = new THREE.Vector3(-1, -0.42, 0).normalize();
const _d = new THREE.Vector3(), _dn = new THREE.Vector3();
function sectionPoint(s, th, P, Nip, out) {
  const k = toK(s);
  const c = Math.cos(th), sn = Math.sin(th);
  const foot = smoothstep(0.52, 0.68, k);
  const instep = smoothstep(0.54, 0.65, k) * (1 - smoothstep(0.66, 0.95, k));
  const aTop = 1 + 0.08 * instep - 0.4 * smoothstep(0.72, 1.0, k);   // the top of the foot rises to the ankle, thins to the toes
  const aBot = 1 - 0.14 * foot + 0.03 * bump(k, 0.8, 0.07);           // flat sole, padded under the ball
  const b = 1 + 0.12 * foot + 0.06 * bump(k, 0.8, 0.06);              // widest across the ball
  _d.copy(Nip).multiplyScalar(c * (c > 0 ? aTop : aBot)).addScaledVector(Zax, sn * b);
  _dn.copy(_d).normalize();
  const back = Math.max(0, -c);
  let rr = radiusAt(s);
  rr += 0.165 * bump(k, 0.56, 0.066) * Math.pow(Math.max(0, _dn.dot(heelDir)), 1.6);          // heel
  rr -= 0.012 * bump(k, 0.455, 0.045) * Math.pow(back, 2.5) * (1 - foot);                     // Achilles: the hollow above the heel
  rr += 0.014 * (bump(k, 0.515, 0.022) * Math.pow(Math.max(0, sn), 8) + bump(k, 0.5, 0.022) * Math.pow(Math.max(0, -sn), 8)); // ankle bones
  rr += 0.02 * Math.pow(back, 1.5) * smoothstep(0.1, 0.16, k) * (1 - smoothstep(0.2, 0.4, k)); // the calf starts under the cuff
  return out.copy(P).addScaledVector(_d, rr);
}

export function sockGeometry(detail = 1) {
  if (geoCache.has(detail)) return geoCache.get(detail);
  const curve = CURVE;
  const along = Math.round(260 * detail), around = Math.round(RIBS * 4 * detail);
  const L = curve.getLength();

  const N = (along + 1) * (around + 1);
  const pos = new Float32Array(N * 3), smooth = new Float32Array(N * 3), uv = new Float32Array(N * 2);
  const P = new THREE.Vector3(), T = new THREE.Vector3(), Nip = new THREE.Vector3(), sp = new THREE.Vector3(), off = new THREE.Vector3();
  const patchHs = (2 * LOGO.hu * 2 * Math.PI * radiusAt(LOGO.s) / LOGO_ASPECT) / 2 / L;   // the patch's half-height in s
  let k = 0, q = 0;
  for (let i = 0; i <= along; i++) {
    const s = i / along;
    curve.getPointAt(s, P);
    curve.getTangentAt(s, T);
    Nip.set(-T.y, T.x, 0).normalize();          // in-plane normal: front of the leg, top of the foot
    const rib0 = smoothstep(LEG0 - 0.004, LEG0 + 0.01, s) * (1 - smoothstep(LEG1 - 0.04, LEG1 + 0.02, s));
    // the embroidery presses the ribs flat under it (a rib ridge would otherwise hide its edge at a glancing angle)
    const inS = 1 - smoothstep(patchHs, patchHs * 1.5, Math.abs(s - LOGO.s));
    for (let j = 0; j <= around; j++) {
      const th = (j / around) * Math.PI * 2;
      const du = Math.abs(((j / around - LOGO.u + 1.5) % 1) - 0.5);
      const rib = rib0 * (1 - inS * (1 - smoothstep(LOGO.hu * 1.02, LOGO.hu * 1.3, du)));
      // the smooth surface drives the shading; the ribbed one only shapes the silhouette
      sectionPoint(s, th, P, Nip, sp);
      smooth[k] = sp.x; smooth[k + 1] = sp.y; smooth[k + 2] = sp.z;
      const rib01 = smoothstep(0.06, 0.5, 0.5 + 0.5 * Math.cos(th * RIBS));
      off.copy(sp).sub(P); const rr = off.length();
      void rib; void rib01; void rr;   // (the ribs are shading only: fine ribs in the mesh alias into dots at a distance)
      pos[k++] = P.x + off.x; pos[k++] = P.y + off.y; pos[k++] = P.z + off.z;
      uv[q++] = j / around; uv[q++] = 1 - s;
    }
  }
  const idx = [];
  for (let i = 0; i < along; i++) for (let j = 0; j < around; j++) {
    const a0 = i * (around + 1) + j, b0 = a0 + around + 1;
    idx.push(a0, b0, a0 + 1, b0, b0 + 1, a0 + 1);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(smooth, 3));
  sg.setIndex(idx);
  sg.computeVertexNormals();
  // make sure the winding faces outward
  const probe = Math.round(around / 4) + (around + 1) * 30;
  const n0 = new THREE.Vector3().fromBufferAttribute(sg.attributes.normal, probe);
  const p0 = new THREE.Vector3().fromBufferAttribute(sg.attributes.position, probe);
  if (n0.dot(p0.sub(curve.getPointAt(30 / along))) < 0) {
    for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
    sg.setIndex(idx); sg.computeVertexNormals();
  }
  // weld the normals across the u = 0 / 1 seam so it doesn't show as a crease
  const nrm = sg.attributes.normal.array;
  for (let i = 0; i <= along; i++) {
    const a0 = i * (around + 1) * 3, a1 = (i * (around + 1) + around) * 3;
    for (let c = 0; c < 3; c++) { const m = (nrm[a0 + c] + nrm[a1 + c]) / 2; nrm[a0 + c] = nrm[a1 + c] = m; }
  }
  // the inside, seen through the open cuff: light falls off quickly below the rim (only the inner material uses it)
  const col = new Float32Array(N * 3);
  for (let i = 0; i <= along; i++) {
    const s = i / along;
    const lit = 0.07 + 0.36 * Math.exp(-s / 0.03) + 0.3 * Math.exp(-s / 0.1);
    for (let j = 0; j <= around; j++) { const c = (i * (around + 1) + j) * 3; col[c] = col[c + 1] = col[c + 2] = lit; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', sg.attributes.normal);
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  // physical size of the embroidery patch (the logo texture is padded to aspect LOGO_ASPECT)
  const C = 2 * Math.PI * radiusAt(LOGO.s);
  const logoW = 2 * LOGO.hu * C;
  const logoHs = (logoW / LOGO_ASPECT) / 2 / L;
  // smooth surface point at (u around, s along) — same formula as the mesh, without ribs
  const sP = new THREE.Vector3(), sT = new THREE.Vector3(), sN = new THREE.Vector3();
  function surfaceAt(u, s, out) {
    s = Math.min(1, Math.max(0, s));
    curve.getPointAt(s, sP); curve.getTangentAt(s, sT);
    sN.set(-sT.y, sT.x, 0).normalize();
    return sectionPoint(s, u * Math.PI * 2, sP, sN, out);
  }
  /** logo viewBox point (951.6 × 407.8) → (u, s) on the sock */
  const lr = { u: LOGO.u, s: LOGO.s, hu: LOGO.hu, hs: logoHs };
  function logoToUS(vx, vy) {
    const lpx = LOGO_PAD + vx * (1 - 2 * LOGO_PAD) / 951.6;
    const lpy = 1 - (LOGO_ASPECT_OY + vy * LOGO_ASPECT_SC);
    return { u: lr.u + (0.5 - lpx) * 2 * lr.hu, s: lr.s - (lpy - 0.5) * 2 * lr.hs };
  }
  const out = {
    detail, geometry: g, curve, length: L, circumference: 2 * Math.PI * 0.33, S,
    logoU: LOGO.u, logoRect: new THREE.Vector4(LOGO.u, LOGO.s, LOGO.hu, logoHs),
    topRadius: radiusAt(0) + 0.002, topPoint: curve.getPointAt(0), topTangent: curve.getTangentAt(0),
    surfaceAt, logoToUS
  };
  geoCache.set(detail, out);
  return out;
}

/* ---------------- embroidery: maps baked from the logo (see README) ----------------
   emb-n: tangent-space normals of raised satin stitching (image x right, y up)
   emb-m: R = script coverage, G = diamond coverage, B = stitch order (0 → 1)
   Layout: the logo sits inside 6% padding on a 2560 × 1273 canvas. */
const LOGO_PAD = 0.06;
const LOGO_ASPECT = 2560 / 1273;
// viewBox y → texture v (top-down) inside the padded canvas
const LOGO_ASPECT_SC = (1 - 2 * LOGO_PAD) * 2560 / 951.6 / 1273;              // per viewBox unit
const LOGO_ASPECT_OY = (1273 - 407.8 * (1 - 2 * LOGO_PAD) * 2560 / 951.6) / 2 / 1273;
let embTex = null;
function embroideryMaps() {
  if (embTex) return embTex;
  const loader = new THREE.TextureLoader();
  const load = (f, cs) => loader.loadAsync(new URL(`../../img/${f}`, import.meta.url).href).then(t => {
    t.colorSpace = cs; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
  });
  embTex = Promise.all([load('emb-n.webp', THREE.NoColorSpace), load('emb-m.webp', THREE.NoColorSpace), load('emb-d.webp', THREE.NoColorSpace)]);
  return embTex;
}

/* ---------------- procedural knit shader ---------------- */
const f = (x) => x.toFixed(4);
const FRAG_HEAD = /* glsl */`
uniform vec3 uBaseA; uniform vec3 uBaseB;
uniform vec3 uInkA; uniform vec3 uInkB;
uniform vec3 uThreadA; uniform vec3 uThreadB;
uniform float uMetalA; uniform float uMetalB;
uniform float uDarkA; uniform float uDarkB;
uniform float uSweep;
uniform float uC; uniform float uL;
uniform sampler2D uEmbN; uniform sampler2D uEmbM; uniform sampler2D uEmbD; uniform vec4 uLogoRect; uniform float uStitch;
varying vec2 vSockUv;

float sk_hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float sk_noise(vec2 p, float per){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  vec2 j = i + 1.0; i.x = mod(i.x, per); j.x = mod(j.x, per);
  return mix(mix(sk_hash(i), sk_hash(vec2(j.x, i.y)), f.x), mix(sk_hash(vec2(i.x, j.y)), sk_hash(j), f.x), f.y);
}
float sk_ud(float u, float c){ float d = abs(u - c); return min(d, 1.0 - d); }
// satin: a polished thread reflects in a band across its length (strong when the light-view half vector is
// perpendicular to the thread), so stitches running different ways shine differently
float sk_satin(vec3 T, vec3 N, vec3 V, vec3 L){
  vec3 H = normalize(L + V);
  float th = dot(T, H);
  float sn = sqrt(max(0.0, 1.0 - th * th));
  return max(dot(N, L), 0.0) * (0.8 * pow(sn, 64.0) + 0.17 * pow(sn, 8.0));
}
float sk_band(float x, float a, float b, float w){ return smoothstep(a - w, a + w, x) * (1.0 - smoothstep(b - w, b + w, x)); }
// one knit stitch: two slanted loops forming a V (cell coords)
float sk_knit(vec2 p){
  vec2 c = vec2(fract(p.x) - 0.5, fract(p.y) - 0.5);
  vec2 q1 = c - vec2(-0.21, 0.0), q2 = c - vec2(0.21, 0.0);
  vec2 d1 = vec2(dot(q1, vec2(0.95, -0.31)), dot(q1, vec2(0.31, 0.95))) / vec2(0.22, 0.6);
  vec2 d2 = vec2(dot(q2, vec2(0.95, 0.31)), dot(q2, vec2(-0.31, 0.95))) / vec2(0.22, 0.6);
  float l = max(max(0.0, 1.0 - dot(d1, d1)), max(0.0, 1.0 - dot(d2, d2)));
  return l * l * (3.0 - 2.0 * l);
}
struct SockF { float h; float rib; float leg; float knit; float terry; float hole; float mesh; float seam; vec3 em; float vis; vec2 lp; float inside; };
SockF sockFields(vec2 uv, vec3 fade){
  SockF f;
  float u = uv.x, s = 1.0 - uv.y;
  float front = sk_ud(u, 0.0), backd = sk_ud(u, 0.5);        // distance around from the front / the back (0 … 0.5)
  float welt = 1.0 - smoothstep(${f(S.welt - 0.004)}, ${f(S.welt + 0.002)}, s);
  float legz = sk_band(s, ${f(S.welt)}, ${f(S.ankle)}, 0.003);
  // the heel pocket: a gore that runs from the front of the ankle down and back under the heel
  float gk = clamp((s - ${f(S.band)}) / ${f(S.heelEnd - S.band)}, 0.0, 1.0);
  float gw = mix(0.36, 0.05, pow(gk, 0.8));                  // half-width of the pocket around the back
  float inFoot = smoothstep(${f(S.band - 0.003)}, ${f(S.band + 0.003)}, s);
  float pocket = inFoot * (1.0 - smoothstep(${f(S.heelEnd - 0.006)}, ${f(S.heelEnd)}, s)) * (1.0 - smoothstep(gw - 0.004, gw + 0.004, backd));
  float gore = inFoot * (1.0 - smoothstep(${f(S.heelEnd - 0.004)}, ${f(S.heelEnd + 0.004)}, s)) * (1.0 - smoothstep(0.0, 0.006, abs(backd - gw)));
  // mesh: the top of the foot from the ankle to the toes, wide at the ankle where it meets the gore
  float mw = max(0.135, (0.5 - gw - 0.035) * (1.0 - smoothstep(${f(S.heel)}, ${f(S.heelEnd)}, s)));
  float meshz = inFoot * (1.0 - smoothstep(${f(S.toe - 0.03)}, ${f(S.toe - 0.018)}, s)) * (1.0 - smoothstep(mw - 0.006, mw + 0.006, front)) * (1.0 - pocket);
  float toez = smoothstep(${f(S.toe - 0.004)}, ${f(S.toe + 0.004)}, s);
  // the arch band: ribbed like the leg, round the sides and under the foot
  float archz = inFoot * (1.0 - smoothstep(${f(S.ball - 0.05)}, ${f(S.ball - 0.03)}, s)) * (1.0 - pocket) * smoothstep(mw + 0.004, mw + 0.02, front);
  f.leg = max(legz, archz);
  float ribc = 0.5 + 0.5 * cos(6.2831853 * ${RIBS.toFixed(1)} * u);
  // broad flat ribs with a narrow groove between; the groove is filtered to the pixel so it never breaks into dashes
  float gd = abs(fract(${RIBS.toFixed(1)} * u) - 0.5);
  float rw = max(0.035, fade.z * 0.9);
  float fz = smoothstep(0.1, 0.34, fade.z);
  f.rib = mix(smoothstep(0.07 - rw, 0.07 + rw, gd), 0.86, fz);
  float h = 0.0036 * f.rib * legz + 0.003 * f.rib * archz;
  h += 0.003 * mix(smoothstep(0.0, 0.5, ribc), 0.7, fz) * welt;   // the cuff: the same ribs, softer
  // grooves: under the cuff, the ankle line and the band under it, the gore, the toe linking seam, the mesh's edge
  float sw = 1.0 - smoothstep(0.0, 0.004, abs(s - ${f(S.welt)}));
  float sa = max(0.8 * (1.0 - smoothstep(0.0, 0.0022, abs(s - ${f(S.ankle)}))), 0.45 * (1.0 - smoothstep(0.0, 0.0018, abs(s - ${f(S.band)}))));
  float st = (1.0 - smoothstep(0.0, 0.0022, abs(s - ${f(S.toe)}))) * (1.0 - smoothstep(0.3, 0.36, front));
  float sm = inFoot * (1.0 - toez) * (1.0 - smoothstep(0.0, 0.0035, abs(front - mw))) * (1.0 - pocket) * 0.6;
  f.seam = max(max(max(sw, sa), max(st, gore * 0.45)), sm);
  h -= 0.0042 * f.seam;
  // knit stitches: six wales per rib, fine rows
  f.knit = sk_knit(vec2(u * ${(RIBS * 6).toFixed(1)}, s * uL / 0.0062));
  h += 0.00045 * f.knit * fade.x;
  // terry cushioning: the heel pocket, the sole under the ball, the toe
  float sole = sk_band(s, ${f(S.heelEnd)}, ${f(S.toe)}, 0.012) * (1.0 - smoothstep(0.1, 0.14, backd)) * (1.0 - archz);
  f.terry = max(max(pocket, sole), toez);
  h += 0.00025 * f.terry * sk_noise(vec2(u * 320.0, s * uL * 170.0), 320.0) * fade.y;
  h += 0.0012 * pocket;
  // mesh: staggered rows of tiny holes; a single row of them follows the gore
  f.mesh = max(meshz, gore * 0.9);
  vec2 mp = vec2(u * ${(RIBS * 4).toFixed(1)}, s * uL / 0.0115);
  mp.x += 0.5 * mod(floor(mp.y), 2.0);
  f.hole = 1.0 - smoothstep(0.2, 0.36, length(fract(mp) - 0.5));
  h -= 0.003 * f.hole * f.mesh * fade.y;
  // embroidery (stitched up to uStitch in needle order)
  vec2 lp = vec2(0.5 - (u - uLogoRect.x) / (2.0 * uLogoRect.z), 0.5 - (s - uLogoRect.y) / (2.0 * uLogoRect.w));
  float inside = step(0.0, lp.x) * step(lp.x, 1.0) * step(0.0, lp.y) * step(lp.y, 1.0);
  f.lp = clamp(lp, 0.0, 1.0);
  f.inside = inside;
  f.em = texture2D(uEmbM, f.lp).rgb * inside;
  float done = 1.0 - smoothstep(uStitch - 0.004, uStitch + 0.004, f.em.b);
  f.vis = max(f.em.r, f.em.g) * done;
  f.h = h;                                  // (the stitching hides the knit; flattening it left a ridge at the edge)
  return f;
}
`;

const FRAG_MAP = /* glsl */`
float sk_dv = length(vec2(dFdx(vSockUv.y), dFdy(vSockUv.y))) * uL;     // physical length per pixel
float sk_du = min(length(vec2(dFdx(vSockUv.x), dFdy(vSockUv.x))), 0.02) * ${RIBS.toFixed(1)};   // rib periods per pixel
vec3 sk_fade = vec3(1.0 - smoothstep(0.2, 0.45, sk_dv / 0.0072), 1.0 - smoothstep(0.2, 0.5, max(sk_dv / 0.0115, sk_du * 4.0)), sk_du);
SockF sk = sockFields(vSockUv, sk_fade);
float sk_s = 1.0 - vSockUv.y;
float sk_front = sk_s + 0.012 * sin(vSockUv.x * 6.2831853 * 3.0 + sk_s * 31.0) + 0.006 * sin(vSockUv.x * 6.2831853 * 7.0 - sk_s * 17.0);
float sk_new = 1.0 - smoothstep(uSweep - 0.012, uSweep + 0.012, sk_front);
vec3 sk_base = mix(uBaseA, uBaseB, sk_new);
vec3 sk_ink = mix(uInkA, uInkB, sk_new);
vec3 sk_thr = mix(uThreadA, uThreadB, sk_new);
float sk_dark = mix(uDarkA, uDarkB, sk_new);
float sk_flat = 1.0 - smoothstep(0.5, 1.0, sk.vis);
vec3 sk_en = texture2D(uEmbN, sk.lp).xyz * 2.0 - 1.0;   // embroidery normal (image space)
float sk_ao = 1.0;
sk_ao *= 1.0 - mix(0.1, 0.4, sk_dark) * (1.0 - sk.rib) * sk.leg * sk_flat;
// (far away the stitches average out to a soft tone instead of vanishing, so the knit never reads as plastic)
sk_ao *= 1.0 - mix(0.06, 0.22, sk_dark) * mix(0.55, 1.0 - sk.knit, sk_fade.x) * sk_flat;
sk_ao *= 1.0 - mix(0.17, 0.75 * sk.hole, sk_fade.y) * sk.mesh * sk_flat;
sk_ao *= 1.0 - 0.22 * sk.seam;
vec4 sk_ed = mix(vec4(0.5, 0.5, 0.5, 1.0), texture2D(uEmbD, sk.lp), sk.inside);   // thread direction, brightness, occlusion
float sk_doneNear = (1.0 - smoothstep(uStitch - 0.004, uStitch + 0.004, sk.em.b)) * sk.inside;
float sk_occ = mix(1.0, sk_ed.a, sk_doneNear);
vec3 sk_col = sk_base * sk_ao * sk_occ;
sk_col = mix(sk_col, sk_col * mix(0.975, 1.2, sk_dark), sk.terry);
float sk_done = 1.0 - smoothstep(uStitch - 0.004, uStitch + 0.004, sk.em.b);
float sk_cav = 0.62 + 0.38 * smoothstep(0.55, 1.0, sk_en.z);           // threads darken where they dive
float sk_edge = mix(0.6, 1.0, smoothstep(0.35, 0.95, max(sk.em.r, sk.em.g)));   // thread dives into the knit at its edge
sk_col = mix(sk_col, sk_ink * sk_cav * mix(0.7, 1.2, sk_ed.b) * sk_occ * sk_edge, sk.em.r * sk_done);
sk_col = mix(sk_col, sk_thr * (0.6 + 0.4 * sk_cav) * (0.06 + 1.1 * pow(sk_ed.b, 1.35)) * sk_occ * sk_edge, sk.em.g * sk_done);
diffuseColor.rgb = sk_col;
float sk_emb = sk.vis;
// the stitching front glows in the thread colour while the needle works
float sk_front_st = (1.0 - smoothstep(0.0, 0.012, abs(sk.em.b - uStitch))) * max(sk.em.r, sk.em.g) * step(uStitch, 0.999) * step(0.001, uStitch);
totalEmissiveRadiance += (mix(sk_ink, uThreadB, step(sk.em.r, sk.em.g)) * 1.6 + 0.08) * sk_front_st;
float sk_line = (1.0 - smoothstep(0.0, 0.02, abs(sk_front - uSweep))) * step(-0.05, uSweep) * step(uSweep, 1.05);
totalEmissiveRadiance += (uThreadB + 0.15) * sk_line * 2.2;
`;

const FRAG_NORMAL = /* glsl */`
#ifdef USE_NORMALMAP_TANGENTSPACE
{
  float e = 0.00035;
  float hu = sockFields(vSockUv + vec2(e, 0.0), sk_fade).h;
  float hv = sockFields(vSockUv + vec2(0.0, e), sk_fade).h;
  vec3 mapN = normalize(vec3(-(hu - sk.h) / (e * uC), -(hv - sk.h) / (e * uL), 1.0));
  vec3 embN = normalize(vec3(-sk_en.x, sk_en.y, sk_en.z));      // image x runs against +u
  mapN = normalize(mix(mapN, embN, smoothstep(0.35, 0.85, sk.vis)));
  mapN.xy *= normalScale;
  normal = normalize(tbn * mapN);
}
#endif
`;

const FRAG_SATIN = /* glsl */`
#if NUM_DIR_LIGHTS > 0 && defined( USE_NORMALMAP_TANGENTSPACE )
{
  vec2 sk_d2 = sk_ed.rg * 2.0 - 1.0;                 // doubled-angle thread direction (tangent space)
  float sk_dl = length(sk_d2);
  if (sk_emb > 0.01 && sk_dl > 0.04) {
    float sk_a = 0.5 * atan(sk_d2.y, sk_d2.x);
    vec3 sk_T = normalize(tbn[0] * cos(sk_a) + tbn[1] * sin(sk_a));
    sk_T = normalize(sk_T - normal * dot(sk_T, normal));
    vec3 sk_V = normalize(vViewPosition);
    vec3 sk_sat = vec3(0.0);
    #pragma unroll_loop_start
    for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
      sk_sat += sk_satin(sk_T, normal, sk_V, directionalLights[ i ].direction) * directionalLights[ i ].color;
    }
    #pragma unroll_loop_end
    float sk_isD = step(sk.em.r, sk.em.g);
    vec3 sk_tint = mix(vec3(0.85), mix(vec3(1.0), sk_thr, 0.82), sk_isD);
    outgoingLight += sk_sat * sk_tint * mix(0.32, 0.62, sk_isD) * sk_emb * min(1.0, sk_dl * 1.6) * (0.2 + 1.6 * sk_ed.b * sk_ed.b) * sk_occ;
  }
}
#endif
`;

let flatNormal = null, hemRib = null;
function colours(baseKey, threadKey) {
  const B = SOCK_BASES[baseKey], T = THREADS[threadKey];
  return {
    base: new THREE.Color(B.base), ink: new THREE.Color(B.ink), thread: new THREE.Color(T.hex),
    dark: baseKey === 'black' ? 1 : 0, metal: threadKey === 'gun-metallic' ? 0.85 : 0, sheen: new THREE.Color(B.sheen)
  };
}

export async function sockMaterial(baseKey, threadKey, geo) {
  const [embN, embM, embD] = await embroideryMaps();
  if (!flatNormal) { flatNormal = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); flatNormal.needsUpdate = true; }
  const c = colours(baseKey, threadKey);
  const uniforms = {
    uBaseA: { value: c.base.clone() }, uBaseB: { value: c.base.clone() },
    uInkA: { value: c.ink.clone() }, uInkB: { value: c.ink.clone() },
    uThreadA: { value: c.thread.clone() }, uThreadB: { value: c.thread.clone() },
    uMetalA: { value: c.metal }, uMetalB: { value: c.metal },
    uDarkA: { value: c.dark }, uDarkB: { value: c.dark },
    uSweep: { value: 2 },
    uC: { value: geo.circumference }, uL: { value: geo.length },
    uEmbN: { value: embN }, uEmbM: { value: embM }, uEmbD: { value: embD }, uLogoRect: { value: geo.logoRect }, uStitch: { value: 1 }
  };
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, normalMap: flatNormal, normalScale: new THREE.Vector2(1, 1),
    roughness: 0.9, metalness: 0,
    sheen: baseKey === 'white' ? 0.5 : 1.0, sheenRoughness: 0.55, sheenColor: c.sheen,     // (a white knit keeps its shading)
    envMapIntensity: 1.0
  });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vSockUv;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvSockUv = uv;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_HEAD)
      .replace('#include <map_fragment>', FRAG_MAP)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.78, sk_emb); roughnessFactor = mix(roughnessFactor, 1.0, sk.terry * 0.6);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, mix(uMetalA, uMetalB, sk_new), sk.em.g * sk_done);')
      .replace('#include <normal_fragment_maps>', FRAG_NORMAL)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_SHEEN\nmaterial.sheenColor *= 1.0 - 0.9 * sk_emb;\n#endif')
      .replace('#include <opaque_fragment>', FRAG_SATIN + '#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'written-knit-v7';
  mat.userData.uniforms = uniforms;
  return mat;
}

/** A full sock, shaped as worn (like a ghost-mannequin product shot: the leg is invisible): outer knit,
    the inside falling into shadow below the open cuff, a turned cuff hem. */
const INNER_K = 0.95;
export async function createSock(base = 'white', thread = 'royal-blue', detail = 1) {
  const geo = sockGeometry(detail);
  const group = new THREE.Group();
  const mat = await sockMaterial(base, thread, geo);
  const U = mat.userData.uniforms;
  const outer = new THREE.Mesh(geo.geometry, mat);
  if (!hemRib) hemRib = ribNormal(96, 1);
  const innerMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(SOCK_BASES[base].base).multiplyScalar(INNER_K), vertexColors: true, roughness: 1, side: THREE.BackSide, normalMap: hemRib, normalScale: new THREE.Vector2(0.5, 0.5), envMapIntensity: 0.6 });
  const inner = new THREE.Mesh(geo.geometry, innerMat);
  const hemMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(SOCK_BASES[base].base), roughness: 0.92, sheen: 1, sheenRoughness: 0.55, sheenColor: new THREE.Color(SOCK_BASES[base].sheen), normalMap: hemRib, normalScale: new THREE.Vector2(0.6, 0.6) });
  const hem = new THREE.Mesh(new THREE.TorusGeometry(geo.topRadius - 0.004, 0.013, 12, 192), hemMat);
  hem.position.copy(geo.topPoint);
  hem.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), geo.topTangent);
  group.add(outer, inner, hem);
  // centre on the sock itself
  const box = new THREE.Box3().setFromObject(outer);
  const c = box.getCenter(new THREE.Vector3());
  for (const m of group.children) m.position.sub(c);
  let tween = null;
  group.userData = {
    outer, inner, hem, base, thread, centre: c, geo,
    /** how much of the logo has been embroidered, in needle order (0 → 1) */
    setStitch(v) { U.uStitch.value = v; },
    get stitch() { return U.uStitch.value; },
    /** where the colour dye line is along the sock (0 cuff → 1 toe; ≥ 1.04 when idle) */
    get sweep() { return U.uSweep.value; },
    /** world position of a point of the logo (viewBox units) on the sock's surface */
    embPoint(vx, vy, out = new THREE.Vector3(), lift = 0) {
      const { u, s } = geo.logoToUS(vx, vy);
      geo.surfaceAt(u, s, out);
      if (lift) { const n = new THREE.Vector3(); geo.surfaceAt(u, s, n); n.sub(geo.curve.getPointAt(Math.min(1, Math.max(0, s)))).normalize(); out.addScaledVector(n, lift); }
      out.sub(c);
      return out.applyMatrix4(group.matrixWorld);
    },
    /** Change colourway. animate = a dye line sweeps from cuff to toe in the new thread colour,
        starting after `delay` seconds (the old colours stay on until then). */
    setColorway(b, t, animate = true, delay = 0) {
      const n = colours(b, t);
      // the last colourway becomes the "from" colour (an unfinished sweep is treated as done)
      U.uBaseA.value.copy(U.uBaseB.value); U.uInkA.value.copy(U.uInkB.value); U.uThreadA.value.copy(U.uThreadB.value); U.uMetalA.value = U.uMetalB.value; U.uDarkA.value = U.uDarkB.value;
      U.uBaseB.value.copy(n.base); U.uInkB.value.copy(n.ink); U.uThreadB.value.copy(n.thread); U.uMetalB.value = n.metal; U.uDarkB.value = n.dark;
      const sheenFrom = mat.sheenColor.clone(), innerFrom = innerMat.color.clone(), hemFrom = hemMat.color.clone();
      const sheenKFrom = mat.sheen, sheenKTo = b === 'white' ? 0.5 : 1.0;
      const innerTo = new THREE.Color(SOCK_BASES[b].base).multiplyScalar(INNER_K), hemTo = n.base;
      group.userData.base = b; group.userData.thread = t;
      if (tween) tween.kill?.();
      const finish = () => { mat.sheenColor.copy(n.sheen); mat.sheen = sheenKTo; hemMat.sheenColor.copy(n.sheen); innerMat.color.copy(innerTo); hemMat.color.copy(hemTo); U.uSweep.value = 2; };
      if (!animate || !window.gsap) { finish(); return; }
      const o = { p: -0.06 };
      U.uSweep.value = -0.06;
      tween = window.gsap.to(o, {
        p: 1.12, duration: 1.35, ease: 'power2.inOut', delay,
        onUpdate: () => {
          U.uSweep.value = o.p;
          const k = THREE.MathUtils.clamp(o.p, 0, 1);
          mat.sheenColor.copy(sheenFrom).lerp(n.sheen, k); mat.sheen = sheenKFrom + (sheenKTo - sheenKFrom) * k; hemMat.sheenColor.copy(mat.sheenColor);
          innerMat.color.copy(innerFrom).lerp(innerTo, k);
          hemMat.color.copy(hemFrom).lerp(hemTo, Math.min(1, k * 8));
        },
        onComplete: finish
      });
    }
  };
  return group;
}
