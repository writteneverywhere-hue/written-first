/* =========================================================
   Hero: the 3D Written signature with a refracting diamond,
   surrounded by floating 3D socks (shaped as worn, logo side out) and gems. Reacts to the
   cursor (tilt + depth parallax) and to scroll (flies apart).
   ========================================================= */
import * as THREE from 'three';
import { createLogo3D } from './logo3d.js';
import { createSock } from './sock.js';
import { gemMaterial, gemGeometry } from './materials.js';
import { damp, isSmall, reduceMotion } from './engine.js';
import { THREADS, THREAD_ORDER, THEME, THEME_NAME, SOCK_BASES } from '../data.js';
// little gems: every thread colour on the default site; a theme preview keeps to its accent + neutrals
const GEM_TINTS = THEME_NAME === 'blue'
  ? THREAD_ORDER.map(k => THREADS[k].hex)
  : [THEME.gem, THREADS['classic-white'].hex, THREADS['gun-metallic'].hex, THEME.gem, THREADS['classic-white'].hex, THREADS['gun-metallic'].hex, THEME.gem];

export async function createHero(engine, el) {
  const scene = new THREE.Scene();
  scene.environment = engine.envMap;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, 11);

  scene.environmentIntensity = 0.5;
  const key = new THREE.DirectionalLight(0xffffff, 1.9); key.position.set(4, 6, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0xcfd6ff, 0.8); rim.position.set(-6, 2, -4); scene.add(rim);

  const world = new THREE.Group(); scene.add(world);
  const logo = await createLogo3D(engine, { width: 4.6 });
  const logoWrap = new THREE.Group();          // layout scale lives here, intro scale on `logo`
  logoWrap.add(logo); world.add(logoWrap);

  // floating socks, shaped as worn (the leg is invisible, like the product shots) and posed with the logo side
  // to the viewer, each with a different diamond colour; they sway rather than spin so the logo stays readable.
  // r = [rx, ry, rz]: ry ≈ π shows the logo side (foot to the left, as in the product mockup); rz ≈ -0.29 is on tiptoe.
  // Placed in screen terms so every aspect gets the same composition: n = [x, y] across the view (-1…1) at depth z,
  // f = the sock's height as a fraction of the view's height. p/m = desktop / phone.
  const sockSpots = [
    { p: { n: [-0.77, 0.0], z: -0.6, f: 0.32 }, m: { n: [-0.6, 0.52], z: -1.4, f: 0.14 }, r: [0.05, Math.PI + 0.2, -0.29], d: 0.8, b: 'white', t: THEME.thread },
    { p: { n: [0.77, -0.1], z: 0.2, f: 0.32 }, m: { n: [0.56, -0.13], z: -0.8, f: 0.19 }, r: [0.04, Math.PI - 0.18, -0.22], d: 1.0, b: 'black', t: 'classic-white' },
    { p: { n: [-0.5, 0.52], z: -3.4, f: 0.19 }, m: { n: [-0.6, -0.16], z: -2.6, f: 0.14 }, r: [0.1, Math.PI + 0.12, -0.62], d: 0.5, b: 'white', t: 'emerald' },
    { p: { n: [0.5, 0.48], z: -3.0, f: 0.21 }, m: { n: [0.6, 0.53], z: -3.2, f: 0.13 }, r: [0.1, Math.PI - 0.12, 0.08], d: 0.6, b: 'white', t: 'red' }
  ];
  // never two of the same diamond colour (the theme's thread may already be one of the others)
  const used = new Set();
  for (const sp of sockSpots) {
    if (used.has(sp.t)) sp.t = SOCK_BASES[sp.b].threads.find(t => !used.has(t)) || sp.t;
    used.add(sp.t);
  }
  const socks = [];
  for (const spot of sockSpots) {
    const sk = await createSock(spot.b, spot.t, isSmall() ? 0.6 : 0.8);
    sk.rotation.set(...spot.r);
    sk.userData.spot = spot;
    sk.userData.phase = Math.random() * Math.PI * 2;
    world.add(sk); socks.push(sk);
  }
  // little gems
  const gemGeo = gemGeometry();
  const gems = [];
  const gemMats = [];
  const gemSpots = [[-1.6, 2.2, -0.5, 0.14], [1.9, -2.1, 0.6, 0.12], [4.6, 1.2, -2, 0.18], [-4.8, -0.6, -2.5, 0.16], [-0.9, -1.7, 1.9, 0.1], [1.2, 2.6, -1.8, 0.11], [5.2, -2.6, -3.4, 0.2]];
  gemSpots.forEach(([x, y, z, s], i) => {
    const mat = gemMaterial(engine.envCube, { tint: GEM_TINTS[i % GEM_TINTS.length] });
    gemMats.push(mat);
    const g = new THREE.Mesh(gemGeo, mat);
    g.position.set(x, y, z); g.scale.setScalar(s);
    g.userData = { base: new THREE.Vector3(x, y, z), phase: Math.random() * 6, spin: 0.4 + Math.random() * 0.8 };
    world.add(g); gems.push(g);
  });

  const SOCK_H = 2.55;                         // the sock's own height (cuff to sole), in its units
  const state = { intro: 0, scroll: 0, tiltX: 0, tiltY: 0, logoSpin: 0 };

  function layout(aspect) {
    // keep the signature comfortably inside narrow screens
    const fit = Math.min(1, aspect / 1.25) * (isSmall() ? 1.12 : 1);
    logoWrap.scale.setScalar(fit);
    const small = isSmall();
    const spread = small ? 0.38 : Math.min(1, aspect / 1.6);
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    socks.forEach(sk => {
      const sp = sk.userData.spot, L = small ? sp.m : sp.p;
      const hh = (camera.position.z - L.z) * tanH, hw = hh * aspect;     // half the view at the sock's depth
      sk.userData.home = new THREE.Vector3(L.n[0] * hw, L.n[1] * hh, L.z);
      sk.scale.setScalar(L.f * 2 * hh / SOCK_H);
    });
    gems.forEach(g => g.userData.home = g.userData.base.clone().multiply(new THREE.Vector3(spread, small ? 1.15 : 1, 1)));
  }
  layout(1.6);

  const view = {
    el, scene, camera,
    onAspect: (aspect) => layout(aspect),
    update(t, dt) {
      const p = engine.pointer;
      const intro = state.intro, sc = state.scroll;
      const pk = isSmall() ? 0.2 : 0.6;        // (a tap on a phone shouldn't throw the composition over the text)
      state.tiltX = damp(state.tiltX, reduceMotion ? 0 : -p.ny * 0.12 * pk, 4, dt);
      state.tiltY = damp(state.tiltY, reduceMotion ? 0 : p.nx * 0.25 * pk, 4, dt);
      world.rotation.set(state.tiltX, state.tiltY, 0);

      // logo: assembles on intro, drifts up and away on scroll
      const lift = sc * 3.2;
      logoWrap.position.set(0, (isSmall() ? 0.55 : 0.25) + lift + (1 - intro) * -0.6 + Math.sin(t * 0.8) * 0.05, -sc * 2.5);
      logo.rotation.set(0.08 - sc * 0.6, Math.sin(t * 0.35) * 0.12 + (1 - intro) * -1.2, (1 - intro) * 0.25);
      logo.scale.setScalar(0.001 + intro);
      const gem = logo.userData.gem;
      gem.scale.setScalar(gem.userData.baseScale * (1 + 0.04 * Math.sin(t * 2)));
      gem.rotation.set(0, t * 0.9, 0);
      gem.material.uniforms.uTime.value = t;

      socks.forEach((sk, i) => {
        const u = sk.userData, d = u.spot.d;
        const bob = reduceMotion ? 0 : Math.sin(t * 0.7 + u.phase) * 0.08;
        const fly = sc * (3 + d * 3);
        sk.position.set(
          u.home.x * (1 + sc * 0.9) + p.nx * -0.3 * d * pk,
          u.home.y + bob + p.ny * -0.2 * d * pk + (1 - intro) * -6 * (0.6 + d * 0.4),
          u.home.z + fly
        );
        const sw = reduceMotion ? 0 : 1;
        sk.rotation.x = u.spot.r[0] + Math.sin(t * 0.3 + u.phase) * 0.06 * sw;
        sk.rotation.y = u.spot.r[1] + Math.sin(t * 0.42 + u.phase) * 0.18 * sw * (i % 2 ? 1 : -1);
        sk.rotation.z = u.spot.r[2] + Math.cos(t * 0.25 + u.phase) * 0.07 * sw;
      });
      gems.forEach(g => {
        const u = g.userData;
        g.position.set(u.home.x + p.nx * -0.5, u.home.y + Math.sin(t + u.phase) * 0.15 + (1 - intro) * 4, u.home.z + sc * 4);
        g.rotation.set(t * u.spin * 0.6, t * u.spin, 0);
      });
      gemMats.forEach(m => { m.uniforms.uTime.value = t; });
    }
  };
  engine.add(view);
  return { view, state };
}
