/* =========================================================
   Hero: the 3D Written signature with a refracting diamond,
   surrounded by floating 3D socks (worn on display leg forms) and gems. Reacts to the
   cursor (tilt + depth parallax) and to scroll (flies apart).
   ========================================================= */
import * as THREE from 'three';
import { createLogo3D } from './logo3d.js';
import { createSock } from './sock.js';
import { gemMaterial, gemGeometry } from './materials.js';
import { damp, isSmall, reduceMotion } from './engine.js';
import { THREADS, THREAD_ORDER, THEME, THEME_NAME } from '../data.js';
// little gems: every thread colour on the default site; a theme preview keeps to its accent + neutrals
const GEM_TINTS = THEME_NAME === 'blue'
  ? THREAD_ORDER.map(k => THREADS[k].hex)
  : [THEME.gem, THREADS['classic-white'].hex, THREADS['gun-metallic'].hex, THEME.gem, THREADS['classic-white'].hex, THREADS['gun-metallic'].hex, THEME.gem];

export async function createHero(engine, el) {
  const scene = new THREE.Scene();
  scene.environment = engine.envMap;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, 11);

  scene.environmentIntensity = 0.85;
  const key = new THREE.DirectionalLight(0xffffff, 1.8); key.position.set(4, 6, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0xcfd6ff, 0.8); rim.position.set(-6, 2, -4); scene.add(rim);

  const world = new THREE.Group(); scene.add(world);
  const logo = await createLogo3D(engine, { width: 4.6 });
  const logoWrap = new THREE.Group();          // layout scale lives here, intro scale on `logo`
  logoWrap.add(logo); world.add(logoWrap);

  // floating socks (shared geometry/material), arranged in depth around the logo
  // p = desktop position, m = phone position (narrow screens get their own composition)
  const sockSpots = [
    { p: [-4.0, 1.5, -1.6], m: [-1.2, 2.25, -1.4], r: [0.3, 0.6, -0.5], s: 0.78, d: 0.8, b: 'white', t: THEME.thread },
    { p: [4.15, -0.35, -0.8], m: [1.35, -0.75, -1.0], r: [-0.2, -0.9, 0.45], s: 0.82, d: 1.0, b: 'black', t: 'gun-metallic' },
    { p: [-4.35, -0.35, 0.4], m: [-1.5, -0.55, -2.6], r: [0.5, 1.4, 0.9], s: 0.58, d: 1.3, b: 'white', t: 'emerald' },
    { p: [3.0, 2.2, -3.2], m: [1.5, 2.0, -3.4], r: [0.2, -0.4, -1.1], s: 0.7, d: 0.5, b: 'white', t: 'red' },
    { p: [-1.9, 2.75, -4.6], m: [0.3, 3.6, -6.0], r: [1.2, 0.3, 0.2], s: 0.62, d: 0.4, b: 'black', t: 'classic-white' }
  ];
  const socks = [];
  for (const spot of sockSpots) {
    const sk = await createSock(spot.b, spot.t, isSmall() ? 0.6 : 0.8, { leg: { above: 0.62, around: isSmall() ? 48 : 64 } });
    sk.position.fromArray(spot.p);
    sk.rotation.set(...spot.r);
    sk.scale.setScalar(spot.s);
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

  const state = { intro: 0, scroll: 0, tiltX: 0, tiltY: 0, logoSpin: 0 };

  function layout(aspect) {
    // keep the signature comfortably inside narrow screens
    const fit = Math.min(1, aspect / 1.25) * (isSmall() ? 1.12 : 1);
    logoWrap.scale.setScalar(fit);
    const small = isSmall();
    const spread = small ? 0.38 : Math.min(1, aspect / 1.6);
    socks.forEach(sk => {
      const sp = sk.userData.spot, p = small ? sp.m : sp.p;
      sk.userData.home = new THREE.Vector3(p[0] * (small ? 1 : spread), p[1], p[2]);
      sk.scale.setScalar(sp.t === 'classic-white' && small ? 0.0001 : sp.s * (small ? 0.72 : 1));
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
      state.tiltX = damp(state.tiltX, reduceMotion ? 0 : -p.ny * 0.12, 4, dt);
      state.tiltY = damp(state.tiltY, reduceMotion ? 0 : p.nx * 0.25, 4, dt);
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
        const bob = reduceMotion ? 0 : Math.sin(t * 0.7 + u.phase) * 0.12;
        const fly = sc * (3 + d * 3);
        sk.position.set(
          u.home.x * (1 + sc * 0.9) + p.nx * -0.35 * d,
          u.home.y + bob + p.ny * -0.25 * d + (1 - intro) * -6 * (0.6 + d * 0.4),
          u.home.z + fly
        );
        sk.rotation.x = u.spot.r[0] + Math.sin(t * 0.3 + u.phase) * 0.15;
        sk.rotation.y = u.spot.r[1] + t * 0.12 * (i % 2 ? 1 : -1);
        sk.rotation.z = u.spot.r[2] + Math.cos(t * 0.25 + u.phase) * 0.1;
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
