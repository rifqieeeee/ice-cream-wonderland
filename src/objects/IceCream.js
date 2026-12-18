// IceCream: es krim rakitan pemain. Mengelola wadah, scoop bertumpuk, soft serve, topping, saus,
// dekorasi, tumpukan undo, serta pencarian titik permukaan (untuk topping dan saus).

import * as THREE from 'three';
import { createCone } from './Cone.js';
import { createCup, createBowl } from './Cup.js';
import { createScoopBall } from './Scoop.js';
import { createToppingPiece, createDecoration } from './Topping.js';
import { SauceStroke } from './Sauce.js';
import { SoftServeSpiral, SOFT } from './SoftServeMachine.js';
import { SCOOP } from '../data/layout.js';
import { emptyMade } from '../systems/ValidationSystem.js';
import { easeOutBack, easeOutCubic, easeOutBounce, easeLinear } from '../core/Utils.js';

const UP = new THREE.Vector3(0, 1, 0);
const MAX_PIECES_PER_ENTRY = 64;

export class IceCream {
  /** @param {{tweens: import('../core/Utils.js').Tweens, particles?: any}} fx */
  constructor(fx) {
    this.fx = fx;
    this.group = new THREE.Group();
    this.group.name = 'ice-cream';
    this.container = null; // { type, info }
    this.scoops = []; // { flavor, mesh }
    this.entries = []; // tumpukan undo
    this.soft = null;
    this.extruding = false;
    this.stroke = null;
    this._sphere = new THREE.Sphere();
    this._v = new THREE.Vector3();
    this._q = new THREE.Quaternion();
    this._sphereHit = new THREE.Vector3();
  }

  // ------------------------------------------------------------------ wadah
  get hasContainer() {
    return !!this.container;
  }

  get rimY() {
    return this.container ? this.container.info.rimY : 0;
  }

  setContainer(type) {
    this.clear();
    const info = type === 'cone' ? createCone() : type === 'bowl' ? createBowl() : createCup();
    this.container = { type, info };
    this.group.add(info.group);
    this.scoopGroup = new THREE.Group();
    this.toppingGroup = new THREE.Group();
    this.sauceGroup = new THREE.Group();
    this.decoGroup = new THREE.Group();
    this.group.add(this.scoopGroup, this.toppingGroup, this.sauceGroup, this.decoGroup);
    this.entries.push({ type: 'container' });
  }

  /** Bersihkan semuanya (untuk pesanan baru / mulai ulang). */
  clear() {
    this._cancelStroke();
    while (this.group.children.length) this.group.remove(this.group.children[0]);
    this.container = null;
    this.scoops = [];
    this.entries = [];
    this.soft = null;
    this.extruding = false;
    this.group.scale.setScalar(1);
    this.group.rotation.set(0, 0, 0);
  }

  // ------------------------------------------------------------------ scoop
  scoopCenterY(i) {
    const info = this.container.info;
    return info.rimY + info.baseOffset + i * SCOOP.spacing;
  }

  /** Posisi dunia tempat bola berikutnya akan menempel. */
  nextScoopWorld(out = new THREE.Vector3()) {
    this.group.updateWorldMatrix(true, false);
    return out.set(0, this.scoopCenterY(this.scoops.length), 0).applyMatrix4(this.group.matrixWorld);
  }

  /** Titik dunia di atas es krim untuk menahan topping / saus / dekorasi. */
  topWorld(out = new THREE.Vector3(), lift = 0) {
    const c = this.topCollider();
    this.group.updateWorldMatrix(true, false);
    const y = c ? c.c.y + c.r : this.rimY + 0.5;
    return out.set(0, y + lift, 0).applyMatrix4(this.group.matrixWorld);
  }

