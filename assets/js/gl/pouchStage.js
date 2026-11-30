/* =========================================================
   The pouch: the real packaging photo on a softly pillowed 3D
   surface that tilts with the cursor and scroll. A moving foil
   highlight follows the tilt, so the metallic film catches the
   light the way the real pouch does.
   ========================================================= */
import * as THREE from 'three';
import { damp, isSmall, makeShadow, reduceMotion } from './engine.js';

const vert = /* glsl */`
  uniform float uBulge;
  varying vec2 vUv; varying vec3 vN; varying vec3 vW;
  void main(){
    vUv = uv;
    vec3 p = position;
    float bx = 1.0 - pow(abs(uv.x - 0.5) * 2.0, 2.2), by = 1.0 - pow(abs(uv.y - 0.52) * 2.0, 3.0);
    p.z += uBulge * bx * by;
    // normal from the bulge (finite difference of the height field)
    float e = 0.002;
    float hx = uBulge * (1.0 - pow(abs(uv.x + e - 0.5) * 2.0, 2.2)) * by - uBulge * bx * by;
    float hy = uBulge * bx * (1.0 - pow(abs(uv.y + e - 0.52) * 2.0, 3.0)) - uBulge * bx * by;
    vec3 n = normalize(vec3(-hx / e * 0.35, -hy / e * 0.35, 1.0));
    vN = normalize(mat3(modelMatrix) * n);
    vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const frag = /* glsl */`
  uniform sampler2D uTex; uniform float uGlint; uniform float uTime;
  varying vec2 vUv; varying vec3 vN; varying vec3 vW;
  void main(){
    vec4 tex = texture2D(uTex, vUv);
    if (tex.a < 0.02) discard;
    vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
    vec3 L = normalize(vec3(0.4, 0.8, 0.9));
    float lum = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
    float foil = 1.0 - smoothstep(0.35, 0.75, lum);                 // dark foil areas, not the window
    // sweeping highlight band that moves with the tilt
    float band = exp(-pow((vUv.x * 0.75 + vUv.y * 0.55) - uGlint, 2.0) / 0.0025);
    float spec = pow(max(dot(reflect(-L, N), V), 0.0), 60.0);
    vec3 c = tex.rgb * (0.96 + 0.06 * dot(N, L));
    c += vec3(0.9, 0.92, 1.0) * (band * 0.22 + spec * 0.12) * foil;
    gl_FragColor = vec4(c, tex.a);
    #include <colorspace_fragment>
  }`;

export async function createPouchStage(engine, el) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  const tex = await new THREE.TextureLoader().loadAsync('assets/img/pouch-cut.webp');
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const aspect = tex.image.width / tex.image.height;
  const H = 3.9, W = H * aspect;
  const mat = new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: frag, transparent: true, side: THREE.DoubleSide,
    uniforms: { uTex: { value: tex }, uBulge: { value: 0.16 }, uGlint: { value: 0.5 }, uTime: { value: 0 } }
  });
  const pouch = new THREE.Mesh(new THREE.PlaneGeometry(W, H, 48, 64), mat);
  const group = new THREE.Group(); group.add(pouch); scene.add(group);
  const shadow = makeShadow(3.0, 0.32); shadow.position.y = -H / 2 - 0.35; shadow.scale.set(1, 0.35, 1); scene.add(shadow);

  const state = { progress: 0, rx: 0, ry: 0 };
  const view = {
    el, scene, camera,
    update(t, dt) {
      const p = engine.pointer, small = isSmall();
      const sway = reduceMotion ? 0 : Math.sin(t * 0.6) * 0.12;
      state.ry = damp(state.ry, p.nx * 0.45 + sway + (state.progress - 0.5) * 0.9, 4, dt);
      state.rx = damp(state.rx, -p.ny * 0.2 + Math.cos(t * 0.5) * 0.04, 4, dt);
      group.rotation.set(state.rx, state.ry, Math.sin(t * 0.4) * 0.02);
      group.position.y = Math.sin(t * 0.9) * 0.06 + (small ? -1.05 : 0);
      group.position.x = small ? 0 : 1.15;
      shadow.position.x = group.position.x; shadow.position.y = group.position.y - H / 2 - 0.35;
      mat.uniforms.uGlint.value = 0.62 + state.ry * 0.9 - state.rx * 0.4;
      mat.uniforms.uTime.value = t;
      camera.position.set(0, 0, small ? 13.5 : 9.2);
      camera.lookAt(0, 0, 0);
    }
  };
  engine.add(view);
  return { view, state };
}
