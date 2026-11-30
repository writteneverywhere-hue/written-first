/* =========================================================
   Procedural 3D crew sock
   A tube swept along an L-shaped curve (leg → heel → foot → toe)
   with a varying, elliptical cross-section, a heel cup, real
   geometric ribbing on the leg, knit normal map, fabric sheen,
   and the Written logo embroidered (raised) on the outer leg.
   ========================================================= */
import * as THREE from 'three';
import { knitNormal, canvas, logoImage } from './materials.js';
import { smoothstep } from './engine.js';

export const COLORWAYS = {
  white:  { label: 'White',  base: '#f2f2ef', ink: '#121214', dia: '#121214', sheen: '#ffffff', concept: false },
  black:  { label: 'Black',  base: '#1c1c1f', ink: '#f2f2ef', dia: '#f2f2ef', sheen: '#6b6b74', concept: true },
  cobalt: { label: 'Cobalt', base: '#2343db', ink: '#ffffff', dia: '#ffffff', sheen: '#8fa2ff', concept: true }
};

const bump = (x, c, w) => Math.exp(-((x - c) * (x - c)) / (2 * w * w));

let shared = null;   // geometry + frames reused by every sock

export function sockGeometry(detail = 1) {
  if (shared && shared.detail === detail) return shared;
  // side profile of a sock on an invisible foot: leg → heel corner → flat foot → toe
  const pts = [
    [0, 2.2], [0, 1.45], [0.0, 0.74], [0.025, 0.32], [0.15, 0.04], [0.5, -0.09], [0.95, -0.11], [1.32, -0.085], [1.56, -0.03]
  ].map(([x, y]) => new THREE.Vector3(x, y, 0));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const along = Math.round(240 * detail), around = Math.round(120 * detail);
  const L = curve.getLength();
  const Z = new THREE.Vector3(0, 0, 1);

  const pos = new Float32Array((along + 1) * (around + 1) * 3);
  const uv = new Float32Array((along + 1) * (around + 1) * 2);
  const heelDir = new THREE.Vector3(-1, -0.9, 0).normalize();
  const P = new THREE.Vector3(), T = new THREE.Vector3(), Nip = new THREE.Vector3(), d = new THREE.Vector3();
  let k = 0, q = 0;
  for (let i = 0; i <= along; i++) {
    const s = i / along;
    curve.getPointAt(s, P);
    curve.getTangentAt(s, T);
    Nip.set(-T.y, T.x, 0).normalize();          // in-plane normal: front of the leg, top of the foot
    // radius profile
    let r = 0.3 - 0.034 * smoothstep(0.05, 0.42, s);          // leg tapers to the ankle
    r += 0.018 * bump(s, 0.55, 0.05);                          // heel fullness
    r += 0.014 * bump(s, 0.78, 0.07);                          // ball of the foot
    r -= 0.016 * smoothstep(0.84, 0.92, s);
    if (s < 0.03) r += 0.007;                                  // cuff edge
    const toeK = s > 0.88 ? (s - 0.88) / 0.12 : 0;
    r *= Math.sqrt(Math.max(0, 1 - toeK * toeK));             // rounded toe cap
    const flat = smoothstep(0.52, 0.68, s);                    // the foot is flatter and wider than the leg
    const a = 1 - 0.3 * flat;                                  // height (in-plane)
    const b = 1 + 0.1 * flat;                                  // width (z)
    const rib = 1 - smoothstep(0.4, 0.48, s);                 // ribbing only on the leg
    for (let j = 0; j <= around; j++) {
      const th = (j / around) * Math.PI * 2;
      const cs = Math.cos(th), sn = Math.sin(th);
      d.set(0, 0, 0).addScaledVector(Nip, cs * a).addScaledVector(Z, sn * b);
      let rr = r;
      rr += rib * 0.014 * Math.pow(0.5 + 0.5 * Math.cos(th * 32), 1.6);   // 32 knit ribs around
      const dn = d.clone().normalize();
      rr += 0.11 * bump(s, 0.555, 0.045) * Math.pow(Math.max(0, dn.dot(heelDir)), 2.0); // heel cup
      rr -= 0.03 * flat * Math.pow(Math.max(0, -dn.y), 3);    // flatter sole
      pos[k++] = P.x + d.x * rr; pos[k++] = P.y + d.y * rr; pos[k++] = P.z + d.z * rr;
      uv[q++] = j / around; uv[q++] = 1 - s;
    }
  }
  const idx = [];
  for (let i = 0; i < along; i++) for (let j = 0; j < around; j++) {
    const a0 = i * (around + 1) + j, b0 = a0 + around + 1;
    idx.push(a0, b0, a0 + 1, b0, b0 + 1, a0 + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // make sure the winding faces outward
  const probe = Math.round(around / 4) + (around + 1) * 30;
  const n0 = new THREE.Vector3().fromBufferAttribute(g.attributes.normal, probe);
  const p0 = new THREE.Vector3().fromBufferAttribute(g.attributes.position, probe);
  if (n0.dot(p0.sub(curve.getPointAt(30 / along))) < 0) {
    for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
    g.setIndex(idx); g.computeVertexNormals();
  }
  // logo sits on the +Z side (θ = π/2 → u = 0.25); "around" runs right-to-left there, so mirror it
  shared = {
    detail, geometry: g, curve, length: L, logoU: 0.25, mirror: true,
    topRadius: 0.307, topPoint: curve.getPointAt(0), topTangent: curve.getTangentAt(0)
  };
  return shared;
}

const texCache = new Map();
let knit = null;

/** Colour + embroidery bump textures for one colourway. */
async function sockTextures(key) {
  if (texCache.has(key)) return texCache.get(key);
  const cw = COLORWAYS[key];
  const geo = sockGeometry();
  const W = 1024, H = 2048;
  const col = canvas(W, H), g = col.getContext('2d');
  g.fillStyle = cw.base; g.fillRect(0, 0, W, H);
  // faint tonal shading on heel and toe like real knit reinforcement
  const v2y = v => (1 - v) * H;
  const tone = (v0, v1, alpha) => { const grd = g.createLinearGradient(0, v2y(v0), 0, v2y(v1)); grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(0.5, `rgba(0,0,0,${alpha})`); grd.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = grd; g.fillRect(0, Math.min(v2y(v0), v2y(v1)), W, Math.abs(v2y(v1) - v2y(v0))); };
  tone(0.56, 0.42, 0.045); tone(0.16, 0.0, 0.05);
  const img = await logoImage(cw.ink, cw.dia);
  // logo: horizontal across the leg, ~1/6 down from the cuff
  const lw = 300, lh = lw * (img.height / img.width);
  const cx = geo.logoU * W, cy = (0.13) * H;
  const bumpC = canvas(W / 2, H / 2), bg = bumpC.getContext('2d');
  bg.fillStyle = '#000'; bg.fillRect(0, 0, W / 2, H / 2);
  const draw = (ctx, scale, white) => {
    ctx.save(); ctx.translate(cx * scale, cy * scale);
    if (geo.mirror) ctx.scale(-1, 1);
    if (white) ctx.filter = 'brightness(0) invert(1) blur(1.2px)';
    ctx.drawImage(img, -lw * scale / 2, -lh * scale / 2, lw * scale, lh * scale);
    ctx.restore();
  };
  draw(g, 1, false);
  draw(bg, 0.5, true);
  const map = new THREE.CanvasTexture(col); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const bumpMap = new THREE.CanvasTexture(bumpC);
  const out = { map, bumpMap };
  texCache.set(key, out);
  return out;
}

export async function sockMaterial(key) {
  const cw = COLORWAYS[key];
  const { map, bumpMap } = await sockTextures(key);
  if (!knit) knit = knitNormal(14, 30);
  return new THREE.MeshPhysicalMaterial({
    color: 0xffffff, map, bumpMap, bumpScale: 3.0,
    normalMap: knit, normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.93, metalness: 0,
    sheen: 1.0, sheenRoughness: 0.5, sheenColor: new THREE.Color(cw.sheen),
    envMapIntensity: 1.0
  });
}

/** A full sock: outer knit, darker inside, and a turned cuff hem. */
export async function createSock(key = 'white', detail = 1) {
  const geo = sockGeometry(detail);
  const group = new THREE.Group();
  const outer = new THREE.Mesh(geo.geometry, await sockMaterial(key));
  const innerMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(COLORWAYS[key].base).multiplyScalar(0.55), roughness: 1, side: THREE.BackSide });
  const inner = new THREE.Mesh(geo.geometry, innerMat);
  const hem = new THREE.Mesh(new THREE.TorusGeometry(geo.topRadius, 0.02, 12, 96), outer.material);
  hem.position.copy(geo.topPoint);
  hem.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), geo.topTangent);
  group.add(outer, inner, hem);
  // centre the sock on its bounding box so it spins nicely
  const box = new THREE.Box3().setFromObject(outer);
  const c = box.getCenter(new THREE.Vector3());
  for (const m of group.children) m.position.sub(c);
  group.userData = { outer, inner, hem, key, setColorway: async (k) => {
    outer.material = await sockMaterial(k); hem.material = outer.material;
    innerMat.color.set(COLORWAYS[k].base).multiplyScalar(0.55);
    group.userData.key = k;
  } };
  return group;
}