  /** Tambahkan scoop dengan animasi dari posisi dunia `from`. */
  addScoop(flavor, from, onLand) {
    const index = this.scoops.length;
    const ball = createScoopBall(flavor);
    const target = new THREE.Vector3(0, this.scoopCenterY(index), 0);
    this.scoopGroup.add(ball);
    const start = from ? this.group.worldToLocal(from.clone()) : target.clone().add(new THREE.Vector3(0, 1.2, 0));
    ball.position.copy(start);
    const dur = 0.42;
    this.fx.tweens.add(
      dur,
      (k) => {
        ball.position.lerpVectors(start, target, k);
        ball.position.y += Math.sin(k * Math.PI) * 0.9;
      },
      {
        ease: easeOutCubic,
        onDone: () => {
          ball.position.copy(target);
          this._squash(ball);
          // scoop di bawahnya sedikit tertekan
          this.scoops.forEach((s, i) => {
            if (i < this.scoops.length - 0) s.mesh.scale.y = 0.95;
          });
          if (this.fx.particles) {
            const w = this.group.localToWorld(target.clone());
            this.fx.particles.puff(w, ['#FFFFFF', '#FFE9F1'], 6);
          }
          if (onLand) onLand(ball);
        },
      },
    );
    this.scoops.push({ flavor, mesh: ball });
    this.entries.push({ type: 'scoop', flavor });
    this._trackEntrySafety();
    return ball;
  }

  _squash(obj, amount = 0.2) {
    const baseY = obj.scale.y;
    this.fx.tweens.add(
      0.38,
      (k) => {
        const s = 1 - Math.sin(Math.min(1, k * 1.2) * Math.PI) * amount * (1 - k);
        obj.scale.set(1 + (1 - s) * 0.6, baseY * s, 1 + (1 - s) * 0.6);
      },
      {
        ease: easeOutBack,
        onDone: () => obj.scale.set(1, baseY, 1),
      },
    );
  }

  /** Tambahkan satu bola soft serve tanpa animasi lanjutan (dipakai saat tidak diperlukan). */
  _trackEntrySafety() {
    // Jaga agar tumpukan undo tidak membesar tak terbatas bila pemain menekan terus-menerus.
    if (this.entries.length > 200) this.entries.splice(1, 50);
  }

  // ------------------------------------------------------------------ soft serve
  ensureSoft() {
    if (!this.soft) {
      this.soft = new SoftServeSpiral(this.group);
      this.soft.group.position.y = this.rimY - 0.06;
      this.softEntry = { type: 'soft' };
      this.entries.push(this.softEntry);
    }
    return this.soft;
  }

  startExtrude() {
    const s = this.ensureSoft();
    s.resume();
    this.extruding = true;
  }

  stopExtrude() {
    if (!this.soft) return;
    this.extruding = false;
    if (this.soft.s > 0.001) this.soft.finalize();
  }

  /** Dipanggil tiap frame ketika tuas ditekan. Mengembalikan true bila masih tumbuh. */
  updateExtrude(dt, rate = 0.62) {
    if (!this.extruding || !this.soft) return false;
    const next = Math.min(SOFT.maxSize, this.soft.s + dt * rate);
    this.soft.setProgress(Math.max(0.02, next));
    return next < SOFT.maxSize;
  }

  get softSize() {
    return this.soft ? SOFT.sizeOf(this.soft.s) : 0;
  }

  /** Posisi Y dunia ujung atas spiral (untuk kepala mesin). */
  softTopWorldY() {
    this.group.updateWorldMatrix(true, false);
    const base = this.rimY - 0.06;
    const h = this.soft ? this.soft.height : 0;
    return this.group.position.y + base + h;
  }

  // ------------------------------------------------------------------ permukaan
  /** Bola-bola pendekatan permukaan es krim (koordinat lokal). */
  colliders() {
    if (!this.container) return [];
    if (this.soft && this.soft.s > 0.001 && !this.scoops.length) return this.soft.colliders(this.rimY - 0.06);
    return this.scoops.map((s, i) => ({ c: new THREE.Vector3(0, this.scoopCenterY(i), 0), r: SCOOP.R }));
  }

  topCollider() {
    const cols = this.colliders();
    return cols.length ? cols[cols.length - 1] : null;
  }

  sampleSurface() {
    const cols = this.colliders();
    if (!cols.length) return null;
    for (let tries = 0; tries < 16; tries++) {
      const rnd = Math.random();
      const idx = rnd < 0.62 ? cols.length - 1 : cols.length > 1 && rnd < 0.9 ? cols.length - 2 : Math.floor(Math.random() * cols.length);
      const c = cols[idx];
      const y = 0.12 + Math.random() * 0.88;
      const r = Math.sqrt(1 - y * y);
      const phi = Math.random() * Math.PI * 2;
      const dir = new THREE.Vector3(r * Math.cos(phi), y, r * Math.sin(phi));
      const p = c.c.clone().addScaledVector(dir, c.r);
      let inside = false;
      for (let k = 0; k < cols.length; k++) {
        if (k === idx) continue;
        if (p.distanceTo(cols[k].c) < cols[k].r * 0.98) {
          inside = true;
          break;
        }
      }
      if (!inside) return { p, n: dir };
    }
    const c = cols[cols.length - 1];
    return { p: c.c.clone().add(new THREE.Vector3(0, c.r, 0)), n: UP.clone() };
  }

