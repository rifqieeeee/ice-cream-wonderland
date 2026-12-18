// Topping (toples + butiran) dan dekorasi (wafer, ceri, stroberi, stik cokelat, kue mini).

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mat, geo, waffleTexture, addHitProxy, setShadows } from '../core/Materials.js';
import { TOPPINGS } from '../data/ingredients.js';

const SPRINKLE_COLORS = ['#FF5C8A', '#FFD23F', '#4FC3F7', '#7BE06A', '#B07CFF', '#FF9248', '#FFFFFF'];

/** Butiran topping tunggal (dibuat per jatuhan). Geometry dan material dipakai ulang. */
export function createToppingPiece(type, rnd = Math.random) {
  let mesh;
  switch (type) {
    case 'chips': {
      mesh = new THREE.Mesh(
        geo('tp-chip', () => new THREE.ConeGeometry(0.055, 0.085, 6)),
        mat(rnd() > 0.3 ? '#4A2C1D' : '#6A3F28', { rough: 0.5 }),
      );
      break;
    }
    case 'sprinkles': {
      mesh = new THREE.Mesh(
        geo('tp-sprinkle', () => new THREE.CapsuleGeometry(0.02, 0.1, 3, 6)),
        mat(SPRINKLE_COLORS[Math.floor(rnd() * SPRINKLE_COLORS.length)], { rough: 0.4 }),
      );
      mesh.userData.lying = true;
      break;
    }
    case 'oreo': {
      mesh = new THREE.Mesh(
        geo('tp-oreo', () => new THREE.DodecahedronGeometry(0.06, 0)),
        mat(rnd() > 0.25 ? '#2B2B33' : '#F1ECE4', { rough: 0.85, flat: true }),
      );
      mesh.scale.set(1 + rnd() * 0.5, 0.6 + rnd() * 0.3, 1 + rnd() * 0.5);
      break;
    }
    case 'nuts': {
      mesh = new THREE.Mesh(
        geo('tp-nut', () => new THREE.IcosahedronGeometry(0.06, 0)),
        mat(rnd() > 0.5 ? '#D9A66B' : '#BE8548', { rough: 0.8, flat: true }),
      );
      mesh.scale.set(1 + rnd() * 0.5, 0.8 + rnd() * 0.3, 0.8 + rnd() * 0.5);
      break;
    }
    case 'marshmallow': {
      mesh = new THREE.Mesh(
        geo('tp-marsh', () => new THREE.CapsuleGeometry(0.06, 0.04, 3, 8)),
        mat(rnd() > 0.45 ? '#FFFFFF' : '#FFD2E3', { rough: 0.9 }),
      );
      mesh.userData.lying = true;
      break;
    }
    case 'strawberrySlice': {
      mesh = new THREE.Group();
      const slice = new THREE.Mesh(
        geo('tp-slice', () => new THREE.SphereGeometry(0.11, 10, 8)),
        mat('#FF4D6D', { rough: 0.5 }),
      );
      slice.scale.set(1, 0.3, 1.1);
      const core = new THREE.Mesh(
        geo('tp-slice-core', () => new THREE.SphereGeometry(0.06, 8, 6)),
        mat('#FFC2CE', { rough: 0.6 }),
      );
      core.scale.set(1, 0.3, 1);
      core.position.y = 0.028;
      mesh.add(slice, core);
      break;
    }
    default:
      mesh = new THREE.Mesh(new THREE.SphereGeometry(0.05), mat('#ffffff'));
  }
  setShadows(mesh, true, false);
  return mesh;
}

