/* =========================================================
   Photo stage: real product photography rendered in WebGL so it
   can do things a plain <img> can't —
   - liquid, noise-driven transitions between shots
   - a magnifier lens that follows the cursor (inspect stitching)
   - an automatic lens on a chosen point (scroll-driven)
   - hotspots that stay locked to points in the photo
   ========================================================= */
import * as THREE from 'three';
import { damp, isTouch } from './engine.js';

const vert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const frag = /* glsl */`
  uniform sampler2D uA; uniform sampler2D uB;
  uniform vec2 uScaleA; uniform vec2 uScaleB;      // cover-fit scale for each image
  uniform float uMix; uniform float uTime; uniform float uAspect;
  uniform vec2 uLensPos; uniform float uLens; uniform float uLensZoom; uniform float uRadius;
  uniform vec3 uBg;
  varying vec2 vUv;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1,0)), u.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), u.x), u.y); }
  float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
  vec2 cover(vec2 uv, vec2 s){ return (uv - 0.5) * s + 0.5; }
  void main(){
    vec2 uv = vUv;
    // rounded corners
    vec2 q = (abs(uv - 0.5) - 0.5) * vec2(uAspect, 1.0) + uRadius;
    if (length(max(q, 0.0)) - uRadius > 0.0) discard;
    // magnifier
    vec2 d = (uv - uLensPos) * vec2(uAspect, 1.0);
    float dist = length(d), R = 0.16;
    float inside = (1.0 - smoothstep(R - 0.003, R, dist)) * uLens;
    vec2 luv = mix(uv, uLensPos + (uv - uLensPos) / uLensZoom, inside);
    // liquid transition A → B
    float n = fbm(luv * 3.2 + vec2(0.0, uTime * 0.05));
    float edge = uMix * 1.5 - 0.25;
    float m = smoothstep(edge - 0.18, edge + 0.18, n * 0.7 + (1.0 - luv.y) * 0.3);
    m = 1.0 - m;
    vec2 push = vec2(0.0, 0.06) * sin(m * 3.14159);
    vec3 a = texture2D(uA, cover(luv + push, uScaleA)).rgb;
    vec3 b = texture2D(uB, cover(luv - push, uScaleB)).rgb;
    vec3 c = mix(a, b, m);
    // lens ring + soft shadow
    float ring = smoothstep(R + 0.004, R, dist) * smoothstep(R - 0.008, R - 0.004, dist);
    float halo = (1.0 - smoothstep(R, R + 0.05, dist)) * smoothstep(R - 0.01, R + 0.01, dist);
    c = mix(c, c * 0.82, halo * uLens * 0.6);
    c = mix(c, vec3(1.0), ring * uLens);
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`;

