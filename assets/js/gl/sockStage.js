/* =========================================================
   The Crew Sock: a pinned, scroll-driven 3D product tour.
   Scroll moves the camera between details (embroidery → ribs →
   heel) with live hotspots; at the end it becomes a configurator
   (colourways, drag to spin). Exposes state for the DOM layer.
   ========================================================= */
import * as THREE from 'three';
import { createSock, sockGeometry } from './sock.js';
import { gemMaterial, gemGeometry } from './materials.js';
import { THREADS } from '../data.js';
import { damp, lerp, smoothstep, isSmall, makeShadow, reduceMotion } from './engine.js';

export async function createSockStage(engine, el, hotspotEls) {
  const scene = new THREE.Scene();
  scene.environment = engine.envMap;
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  scene.environmentIntensity = 0.6;
  const key = new THREE.DirectionalLight(0xffffff, 1.7); key.position.set(3, 5, 6); scene.add(key);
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
    { p: at(0.128, new THREE.Vector3(0, 0, zSide)), dot: at(0.131, new THREE.Vector3(-0.4, 0, zSide * 0.92)), face: 0 },                         // embroidery
    { p: at(0.3, new THREE.Vector3(-0.9, 0, zSide * 0.45)), face: 1.1 },               // ribbed leg
    { p: at(0.555, new THREE.Vector3(-1, -0.9, 0), 0.4), face: 0.55 }           // heel
  ];

  // scroll keyframes: [progress, rotY, rotX, camDist, focus(anchor index or -1), sockX]
  const K = [
    { p: 0.0, ry: -0.32, rx: 0.1, dist: 9.5, focus: -1, x: 1.25, my: -0.75 },
    { p: 0.25, ry: anchors[0].face, rx: 0.05, dist: 2.15, focus: 0, x: 0, my: 0 },
    { p: 0.5, ry: anchors[1].face, rx: -0.12, dist: 5.4, focus: 1, x: 0, my: 0 },
    { p: 0.72, ry: anchors[2].face, rx: 0.3, dist: 6.2, focus: 2, x: 0, my: 0 },
    { p: 1.0, ry: Math.PI * 2 - 0.6, rx: 0.12, dist: 9.0, focus: -1, x: 1.3, my: 0.95 }
  ];

  // a burst of little diamonds in the new thread colour whenever the colour changes
  const BURST = 26;
  const burstMat = gemMaterial(engine.envCube, { tint: '#ffffff', glow: 1.1 });
  const burst = new THREE.InstancedMesh(gemGeometry(), burstMat, BURST);
  burst.frustumCulled = false; burst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(burst);
  const bP = new Float32Array(BURST * 3), bV = new Float32Array(BURST * 3), bS = new Float32Array(BURST), bR = new Float32Array(BURST * 2);
  let burstT = 99;
  const bDummy = new THREE.Object3D();
  function fireBurst(threadKey) {
    const origin = anchors[0].p.clone().applyMatrix4(sock.matrixWorld);
    const c = new THREE.Color(THREADS[threadKey].hex);
    for (let i = 0; i < BURST; i++) {
      bP[i * 3] = origin.x; bP[i * 3 + 1] = origin.y; bP[i * 3 + 2] = origin.z;
      const a = Math.random() * Math.PI * 2, up = 1.5 + Math.random() * 2.5, out = 1.2 + Math.random() * 2.2;
      bV[i * 3] = Math.cos(a) * out; bV[i * 3 + 1] = up; bV[i * 3 + 2] = Math.sin(a) * out + 1.2;
      bS[i] = 0.05 + Math.random() * 0.07; bR[i * 2] = Math.random() * 6; bR[i * 2 + 1] = (Math.random() - 0.5) * 14;
      burst.setColorAt(i, c);
    }
    burst.instanceColor.needsUpdate = true;
    burstT = 0; burst.visible = true;
  }
  const white = new THREE.Color('#ffffff');
  for (let i = 0; i < BURST; i++) { bDummy.scale.setScalar(0); bDummy.updateMatrix(); burst.setMatrixAt(i, bDummy.matrix); burst.setColorAt(i, white); }
  burst.visible = false;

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
    sock.userData.setColorway(base, thread, !reduceMotion);   // dye line sweeps cuff → toe while it spins
    fireBurst(thread);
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
      const detailK = lerp(a.focus >= 0 ? 1 : 0, b.focus >= 0 ? 1 : 0, k);
      const offX = small ? 0 : -0.55 * detailK * (dist / 4);
      const offY = small ? 0.3 * detailK * (dist / 4) : 0;     // phones: drop the detail below the caption
      camPos.set(target.x + offX + engine.pointer.nx * 0.15, target.y + offY + 0.35 + engine.pointer.ny * 0.1, dist);
      camera.position.copy(camPos);
      camera.lookAt(target.x + offX, target.y + offY, 0);

      // hotspots: project anchors to the stage rect
      const active = k < 0.5 ? a.focus : b.focus;
      const show = (k > 0.25 && k < 0.75) ? -1 : active;
      anchors.forEach((an, i) => {
        const h = hotspotEls[i]; if (!h) return;
        const w = toWorld(an.dot || an.p).clone().project(camera);
        const x = (w.x * 0.5 + 0.5) * rect.width, y = (-w.y * 0.5 + 0.5) * rect.height;
        h.style.transform = `translate3d(${x}px,${y}px,0)`;
        h.classList.toggle('is-on', show === i && w.z < 1);
      });
      state.activeHotspot = show;
      // burst physics
      if (burstT < 2.2) {
        burstT += dt;
        const life = Math.max(0, 1 - burstT / 2.2);
        for (let i = 0; i < BURST; i++) {
          bV[i * 3 + 1] -= 6.5 * dt;
          bP[i * 3] += bV[i * 3] * dt; bP[i * 3 + 1] += bV[i * 3 + 1] * dt; bP[i * 3 + 2] += bV[i * 3 + 2] * dt;
          bR[i * 2] += bR[i * 2 + 1] * dt;
          bDummy.position.set(bP[i * 3], bP[i * 3 + 1], bP[i * 3 + 2]);
          bDummy.rotation.set(bR[i * 2], bR[i * 2] * 0.7, 0);
          bDummy.scale.setScalar(bS[i] * Math.min(1, burstT * 6) * life);
          bDummy.updateMatrix(); burst.setMatrixAt(i, bDummy.matrix);
        }
        burst.instanceMatrix.needsUpdate = true;
        burstMat.uniforms.uTime.value = t;
        if (burstT >= 2.2) burst.visible = false;
      }
    }
  };
  engine.add(view);
  return { view, state, setColour, sock };
}