/** Toples topping berbentuk kaca dengan tutup berwarna. Origin = dasar toples. */
export function createToppingJar(type) {
  const t = TOPPINGS[type];
  const group = new THREE.Group();
  group.name = `jar-${type}`;
  group.userData.category = 'toppings';
  group.userData.id = type;

  const glass = new THREE.Mesh(
    geo('jar-glass', () => new THREE.CylinderGeometry(0.44, 0.4, 0.9, 20)),
    mat('#E6F6FF', { opacity: 0.4, rough: 0.1 }),
  );
  glass.position.y = 0.5;
  glass.renderOrder = 4;
  group.add(glass);

  const fill = new THREE.Mesh(
    geo('jar-fill', () => new THREE.CylinderGeometry(0.4, 0.37, 0.6, 18)),
    mat(t.color, { rough: 0.7 }),
  );
  fill.position.y = 0.36;
  group.add(fill);

  // beberapa butiran terlihat di permukaan isi toples
  const rng = mulberry(type.length * 97 + 13);
  for (let i = 0; i < 9; i++) {
    const piece = createToppingPiece(type, rng);
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * 0.3;
    piece.position.set(Math.cos(a) * r, 0.68, Math.sin(a) * r);
    piece.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    piece.scale.multiplyScalar(1.3);
    group.add(piece);
  }

  const lid = new THREE.Mesh(
    geo('jar-lid', () => new THREE.CylinderGeometry(0.46, 0.46, 0.14, 20)),
    mat(lidColor(type), { rough: 0.45 }),
  );
  lid.position.y = 0.98;
  group.add(lid);
  const knob = new THREE.Mesh(
    geo('jar-knob', () => new THREE.SphereGeometry(0.1, 10, 8)),
    mat(lidColor(type), { rough: 0.45 }),
  );
  knob.position.y = 1.08;
  group.add(knob);

  addHitProxy(group, { radius: 0.72, height: 1.4, y: 0.65 });
  setShadows(group, true, false);
  glass.castShadow = false;
  return group;
}

function lidColor(type) {
  return { chips: '#FFB7CE', sprinkles: '#BCE4FA', oreo: '#DCC8FF', nuts: '#B8E8D0', marshmallow: '#FFE08A', strawberrySlice: '#FFB7CE' }[type] || '#FFB7CE';
}

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Dekorasi. Origin = titik yang menyentuh es krim.
// ---------------------------------------------------------------------------

