// Sistem partikel (confetti, bintang, percikan) memakai InstancedMesh dan object pool tetap:
// tidak ada alokasi objek baru selama permainan berlangsung.

import * as THREE from 'three';

function starGeometry(outer = 1, inner = 0.45, points = 5) {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}

class Pool {
  constructor(scene, geometry, max) {
    this.max = max;
    this.material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false });
    this.mesh = new THREE.InstancedMesh(geometry, this.material, max);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
    this.dummy = new THREE.Object3D();
    this.color = new THREE.Color();
    this.cursor = 0;
    this.items = [];
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < max; i++) {
      this.items.push({
        alive: false,
        p: new THREE.Vector3(),
        v: new THREE.Vector3(),
        r: new THREE.Vector3(),
        rv: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        size: 1,
        gravity: 9,
        drag: 0.4,
      });
      this.mesh.setMatrixAt(i, zero);
      this.mesh.setColorAt(i, this.color.set(0xffffff));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
    this.mesh.count = max;
    scene.add(this.mesh);
  }

  spawn() {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.max; // daur ulang yang tertua
    return { i, it: this.items[i] };
  }

  setColor(i, c) {
    this.mesh.setColorAt(i, this.color.set(c));
    this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt) {
    let any = false;
    const d = this.dummy;
    for (let i = 0; i < this.max; i++) {
      const it = this.items[i];
      if (!it.alive) continue;
      any = true;
      it.life += dt;
      if (it.life >= it.maxLife) {
        it.alive = false;
        d.scale.setScalar(0);
        d.updateMatrix();
        this.mesh.setMatrixAt(i, d.matrix);
        continue;
      }
      it.v.y -= it.gravity * dt;
      const drag = Math.max(0, 1 - it.drag * dt);
      it.v.multiplyScalar(drag);
      it.p.addScaledVector(it.v, dt);
      it.r.addScaledVector(it.rv, dt);
      const t = it.life / it.maxLife;
      const s = it.size * (t < 0.12 ? t / 0.12 : t > 0.7 ? Math.max(0, 1 - (t - 0.7) / 0.3) : 1);
      d.position.copy(it.p);
      d.rotation.set(it.r.x, it.r.y, it.r.z);
      d.scale.setScalar(s);
      d.updateMatrix();
      this.mesh.setMatrixAt(i, d.matrix);
    }
    if (any) this.mesh.instanceMatrix.needsUpdate = true;
  }

  clear() {
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.max; i++) {
      this.items[i].alive = false;
      this.mesh.setMatrixAt(i, zero);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

const CONFETTI_COLORS = ['#FF6B9D', '#FFD166', '#7BE0A0', '#6CC4FF', '#B58CFF', '#FFB347', '#FFFFFF'];

export class ParticleSystem {
  /** @param {THREE.Scene} scene @param {{low?:boolean}} opts */
  constructor(scene, opts = {}) {
    const scale = opts.low ? 0.5 : 1;
    this.confetti = new Pool(scene, new THREE.PlaneGeometry(0.2, 0.12), Math.floor(260 * scale));
    this.stars = new Pool(scene, starGeometry(0.2, 0.09), Math.floor(40 * scale));
    this.dots = new Pool(scene, new THREE.CircleGeometry(0.07, 8), Math.floor(120 * scale));
  }

  _emit(pool, { position, count = 10, colors = CONFETTI_COLORS, speed = 4, spread = 1, up = 3, gravity = 7, life = 1.4, size = 1, drag = 0.4, spin = 8 }) {
    for (let n = 0; n < count; n++) {
      const { i, it } = pool.spawn();
      it.alive = true;
      it.life = 0;
      it.maxLife = life * (0.7 + Math.random() * 0.6);
      it.size = size * (0.7 + Math.random() * 0.6);
      it.gravity = gravity;
      it.drag = drag;
      it.p.set(
        position.x + (Math.random() - 0.5) * 0.2,
        position.y + (Math.random() - 0.5) * 0.2,
        position.z + (Math.random() - 0.5) * 0.2,
      );
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.65) * spread;
      it.v.set(Math.cos(a) * s, up * (0.6 + Math.random() * 0.8), Math.sin(a) * s);
      it.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      it.rv.set((Math.random() - 0.5) * spin, (Math.random() - 0.5) * spin, (Math.random() - 0.5) * spin);
      pool.setColor(i, colors[Math.floor(Math.random() * colors.length)]);
    }
  }

  /** Hujan confetti besar untuk perayaan. */
  confettiBurst(position, count = 60) {
    this._emit(this.confetti, { position, count, speed: 4.5, up: 7, gravity: 8, life: 2.4, size: 1.1, drag: 0.8 });
  }

  /** Bintang kecil yang melayang. */
  starBurst(position, count = 8) {
    this._emit(this.stars, {
      position,
      count,
      colors: ['#FFD93D', '#FFE68A', '#FFC107'],
      speed: 2.4,
      up: 4.2,
      gravity: 4.5,
      life: 1.6,
      size: 1.3,
      drag: 0.6,
      spin: 4,
    });
  }

  /** Percikan kecil (mis. saat scoop mendarat). */
  puff(position, colors = ['#FFFFFF'], count = 8) {
    this._emit(this.dots, { position, count, colors, speed: 1.6, up: 1.8, gravity: 5, life: 0.7, size: 0.9, drag: 1.5, spin: 0 });
  }

  update(dt) {
    this.confetti.update(dt);
    this.stars.update(dt);
    this.dots.update(dt);
  }

  clear() {
    this.confetti.clear();
    this.stars.clear();
    this.dots.clear();
  }
}
