/* =========================================================
   The Crew Sock: a pinned, scroll-driven 3D product tour.
   Scroll moves the camera between details (embroidery → ribs →
   heel) with live hotspots; at the end it becomes a configurator
   (colourways, drag to spin). Exposes state for the DOM layer.
   ========================================================= */
import * as THREE from 'three';
import { createSock, sockGeometry } from './sock.js';
import { damp, lerp, smoothstep, isSmall, makeShadow, reduceMotion } from './engine.js';

export async function createSockStage(engine, el, hotspotEls) {
  const scene = new THREE.Scene();
  scene.environment = engine.envMap;
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  scene.environmentIntensity = 0.72;
  const key = new THREE.DirectionalLight(0xffffff, 2.1); key.position.set(3, 5, 6); scene.add(key);
  const fill = new THREE.DirectionalLight(0xdfe4ff, 0.45); fill.position.set(-5, 1, 2); scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffffff, 1.1); rim.position.set(-2, 4, -6); scene.add(rim);

  const sock = await createSock('white', 'royal-blue', isSmall() ? 0.75 : 1);
  const spin = new THREE.Group();       // user / colourway spin
  const pose = new THREE.Group();       // scroll choreography
  spin.add(sock); pose.add(spin); scene.add(pose);
  const shadow = makeShadow(3.2, 0.28); shadow.position.y = -1.75; scene.add(shadow);

  // hotspot anchors in sock-local space
  const geo = sockGeometry(isSmall() ? 0.75 : 1);
  const centre = new THREE.Box3().setFromBufferAttribute(geo.geometry.attributes.position).getCenter(new THREE.Vector3());
  const zSide = geo.logoU === 0.25 ? 1 : -1;
  const at = (s, dir, out = 0.31) => geo.curve.getPointAt(s).add(dir.clone().normalize().multiplyScalar(out)).sub(centre);
  const anchors = [
    { p: at(0.13, new THREE.Vector3(0, 0, zSide)), face: 0 },                         // embroidery
    { p: at(0.3, new THREE.Vector3(-0.9, 0, zSide * 0.45)), face: 1.1 },               // ribbed leg
    { p: at(0.555, new THREE.Vector3(-1, -0.9, 0), 0.4), face: Math.PI / 2 }           // heel
  ];

  // scroll keyframes: [progress, rotY, rotX, camDist, focus(anchor index or -1), sockX]
  const K = [
    { p: 0.0, ry: -0.75, rx: 0.1, dist: 9.5, focus: -1, x: 1.25, my: -0.75 },
    { p: 0.25, ry: anchors[0].face, rx: 0.05, dist: 3.4, focus: 0, x: 0, my: 0 },
    { p: 0.5, ry: anchors[1].face, rx: -0.12, dist: 4.6, focus: 1, x: 0, my: 0 },
    { p: 0.72, ry: anchors[2].face, rx: 0.15, dist: 4.4, focus: 2, x: 0, my: 0 },
    { p: 1.0, ry: Math.PI * 2 - 0.6, rx: 0.12, dist: 9.0, focus: -1, x: 1.3, my: 0.95 }
  ];

  const state = {
    progress: 0, smooth: 0,
    dragVel: 0, dragOffset: 0, dragging: false,
    colourSpin: 0, colourTarget: 0, pendingColour: null,
    activeHotspot: -1
  };
  const target = new THREE.Vector3(), camPos = new THREE.Vector3(), tmp = new THREE.Vector3();
  const focusCur = new THREE.Vector3();

  function sample(p) {
    let i = 0; while (i < K.length - 2 && p > K[i + 1].p) i++;
    const a = K[i], b = K[i + 1];
    const t = smoothstep(0, 1, (p - a.p) / (b.p - a.p));
    return { a, b, t };
  }

  // drag to spin (horizontal)
  let lastX = 0;
  el.addEventListener('pointerdown', e => {
    if (e.target.closest('button,a,input,label,select')) return;
    state.dragging = true; lastX = e.clientX; el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', e => {
    if (!state.dragging) return;
    const dx = e.clientX - lastX; lastX = e.clientX;
    state.dragVel = dx * 0.012; state.dragOffset += state.dragVel;
  });
  const release = () => { state.dragging = false; };
  el.addEventListener('pointerup', release); el.addEventListener('pointercancel', release);

  function setColour(base, thread) {
    if (base === sock.userData.base && thread === sock.userData.thread) return;
    state.colourTarget += Math.PI * 2;
    state.swapAt = state.colourTarget - Math.PI;
    state.pendingColour = [base, thread];
  }

  const view = {
    el, scene, camera,
    update(t, dt, rect) {
      state.smooth = damp(state.smooth, state.progress, 6, dt);
      const { a, b, t: k } = sample(state.smooth);
      const small = isSmall();
      // pose
      if (!state.dragging) { state.dragOffset += state.dragVel; state.dragVel *= Math.pow(0.9, dt * 60); state.dragOffset = damp(state.dragOffset, 0, state.smooth > 0.9 ? 0 : 0.6, dt); }
      const idle = (state.smooth > 0.92 && !reduceMotion) ? t * 0.25 : 0;
      // colour change spin
      state.colourSpin = damp(state.colourSpin, state.colourTarget, 4.5, dt);
      if (state.pendingColour && state.colourSpin >= state.swapAt) {
        const [b2, t2] = state.pendingColour; state.pendingColour = null; sock.userData.setColorway(b2, t2);
      }
      pose.rotation.set(lerp(a.rx, b.rx, k), lerp(a.ry, b.ry, k), 0);
      spin.rotation.y = state.dragOffset + idle + state.colourSpin;
      const sx = small ? 0 : lerp(a.x, b.x, k);
      const sy = small ? lerp(a.my, b.my, k) : 0;
      pose.position.set(sx, sy, 0);
      shadow.position.x = sx; shadow.position.y = -1.75 + sy;

      // camera: orbit distance + focus on the active detail
      const dist = lerp(a.dist, b.dist, k) * (small ? 1.25 : 1);
      const fa = a.focus >= 0 ? anchors[a.focus].p : null, fb = b.focus >= 0 ? anchors[b.focus].p : null;
      const toWorld = (v) => tmp.copy(v).applyMatrix4(sock.matrixWorld);
      pose.updateMatrixWorld(true);
      const pa = fa ? toWorld(fa).clone() : new THREE.Vector3(sx, 0, 0);
      const pb = fb ? toWorld(fb).clone() : new THREE.Vector3(sx, 0, 0);
      focusCur.lerpVectors(pa, pb, k);
      target.copy(focusCur);
      // when framing a detail, push it off-centre so the copy has room
      const offX = small ? 0 : -0.55 * lerp(a.focus >= 0 ? 1 : 0, b.focus >= 0 ? 1 : 0, k) * (dist / 4);
      camPos.set(target.x + offX + engine.pointer.nx * 0.15, target.y + 0.35 + engine.pointer.ny * 0.1, dist);
      camera.position.copy(camPos);
      camera.lookAt(target.x + offX, target.y, 0);

      // hotspots: project anchors to the stage rect
      const active = k < 0.5 ? a.focus : b.focus;
      const show = (k > 0.25 && k < 0.75) ? -1 : active;
      anchors.forEach((an, i) => {
        const h = hotspotEls[i]; if (!h) return;
        const w = toWorld(an.p).clone().project(camera);
        const x = (w.x * 0.5 + 0.5) * rect.width, y = (-w.y * 0.5 + 0.5) * rect.height;
        h.style.transform = `translate3d(${x}px,${y}px,0)`;
        h.classList.toggle('is-on', show === i && w.z < 1);
      });
      state.activeHotspot = show;
    }
  };
  engine.add(view);
  return { view, state, setColour, sock };
}
