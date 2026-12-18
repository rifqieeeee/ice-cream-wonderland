// Mesin soft serve + geometry spiral dinamis yang tumbuh bertahap saat tuas ditekan.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mat, geo, addHitProxy, setShadows } from '../core/Materials.js';
import { LAYOUT } from '../data/layout.js';

export const SOFT = {
  maxSize: 3.6, // ukuran maksimum yang dapat dikeluarkan mesin
  baseR: 0.46,
  tubeR: 0.17,
  pitch: 0.2,
  radial: 12,
  /** tinggi spiral untuk ukuran s (s = 1,2,3 -> kecil, sedang, besar) */
  height(s) {
    return s <= 0 ? 0 : 0.25 + 0.5 * s;
  },
  /** ukuran bulat (0 bila belum cukup) */
  sizeOf(s) {
    if (s < 0.5) return 0;
    return Math.min(3, Math.round(s));
  },
};

/** Bangun tube spiral sebagai BufferGeometry indexed sehingga bisa diungkap bertahap dengan drawRange. */
export function buildSpiralGeometry(height, taper) {
  const { baseR, tubeR, pitch, radial } = SOFT;
  const turns = Math.max(1, (height - tubeR) / pitch);
  const rings = Math.min(900, Math.ceil(turns * 22));
  const pos = new Float32Array((rings + 1) * radial * 3);
  const idx = [];
  const C = new THREE.Vector3();
  const C2 = new THREE.Vector3();
  const T = new THREE.Vector3();
  const U = new THREE.Vector3();
  const V = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const yBottom = tubeR * 0.9;
  const yTop = height - tubeR * (taper ? 0.3 : 0.9);

  const center = (t, out) => {
    const a = t * turns * Math.PI * 2;
    const rr = baseR * (1 - (taper ? 0.74 : 0.26) * Math.pow(t, 1.15));
    return out.set(Math.cos(a) * rr, yBottom + t * (yTop - yBottom), Math.sin(a) * rr);
  };
  const radiusAt = (t) => {
    if (!taper) return tubeR;
    const k = Math.max(0, (t - 0.72) / 0.28);
    return tubeR * (1 - 0.78 * k * k);
  };

  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    center(t, C);
    center(Math.min(1, t + 0.002), C2);
    T.copy(C2).sub(center(Math.max(0, t - 0.002), C)).normalize();
    center(t, C);
    U.copy(up).addScaledVector(T, -T.dot(up)).normalize();
    V.crossVectors(T, U).normalize();
    const r = radiusAt(t);
    for (let j = 0; j < radial; j++) {
      const phi = (j / radial) * Math.PI * 2;
      const k = (i * radial + j) * 3;
      pos[k] = C.x + (Math.cos(phi) * U.x + Math.sin(phi) * V.x) * r;
      pos[k + 1] = C.y + (Math.cos(phi) * U.y + Math.sin(phi) * V.y) * r;
      pos[k + 2] = C.z + (Math.cos(phi) * U.z + Math.sin(phi) * V.z) * r;
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * radial + j;
      const b = i * radial + ((j + 1) % radial);
      const c = (i + 1) * radial + j;
      const d = (i + 1) * radial + ((j + 1) % radial);
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.userData = { rings, radial, turns, yBottom, yTop, center };
  return g;
}

/** Es krim spiral. Origin grup = bibir wadah. */
export class SoftServeSpiral {
  constructor(parent) {
    this.group = new THREE.Group();
    this.group.name = 'soft-serve';
    this.group.visible = false;
    parent.add(this.group);
    this.material = mat('#FFF3D2', { rough: 0.48 });
    this.s = 0;
    this.finalized = false;

    const maxH = SOFT.height(SOFT.maxSize);
    this.maxH = maxH;
    this.extruGeo = buildSpiralGeometry(maxH, false);
    this.extruMesh = new THREE.Mesh(this.extruGeo, this.material);
    this.extruMesh.castShadow = true;
    this.extruMesh.frustumCulled = false;
    this.group.add(this.extruMesh);
    this.head = new THREE.Mesh(geo('soft-head', () => new THREE.SphereGeometry(SOFT.tubeR * 0.98, 14, 10)), this.material);
    this.head.castShadow = true;
    this.group.add(this.head);
    this.finalMesh = null;
    this.setProgress(0);
  }

  get height() {
    return SOFT.height(this.s);
  }

  get size() {
    return SOFT.sizeOf(this.s);
  }

  /** Perbarui panjang spiral yang terlihat (fase mengeluarkan es krim). */
  setProgress(s) {
    this.s = Math.max(0, Math.min(SOFT.maxSize, s));
    if (this.finalMesh) {
      this.group.remove(this.finalMesh);
      this.finalMesh.geometry.dispose();
      this.finalMesh = null;
    }
    this.finalized = false;
    const h = this.height;
    if (this.s <= 0.001) {
      this.group.visible = false;
      this.extruMesh.visible = false;
      this.head.visible = false;
      return;
    }
    this.group.visible = true;
    this.extruMesh.visible = true;
    const { rings, radial, center } = this.extruGeo.userData;
    const frac = Math.min(1, h / this.maxH);
    const ringsShown = Math.max(1, Math.floor(frac * rings));
    this.extruGeo.setDrawRange(0, ringsShown * radial * 6);
    const p = center(ringsShown / rings, new THREE.Vector3());
    this.head.position.copy(p);
    this.head.visible = true;
  }

  /** Dipanggil saat tuas dilepas: bentuk akhir meruncing dengan puncak lancip. */
  finalize() {
    if (this.s <= 0.001 || this.finalized) return;
    this.finalized = true;
    this.extruMesh.visible = false;
    this.head.visible = false;
    const g = buildSpiralGeometry(this.height, true);
    this.finalMesh = new THREE.Mesh(g, this.material);
    this.finalMesh.castShadow = true;
    this.finalMesh.frustumCulled = false;
    this.group.add(this.finalMesh);
  }

  /** Lanjutkan mengeluarkan (tuas ditekan lagi setelah finalize). */
  resume() {
    if (this.finalized) this.setProgress(this.s);
  }

  reset() {
    this.setProgress(0);
  }

  /** Bola-bola pendekatan permukaan (koordinat lokal grup es krim; y relatif bibir wadah). */
  colliders(baseY) {
    const out = [];
    const h = this.height;
    if (h <= 0) return out;
    for (let y = 0.18; y <= h - 0.05; y += 0.2) {
      const t = y / h;
      const r = SOFT.baseR * (1 - 0.74 * Math.pow(Math.min(1, t), 1.15)) + SOFT.tubeR * 0.85;
      out.push({ c: new THREE.Vector3(0, baseY + y, 0), r });
    }
    return out;
  }
}

/** Badan mesin soft serve. Origin grup = dasar mesin di atas meja. */
export class SoftServeMachine {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'soft-serve-machine';
    this.railZ = 0.95;
    this.spotZ = LAYOUT.spot.z - LAYOUT.machine.z;
    this.leverAngle = 0.95;
    this.leverTarget = 0.95;
    this.pressed = false;
    this.time = 0;

    const body = new THREE.Mesh(new RoundedBoxGeometry(2.7, 3.4, 1.5, 4, 0.28), mat('#FFF4DE', { rough: 0.5 }));
    body.position.y = 0.55 + 1.7;
    this.group.add(body);

    const plinth = new THREE.Mesh(new RoundedBoxGeometry(3.0, 0.6, 1.8, 3, 0.2), mat('#FFB7CE', { rough: 0.5 }));
    plinth.position.y = 0.3;
    this.group.add(plinth);

    const hood = new THREE.Mesh(new RoundedBoxGeometry(2.9, 0.7, 1.7, 4, 0.3), mat('#DCC8FF', { rough: 0.45 }));
    hood.position.y = 4.0;
    this.group.add(hood);

    const stripe = new THREE.Mesh(new RoundedBoxGeometry(2.74, 0.34, 1.54, 2, 0.1), mat('#B8E8D0', { rough: 0.5 }));
    stripe.position.y = 3.35;
    this.group.add(stripe);

    // pengukur ukuran (gauge) di sisi kiri depan
    const gx = -0.78;
    const gz = 0.77;
    const track = new THREE.Mesh(new RoundedBoxGeometry(0.34, 2.45, 0.08, 2, 0.04), mat('#E7E0F3', { rough: 0.6 }));
    track.position.set(gx, 1.0 + 1.22, gz);
    this.group.add(track);
    this.gaugeBase = 1.0;
    this.gaugeSpan = 2.3;
    this.fill = new THREE.Mesh(
      geo('soft-fill', () => {
        const b = new THREE.BoxGeometry(0.22, 1, 0.1);
        b.translate(0, 0.5, 0);
        return b;
      }),
      mat('#FF7FA8', { rough: 0.4 }),
    );
    this.fill.position.set(gx, this.gaugeBase, gz + 0.02);
    this.fill.scale.y = 0.001;
    this.group.add(this.fill);

    this.markers = [];
    const starShape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.1 : 0.24;
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    starShape.closePath();
    const starGeo = geo('soft-marker-star', () => new THREE.ExtrudeGeometry(starShape, { depth: 0.06, bevelEnabled: false }));
    [1, 2, 3].forEach((size, i) => {
      const m = new THREE.Mesh(starGeo, mat(['#BCE4FA', '#B8E8D0', '#DCC8FF'][i], { rough: 0.4 }));
      m.position.set(gx + 0.42, this.gaugeBase + (size / SOFT.maxSize) * this.gaugeSpan, gz);
      m.userData.size = size;
      this.markers.push(m);
      this.group.add(m);
    });
    this.targetMat = mat('#FFD23F', { rough: 0.3, emissive: '#FFB300', emissiveIntensity: 0.45 });

    // rel dan kepala pengeluaran (naik mengikuti tinggi es krim)
    const rail = new THREE.Mesh(
      geo('soft-rail', () => new THREE.CylinderGeometry(0.07, 0.07, 3.4, 10)),
      mat('#9ED8C0', { rough: 0.4 }),
    );
    rail.position.set(0, 2.3, this.railZ);
    this.group.add(rail);

    this.head = new THREE.Group();
    const armLen = this.spotZ - this.railZ;
    const arm = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.22, armLen + 0.2, 2, 0.06), mat('#B8E8D0', { rough: 0.45 }));
    arm.position.set(0, 0.3, this.railZ + armLen / 2);
    this.head.add(arm);
    const collar = new THREE.Mesh(
      geo('soft-collar', () => new THREE.CylinderGeometry(0.2, 0.2, 0.42, 14)),
      mat('#B8E8D0', { rough: 0.4 }),
    );
    collar.position.set(0, 0.28, this.railZ);
    this.head.add(collar);
    const nozzle = new THREE.Mesh(
      geo('soft-nozzle', () => new THREE.CylinderGeometry(0.34, 0.3, 0.3, 18)),
      mat('#E9EEF3', { metal: 0.4, rough: 0.3 }),
    );
    nozzle.position.set(0, 0.22, this.spotZ);
    this.head.add(nozzle);
    const tip = new THREE.Mesh(
      geo('soft-tip', () => new THREE.CylinderGeometry(0.3, 0.2, 0.14, 8)),
      mat('#C3CFD9', { metal: 0.5, rough: 0.3 }),
    );
    tip.position.set(0, 0.0, this.spotZ);
    this.head.add(tip);
    this.group.add(this.head);
    this.setHeadY(2.6);

    // tuas
    this.leverPivot = new THREE.Group();
    this.leverPivot.position.set(1.52, 2.4, 0.15);
    const hub = new THREE.Mesh(
      geo('soft-hub', () => new THREE.CylinderGeometry(0.2, 0.2, 0.3, 14)),
      mat('#FFB7CE', { rough: 0.4 }),
    );
    hub.rotation.x = Math.PI / 2;
    this.leverPivot.add(hub);
    const rod = new THREE.Mesh(
      geo('soft-rod', () => {
        const c = new THREE.CylinderGeometry(0.09, 0.09, 1.0, 10);
        c.rotateZ(Math.PI / 2);
        c.translate(0.5, 0, 0);
        return c;
      }),
      mat('#E9EEF3', { metal: 0.4, rough: 0.3 }),
    );
    this.leverPivot.add(rod);
    this.knob = new THREE.Mesh(
      geo('soft-knob', () => new THREE.SphereGeometry(0.26, 16, 12)),
      mat('#FF6B8E', { rough: 0.3 }),
    );
    this.knob.position.x = 1.05;
    this.leverPivot.add(this.knob);
    const hit = addHitProxy(this.leverPivot, { radius: 0.95, shape: 'sphere', y: 0 });
    hit.position.set(1.0, 0, 0);
    this.group.add(this.leverPivot);
    this.leverPivot.rotation.z = this.leverAngle;

    // halo sorot untuk tuas
    this.halo = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 14, 10),
      new THREE.MeshBasicMaterial({ color: '#FFE066', transparent: true, opacity: 0.0, depthWrite: false }),
    );
    this.halo.position.x = 1.05;
    this.leverPivot.add(this.halo);

    setShadows(this.group);
    this.group.userData.enabled = true;
  }

  /** Atur tinggi kepala (koordinat lokal grup, dasar nozzle). */
  setHeadY(y) {
    this.head.position.y = y;
  }

  /** Isi pengukur sesuai ukuran saat ini. */
  setSize(s) {
    this.fill.scale.y = Math.max(0.001, (s / SOFT.maxSize) * this.gaugeSpan);
  }

  /** Sorot ukuran target pada pengukur. */
  setTarget(size) {
    this.markers.forEach((m) => {
      const hit = m.userData.size === size;
      m.material = hit ? this.targetMat : mat(['#BCE4FA', '#B8E8D0', '#DCC8FF'][m.userData.size - 1], { rough: 0.4 });
      m.scale.setScalar(hit ? 1.55 : 0.9);
      m.userData.target = hit;
    });
  }

  setPressed(on) {
    this.pressed = on;
    this.leverTarget = on ? -0.35 : 0.95;
  }

  setHighlight(on) {
    this.highlight = on;
  }

  update(dt) {
    this.time += dt;
    this.leverAngle += (this.leverTarget - this.leverAngle) * Math.min(1, dt * 14);
    this.leverPivot.rotation.z = this.leverAngle;
    // denyut sorotan tuas dan penanda target
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 5);
    this.halo.material.opacity = this.highlight && !this.pressed ? 0.25 + pulse * 0.4 : 0;
    this.halo.scale.setScalar(1 + pulse * 0.2);
    for (const m of this.markers) {
      if (m.userData.target) m.rotation.z = Math.sin(this.time * 3) * 0.18;
    }
  }
}
