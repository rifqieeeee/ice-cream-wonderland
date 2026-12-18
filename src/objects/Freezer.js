// Display freezer: bak rasa es krim dalam satu atau dua baris, dilihat dari atas.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mat, geo, flavorTexture, labelTexture, addHitProxy, setShadows } from '../core/Materials.js';
import { FLAVORS } from '../data/flavors.js';
import { Station, createHalo } from './Station.js';

export class Freezer extends Station {
  constructor(baseY) {
    super('freezer', baseY);
    this.tubs = new Map();
    this.body = new THREE.Group();
    this.group.add(this.body);
    this.tubRoot = new THREE.Group();
    this.group.add(this.tubRoot);
  }

  /** Bangun ulang badan freezer dan bak rasa sesuai rasa yang tersedia pada level. */
  setFlavors(ids) {
    // bersihkan
    for (const c of [...this.body.children]) {
      this.body.remove(c);
      if (c.geometry && !c.userData.shared) c.geometry.dispose();
    }
    for (const t of this.tubs.values()) this.tubRoot.remove(t);
    this.tubs.clear();
    this.items = [];

    const n = ids.length;
    const rows = n > 4 ? 2 : 1;
    const perRow = Math.ceil(n / rows);
    const spacing = 1.4;
    const rowW = (perRow - 1) * spacing;
    const width = Math.max(4.4, rowW + 2.4);
    const depth = rows === 1 ? 2.0 : 3.3;

    const bodyMesh = new THREE.Mesh(new RoundedBoxGeometry(width, 0.95, depth, 4, 0.2), mat('#BCE4FA', { rough: 0.45 }));
    bodyMesh.position.y = 0.475;
    this.body.add(bodyMesh);
    const trim = new THREE.Mesh(new RoundedBoxGeometry(width + 0.1, 0.1, depth + 0.1, 3, 0.05), mat('#FFFFFF', { rough: 0.35 }));
    trim.position.y = 0.93;
    this.body.add(trim);
    const stripe = new THREE.Mesh(new RoundedBoxGeometry(width + 0.04, 0.2, depth + 0.04, 2, 0.04), mat('#FFB7CE', { rough: 0.5 }));
    stripe.position.y = 0.45;
    this.body.add(stripe);
    const well = new THREE.Mesh(new RoundedBoxGeometry(width - 0.5, 0.06, depth - 0.5, 2, 0.02), mat('#8CCBEA', { rough: 0.6 }));
    well.position.y = 0.99;
    this.body.add(well);
    setShadows(this.body);

    const rowZ = rows === 1 ? [-0.1] : [-0.75, 0.55];
    const tubGeo = geo('tub-wall', () => new THREE.CylinderGeometry(0.54, 0.5, 0.32, 24));
    const domeGeo = geo('tub-dome', () => new THREE.SphereGeometry(0.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2));
    const ringGeo = geo('tub-ring', () => new THREE.TorusGeometry(0.54, 0.04, 8, 28));

    ids.forEach((id, i) => {
      const r = Math.floor(i / perRow);
      const idxInRow = i % perRow;
      const inThisRow = r === rows - 1 ? n - perRow * (rows - 1) : perRow;
      const f = FLAVORS[id];
      const g = new THREE.Group();
      g.name = `tub-${id}`;
      g.userData.category = 'flavors';
      g.userData.id = id;

      const wall = new THREE.Mesh(tubGeo, mat(f.stripes ? '#FFD6EE' : f.accent, { rough: 0.5 }));
      wall.position.y = 1.0;
      g.add(wall);
      const ring = new THREE.Mesh(ringGeo, mat('#FFFFFF', { rough: 0.4 }));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 1.16;
      g.add(ring);
      const dome = new THREE.Mesh(domeGeo, mat('#FFFFFF', { map: flavorTexture(id), rough: 0.5 }));
      dome.position.y = 1.12;
      dome.scale.y = 0.55;
      g.add(dome);
      g.userData.dome = dome;

      const label = new THREE.Mesh(
        new THREE.PlaneGeometry(0.86, 0.3),
        new THREE.MeshBasicMaterial({ map: labelTexture(f.name, { border: f.stripes ? '#B58CFF' : f.color }), transparent: true }),
      );
      label.rotation.x = -Math.PI / 2;
      label.position.set(0, 1.0, 0.76);
      g.add(label);

      const halo = createHalo(0.8);
      halo.position.y = 1.06;
      g.add(halo);
      g.userData.halo = halo;

      addHitProxy(g, { radius: 0.74, height: 1.1, y: 1.15 });
      setShadows(g, true, true);
      label.castShadow = false;

      g.position.set((idxInRow - (inThisRow - 1) / 2) * spacing, 0, rowZ[r]);
      g.userData.homePos = g.position.clone();
      g.userData.homeScale = 1;
      g.userData.baseY = 0;
      this.tubRoot.add(g);
      this.tubs.set(id, g);
      this.items.push(g);
    });
  }

  /** Animasi cekung kecil saat es krim diambil. */
  dip(id) {
    const t = this.tubs.get(id);
    if (!t) return;
    t.userData.dome.userData.dipT = 0.25;
  }

  /** Posisi dunia permukaan es krim sebuah bak. */
  surfaceWorld(id, out = new THREE.Vector3()) {
    const t = this.tubs.get(id);
    if (!t) return out.set(0, 0, 0);
    t.updateWorldMatrix(true, false);
    return out.set(0, 1.2, 0).applyMatrix4(t.matrixWorld);
  }

  update(dt) {
    super.update(dt);
    for (const t of this.tubs.values()) {
      const d = t.userData.dome;
      if (d.userData.dipT > 0) {
        d.userData.dipT -= dt;
        const k = Math.max(0, d.userData.dipT) / 0.25;
        d.scale.y = 0.55 - Math.sin(k * Math.PI) * 0.18;
      } else d.scale.y = 0.55;
    }
  }
}
