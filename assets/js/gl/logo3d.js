/* =========================================================
   The Written signature in 3D: the traced script logo extruded
   with a soft, puffy bevel and a satin-stitch normal map so it
   reads as raised embroidery. The diamond becomes a real gem.
   ========================================================= */
import * as THREE from 'three';
import { THEME } from '../data.js';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { satinNormal, gemMaterial, gemGeometry } from './materials.js';

export async function createLogo3D(engine, { width = 4, inkColor = '#141416' } = {}) {
  const text = (await (await fetch(new URL('../../logo-diamond.svg', import.meta.url))).text()).replace('currentColor', '#000000');
  const data = new SVGLoader().parse(text);
  const group = new THREE.Group();
  let ink = null, diamondBox = null;
  const vb = data.xml.getAttribute('viewBox').split(/\s+/).map(Number);
  const s = width / vb[2];
  const k = vb[2] / 168;          // extrusion settings were tuned for a 168-unit-wide drawing

  for (const path of data.paths) {
    const isDia = (path.userData.node.getAttribute('class') || '') === 'dia';
    const shapes = SVGLoader.createShapes(path);
    if (isDia) {
      const pts = shapes[0].getPoints();
      diamondBox = new THREE.Box2().setFromPoints(pts);
      continue;
    }
    const geo = new THREE.ExtrudeGeometry(shapes, {
      depth: 3.0 * k, bevelEnabled: true, bevelThickness: 1.5 * k, bevelSize: 0.6 * k, bevelOffset: -0.1 * k, bevelSegments: 5, curveSegments: 7
    });
    ink = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({
      color: inkColor, roughness: 0.42, metalness: 0.0,
      sheen: 1.0, sheenColor: new THREE.Color('#6d7080'), sheenRoughness: 0.35,
      clearcoat: 0.25, clearcoatRoughness: 0.5,
      normalMap: satinNormal(0.11 / k), normalScale: new THREE.Vector2(0.55, 0.55)
    }));
    group.add(ink);
  }
  // SVG y points down: flip, scale, centre
  group.scale.set(s, -s, s);
  const outer = new THREE.Group();
  outer.add(group);
  const box = new THREE.Box3().setFromObject(group);
  const centre = box.getCenter(new THREE.Vector3());
  group.position.sub(centre);

  // the gem sits where the embroidered diamond was
  const gem = new THREE.Mesh(gemGeometry(), gemMaterial(engine.envCube, { tint: THEME.gem, glow: 1.3 }));
  if (diamondBox) {
    const c = diamondBox.getCenter(new THREE.Vector2());
    const size = (diamondBox.max.x - diamondBox.min.x) * s;
    gem.position.set(c.x * s - centre.x, -c.y * s - centre.y, 0.12);
    gem.userData.baseScale = size * 0.66;
    gem.scale.setScalar(gem.userData.baseScale);
  }
  outer.add(gem);
  outer.userData = { ink, gem, width: box.max.x - box.min.x, height: box.max.y - box.min.y };
  return outer;
}
