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
import { canvas, logoImage, ribNormal } from './materials.js';
import { smoothstep } from './engine.js';
import { SOCK_BASES, THREADS } from '../data.js';

const bump = (x, c, w) => Math.exp(-((x - c) * (x - c)) / (2 * w * w));
const RIBS = 32;
const LEG0 = 0.064, LEG1 = 0.452;          // ribbed leg runs between the welt and the ankle (in s)
export const LOGO = { u: 0.25, s: 0.128, hu: 0.075 }; // embroidery centre (u around, s along) and half-width in u

const geoCache = new Map();                // one geometry per detail level

function radiusAt(s) {
  let r = 0.3 - 0.034 * smoothstep(0.05, 0.42, s);          // leg tapers to the ankle
  r += 0.011 * (1 - smoothstep(0.05, 0.066, s));             // folded welt is a touch fuller
  r += 0.018 * bump(s, 0.55, 0.05);                          // heel fullness
  r += 0.014 * bump(s, 0.78, 0.07);                          // ball of the foot
  r -= 0.016 * smoothstep(0.84, 0.92, s);
  const toeK = s > 0.88 ? (s - 0.88) / 0.12 : 0;
  return r * Math.sqrt(Math.max(0, 1 - toeK * toeK));       // rounded toe cap
}

