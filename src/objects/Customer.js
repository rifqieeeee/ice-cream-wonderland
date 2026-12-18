// Pelanggan kartun sederhana dengan ekspresi, animasi berjalan, melambai, dan melompat senang.

import * as THREE from 'three';
import { mat, geo, setShadows } from '../core/Materials.js';
import { easeInOutCubic, easeOutCubic } from '../core/Utils.js';

const SKIN = ['#FFD9C0', '#F5C6A0', '#E3AE86', '#C98D63', '#FFE3CF'];
const CLOTHES = ['#FF9EC1', '#7FD1F5', '#9BE3B5', '#C4A8FF', '#FFD27A', '#FF9E7A'];
const HAIR = ['#5A3A2A', '#2B2B33', '#E8B04A', '#B5651D', '#FF7FB0', '#6C8CFF'];

export class Customer {
  constructor(rng, index = 0) {
    this.group = new THREE.Group();
    this.group.name = 'customer';
    this.time = rng() * 10;
    this.walking = false;
    this.mood = 'neutral';
    this.jumpY = 0;
    this.targetYaw = 0;
    this.waveT = 0;

    const skin = SKIN[Math.floor(rng() * SKIN.length)];
    const clothes = CLOTHES[(index + Math.floor(rng() * 3)) % CLOTHES.length];
    const hairColor = HAIR[Math.floor(rng() * HAIR.length)];

    this.root = new THREE.Group();
    this.group.add(this.root);

    this.body = new THREE.Mesh(geo('cust-body', () => new THREE.CapsuleGeometry(0.5, 0.75, 6, 18)), mat(clothes, { rough: 0.7 }));
    this.body.position.y = 1.35;
    this.root.add(this.body);

    // kancing/pita kecil di badan agar lebih lucu
    const badge = new THREE.Mesh(geo('cust-badge', () => new THREE.SphereGeometry(0.1, 10, 8)), mat('#FFFFFF'));
    badge.position.set(0, 1.45, 0.48);
    badge.scale.z = 0.4;
    this.root.add(badge);

    this.head = new THREE.Group();
    this.head.position.y = 2.5;
    this.root.add(this.head);
    const skull = new THREE.Mesh(geo('cust-head', () => new THREE.SphereGeometry(0.68, 28, 20)), mat(skin, { rough: 0.6 }));
    this.head.add(skull);

    const eyeGeo = geo('cust-eye', () => new THREE.SphereGeometry(0.075, 10, 8));
    const eyeMat = mat('#33261F', { rough: 0.3 });
    const shineGeo = geo('cust-eye-shine', () => new THREE.SphereGeometry(0.025, 6, 5));
    this.eyes = [];
    [-1, 1].forEach((s) => {
      const e = new THREE.Mesh(eyeGeo, eyeMat);
      e.position.set(s * 0.23, 0.08, 0.6);
      const sh = new THREE.Mesh(shineGeo, mat('#FFFFFF', { emissive: '#FFFFFF', emissiveIntensity: 0.6 }));
      sh.position.set(0.03, 0.035, 0.055);
      e.add(sh);
      this.head.add(e);
      this.eyes.push(e);
      const cheek = new THREE.Mesh(geo('cust-cheek', () => new THREE.SphereGeometry(0.1, 10, 8)), mat('#FF9DB5', { rough: 0.8 }));
      cheek.position.set(s * 0.4, -0.1, 0.5);
      cheek.scale.set(1, 0.65, 0.35);
      this.head.add(cheek);
    });

    // tiga variasi mulut
    this.mouths = {
      neutral: new THREE.Mesh(geo('cust-mouth-n', () => new THREE.TorusGeometry(0.1, 0.022, 6, 14, Math.PI)), mat('#8E3B46', { rough: 0.5 })),
      happy: new THREE.Mesh(
        geo('cust-mouth-h', () => new THREE.SphereGeometry(0.17, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)),
        mat('#9A2E45', { rough: 0.5 }),
      ),
      think: new THREE.Mesh(geo('cust-mouth-t', () => new THREE.TorusGeometry(0.05, 0.02, 6, 12)), mat('#8E3B46', { rough: 0.5 })),
    };
    this.mouths.neutral.rotation.z = Math.PI;
    this.mouths.neutral.position.set(0, -0.15, 0.62);
    this.mouths.happy.position.set(0, -0.12, 0.6);
    this.mouths.happy.scale.set(1, 1, 0.4);
    this.mouths.think.position.set(0.06, -0.2, 0.64);
    Object.values(this.mouths).forEach((m) => this.head.add(m));

    // gaya rambut / topi acak
    const style = Math.floor(rng() * 4);
    const hairMat = mat(hairColor, { rough: 0.7 });
    const cap = new THREE.Mesh(
      geo('cust-hair', () => new THREE.SphereGeometry(0.71, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.46)),
      hairMat,
    );
    cap.position.y = 0.02;
    this.head.add(cap);
    if (style === 0) {
      const bun = new THREE.Mesh(geo('cust-bun', () => new THREE.SphereGeometry(0.26, 14, 10)), hairMat);
      bun.position.set(0, 0.78, -0.05);
      this.head.add(bun);
    } else if (style === 1) {
      [-1, 1].forEach((s) => {
        const ear = new THREE.Mesh(geo('cust-bear', () => new THREE.SphereGeometry(0.22, 12, 10)), hairMat);
        ear.position.set(s * 0.5, 0.58, 0);
        this.head.add(ear);
      });
    } else if (style === 2) {
      [-1, 1].forEach((s) => {
        const tail = new THREE.Mesh(geo('cust-tail', () => new THREE.SphereGeometry(0.21, 12, 10)), hairMat);
        tail.position.set(s * 0.72, -0.05, -0.05);
        this.head.add(tail);
      });
    } else {
      const hatTop = new THREE.Mesh(geo('cust-hat', () => new THREE.CylinderGeometry(0.34, 0.4, 0.3, 16)), mat(clothes, { rough: 0.6 }));
      hatTop.position.set(0, 0.7, 0);
      this.head.add(hatTop);
      const pom = new THREE.Mesh(geo('cust-pom', () => new THREE.SphereGeometry(0.11, 10, 8)), mat('#FFFFFF'));
      pom.position.set(0, 0.92, 0);
      this.head.add(pom);
    }

    // lengan (pivot di bahu agar bisa melambai)
    this.arms = [-1, 1].map((s) => {
      const pivot = new THREE.Group();
      pivot.position.set(s * 0.58, 1.85, 0);
      const arm = new THREE.Mesh(geo('cust-arm', () => new THREE.CapsuleGeometry(0.13, 0.4, 4, 8)), mat(skin, { rough: 0.6 }));
      arm.position.y = -0.3;
      pivot.add(arm);
      pivot.rotation.z = s * 0.25;
      this.root.add(pivot);
      return pivot;
    });

    setShadows(this.group);
    this.setMood('neutral');
  }

