// Waffle cone berdiri pada dudukan kecil. Origin grup = dasar dudukan di atas meja.

import * as THREE from 'three';
import { mat, geo, waffleTexture, addHitProxy, setShadows } from '../core/Materials.js';

export function createCone() {
  const group = new THREE.Group();
  group.name = 'cone';

  // dudukan (stand) berwarna pink
  const standGeo = geo('cone-stand', () => new THREE.CylinderGeometry(0.7, 0.56, 0.42, 24));
  const stand = new THREE.Mesh(standGeo, mat('#FFB7CE', { rough: 0.5 }));
  stand.position.y = 0.21;
  group.add(stand);
  const ringGeo = geo('cone-stand-ring', () => new THREE.TorusGeometry(0.66, 0.05, 8, 28));
  const ring = new THREE.Mesh(ringGeo, mat('#FF97B8'));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.42;
  group.add(ring);

  // badan cone (ujung di bawah)
  const bodyH = 1.62;
  const bodyGeo = geo('cone-body', () => {
    const g = new THREE.ConeGeometry(0.62, bodyH, 30, 1, true);
    g.rotateX(Math.PI);
    return g;
  });
  const body = new THREE.Mesh(
    bodyGeo,
    mat('#FFFFFF', { map: waffleTexture(), side: THREE.DoubleSide, rough: 0.8 }),
  );
  body.position.y = 0.3 + bodyH / 2;
  group.add(body);

  const rimY = 0.3 + bodyH;
  const rimGeo = geo('cone-rim', () => new THREE.TorusGeometry(0.62, 0.055, 8, 30));
  const rim = new THREE.Mesh(rimGeo, mat('#D9A55A', { rough: 0.7 }));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = rimY;
  group.add(rim);

  const lidGeo = geo('cone-lid', () => new THREE.CircleGeometry(0.6, 24));
  const lid = new THREE.Mesh(lidGeo, mat('#C9953F', { side: THREE.DoubleSide }));
  lid.rotation.x = -Math.PI / 2;
  lid.position.y = rimY - 0.04;
  group.add(lid);

  addHitProxy(group, { radius: 0.85, height: 2.3, y: 1.1 });
  setShadows(group);

  return { group, type: 'cone', rimY, rimR: 0.62, baseOffset: 0.36, topPad: 0.2 };
}