export function createDecoration(type) {
  const g = new THREE.Group();
  g.name = `deco-${type}`;
  switch (type) {
    case 'wafer': {
      const body = new THREE.Mesh(
        geo('deco-wafer', () => {
          const b = new RoundedBoxGeometry(0.22, 1.15, 0.07, 2, 0.03);
          b.translate(0, 0.575, 0);
          return b;
        }),
        mat('#FFFFFF', { map: waffleTexture(), rough: 0.8 }),
      );
      g.add(body);
      break;
    }
    case 'chocStick': {
      const stick = new THREE.Mesh(
        geo('deco-choc', () => {
          const c = new THREE.CylinderGeometry(0.055, 0.055, 1.15, 10);
          c.translate(0, 0.575, 0);
          return c;
        }),
        mat('#5A3524', { rough: 0.45 }),
      );
      g.add(stick);
      const tip = new THREE.Mesh(
        geo('deco-choc-tip', () => {
          const c = new THREE.CylinderGeometry(0.058, 0.058, 0.28, 10);
          c.translate(0, 0.14, 0);
          return c;
        }),
        mat('#F4DDB8', { rough: 0.6 }),
      );
      g.add(tip);
      break;
    }
    case 'cherry': {
      const ball = new THREE.Mesh(
        geo('deco-cherry', () => new THREE.SphereGeometry(0.19, 20, 16)),
        mat('#E0203F', { rough: 0.25 }),
      );
      ball.position.y = 0.16;
      g.add(ball);
      const stem = new THREE.Mesh(
        geo('deco-cherry-stem', () => {
          const c = new THREE.CylinderGeometry(0.014, 0.014, 0.38, 6);
          c.translate(0, 0.19, 0);
          return c;
        }),
        mat('#6C8E3A'),
      );
      stem.position.set(0, 0.3, 0);
      stem.rotation.z = -0.4;
      g.add(stem);
      const shine = new THREE.Mesh(
        geo('deco-cherry-shine', () => new THREE.SphereGeometry(0.04, 8, 6)),
        mat('#FFFFFF', { emissive: '#FFFFFF', emissiveIntensity: 0.4 }),
      );
      shine.position.set(-0.07, 0.25, 0.1);
      g.add(shine);
      break;
    }
    case 'strawberry': {
      const body = new THREE.Mesh(
        geo('deco-berry', () => {
          const pts = [
            [0.001, 0], [0.05, 0.015], [0.14, 0.1], [0.2, 0.22], [0.21, 0.32], [0.15, 0.41], [0.001, 0.43],
          ].map(([x, y]) => new THREE.Vector2(x, y));
          return new THREE.LatheGeometry(pts, 14);
        }),
        mat('#FF3F5B', { rough: 0.35 }),
      );
      g.add(body);
      const seedGeo = geo('deco-berry-seed', () => new THREE.SphereGeometry(0.013, 5, 4));
      const seedMat = mat('#FFE9A0');
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 * 2.3;
        const y = 0.08 + (i / 14) * 0.28;
        const r = 0.05 + Math.sin((y / 0.43) * Math.PI * 0.8 + 0.2) * 0.17 + 0.012;
        const s = new THREE.Mesh(seedGeo, seedMat);
        s.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
        g.add(s);
      }
      const leafGeo = geo('deco-berry-leaf', () => new THREE.ConeGeometry(0.06, 0.2, 5));
      const leafMat = mat('#5FB760');
      for (let i = 0; i < 5; i++) {
        const leaf = new THREE.Mesh(leafGeo, leafMat);
        const a = (i / 5) * Math.PI * 2;
        leaf.position.set(Math.cos(a) * 0.1, 0.43, Math.sin(a) * 0.1);
        leaf.rotation.set(Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2);
        g.add(leaf);
      }
      g.userData.restTilt = 1.15; // berbaring di atas es krim
      break;
    }
    case 'cookie': {
      const disc = new THREE.Mesh(
        geo('deco-cookie', () => {
          const c = new THREE.CylinderGeometry(0.32, 0.32, 0.1, 22);
          c.translate(0, 0.05, 0);
          return c;
        }),
        mat('#E0A860', { rough: 0.85 }),
      );
      g.add(disc);
      const chipGeo = geo('deco-cookie-chip', () => new THREE.SphereGeometry(0.045, 6, 5));
      const chipMat = mat('#5A3524');
      [[0.1, 0.05], [-0.12, 0.1], [0.02, -0.15], [-0.08, -0.12], [0.17, -0.1], [-0.2, -0.02]].forEach(([x, z]) => {
        const c = new THREE.Mesh(chipGeo, chipMat);
        c.position.set(x, 0.1, z);
        c.scale.y = 0.6;
        g.add(c);
      });
      g.userData.discNormal = true; // sumbu Y = normal cakram
      break;
    }
    default:
      break;
  }
  setShadows(g, true, false);
  return g;
}

/** Dekorasi untuk rak depan: di atas alas kecil + hit-proxy besar. */
export function createDecorationDisplay(type) {
  const group = new THREE.Group();
  group.name = `deco-display-${type}`;
  group.userData.category = 'decorations';
  group.userData.id = type;

  const pad = new THREE.Mesh(
    geo('deco-pad', () => new THREE.CylinderGeometry(0.5, 0.56, 0.2, 22)),
    mat('#DCC8FF', { rough: 0.5 }),
  );
  pad.position.y = 0.1;
  group.add(pad);
  const item = createDecoration(type);
  item.position.y = 0.2;
  const isStick = type === 'wafer' || type === 'chocStick';
  if (isStick) item.rotation.z = 0.18;
  if (type === 'strawberry') item.rotation.z = 1.0;
  if (type === 'cookie') {
    item.rotation.z = 0.9;
    item.position.y = 0.34;
  }
  item.scale.setScalar(1.15);
  group.add(item);
  group.userData.item = item;
  addHitProxy(group, { radius: 0.7, height: 1.6, y: 0.7 });
  setShadows(group, true, false);
  return group;
}