  setMood(mood) {
    this.mood = mood;
    Object.entries(this.mouths).forEach(([k, m]) => (m.visible = k === mood));
    this.eyes.forEach((e) => e.scale.set(1, mood === 'happy' ? 0.35 : 1, 1));
  }

  jump() {
    this.jumpT = 0;
  }

  wave(seconds = 1.6) {
    this.waveT = seconds;
  }

  /** Berjalan ke posisi x dengan tween. */
  walkTo(tweens, x, duration, onDone) {
    const from = this.group.position.x;
    const dir = Math.sign(x - from) || 1;
    this.walking = true;
    this.targetYaw = dir > 0 ? Math.PI / 2.3 : -Math.PI / 2.3;
    tweens.add(
      duration,
      (k) => {
        this.group.position.x = from + (x - from) * k;
      },
      {
        ease: easeInOutCubic,
        onDone: () => {
          this.walking = false;
          this.targetYaw = 0;
          if (onDone) onDone();
        },
      },
    );
  }

  update(dt) {
    this.time += dt;
    const t = this.time;
    // napas / goyangan
    this.body.scale.y = 1 + Math.sin(t * 2.2) * 0.02;
    this.head.position.y = 2.5 + Math.sin(t * 2.2 + 0.4) * 0.025;
    // berjalan: naik-turun
    const bob = this.walking ? Math.abs(Math.sin(t * 11)) * 0.14 : 0;
    // lompat senang
    let hop = 0;
    if (this.jumpT !== undefined && this.jumpT < 1) {
      this.jumpT = Math.min(1, this.jumpT + dt * 2.2);
      hop = Math.sin(this.jumpT * Math.PI) * 0.55;
    }
    this.root.position.y = bob + hop;
    // putar badan menghadap arah jalan / kamera
    this.root.rotation.y += (this.targetYaw - this.root.rotation.y) * Math.min(1, dt * 8);
    // lengan
    const happy = this.mood === 'happy';
    if (this.waveT > 0) {
      this.waveT -= dt;
      this.arms[1].rotation.z = 2.5 + Math.sin(t * 12) * 0.35;
    } else {
      this.arms[1].rotation.z += ((happy ? 2.6 + Math.sin(t * 9) * 0.25 : 0.25) - this.arms[1].rotation.z) * Math.min(1, dt * 8);
    }
    this.arms[0].rotation.z += ((happy ? -2.6 - Math.sin(t * 9 + 1) * 0.25 : -0.25) - this.arms[0].rotation.z) * Math.min(1, dt * 8);
  }
}

export { easeOutCubic };
