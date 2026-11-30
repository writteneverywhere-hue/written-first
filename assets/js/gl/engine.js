/* =========================================================
   Engine: one WebGL renderer on a fixed full-screen canvas.
   Each 3D section registers a "view" (scene + camera + DOM element);
   every frame each visible view is drawn into its element's
   on-screen rectangle with scissor testing. One GPU context,
   shared textures, and the 3D stays locked to the page layout.
   ========================================================= */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const isTouch = window.matchMedia('(hover: none), (pointer: coarse)').matches;
export const isSmall = () => window.innerWidth < 760;
export const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({
      canvas, antialias: true, alpha: true, powerPreference: 'high-performance', stencil: false
    });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.6 : 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1.0;
    r.setClearColor(0x000000, 0);
    r.autoClear = false;

    this.views = [];
    this.pointer = { x: 0, y: 0, nx: 0, ny: 0 };   // px and -1..1 (whole window)

    // Studio lighting shared by all scenes: PBR environment + a cube map for the gem shader
    const room = new RoomEnvironment();
    const pmrem = new THREE.PMREMGenerator(r);
    this.envMap = pmrem.fromScene(room, 0.035).texture;
    pmrem.dispose();
    this.envCube = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const cubeCam = new THREE.CubeCamera(0.1, 50, this.envCube);
    cubeCam.update(r, makeGemEnvironment());

    this.resize = this.resize.bind(this);
    window.addEventListener('resize', this.resize);
    window.addEventListener('pointermove', e => {
      this.pointer.x = e.clientX; this.pointer.y = e.clientY;
      this.pointer.nx = (e.clientX / window.innerWidth) * 2 - 1;
      this.pointer.ny = -((e.clientY / window.innerHeight) * 2 - 1);
    }, { passive: true });
    this.resize();
  }

  resize() {
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
  }

  add(view) { this.views.push(view); return view; }

  /** Draw every view whose element is on screen. */
  render(time, dt) {
    const r = this.renderer;
    const W = window.innerWidth, H = window.innerHeight;
    r.setScissorTest(false);
    r.clear(true, true, true);
    r.setScissorTest(true);
    for (const v of this.views) {
      const rect = v.el.getBoundingClientRect();
      const onScreen = rect.bottom > -2 && rect.top < H + 2 && rect.right > 0 && rect.left < W && rect.width > 0 && rect.height > 0;
      if (onScreen !== v.onScreen) { v.onScreen = onScreen; v.onVisibility && v.onVisibility(onScreen); }
      if (!onScreen) continue;
      // clip the stage to the visible window area (avoids huge viewports for tall sections)
      const x = rect.left, y = H - rect.bottom, w = rect.width, h = rect.height;
      r.setViewport(x, y, w, h);
      const x0 = Math.max(0, x), y0 = Math.max(0, y), x1 = Math.min(W, x + w), y1 = Math.min(H, y + h);
      r.setScissor(x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0));
      const aspect = w / h;
      if (v.camera.isPerspectiveCamera && Math.abs(v.camera.aspect - aspect) > 1e-4) {
        v.camera.aspect = aspect; v.camera.updateProjectionMatrix();
        v.onAspect && v.onAspect(aspect, rect);
      }
      if (v.clearColor !== undefined) {
        r.setClearColor(v.clearColor, 1);
        r.clear(true, true, false);
        r.setClearColor(0x000000, 0);
      } else {
        r.clear(false, true, false);
      }
      v.update(time, dt, rect);
      r.render(v.scene, v.camera);
    }
  }

  /** Ray from a pointer event into a view's camera. */
  rayFor(view, clientX, clientY, raycaster) {
    const rect = view.el.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, view.camera);
    return raycaster;
  }
}

/** A dark studio with hot softboxes: what the diamond reflects and refracts. */
function makeGemEnvironment() {
  const scene = new THREE.Scene();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(20, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 c = mix(vec3(0.05,0.055,0.07), vec3(0.32,0.34,0.4), smoothstep(-0.6, 0.9, h)); gl_FragColor = vec4(c, 1.0); }'
    })
  );
  scene.add(sky);
  const panel = (w, h, x, y, z, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k * 1.04), side: THREE.DoubleSide, toneMapped: false }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); scene.add(m);
  };
  panel(10, 3, 0, 9, 4, 6);       // top front strip
  panel(4, 9, -9, 2, 3, 4.5);     // left tall box
  panel(4, 9, 9, 1, -2, 3.5);     // right tall box
  panel(6, 2, 2, -7, 6, 1.6);     // low fill
  panel(2.5, 2.5, -4, 5, -8, 8);  // back kicker
  panel(1.2, 6, 6, 6, 7, 7);      // thin rim strip
  return scene;
}

/* ---------- small helpers ---------- */
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Soft round contact shadow (canvas texture on a plane). */
export function makeShadow(size = 2, opacity = 0.35) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(0,0,0,1)'); grd.addColorStop(0.45, 'rgba(0,0,0,.45)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = -1;
  return m;
}