export async function createPhotoStage(engine, el, images, { bg = '#e9eaee', radius = 0.03 } = {}) {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const loader = new THREE.TextureLoader();
  const cache = new Map();
  const texs = await Promise.all(images.map(async src => {
    const t = await loader.loadAsync(src);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    return t;
  }));
  images.forEach((src, i) => cache.set(src, Promise.resolve(texs[i])));
  const mat = new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: frag, depthTest: false,
    uniforms: {
      uA: { value: texs[0] }, uB: { value: texs[1] || texs[0] },
      uScaleA: { value: new THREE.Vector2(1, 1) }, uScaleB: { value: new THREE.Vector2(1, 1) },
      uMix: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 1 },
      uLensPos: { value: new THREE.Vector2(0.5, 0.5) }, uLens: { value: 0 }, uLensZoom: { value: 2.4 },
      uRadius: { value: radius }, uBg: { value: new THREE.Color(bg) }
    }
  });
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));

  const state = {
    from: 0, to: 1, mix: 0, mixTarget: 0,
    hover: false, mouse: new THREE.Vector2(0.5, 0.5),
    autoLens: null,          // {x, y} in image fractions (top-left origin) or null
    lens: 0, lensPos: new THREE.Vector2(0.5, 0.5),
    aspect: 1, rect: null
  };
  const scaleFor = (tex, aspect) => {
    const ia = tex.image.width / tex.image.height;
    return ia > aspect ? new THREE.Vector2(aspect / ia, 1) : new THREE.Vector2(1, ia / aspect);
  };

  if (!isTouch) {
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect();
      state.mouse.set((e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height);
      state.hover = !e.target.closest('.buy, button, a');
    });
    el.addEventListener('pointerleave', () => { state.hover = false; });
  }

  /** image fraction (top-left origin) of the currently shown photo → element px */
  function project(fx, fy, which = 'A') {
    const s = which === 'A' ? mat.uniforms.uScaleA.value : mat.uniforms.uScaleB.value;
    const ex = (fx - 0.5) / s.x + 0.5, ey = (fy - 0.5) / s.y + 0.5;
    return { x: ex, y: ey };
  }

  const view = {
    el, scene, camera,
    update(t, dt, rect) {
      state.rect = rect;
      const aspect = rect.width / rect.height;
      state.aspect = aspect;
      mat.uniforms.uAspect.value = aspect;
      mat.uniforms.uScaleA.value.copy(scaleFor(mat.uniforms.uA.value, aspect));
      mat.uniforms.uScaleB.value.copy(scaleFor(mat.uniforms.uB.value, aspect));
      mat.uniforms.uTime.value = t;
      state.mix = damp(state.mix, state.mixTarget, 4.5, dt);
      mat.uniforms.uMix.value = state.mix;
      // lens: cursor wins; otherwise the scripted focus point
      let want = 0, target = null;
      if (state.hover) { want = 1; target = state.mouse; }
      else if (state.autoLens) {
        const p = project(state.autoLens.x, state.autoLens.y, state.mix > 0.5 ? 'B' : 'A');
        target = new THREE.Vector2(p.x, 1 - p.y); want = 1;
      }
      state.lens = damp(state.lens, want, 7, dt);
      if (target) state.lensPos.lerp(target, 1 - Math.exp(-dt * (state.hover ? 22 : 6)));
      mat.uniforms.uLens.value = state.lens;
      mat.uniforms.uLensPos.value.copy(state.lensPos);
    }
  };
  engine.add(view);

  return {
    view, state, textures: texs, project,
    /** show image index i (liquid transition from whatever is visible now) */
    show(i) {
      const visible = state.mix > 0.5 ? mat.uniforms.uB.value : mat.uniforms.uA.value;
      if (visible === texs[i]) return;
      mat.uniforms.uA.value = visible;
      mat.uniforms.uB.value = texs[i];
      state.mix = 0; state.mixTarget = 1;
    },
    /** replace a texture slot (e.g. a recoloured variant) and show it */
    async swap(i, src) { await this.setSlot(i, src); this.show(i); },
    /** replace a texture slot; if that slot is on screen, flow into the new one */
    async setSlot(i, src) {
      const t = await getTex(src);
      const vis = state.mix > 0.5 ? mat.uniforms.uB.value : mat.uniforms.uA.value;
      const wasVisible = vis === texs[i];
      texs[i] = t;
      if (wasVisible && vis !== t) { mat.uniforms.uA.value = vis; mat.uniforms.uB.value = t; state.mix = 0; state.mixTarget = 1; }
      trim();
    },
    /** warm the cache so a swap is instant */
    preload(src) { return getTex(src); }
  };

  // small LRU of loaded variants (each photo is ~7 MB on the GPU)
  function getTex(src) {
    if (cache.has(src)) { const p = cache.get(src); cache.delete(src); cache.set(src, p); return p; }
    const p = loader.loadAsync(src).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; });
    cache.set(src, p);
    return p;
  }
  async function trim() {
    if (cache.size <= 6) return;
    const inUse = t => texs.includes(t) || mat.uniforms.uA.value === t || mat.uniforms.uB.value === t;
    for (const [k, p] of [...cache.entries()]) {
      if (cache.size <= 6) break;
      const t = await p;
      if (!inUse(t)) { cache.delete(k); t.dispose(); }
    }
  }
}
