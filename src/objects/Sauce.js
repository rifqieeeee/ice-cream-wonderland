// Botol saus dan goresan saus 3D (TubeGeometry) yang mengikuti gerakan pointer pada permukaan es krim.

import * as THREE from 'three';
import { mat, geo, addHitProxy, setShadows } from '../core/Materials.js';
import { SAUCES } from '../data/ingredients.js';

/** Botol saus. Origin = dasar botol. Ujung botol menghadap atas (diputar saat dipakai). */
export function createSauceBottle(type) {
  const s = SAUCES[type];
  const group = new THREE.Group();
  group.name = `sauce-${type}`;
  group.userData.category = 'sauces';
  group.userData.id = type;

  const profile = [
    [0.001, 0], [0.3, 0], [0.36, 0.08], [0.37, 0.7], [0.3, 0.96], [0.14, 1.12], [0.001, 1.12],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const body = new THREE.Mesh(
    geo('sauce-body', () => new THREE.LatheGeometry(profile, 22)),
    mat(s.color, { rough: 0.3 }),
  );
  group.add(body);

  // pita label putih agar mudah dikenali
  const label = new THREE.Mesh(
    geo('sauce-label', () => new THREE.CylinderGeometry(0.375, 0.375, 0.28, 22, 1, true)),
    mat('#FFF4DE', { rough: 0.6, side: THREE.DoubleSide }),
  );
  label.position.y = 0.42;
  group.add(label);

  const cap = new THREE.Mesh(
    geo('sauce-cap', () => new THREE.CylinderGeometry(0.1, 0.16, 0.2, 14)),
    mat('#FFFFFF', { rough: 0.4 }),
  );
  cap.position.y = 1.2;
  group.add(cap);
  const nozzle = new THREE.Mesh(
    geo('sauce-nozzle', () => new THREE.ConeGeometry(0.07, 0.26, 12)),
    mat(s.color, { rough: 0.3 }),
  );
  nozzle.position.y = 1.4;
  group.add(nozzle);

  const shine = new THREE.Mesh(
    geo('sauce-shine', () => new THREE.CapsuleGeometry(0.03, 0.4, 3, 6)),
    mat('#FFFFFF', { emissive: '#FFFFFF', emissiveIntensity: 0.2, opacity: 0.5 }),
  );
  shine.position.set(-0.22, 0.65, 0.25);
  group.add(shine);

  addHitProxy(group, { radius: 0.7, height: 1.8, y: 0.8 });
  setShadows(group, true, false);
  return group;
}

/** Goresan saus yang dibangun bertahap dari titik-titik pada permukaan es krim (koordinat lokal). */
export class SauceStroke {
  constructor(type, parent) {
    this.type = type;
    this.color = SAUCES[type].color;
    this.parent = parent;
    this.points = [];
    this.material = mat(this.color, { rough: 0.22 });
    this.group = new THREE.Group();
    this.group.name = `sauce-stroke-${type}`;
    this.tube = null;
    this.head = new THREE.Mesh(geo('sauce-head', () => new THREE.SphereGeometry(0.058, 10, 8)), this.material);
    this.head.visible = false;
    this.group.add(this.head);
    this.dirty = false;
    this.lastBuild = 0;
    this.radius = 0.043;
    parent.add(this.group);
  }

  get length() {
    return this.points.length;
  }

  addPoint(p) {
    const last = this.points[this.points.length - 1];
    if (last && last.distanceToSquared(p) < 0.004) return false; // jarak minimum ~0.06
    this.points.push(p.clone());
    this.head.position.copy(p);
    this.head.visible = true;
    this.dirty = true;
    return true;
  }

  /** Bangun ulang tube (dibatasi frekuensinya agar ringan). */
  rebuild(force = false) {
    if (!this.dirty) return;
    const now = performance.now();
    if (!force && now - this.lastBuild < 40) return;
    this.lastBuild = now;
    this.dirty = false;
    if (this.points.length < 2) return;
    const curve = new THREE.CatmullRomCurve3(this.points, false, 'centripetal');
    const segs = Math.min(400, Math.max(6, this.points.length * 3));
    const g = new THREE.TubeGeometry(curve, segs, this.radius, 7, false);
    if (this.tube) {
      this.tube.geometry.dispose();
      this.tube.geometry = g;
    } else {
      this.tube = new THREE.Mesh(g, this.material);
      this.tube.castShadow = true;
      this.group.add(this.tube);
    }
  }

  finish() {
    this.rebuild(true);
    // tutup ujung awal agar tidak terlihat berlubang
    if (this.points.length) {
      const startCap = new THREE.Mesh(geo('sauce-head', () => new THREE.SphereGeometry(0.058, 10, 8)), this.material);
      startCap.position.copy(this.points[0]);
      this.group.add(startCap);
    }
  }

  dispose() {
    if (this.tube) this.tube.geometry.dispose();
    this.parent.remove(this.group);
  }
}