export function sockGeometry(detail = 1) {
  if (geoCache.has(detail)) return geoCache.get(detail);
  // side profile of a sock on an invisible foot: leg → heel corner → flat foot → toe
  const pts = [
    [0, 2.2], [0, 1.45], [0.0, 0.74], [0.025, 0.32], [0.15, 0.04], [0.5, -0.09], [0.95, -0.11], [1.32, -0.085], [1.56, -0.03]
  ].map(([x, y]) => new THREE.Vector3(x, y, 0));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const along = Math.round(260 * detail), around = Math.round(RIBS * 4 * detail);
  const L = curve.getLength();
  const Z = new THREE.Vector3(0, 0, 1);

  const N = (along + 1) * (around + 1);
  const pos = new Float32Array(N * 3), smooth = new Float32Array(N * 3), uv = new Float32Array(N * 2);
  const heelDir = new THREE.Vector3(-1, -0.9, 0).normalize();
  const P = new THREE.Vector3(), T = new THREE.Vector3(), Nip = new THREE.Vector3(), d = new THREE.Vector3(), dn = new THREE.Vector3();
  let k = 0, q = 0;
  for (let i = 0; i <= along; i++) {
    const s = i / along;
    curve.getPointAt(s, P);
    curve.getTangentAt(s, T);
    Nip.set(-T.y, T.x, 0).normalize();          // in-plane normal: front of the leg, top of the foot
    const r = radiusAt(s);
    const flat = smoothstep(0.52, 0.68, s);     // the foot is flatter and wider than the leg
    const a = 1 - 0.3 * flat, b = 1 + 0.1 * flat;
    const rib = smoothstep(LEG0 - 0.004, LEG0 + 0.01, s) * (1 - smoothstep(LEG1 - 0.04, LEG1 + 0.02, s));
    for (let j = 0; j <= around; j++) {
      const th = (j / around) * Math.PI * 2;
      d.set(0, 0, 0).addScaledVector(Nip, Math.cos(th) * a).addScaledVector(Z, Math.sin(th) * b);
      dn.copy(d).normalize();
      let rr = r;
      rr += 0.11 * bump(s, 0.555, 0.045) * Math.pow(Math.max(0, dn.dot(heelDir)), 2.0); // heel cup
      rr -= 0.03 * flat * Math.pow(Math.max(0, -dn.y), 3);    // flatter sole
      // the smooth surface drives the shading; the ribbed one only shapes the silhouette
      smooth[k] = P.x + d.x * rr; smooth[k + 1] = P.y + d.y * rr; smooth[k + 2] = P.z + d.z * rr;
      const rib01 = Math.pow(0.5 + 0.5 * Math.cos(th * RIBS), 1.6);
      const rw = rr + rib * 0.009 * (rib01 - 0.5);
      pos[k++] = P.x + d.x * rw; pos[k++] = P.y + d.y * rw; pos[k++] = P.z + d.z * rw;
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
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', sg.attributes.normal);
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  // physical size of the embroidery patch (the logo texture is padded to aspect LOGO_ASPECT)
  const C = 2 * Math.PI * radiusAt(LOGO.s);
  const logoW = 2 * LOGO.hu * C;
  const logoHs = (logoW / LOGO_ASPECT) / 2 / L;
  const out = {
    detail, geometry: g, curve, length: L, circumference: 2 * Math.PI * 0.29,
    logoU: LOGO.u, logoRect: new THREE.Vector4(LOGO.u, LOGO.s, LOGO.hu, logoHs),
    topRadius: radiusAt(0) + 0.002, topPoint: curve.getPointAt(0), topTangent: curve.getTangentAt(0)
  };
  geoCache.set(detail, out);
  return out;
}

/* ---------------- embroidery mask: R = script, G = diamond, B = soft relief ---------------- */
const LOGO_PAD = 0.06;
let LOGO_ASPECT = 2.0;   // updated once the mask is built (padded canvas aspect)
let logoMask = null;
async function logoMaskTexture() {
  if (logoMask) return logoMask;
  const W = 1600;
  const rg = await logoImage('#ff0000', '#00ff00');
  const bl = await logoImage('#0000ff', '#0000ff');
  const lw = W * (1 - 2 * LOGO_PAD), lh = lw * rg.height / rg.width;
  const H = Math.round(lh + 2 * LOGO_PAD * W);
  const c = canvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const x = LOGO_PAD * W, y = (H - lh) / 2;
  g.drawImage(rg, x, y, lw, lh);
  g.globalCompositeOperation = 'lighter';
  g.filter = 'blur(5px)';
  g.drawImage(bl, x, y, lw, lh);
  g.filter = 'none';
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  logoMask = t;
  return t;
}
// precompute the aspect synchronously from the SVG viewBox so geometry can size the patch
(() => { const vbW = 951.6, vbH = 407.8; const W = 1600, lw = W * (1 - 2 * LOGO_PAD); LOGO_ASPECT = W / (lw * vbH / vbW + 2 * LOGO_PAD * W); })();

/* ---------------- procedural knit shader ---------------- */
const FRAG_HEAD = /* glsl */`
uniform vec3 uBaseA; uniform vec3 uBaseB;
uniform vec3 uInkA; uniform vec3 uInkB;
uniform vec3 uThreadA; uniform vec3 uThreadB;
uniform float uMetalA; uniform float uMetalB;
uniform float uDarkA; uniform float uDarkB;
uniform float uSweep;
uniform float uC; uniform float uL;
uniform sampler2D uLogo; uniform vec4 uLogoRect;
varying vec2 vSockUv;

float sk_hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float sk_noise(vec2 p, float per){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  vec2 j = i + 1.0; i.x = mod(i.x, per); j.x = mod(j.x, per);
  return mix(mix(sk_hash(i), sk_hash(vec2(j.x, i.y)), f.x), mix(sk_hash(vec2(i.x, j.y)), sk_hash(j), f.x), f.y);
}
float sk_ud(float u, float c){ float d = abs(u - c); return min(d, 1.0 - d); }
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
struct SockF { float h; float rib; float leg; float knit; float terry; float hole; float mesh; float seam; vec4 logo; float sat; };
SockF sockFields(vec2 uv, vec2 fade){
  SockF f;
  float u = uv.x, s = 1.0 - uv.y;
  f.leg = sk_band(s, ${LEG0.toFixed(3)}, ${LEG1.toFixed(3)}, 0.006);
  float welt = 1.0 - smoothstep(0.054, 0.064, s);
  f.rib = pow(0.5 + 0.5 * cos(6.2831853 * ${RIBS.toFixed(1)} * u), 1.6);
  float h = 0.0105 * f.rib * f.leg;
  h += 0.0035 * (0.5 + 0.5 * cos(6.2831853 * 96.0 * u)) * welt;
  // grooves: under the welt, the ankle line, and the toe linking seam across the top of the toes
  float sw = 1.0 - smoothstep(0.0, 0.0035, abs(s - 0.0625));
  float sa = (1.0 - smoothstep(0.0, 0.0025, abs(s - 0.457))) * 0.8;
  float st = (1.0 - smoothstep(0.0, 0.0022, abs(s - 0.893))) * (1.0 - smoothstep(0.2, 0.26, sk_ud(u, 0.0)));
  f.seam = max(max(sw, sa), st);
  h -= 0.005 * f.seam;
  // knit stitches: 192 wales around (six per rib), fine rows
  f.knit = sk_knit(vec2(u * 192.0, s * uL / 0.0072));
  h += 0.00055 * f.knit * fade.x;
  // terry cushioning: heel cup, sole, toe
  float heel = sk_band(s, 0.485, 0.635, 0.012) * (1.0 - smoothstep(0.16, 0.2, sk_ud(u, 0.5)));
  float sole = sk_band(s, 0.6, 0.9, 0.015) * (1.0 - smoothstep(0.13, 0.17, sk_ud(u, 0.5)));
  float toe = smoothstep(0.886, 0.9, s);
  f.terry = max(max(heel, sole), toe);
  h += 0.0011 * f.terry * sk_noise(vec2(u * 320.0, s * uL * 170.0), 320.0) * fade.y;
  // instep mesh panel: staggered rows of tiny holes on top of the foot
  f.mesh = sk_band(s, 0.6, 0.865, 0.01) * (1.0 - smoothstep(0.12, 0.15, sk_ud(u, 0.0)));
  vec2 mp = vec2(u * 140.0, s * uL / 0.0135);
  mp.x += 0.5 * mod(floor(mp.y), 2.0);
  f.hole = 1.0 - smoothstep(0.16, 0.3, length(fract(mp) - 0.5));
  h -= 0.0035 * f.hole * f.mesh * fade.y;
  // embroidery
  vec2 lp = vec2(0.5 - (u - uLogoRect.x) / (2.0 * uLogoRect.z), 0.5 - (s - uLogoRect.y) / (2.0 * uLogoRect.w));
  float inside = step(0.0, lp.x) * step(lp.x, 1.0) * step(0.0, lp.y) * step(lp.y, 1.0);
  f.logo = texture2D(uLogo, clamp(lp, 0.0, 1.0)) * inside;
  // satin stitches: fine slanted threads across the strokes
  vec2 lpp = vec2(lp.x * 2.0 * uLogoRect.z * uC, lp.y * 2.0 * uLogoRect.w * uL);   // physical
  f.sat = 0.5 + 0.5 * sin(dot(lpp, vec2(0.62, 0.78)) * 6.2831853 / 0.0065);
  float emb = max(f.logo.r, f.logo.g);
  f.h = h * (1.0 - 0.92 * f.logo.b) + 0.003 * f.logo.b + 0.0004 * f.sat * emb * fade.x;
  return f;
}
`;

const FRAG_MAP = /* glsl */`
float sk_dv = length(vec2(dFdx(vSockUv.y), dFdy(vSockUv.y))) * uL;     // physical length per pixel
vec2 sk_fade = vec2(1.0 - smoothstep(0.2, 0.45, sk_dv / 0.0072), 1.0 - smoothstep(0.2, 0.5, sk_dv / 0.0135));
SockF sk = sockFields(vSockUv, sk_fade);
float sk_s = 1.0 - vSockUv.y;
float sk_front = sk_s + 0.012 * sin(vSockUv.x * 6.2831853 * 3.0 + sk_s * 31.0) + 0.006 * sin(vSockUv.x * 6.2831853 * 7.0 - sk_s * 17.0);
float sk_new = 1.0 - smoothstep(uSweep - 0.012, uSweep + 0.012, sk_front);
vec3 sk_base = mix(uBaseA, uBaseB, sk_new);
vec3 sk_ink = mix(uInkA, uInkB, sk_new);
vec3 sk_thr = mix(uThreadA, uThreadB, sk_new);
float sk_dark = mix(uDarkA, uDarkB, sk_new);
float sk_flat = 1.0 - sk.logo.b;
float sk_ao = 1.0;
sk_ao *= 1.0 - mix(0.3, 0.5, sk_dark) * (1.0 - sk.rib) * sk.leg * sk_flat;
sk_ao *= 1.0 - mix(0.06, 0.22, sk_dark) * (1.0 - sk.knit) * sk_fade.x * sk_flat;
sk_ao *= 1.0 - 0.5 * sk.hole * sk.mesh * sk_fade.y;
sk_ao *= 1.0 - 0.28 * sk.seam;
vec3 sk_col = sk_base * sk_ao;
sk_col = mix(sk_col, sk_col * mix(0.965, 1.3, sk_dark), sk.terry);
sk_col = mix(sk_col, sk_ink * (0.85 + 0.15 * sk.sat), sk.logo.r);
sk_col = mix(sk_col, sk_thr * (0.8 + 0.2 * sk.sat), sk.logo.g);
diffuseColor.rgb = sk_col;
float sk_emb = max(sk.logo.r, sk.logo.g);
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
  mapN.xy *= normalScale;
  normal = normalize(tbn * mapN);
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
  const logo = await logoMaskTexture();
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
    uLogo: { value: logo }, uLogoRect: { value: geo.logoRect }
  };
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, normalMap: flatNormal, normalScale: new THREE.Vector2(1, 1),
    roughness: 0.9, metalness: 0,
    sheen: 1.0, sheenRoughness: 0.55, sheenColor: c.sheen,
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
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.58, sk_emb); roughnessFactor = mix(roughnessFactor, 1.0, sk.terry * 0.6);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, mix(uMetalA, uMetalB, sk_new), sk.logo.g);')
      .replace('#include <normal_fragment_maps>', FRAG_NORMAL)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_SHEEN\nmaterial.sheenColor *= 1.0 - 0.9 * sk_emb;\n#endif');
  };
  mat.customProgramCacheKey = () => 'written-knit-v1';
  mat.userData.uniforms = uniforms;
  return mat;
}

/** A full sock: outer knit, darker inside, and a turned cuff hem. */
export async function createSock(base = 'white', thread = 'royal-blue', detail = 1) {
  const geo = sockGeometry(detail);
  const group = new THREE.Group();
  const mat = await sockMaterial(base, thread, geo);
  const U = mat.userData.uniforms;
  const outer = new THREE.Mesh(geo.geometry, mat);
  const innerMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(SOCK_BASES[base].base).multiplyScalar(0.55), roughness: 1, side: THREE.BackSide });
  const inner = new THREE.Mesh(geo.geometry, innerMat);
  if (!hemRib) hemRib = ribNormal(96, 1);
  const hemMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(SOCK_BASES[base].base), roughness: 0.92, sheen: 1, sheenRoughness: 0.55, sheenColor: new THREE.Color(SOCK_BASES[base].sheen), normalMap: hemRib, normalScale: new THREE.Vector2(0.6, 0.6) });
  const hem = new THREE.Mesh(new THREE.TorusGeometry(geo.topRadius - 0.004, 0.013, 12, 192), hemMat);
  hem.position.copy(geo.topPoint);
  hem.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), geo.topTangent);
  group.add(outer, inner, hem);
  const box = new THREE.Box3().setFromObject(outer);
  const c = box.getCenter(new THREE.Vector3());
  for (const m of group.children) m.position.sub(c);
  let tween = null;
  group.userData = {
    outer, inner, hem, base, thread, centre: c,
    /** Change colourway. animate = a dye line sweeps from cuff to toe in the new thread colour. */
    setColorway(b, t, animate = true) {
      const n = colours(b, t);
      // whatever is on screen now becomes the "from" colour
      const from = (U.uSweep.value >= 1.04 || U.uSweep.value < -0.04) ? 'B' : null;
      if (from) { U.uBaseA.value.copy(U.uBaseB.value); U.uInkA.value.copy(U.uInkB.value); U.uThreadA.value.copy(U.uThreadB.value); U.uMetalA.value = U.uMetalB.value; U.uDarkA.value = U.uDarkB.value; }
      U.uBaseB.value.copy(n.base); U.uInkB.value.copy(n.ink); U.uThreadB.value.copy(n.thread); U.uMetalB.value = n.metal; U.uDarkB.value = n.dark;
      const sheenFrom = mat.sheenColor.clone(), innerFrom = innerMat.color.clone(), hemFrom = hemMat.color.clone();
      const innerTo = new THREE.Color(SOCK_BASES[b].base).multiplyScalar(0.55), hemTo = n.base;
      group.userData.base = b; group.userData.thread = t;
      if (tween) tween.kill?.();
      const finish = () => { mat.sheenColor.copy(n.sheen); hemMat.sheenColor.copy(n.sheen); innerMat.color.copy(innerTo); hemMat.color.copy(hemTo); U.uSweep.value = 2; };
      if (!animate || !window.gsap) { finish(); return; }
      const o = { p: -0.06 };
      U.uSweep.value = -0.06;
      tween = window.gsap.to(o, {
        p: 1.12, duration: 1.35, ease: 'power2.inOut',
        onUpdate: () => {
          U.uSweep.value = o.p;
          const k = THREE.MathUtils.clamp(o.p, 0, 1);
          mat.sheenColor.copy(sheenFrom).lerp(n.sheen, k); hemMat.sheenColor.copy(mat.sheenColor);
          innerMat.color.copy(innerFrom).lerp(innerTo, k);
          hemMat.color.copy(hemFrom).lerp(hemTo, Math.min(1, k * 8));
        },
        onComplete: finish
      });
    }
  };
  return group;
}
