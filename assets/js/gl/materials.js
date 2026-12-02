/* =========================================================
   Materials & procedural textures
   - Gem: custom refraction shader with dispersion + sparkle
   - Knit / rib / satin-stitch normal maps generated on canvas
   ========================================================= */
import * as THREE from 'three';

/* ---------------- Diamond ---------------- */
export function gemMaterial(envCube, opts = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      envMap: { value: envCube.texture },
      uTint: { value: new THREE.Color(opts.tint || '#2e4bff') },
      uIor: { value: opts.ior || 2.15 },
      uSpread: { value: opts.spread || 0.045 },
      uTime: { value: 0 },
      uGlow: { value: opts.glow || 1.0 }
    },
    vertexShader: /* glsl */`
      uniform vec3 uTint;
      varying vec3 vN; varying vec3 vW; varying vec3 vTint;
      void main(){
        mat4 m = modelMatrix;
        vTint = uTint;
        #ifdef USE_INSTANCING
          m = modelMatrix * instanceMatrix;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vTint = instanceColor;
        #endif
        vec4 w = m * vec4(position, 1.0);
        vW = w.xyz;
        vN = normalize(mat3(m) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform samplerCube envMap; uniform float uIor; uniform float uSpread; uniform float uTime; uniform float uGlow;
      varying vec3 vN; varying vec3 vW; varying vec3 vTint;
      vec3 env(vec3 d){ return textureCube(envMap, d).rgb; }
      void main(){
        vec3 N = normalize(vN);
        vec3 I = normalize(vW - cameraPosition);
        if (dot(N, I) > 0.0) N = -N;
        vec3 R = reflect(I, N);
        vec3 refl = env(R);
        // refraction with dispersion (three wavelengths)
        vec3 tR = refract(I, N, 1.0 / (uIor - uSpread));
        vec3 tG = refract(I, N, 1.0 / uIor);
        vec3 tB = refract(I, N, 1.0 / (uIor + uSpread));
        // fake internal bounce off the pavilion: bend each ray back out
        vec3 back = normalize(-N + vec3(0.0, 0.35, 0.0));
        vec3 col;
        col.r = env(reflect(tR, back)).r;
        col.g = env(reflect(tG, back)).g;
        col.b = env(reflect(tB, back)).b;
        float fres = pow(1.0 - clamp(dot(-I, N), 0.0, 1.0), 2.5);
        // light tints (white, metallic) read as clear stone; dark tints stay rich
        float lum = dot(vTint, vec3(0.299, 0.587, 0.114));
        vec3 body = col * vTint * mix(2.2, 1.15, smoothstep(0.35, 0.8, lum)) * uGlow + vTint * 0.06;
        vec3 c = mix(body, refl * 1.1, clamp(0.08 + fres * 0.85, 0.0, 1.0));
        // sparkle: tight highlights that wander with time
        vec3 L1 = normalize(vec3(0.5 + 0.3 * sin(uTime * 0.7), 0.9, 0.45));
        vec3 L2 = normalize(vec3(-0.7, 0.4 + 0.2 * cos(uTime * 0.5), 0.5));
        c += vec3(1.0) * pow(max(dot(R, L1), 0.0), 140.0) * 3.0;
        c += vec3(0.75, 0.85, 1.0) * pow(max(dot(R, L2), 0.0), 220.0) * 2.0;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

/** Princess-cut diamond, table facing +Z, square girdle turned 45° (the logo's rhombus). */
export function gemGeometry() {
  const tris = [];
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const N = 4, gR = 1.0, tR = 0.58, tZ = 0.34, pZ = -0.46, cZ = -1.05;
  const G = [], T = [], M = [], P = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + Math.PI / 2;             // corners on the axes = rhombus
    const am = a + Math.PI / N;
    G.push(v(Math.cos(a) * gR * 1.0, Math.sin(a) * gR * 1.0, 0));
    T.push(v(Math.cos(a) * tR, Math.sin(a) * tR, tZ));
    const em = Math.cos(Math.PI / N) * gR;                       // edge-midpoint radius
    M.push(v(Math.cos(am) * em * 1.02, Math.sin(am) * em * 1.02, 0.07));
    P.push(v(Math.cos(am) * em * 0.52, Math.sin(am) * em * 0.52, pZ));
  }
  const C = v(0, 0, cZ), girdleH = 0.05;
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    // crown (3 facets per side)
    tris.push([G[i], M[i], T[i]], [M[i], G[j], T[j]], [M[i], T[j], T[i]]);
    // pavilion (chevrons)
    const Gi = G[i].clone().setZ(-girdleH), Gj = G[j].clone().setZ(-girdleH);
    tris.push([Gi, Gj, P[i]], [Gj, P[j], P[i]], [P[i], P[j], C]);
    // girdle band
    tris.push([G[i], G[j], Gj], [G[i], Gj, Gi]);
  }
  tris.push([T[0], T[1], T[2]], [T[0], T[2], T[3]]);              // table
  const pos = [];
  const center = v(0, 0, -0.2);
  for (const [a, b, c] of tris) {
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    const mid = a.clone().add(b).add(c).multiplyScalar(1 / 3).sub(center);
    if (n.dot(mid) < 0) pos.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z);
    else pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();      // non-indexed → flat facets
  g.center();
  return g;
}

/* ---------------- Canvas texture helpers ---------------- */
export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

/** Convert a grayscale height canvas into a tangent-space normal map. */
export function heightToNormal(src, strength = 2.0, wrap = true) {
  const w = src.width, h = src.height;
  const sd = src.getContext('2d').getImageData(0, 0, w, h).data;
  const out = canvas(w, h); const og = out.getContext('2d'); const od = og.createImageData(w, h);
  const H = (x, y) => {
    if (wrap) { x = (x + w) % w; y = (y + h) % h; } else { x = Math.min(w - 1, Math.max(0, x)); y = Math.min(h - 1, Math.max(0, y)); }
    return sd[(y * w + x) * 4] / 255;
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength;
    const dy = (H(x, y + 1) - H(x, y - 1)) * strength;
    let nx = -dx, ny = dy, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const i = (y * w + x) * 4;
    od.data[i] = (nx * 0.5 + 0.5) * 255; od.data[i + 1] = (ny * 0.5 + 0.5) * 255; od.data[i + 2] = (nz * 0.5 + 0.5) * 255; od.data[i + 3] = 255;
  }
  og.putImageData(od, 0, 0);
  return out;
}

function tex(c, repeatX = 1, repeatY = 1, srgb = false) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Jersey knit: rows of little V-shaped loops. */
export function knitNormal(repeatX = 10, repeatY = 20) {
  const S = 128, c = canvas(S, S), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  const cols = 8, rows = 10, cw = S / cols, rh = S / rows;
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    const cx = k * cw + cw / 2, cy = r * rh + rh / 2;
    for (const side of [-1, 1]) {
      const grd = g.createRadialGradient(cx + side * cw * 0.2, cy, 0, cx + side * cw * 0.2, cy, cw * 0.42);
      grd.addColorStop(0, 'rgba(255,255,255,.95)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.save(); g.translate(cx + side * cw * 0.2, cy); g.rotate(side * 0.55); g.scale(0.55, 1.25);
      g.fillStyle = grd; g.beginPath(); g.arc(0, 0, cw * 0.42, 0, Math.PI * 2); g.fill(); g.restore();
    }
  }
  return tex(heightToNormal(c, 2.6), repeatX, repeatY);
}

/** Vertical rib lines (elastic waistband). */
export function ribNormal(repeatX = 60, repeatY = 1) {
  const W = 64, Hh = 64, c = canvas(W, Hh), g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, W, 0);
  grd.addColorStop(0, '#000'); grd.addColorStop(0.5, '#fff'); grd.addColorStop(1, '#000');
  g.fillStyle = grd; g.fillRect(0, 0, W, Hh);
  return tex(heightToNormal(c, 3.0), repeatX, repeatY);
}

/** Satin stitch: fine diagonal threads (embroidery). */
export function satinNormal(repeat = 0.12) {
  const S = 64, c = canvas(S, S), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  g.strokeStyle = '#fff'; g.lineWidth = 3; g.lineCap = 'round';
  for (let i = -S; i < S * 2; i += 8) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + S * 0.6, S); g.stroke(); }
  g.filter = 'blur(1px)'; g.drawImage(c, 0, 0);
  return tex(heightToNormal(c, 2.2), repeat, repeat);
}

/** Load the brand logo (script + diamond) as an <img> with chosen ink + diamond colours. */
let logoSrc = null;
export async function logoImage(ink = '#111111', dia = '#0b6b47') {
  if (!logoSrc) logoSrc = await (await fetch(new URL('../../logo-diamond.svg', import.meta.url))).text();
  let svg = logoSrc.replace('fill="currentColor"', `fill="${ink}"`).replace('fill="#0b6b47"', `fill="${dia}"`);
  const vb = (svg.match(/viewBox="([^"]+)"/) || [])[1].split(/\s+/).map(Number);
  const w = 1800, h = Math.round(w * vb[3] / vb[2]);
  svg = svg.replace('<svg ', `<svg width="${w}" height="${h}" `);
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}
