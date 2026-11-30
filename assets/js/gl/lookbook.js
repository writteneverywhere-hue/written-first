/* =========================================================
   Lookbook: a 3D ring of curved image panels (photos + live
   3D renders of the sock). Scroll turns the ring, drag flings
   it, hover zooms with a chromatic shift, click shops the look.
   ========================================================= */
import * as THREE from 'three';
import { createSock } from './sock.js';
import { damp, isSmall, makeShadow, reduceMotion } from './engine.js';

const vert = /* glsl */`
  uniform float uVel;
  varying vec2 vUv; varying float vDepth;
  void main(){
    vUv = uv;
    vec3 p = position;
    p.z += sin(uv.y * 3.14159) * uVel * 0.35;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
const frag = /* glsl */`
  uniform sampler2D uTex; uniform float uImgAspect; uniform float uPlaneAspect; uniform float uHover; uniform float uVel;
  uniform vec3 uBg; uniform float uFogNear; uniform float uFogFar; uniform float uRadius;
  varying vec2 vUv; varying float vDepth;
  void main(){
    // rounded-rect mask
    vec2 q = (abs(vUv - 0.5) - 0.5) * vec2(uPlaneAspect, 1.0) + uRadius;
    float d = length(max(q, 0.0)) - uRadius;
    if (d > 0.0) discard;
    vec2 uv = vUv - 0.5;
    if (uImgAspect > uPlaneAspect) uv.x *= uPlaneAspect / uImgAspect; else uv.y *= uImgAspect / uPlaneAspect;
    uv *= 1.0 - uHover * 0.07;
    uv += 0.5;
    float shift = 0.006 * uHover + clamp(abs(uVel), 0.0, 1.0) * 0.012;
    vec3 c;
    c.r = texture2D(uTex, uv + vec2(shift, 0.0)).r;
    c.g = texture2D(uTex, uv).g;
    c.b = texture2D(uTex, uv - vec2(shift, 0.0)).b;
    if (!gl_FrontFacing) c = mix(c, uBg, 0.75);
    float fog = smoothstep(uFogNear, uFogFar, vDepth);
    c = mix(c, uBg, fog * 0.9);
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** Render the 3D sock to textures so it can live in the lookbook. */
async function sockRenders(engine, keys, bg) {
  const out = {};
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(bg);
  scene.environment = engine.envMap; scene.environmentIntensity = 0.75;
  const key = new THREE.DirectionalLight(0xffffff, 2.0); key.position.set(3, 5, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffffff, 1.0); rim.position.set(-2, 4, -6); scene.add(rim);
  const cam = new THREE.PerspectiveCamera(26, 640 / 820, 0.1, 50);
  cam.position.set(0.4, 0.35, 9.4); cam.lookAt(0.05, -0.05, 0);
  const shadow = makeShadow(3, 0.25); shadow.position.y = -1.62; scene.add(shadow);
  for (const k of keys) {
    const sock = await createSock(k, 1);
    sock.rotation.set(0.1, -0.45, 0.04);
    scene.add(sock);
    const rt = new THREE.WebGLRenderTarget(640, 820, { samples: 4, type: THREE.HalfFloatType });
    const r = engine.renderer;
    const prev = r.getRenderTarget();
    r.setScissorTest(false);
    r.setRenderTarget(rt); r.setViewport(0, 0, 640, 820); r.clear(); r.render(scene, cam);
    r.setRenderTarget(prev);
    out[k] = rt.texture;
    scene.remove(sock);
  }
  return out;
}

export async function createLookbook(engine, el, items, { bg = '#e8e9ed', onPick, onFront } = {}) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const loader = new THREE.TextureLoader();
  const renders = await sockRenders(engine, items.filter(i => i.render).map(i => i.render), bg);

  const R = 4.7, W = 1.95, H = 2.55;
  const ring = new THREE.Group(); scene.add(ring);
  const bgColor = new THREE.Color(bg);
  const meshes = [];
  const geo = new THREE.PlaneGeometry(W, H, 40, 1);
  const pa = geo.attributes.position;
  for (let i = 0; i < pa.count; i++) {            // bend the panel onto the cylinder
    const x = pa.getX(i), a = x / R;
    pa.setXYZ(i, Math.sin(a) * R, pa.getY(i), Math.cos(a) * R - R);
  }
  geo.computeVertexNormals();

  await Promise.all(items.map(async (it, i) => {
    let tex, aspect;
    if (it.render) { tex = renders[it.render]; aspect = 640 / 820; }
    else {
      tex = await loader.loadAsync(it.src);
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      aspect = tex.image.width / tex.image.height;
    }
    const mat = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag, side: THREE.DoubleSide,
      uniforms: {
        uTex: { value: tex }, uImgAspect: { value: aspect }, uPlaneAspect: { value: W / H },
        uHover: { value: 0 }, uVel: { value: 0 }, uBg: { value: bgColor },
        uFogNear: { value: 6 }, uFogFar: { value: 14 }, uRadius: { value: 0.06 }
      }
    });
    const m = new THREE.Mesh(geo, mat);
    const phi = (i / items.length) * Math.PI * 2;
    m.position.set(Math.sin(phi) * R, 0, Math.cos(phi) * R);
    m.rotation.y = phi;
    m.userData = { i, phi, hover: 0 };
    ring.add(m); meshes[i] = m;
  }));

  const state = { progress: 0, angle: 0, drag: 0, vel: 0, dragging: false, hovered: -1, front: -1 };
  let lastX = 0, downX = 0, moved = 0;
  const ray = new THREE.Raycaster();
  const pick = (e) => {
    engine.rayFor(view, e.clientX, e.clientY, ray);
    const hit = ray.intersectObjects(meshes, false)[0];
    return hit && hit.face && hit.object.userData.i;
  };
  el.addEventListener('pointerdown', e => {
    if (e.target.closest('button,a')) return;
    state.dragging = true; lastX = downX = e.clientX; moved = 0; el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', e => {
    if (state.dragging) {
      const dx = e.clientX - lastX; lastX = e.clientX; moved += Math.abs(dx);
      state.vel = dx * 0.006; state.drag += state.vel;
    } else {
      const i = pick(e); state.hovered = (i === undefined || i === false) ? -1 : i;
      el.classList.toggle('is-hovering', state.hovered >= 0);
    }
  });
  el.addEventListener('pointerup', e => {
    if (!state.dragging) return;
    state.dragging = false;
    if (moved < 6) { const i = pick(e); if (i !== undefined && i !== false && i >= 0) onPick && onPick(i); }
  });
  el.addEventListener('pointerleave', () => { state.hovered = -1; el.classList.remove('is-hovering'); });

  const view = {
    el, scene, camera,
    update(t, dt) {
      if (!state.dragging) { state.drag += state.vel; state.vel *= Math.pow(0.93, dt * 60); }
      const target = -state.progress * Math.PI * 1.35 + state.drag + (reduceMotion ? 0 : t * 0.02);
      const prev = state.angle;
      state.angle = damp(state.angle, target, 5, dt);
      const vel = (state.angle - prev) / Math.max(dt, 1e-3);
      ring.rotation.y = state.angle;
      const small = isSmall();
      const lift = small ? 0.1 : 0.34;   // keeps the front panel clear of the heading
      camera.position.set(engine.pointer.nx * 0.25, 0.15 + lift + engine.pointer.ny * 0.12, R + (small ? 9.2 : 7.2));
      camera.lookAt(0, lift, 0);
      // which panel faces us?
      let best = -1, bd = 1e9;
      meshes.forEach((m, i) => {
        let a = (m.userData.phi + state.angle) % (Math.PI * 2); if (a < 0) a += Math.PI * 2;
        const d = Math.min(a, Math.PI * 2 - a); if (d < bd) { bd = d; best = i; }
        m.userData.hover = damp(m.userData.hover, state.hovered === i ? 1 : 0, 8, dt);
        const u = m.material.uniforms; u.uHover.value = m.userData.hover; u.uVel.value = vel * 0.15;
        m.scale.setScalar(1 + m.userData.hover * 0.04);
      });
      if (best !== state.front) { state.front = best; onFront && onFront(best); }
    }
  };
  engine.add(view);
  return { view, state };
}