  /** Titik permukaan terdekat pada sinar (koordinat lokal) untuk menggambar saus. */
  surfaceHit(ray) {
    const cols = this.colliders();
    let best = null;
    let bestT = Infinity;
    this.group.updateWorldMatrix(true, false);
    for (const col of cols) {
      this._sphere.center.copy(col.c).applyMatrix4(this.group.matrixWorld);
      this._sphere.radius = col.r;
      const hit = ray.intersectSphere(this._sphere, this._sphereHit);
      if (hit) {
        const t = hit.distanceTo(ray.origin);
        if (t < bestT) {
          bestT = t;
          best = { hit: hit.clone(), col };
        }
      }
    }
    if (!best) return null;
    const local = this.group.worldToLocal(best.hit);
    const n = local.clone().sub(best.col.c).normalize();
    // pastikan titik tidak berada di dalam bola lain (permukaan terlihat)
    const p = best.col.c.clone().addScaledVector(n, best.col.r + 0.03);
    for (const other of cols) {
      if (other === best.col) continue;
      if (p.distanceTo(other.c) < other.r) return null;
    }
    return { p, n };
  }

  // ------------------------------------------------------------------ topping
  /** Jatuhkan `count` butir topping. Mengembalikan jumlah yang benar-benar dijatuhkan. */
  dropTopping(type, count, fromWorld) {
    if (!this.container) return 0;
    let entry = this.entries[this.entries.length - 1];
    if (!entry || entry.type !== 'topping' || entry.id !== type) {
      entry = { type: 'topping', id: type, pieces: [] };
      this.entries.push(entry);
    }
    let dropped = 0;
    for (let i = 0; i < count; i++) {
      if (entry.pieces.length >= MAX_PIECES_PER_ENTRY) break;
      const s = this.sampleSurface();
      if (!s) break;
      const piece = createToppingPiece(type);
      const q = this._q.setFromUnitVectors(UP, s.n);
      piece.quaternion.copy(q);
      piece.rotateY(Math.random() * Math.PI * 2);
      if (piece.userData.lying) piece.rotateZ(Math.PI / 2);
      const end = s.p.clone().addScaledVector(s.n, 0.012);
      const start = end
        .clone()
        .add(new THREE.Vector3((Math.random() - 0.5) * 0.4, 1.3 + Math.random() * 0.7, (Math.random() - 0.5) * 0.4));
      if (fromWorld) {
        const o = this.group.worldToLocal(fromWorld.clone());
        start.x = o.x + (Math.random() - 0.5) * 0.3;
        start.z = o.z + (Math.random() - 0.5) * 0.3;
        start.y = Math.max(start.y, o.y);
      }
      piece.position.copy(start);
      piece.visible = true;
      this.toppingGroup.add(piece);
      entry.pieces.push(piece);
      const spin = (Math.random() - 0.5) * 6;
      this.fx.tweens.add(
        0.5 + Math.random() * 0.25,
        (k) => {
          piece.position.lerpVectors(start, end, k);
          piece.rotateY(spin * 0.016 * (1 - k));
        },
        { ease: easeOutBounce, delay: i * 0.03 },
      );
      dropped += 1;
    }
    return dropped;
  }

  // ------------------------------------------------------------------ saus
  beginSauce(type) {
    this._cancelStroke();
    this.stroke = new SauceStroke(type, this.sauceGroup);
    return this.stroke;
  }

  /** Tambahkan titik saus dari sinar pointer. Mengembalikan true bila mengenai es krim. */
  sauceTo(ray) {
    if (!this.stroke) return false;
    const hit = this.surfaceHit(ray);
    if (!hit) return false;
    const last = this.stroke.points[this.stroke.points.length - 1];
    if (last && last.distanceTo(hit.p) > 0.18) {
      // sisipkan titik-titik antara yang diproyeksikan ke permukaan agar goresan tidak menembus bola
      const steps = Math.ceil(last.distanceTo(hit.p) / 0.1);
      for (let i = 1; i < steps; i++) {
        const mid = last.clone().lerp(hit.p, i / steps);
        this.stroke.addPoint(this._project(mid));
      }
    }
    this.stroke.addPoint(hit.p);
    return true;
  }

