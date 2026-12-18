// Cup kertas bergaris dan mangkuk sundae kaca. Origin grup = dasar di atas meja.

import * as THREE from 'three';
import { mat, geo, stripeTexture, addHitProxy, setShadows } from '../core/Materials.js';

export function createCup() {
  const group = new THREE.Group();
  group.name = 'cup';

  const profile = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.42, 0),
    new THREE.Vector2(0.45, 0.05),
    new THREE.Vector2(0.66, 1.05),
    new THREE.Vector2(0.62, 1.05),
    new THREE.Vector2(0.4, 0.1),
    new THREE.Vector2(0.001, 0.1),
  ];
  const bodyGeo = geo('cup-body', () => new THREE.LatheGeometry(profile, 32));
  const body = new THREE.Mesh(
    bodyGeo,
    mat('#FFFFFF', { map: stripeTexture('#FFFFFF', '#FFB7CE', 12, 'cup'), side: THREE.DoubleSide, rough: 0.6 }),
  );
  group.add(body);

  const rimGeo = geo('cup-rim', () => new THREE.TorusGeometry(0.64, 0.05, 8, 32));
  const rim = new THREE.Mesh(rimGeo, mat('#FF97B8'));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.05;
  group.add(rim);

  addHitProxy(group, { radius: 0.85, height: 1.5, y: 0.7 });
  setShadows(group);
  return { group, type: 'cup', rimY: 1.05, rimR: 0.66, baseOffset: 0.2, topPad: 0.2 };
}

export function createBowl() {
  const group = new THREE.Group();
  group.name = 'bowl';

  const profile = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.58, 0),
    new THREE.Vector2(0.6, 0.06),
    new THREE.Vector2(0.44, 0.12),
    new THREE.Vector2(0.15, 0.24),
    new THREE.Vector2(0.13, 0.52),
    new THREE.Vector2(0.32, 0.66),
    new THREE.Vector2(0.72, 0.76),
    new THREE.Vector2(1.0, 1.0),
    new THREE.Vector2(1.1, 1.32),
    new THREE.Vector2(1.12, 1.45),
    new THREE.Vector2(1.04, 1.45),
    new THREE.Vector2(1.0, 1.3),
    new THREE.Vector2(0.88, 1.02),
    new THREE.Vector2(0.62, 0.84),
    new THREE.Vector2(0.001, 0.8),
  ];
  const bowlGeo = geo('bowl-body', () => new THREE.LatheGeometry(profile, 36));
  const glass = new THREE.Mesh(
    bowlGeo,
    mat('#CFEBFF', { opacity: 0.55, side: THREE.DoubleSide, rough: 0.15 }),
  );
  glass.renderOrder = 5;
  group.add(glass);

  // dasar bawah mangkuk (pita pink) agar terlihat cantik dari atas
  const footGeo = geo('bowl-foot', () => new THREE.CylinderGeometry(0.6, 0.62, 0.07, 28));
  const foot = new THREE.Mesh(footGeo, mat('#FFB7CE', { rough: 0.5 }));
  foot.position.y = 0.035;
  group.add(foot);
  const rimGeo = geo('bowl-rim', () => new THREE.TorusGeometry(1.08, 0.035, 8, 36));
  const rim = new THREE.Mesh(rimGeo, mat('#FFFFFF', { rough: 0.3 }));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.45;
  group.add(rim);

  addHitProxy(group, { radius: 1.1, height: 1.5, y: 0.75 });
  setShadows(group, true, true);
  return { group, type: 'bowl', rimY: 1.45, rimR: 1.1, baseOffset: -0.36, topPad: 0.2 };
}
