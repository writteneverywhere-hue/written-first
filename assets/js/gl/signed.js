/* =========================================================
   "Signed◆" statement: a dark stage where the full stop of the
   word is a real refracting diamond, inside a slow drift of
   small gems that scatter away from the cursor.
   ========================================================= */
import * as THREE from 'three';
import { gemMaterial, gemGeometry } from './materials.js';
import { damp, isSmall, reduceMotion } from './engine.js';

export function createSigned(engine, el, dotEl) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0, 12);
  const geo = gemGeometry();

  const hero = new THREE.Mesh(geo, gemMaterial(engine.envCube, { tint: '#3554ff', glow: 1.15 }));
  scene.add(hero);

  const COUNT = isSmall() ? 60 : 140;
  const mat = gemMaterial(engine.envCube, { tint: '#2d49f0', glow: 0.9 });
  const inst = new THREE.InstancedMesh(geo, mat, COUNT);
  const P = [], dummy = new THREE.Object3D();
  for (let i = 0; i < COUNT; i++) {
    P.push({
      base: new THREE.Vector3((Math.random() - 0.5) * 22, (Math.random() - 0.5) * 12, -Math.random() * 14 - 1),
      off: new THREE.Vector3(), s: 0.05 + Math.random() * 0.16, sp: 0.2 + Math.random() * 0.8, ph: Math.random() * 6.28
    });
  }
  scene.add(inst);

  const state = { progress: 0 };
  const ndc = new THREE.Vector3(), mouse = new THREE.Vector3(), tmp = new THREE.Vector3();

  const view = {
    el, scene, camera, clearColor: 0x0c0c0f,
    update(t, dt, rect) {
      mat.uniforms.uTime.value = t; hero.material.uniforms.uTime.value = t;
      // place the big gem on the DOM placeholder (the full stop)
      if (dotEl) {
        const r = dotEl.getBoundingClientRect();
        const x = ((r.left + r.width / 2 - rect.left) / rect.width) * 2 - 1;
        const y = -((r.top + r.height / 2 - rect.top) / rect.height) * 2 + 1;
        ndc.set(x, y, 0.5).unproject(camera);
        const dir = ndc.sub(camera.position).normalize();
        const dist = 8;
        hero.position.copy(camera.position).addScaledVector(dir, dist);
        const worldH = 2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        hero.scale.setScalar((r.height / rect.height) * worldH * 0.62);
      }
      hero.rotation.set(Math.sin(t * 0.5) * 0.2, t * 0.8, 0);

      // cursor in world space at z = -4
      const p = engine.pointer;
      const mx = ((p.x - rect.left) / rect.width) * 2 - 1, my = -((p.y - rect.top) / rect.height) * 2 + 1;
      mouse.set(mx, my, 0.5).unproject(camera).sub(camera.position).normalize();
      const tz = (-5 - camera.position.z) / Math.min(-1e-3, mouse.z);
      mouse.multiplyScalar(tz).add(camera.position);
      const drift = state.progress * 5;
      for (let i = 0; i < COUNT; i++) {
        const g = P[i];
        tmp.copy(g.base); tmp.y += Math.sin(t * g.sp * 0.5 + g.ph) * 0.4 + drift * (0.4 + g.sp);
        tmp.x += Math.cos(t * g.sp * 0.3 + g.ph) * 0.3;
        // repel from cursor
        const dx = tmp.x - mouse.x, dy = tmp.y - mouse.y; const d2 = dx * dx + dy * dy;
        const push = reduceMotion ? 0 : 2.2 / (1 + d2);
        g.off.x = damp(g.off.x, dx * push * 0.5, 3, dt); g.off.y = damp(g.off.y, dy * push * 0.5, 3, dt);
        tmp.add(g.off);
        dummy.position.copy(tmp);
        dummy.rotation.set(t * g.sp + g.ph, t * g.sp * 1.3, 0);
        dummy.scale.setScalar(g.s);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      camera.position.x = damp(camera.position.x, p.nx * 0.4, 3, dt);
      camera.position.y = damp(camera.position.y, p.ny * 0.3, 3, dt);
      camera.lookAt(0, 0, 0);
    }
  };
  engine.add(view);
  return { view, state };
}