  _project(p) {
    const cols = this.colliders();
    let best = null;
    let bestD = Infinity;
    for (const c of cols) {
      const d = Math.abs(p.distanceTo(c.c) - c.r);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    if (!best) return p;
    return best.c.clone().addScaledVector(p.clone().sub(best.c).normalize(), best.r + 0.03);
  }

  /** Selesaikan goresan: simpan sebagai entri undo bila cukup panjang. */
  endSauce() {
    const s = this.stroke;
    this.stroke = null;
    if (!s) return false;
    if (s.length < 4) {
      s.dispose();
      return false;
    }
    s.finish();
    const last = this.entries[this.entries.length - 1];
    if (last && last.type === 'sauce' && last.id === s.type) last.strokes.push(s);
    else this.entries.push({ type: 'sauce', id: s.type, strokes: [s] });
    return true;
  }

  _cancelStroke() {
    if (this.stroke) {
      this.stroke.dispose();
      this.stroke = null;
    }
  }

  /** Gambar saus otomatis (spiral zig-zag) lalu panggil onDone. Dipakai tap dan tombol bantuan. */
  autoSauce(type, onDone, onPoint) {
    const col = this.topCollider();
    if (!col) {
      if (onDone) onDone(false);
      return;
    }
    const stroke = this.beginSauce(type);
    const total = 70;
    const turns = 3.2;
    let i = 0;
    this.fx.tweens.add(
      1.1,
      (k) => {
        const upto = Math.floor(k * total);
        while (i <= upto && i <= total) {
          const t = i / total;
          const theta = 0.12 + t * 0.95; // dari puncak ke arah samping
          const phi = t * turns * Math.PI * 2;
          const n = new THREE.Vector3(Math.sin(theta) * Math.cos(phi), Math.cos(theta), Math.sin(theta) * Math.sin(phi));
          stroke.addPoint(col.c.clone().addScaledVector(n, col.r + 0.03));
          if (onPoint) onPoint(i);
          i += 1;
        }
        stroke.rebuild();
      },
      {
        ease: easeLinear,
        onDone: () => {
          const ok = this.endSauce();
          if (onDone) onDone(ok);
        },
      },
    );
  }

  // ------------------------------------------------------------------ dekorasi
  get decoCount() {
    return this.entries.filter((e) => e.type === 'decoration').length;
  }

  _decoPose(type, slot) {
    const col = this.topCollider();
    const c = col ? col.c : new THREE.Vector3(0, this.rimY + 0.4, 0);
    const R = col ? col.r : 0.5;
    const az = 0.6 + slot * 2.3;
    const pose = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
    const dirFrom = (theta) => new THREE.Vector3(Math.sin(theta) * Math.cos(az), Math.cos(theta), Math.sin(theta) * Math.sin(az));
    if (type === 'cherry' || type === 'strawberry') {
      const n = dirFrom(slot === 0 ? 0.05 : 0.5);
      pose.pos.copy(c).addScaledVector(n, R - 0.02);
      pose.quat.setFromUnitVectors(UP, n);
      if (type === 'strawberry') {
        const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -1.0);
        pose.quat.multiply(tilt);
      }
    } else if (type === 'wafer' || type === 'chocStick') {
      const n = dirFrom(0.55);
      const out = new THREE.Vector3(Math.cos(az), 0, Math.sin(az));
      const d = n.clone().addScaledVector(out, 0.7).normalize();
      pose.pos.copy(c).addScaledVector(n, R - 0.2);
      pose.quat.setFromUnitVectors(UP, d);
    } else {
      // kue mini menempel di sisi scoop teratas
      const n = dirFrom(1.05);
      pose.pos.copy(c).addScaledVector(n, R + 0.02);
      pose.quat.setFromUnitVectors(UP, n);
      pose.quat.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.22));
    }
    return pose;
  }

  addDecoration(type, fromWorld, onLand) {
    if (!this.container) return null;
    if (this.entries.some((e) => e.type === 'decoration' && e.id === type)) return null;
    const slot = this.decoCount;
    const obj = createDecoration(type);
    const pose = this._decoPose(type, slot);
    this.decoGroup.add(obj);
    const start = fromWorld ? this.group.worldToLocal(fromWorld.clone()) : pose.pos.clone().add(new THREE.Vector3(0, 1.3, 0));
    obj.position.copy(start);
    obj.quaternion.copy(pose.quat);
    obj.scale.setScalar(0.6);
    this.fx.tweens.add(
      0.5,
      (k) => {
        obj.position.lerpVectors(start, pose.pos, k);
        obj.position.y += Math.sin(k * Math.PI) * 0.8;
        obj.scale.setScalar(0.6 + 0.4 * k);
      },
      {
        ease: easeOutCubic,
        onDone: () => {
          obj.position.copy(pose.pos);
          obj.scale.setScalar(1);
          this._squash(obj, 0.12);
          if (this.fx.particles) this.fx.particles.puff(this.group.localToWorld(pose.pos.clone()), ['#FFFFFF', '#FFD93D'], 6);
          if (onLand) onLand(obj);
        },
      },
    );
    this.entries.push({ type: 'decoration', id: type, obj });
    return obj;
  }

  // ------------------------------------------------------------------ undo & pembacaan
  /** Hapus bahan terakhir. Mengembalikan entri yang dihapus (atau null). */
  undo() {
    this._cancelStroke();
    if (this.extruding) this.stopExtrude();
    const e = this.entries.pop();
    if (!e) return null;
    const shrink = (obj, after) => {
      const s0 = obj.scale.clone();
      this.fx.tweens.add(
        0.2,
        (k) => obj.scale.copy(s0).multiplyScalar(1 - k),
        {
          ease: easeLinear,
          onDone: () => {
            if (obj.parent) obj.parent.remove(obj);
            if (after) after();
          },
        },
      );
    };
    switch (e.type) {
      case 'scoop': {
        const s = this.scoops.pop();
        if (s) shrink(s.mesh);
        // scoop tersisa kembali ke bentuk normal
        this.scoops.forEach((x, i) => (x.mesh.scale.y = i === this.scoops.length - 1 ? 1 : 0.95));
        break;
      }
      case 'soft':
        if (this.soft) {
          const soft = this.soft;
          this.soft = null;
          shrink(soft.group, () => {
            soft.reset();
          });
        }
        break;
      case 'topping':
        e.pieces.forEach((p) => shrink(p));
        break;
      case 'sauce':
        e.strokes.forEach((s) => {
          shrink(s.group, () => s.dispose());
        });
        break;
      case 'decoration':
        shrink(e.obj);
        break;
      case 'container':
        // wadah dihapus: es krim kosong kembali
        this.clear();
        break;
      default:
        break;
    }
    return e;
  }

  getMade() {
    const made = emptyMade();
    if (!this.container) return made;
    made.container = this.container.type;
    made.scoops = this.scoops.map((s) => s.flavor);
    if (made.scoops.length) made.kind = 'scoop';
    else if (this.soft) made.kind = 'soft';
    made.softSize = this.softSize;
    made.softDone = !!this.soft && !this.extruding && this.softSize > 0;
    for (const e of this.entries) {
      if (e.type === 'topping' && !made.toppings.includes(e.id)) made.toppings.push(e.id);
      if (e.type === 'sauce' && !made.sauces.includes(e.id)) made.sauces.push(e.id);
      if (e.type === 'decoration' && !made.decorations.includes(e.id)) made.decorations.push(e.id);
    }
    return made;
  }

  /** Goyangkan bagian yang salah sebagai petunjuk visual lembut. */
  wobble(part, indexes = []) {
    const shake = (obj) => {
      const base = obj.rotation.z;
      this.fx.tweens.add(
        0.7,
        (k) => {
          obj.rotation.z = base + Math.sin(k * Math.PI * 6) * 0.1 * (1 - k);
        },
        { ease: easeLinear, onDone: () => (obj.rotation.z = base) },
      );
    };
    if (part === 'base') {
      if (this.soft && !this.scoops.length) shake(this.soft.group);
      else (indexes.length ? indexes : this.scoops.map((_, i) => i)).forEach((i) => this.scoops[i] && shake(this.scoops[i].mesh));
    } else if (part === 'toppings') shake(this.toppingGroup);
    else if (part === 'sauces') shake(this.sauceGroup);
    else if (part === 'decorations') shake(this.decoGroup);
    else if (part === 'container' && this.container) shake(this.container.info.group);
  }

  update() {
    if (this.stroke) this.stroke.rebuild();
  }
}
