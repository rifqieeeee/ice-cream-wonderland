// Bola es krim (scoop) dan sendok scoop sebagai alat yang digerakkan pemain.

import * as THREE from 'three';
import { mat, geo, flavorTexture, setShadows } from '../core/Materials.js';
import { SCOOP } from '../data/layout.js';
import { FLAVORS } from '../data/flavors.js';

function skirtGeometry(R) {
  const g = new THREE.TorusGeometry(R * 0.82, R * 0.2, 10, 30);
  g.rotateX(Math.PI / 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const a = Math.atan2(z, x);
    const wave = 1 + Math.sin(a * 9) * 0.045;
    pos.setX(i, x * wave);
    pos.setZ(i, z * wave);
    pos.setY(i, pos.getY(i) + Math.sin(a * 7 + 1) * R * 0.035);
  }
  g.computeVertexNormals();
  return g;
}

/** Bola es krim dengan "rok" bergelombang di bagian bawah. Pivot = pusat bola. */
export function createScoopBall(flavorId, R = SCOOP.R) {
  const f = FLAVORS[flavorId] || FLAVORS.vanilla;
  const material = mat(f.stripes ? '#FFFFFF' : '#FFFFFF', { map: flavorTexture(f.id), rough: 0.5 });
  const group = new THREE.Group();
  group.name = `scoop-${f.id}`;
  const sphere = new THREE.Mesh(geo(`scoop-sphere-${R}`, () => new THREE.SphereGeometry(R, 30, 22)), material);
  group.add(sphere);
  const skirt = new THREE.Mesh(geo(`scoop-skirt-${R}`, () => skirtGeometry(R)), material);
  skirt.position.y = -R * 0.46;
  group.add(skirt);
  group.userData.radius = R;
  group.userData.flavor = f.id;
  setShadows(group, true, false);
  return group;
}

/** Sendok scoop: mangkuk logam + gagang mint. Pivot = pusat mangkuk. */
export class ScoopTool {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'scoop-tool';
    this.inner = new THREE.Group(); // dimiringkan saat membawa bola
    this.group.add(this.inner);

    const bowlGeo = geo('tool-bowl', () => new THREE.SphereGeometry(0.4, 22, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2));
    const bowl = new THREE.Mesh(bowlGeo, mat('#D9E2EA', { metal: 0.45, rough: 0.28, side: THREE.DoubleSide }));
    this.inner.add(bowl);

    const rimGeo = geo('tool-rim', () => new THREE.TorusGeometry(0.4, 0.035, 8, 28));
    const rim = new THREE.Mesh(rimGeo, mat('#C3CFD9', { metal: 0.5, rough: 0.3 }));
    rim.rotation.x = Math.PI / 2;
    this.inner.add(rim);

    const neckGeo = geo('tool-neck', () => new THREE.CylinderGeometry(0.05, 0.05, 0.5, 8));
    const neck = new THREE.Mesh(neckGeo, mat('#C3CFD9', { metal: 0.5, rough: 0.3 }));
    neck.rotation.z = Math.PI / 2.6;
    neck.position.set(0.5, 0.12, 0);
    this.inner.add(neck);

    const handleGeo = geo('tool-handle', () => new THREE.CylinderGeometry(0.1, 0.085, 1.25, 12));
    const handle = new THREE.Mesh(handleGeo, mat('#7BD3B0', { rough: 0.45 }));
    handle.rotation.z = Math.PI / 2.6;
    handle.position.set(1.12, 0.52, 0);
    this.inner.add(handle);

    const capGeo = geo('tool-cap', () => new THREE.SphereGeometry(0.115, 12, 10));
    const cap = new THREE.Mesh(capGeo, mat('#FFB7CE'));
    cap.position.set(1.62, 0.78, 0);
    this.inner.add(cap);

    setShadows(this.group, true, false);
    this.ball = null;
    this.flavor = null;
  }

  /** Tampilkan bola di atas sendok (atau hapus bila null). */
  setBall(flavorId) {
    if (this.ball) {
      this.inner.remove(this.ball);
      this.ball = null;
    }
    this.flavor = flavorId;
    if (flavorId) {
      this.ball = createScoopBall(flavorId, 0.36);
      this.ball.position.y = 0.13;
      this.inner.add(this.ball);
    }
  }
}
