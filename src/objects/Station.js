// Station: kelompok objek interaktif pada rak depan (wadah, topping, saus, dekorasi) yang
// muncul/menghilang dengan animasi lembut sesuai tahap permainan, serta sorotan (halo) bahan berikutnya.

import * as THREE from 'three';
import { geo } from '../core/Materials.js';
import { easeOutBack, clamp } from '../core/Utils.js';

const haloMaterial = new THREE.MeshBasicMaterial({
  color: '#FFE066',
  transparent: true,
  opacity: 0.85,
  side: THREE.DoubleSide,
  depthWrite: false,
});

export function createHalo(radius) {
  const m = new THREE.Mesh(geo(`halo-${radius}`, () => new THREE.RingGeometry(radius * 0.78, radius, 36)), haloMaterial);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.03;
  m.visible = false;
  m.renderOrder = 6;
  return m;
}

export class Station {
  constructor(name, baseY = 0) {
    this.name = name;
    this.group = new THREE.Group();
    this.group.name = `station-${name}`;
    this.group.visible = false;
    this.baseY = baseY;
    this.items = [];
    this.t = 0;
    this.target = 0;
    this.time = 0;
  }

  /** Susun item dalam satu baris, rata tengah. */
  setItems(objs, spacing = 1.45, z = 0, scale = 1) {
    for (const it of this.items) this.group.remove(it);
    this.items = [];
    const n = objs.length;
    objs.forEach((o, i) => {
      o.position.set((i - (n - 1) / 2) * spacing, 0, z);
      o.scale.setScalar(scale);
      if (!o.userData.halo) {
        const halo = createHalo(o.userData.haloR || 0.85);
        o.add(halo);
        o.userData.halo = halo;
      }
      o.userData.baseY = 0;
      o.userData.homePos = o.position.clone();
      o.userData.homeScale = scale;
      o.userData.highlight = false;
      this.group.add(o);
      this.items.push(o);
    });
  }

  show() {
    this.target = 1;
    this.group.visible = true;
  }

  hide() {
    this.target = 0;
  }

  get isShown() {
    return this.target === 1;
  }

  /** Sorot item dengan id tertentu (atau matikan semua bila id kosong). */
  highlight(id) {
    for (const it of this.items) it.userData.highlight = !!id && it.userData.id === id;
  }

  /** Item dapat disentuh hanya ketika station terlihat. */
  get enabled() {
    return this.target === 1 && this.t > 0.6;
  }

  update(dt) {
    this.time += dt;
    if (this.t !== this.target) {
      const step = dt * 3.6;
      this.t = this.t < this.target ? Math.min(this.target, this.t + step) : Math.max(this.target, this.t - step);
    }
    const e = this.target === 1 ? easeOutBack(clamp(this.t, 0, 1)) : this.t;
    this.group.position.y = this.baseY - (1 - e) * 1.4;
    this.group.scale.setScalar(0.4 + 0.6 * clamp(e, 0, 1.15));
    if (this.t <= 0.001 && this.target === 0) this.group.visible = false;

    const pulse = 0.5 + 0.5 * Math.sin(this.time * 5);
    for (const it of this.items) {
      const h = it.userData.halo;
      if (h) {
        h.visible = it.userData.highlight;
        if (h.visible) h.scale.setScalar(1 + pulse * 0.12);
      }
      if (it.userData.highlight && !it.userData.held) {
        it.position.y = it.userData.homePos.y + Math.abs(Math.sin(this.time * 4)) * 0.16;
      } else if (!it.userData.held && !it.userData.busy) {
        it.position.y += (it.userData.homePos.y - it.position.y) * Math.min(1, dt * 12);
      }
    }
  }
}
