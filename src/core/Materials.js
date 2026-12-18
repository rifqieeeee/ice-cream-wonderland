// Material dan tekstur prosedural (CanvasTexture) yang dipakai ulang oleh semua objek.
// Geometry dan material di-cache sehingga tidak dibuat berulang.

import * as THREE from 'three';
import { FLAVORS } from '../data/flavors.js';

const matCache = new Map();
const geoCache = new Map();
const texCache = new Map();

/** Material standar bergaya kartun: kasar lembut, tanpa kilap berlebihan. */
export function mat(color, opts = {}) {
  const key = JSON.stringify([color, opts.rough, opts.metal, opts.opacity, opts.emissive, opts.side, opts.map && opts.map.uuid, opts.flat]);
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: opts.rough ?? 0.62,
    metalness: opts.metal ?? 0,
    map: opts.map || null,
    flatShading: !!opts.flat,
    side: opts.side ?? THREE.FrontSide,
  });
  if (opts.opacity !== undefined && opts.opacity < 1) {
    m.transparent = true;
    m.opacity = opts.opacity;
    m.depthWrite = false;
  }
  if (opts.emissive) {
    m.emissive = new THREE.Color(opts.emissive);
    m.emissiveIntensity = opts.emissiveIntensity ?? 0.5;
  }
  matCache.set(key, m);
  return m;
}

/** Cache geometry berdasarkan kunci. */
export function geo(key, factory) {
  if (!geoCache.has(key)) geoCache.set(key, factory());
  return geoCache.get(key);
}

function canvasTexture(key, w, h, draw, { repeat = null, wrap = false } = {}) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (wrap) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
  }
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  texCache.set(key, t);
  return t;
}

/** Tekstur wafel (kotak-kotak diagonal). */
export function waffleTexture() {
  return canvasTexture(
    'waffle',
    256,
    256,
    (g, w, h) => {
      g.fillStyle = '#F0C27A';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#C88F4C';
      g.lineWidth = 7;
      g.lineCap = 'round';
      const step = 42;
      for (let i = -h; i < w + h; i += step) {
        g.beginPath();
        g.moveTo(i, 0);
        g.lineTo(i + h, h);
        g.stroke();
        g.beginPath();
        g.moveTo(i + h, 0);
        g.lineTo(i, h);
        g.stroke();
      }
      g.fillStyle = 'rgba(255,255,255,0.18)';
      for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) g.fillRect(x + 14, y + 14, 12, 12);
    },
    { wrap: true, repeat: [4, 2] },
  );
}

/** Tekstur scoop sesuai rasa: dasar warna + bintik. Rainbow memakai pita warna. */
export function flavorTexture(flavorId) {
  const f = FLAVORS[flavorId];
  return canvasTexture(`flavor-${flavorId}`, 256, 128, (g, w, h) => {
    if (f.stripes) {
      const n = f.stripes.length;
      for (let i = 0; i < n; i++) {
        g.fillStyle = f.stripes[i];
        g.fillRect((i / n) * w, 0, w / n + 1, h);
      }
      // sapuan diagonal agar seperti swirl
      g.globalAlpha = 0.18;
      g.fillStyle = '#fff';
      for (let i = 0; i < 6; i++) {
        g.beginPath();
        g.ellipse(Math.random() * w, Math.random() * h, 22, 7, 0.5, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
      return;
    }
    g.fillStyle = f.color;
    g.fillRect(0, 0, w, h);
    // area gelap/terang lembut
    for (let i = 0; i < 14; i++) {
      g.globalAlpha = 0.18;
      g.fillStyle = i % 2 ? f.accent : '#ffffff';
      g.beginPath();
      g.ellipse(Math.random() * w, Math.random() * h, 18 + Math.random() * 26, 8 + Math.random() * 10, Math.random() * 3, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    // bintik khas rasa
    g.fillStyle = f.speck;
    const count = flavorId === 'vanilla' ? 40 : flavorId === 'chocolate' ? 26 : 30;
    for (let i = 0; i < count; i++) {
      g.globalAlpha = 0.55 + Math.random() * 0.3;
      g.beginPath();
      g.arc(Math.random() * w, Math.random() * h, 1.5 + Math.random() * 2.8, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  }, { wrap: true });
}

/** Papan kecil dengan teks (label). */
export function labelTexture(text, { bg = '#FFF4DE', fg = '#795548', border = '#FFB7CE', w = 256, h = 96, font = '700 44px Fredoka, Nunito, "Trebuchet MS", sans-serif' } = {}) {
  return canvasTexture(`label-${text}-${bg}-${fg}`, w, h, (g) => {
    g.fillStyle = border;
    roundRect(g, 0, 0, w, h, 28);
    g.fill();
    g.fillStyle = bg;
    roundRect(g, 6, 6, w - 12, h - 12, 24);
    g.fill();
    g.fillStyle = fg;
    g.font = font;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 3, w - 24);
  });
}

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** Tekstur belang garis vertikal (cup, tenda). */
export function stripeTexture(c1, c2, stripes = 8, key = '') {
  return canvasTexture(`stripe-${c1}-${c2}-${stripes}-${key}`, 256, 64, (g, w, h) => {
    const sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 ? c2 : c1;
      g.fillRect(i * sw, 0, sw + 1, h);
    }
  }, { wrap: true });
}

/** Tekstur kotak-kotak lantai pastel. */
export function checkerTexture(c1 = '#FFF4DE', c2 = '#FFE0EA', repeat = 20) {
  return canvasTexture(`checker-${c1}-${c2}-${repeat}`, 128, 128, (g, w, h) => {
    g.fillStyle = c1;
    g.fillRect(0, 0, w, h);
    g.fillStyle = c2;
    g.fillRect(0, 0, w / 2, h / 2);
    g.fillRect(w / 2, h / 2, w / 2, h / 2);
  }, { wrap: true, repeat: [repeat, repeat] });
}

/** Papan menu bergambar (gambar es krim sederhana + tulisan). */
export function menuBoardTexture() {
  return canvasTexture('menu-board', 512, 640, (g, w, h) => {
    g.fillStyle = '#7A5A4A';
    roundRect(g, 0, 0, w, h, 44);
    g.fill();
    g.fillStyle = '#FFF4DE';
    roundRect(g, 18, 18, w - 36, h - 36, 34);
    g.fill();
    g.fillStyle = '#E86A92';
    g.font = '700 64px Fredoka, Nunito, "Trebuchet MS", sans-serif';
    g.textAlign = 'center';
    g.fillText('MENU ES KRIM', w / 2, 100, w - 60);
    const items = [
      ['#FFB7CE', '#FFF1C8', 150],
      ['#B8E8D0', '#8A5535', 290],
      ['#BCE4FA', '#FFA82E', 430],
    ];
    items.forEach(([c1, c2, y], i) => {
      const cx = 130 + (i % 2) * 0;
      // cone
      g.fillStyle = '#E9B872';
      g.beginPath();
      g.moveTo(cx - 36, y + 50);
      g.lineTo(cx + 36, y + 50);
      g.lineTo(cx, y + 130);
      g.closePath();
      g.fill();
      g.fillStyle = c1;
      g.beginPath();
      g.arc(cx, y + 36, 42, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = c2;
      g.beginPath();
      g.arc(cx, y - 14, 34, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#E0203F';
      g.beginPath();
      g.arc(cx, y - 52, 11, 0, Math.PI * 2);
      g.fill();
      // garis harga bergambar (bintang)
      g.fillStyle = '#795548';
      g.font = '600 40px Fredoka, Nunito, sans-serif';
      g.textAlign = 'left';
      const names = ['Stroberi', 'Cokelat Mint', 'Mangga Biru'];
      g.fillText(names[i], 215, y + 50, 250);
      g.fillStyle = '#FFC93C';
      for (let s = 0; s < 3; s++) {
        g.beginPath();
        const sx = 235 + s * 52;
        const sy = y + 100;
        for (let k = 0; k < 10; k++) {
          const r = k % 2 ? 9 : 21;
          const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
          g.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
        }
        g.closePath();
        g.fill();
      }
    });
  });
}

/** Tekstur sticker bintang untuk nampan pelayanan. */
export function trayTexture() {
  return canvasTexture('tray', 256, 256, (g, w, h) => {
    g.fillStyle = '#FFF4DE';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#FFB7CE';
    g.beginPath();
    g.arc(w / 2, h / 2, 100, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#FFF4DE';
    g.beginPath();
    for (let k = 0; k < 10; k++) {
      const r = k % 2 ? 36 : 82;
      const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
      g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
  });
}

export function disposeAllCaches() {
  matCache.forEach((m) => m.dispose());
  geoCache.forEach((gm) => gm.dispose());
  texCache.forEach((t) => t.dispose());
  matCache.clear();
  geoCache.clear();
  texCache.clear();
}

/** Tambahkan hit-proxy (tidak terlihat) agar objek mudah disentuh anak-anak. */
export function addHitProxy(group, { radius = 0.8, height = 1.6, y = 0.8, shape = 'cyl' } = {}) {
  const g = shape === 'sphere'
    ? geo(`hit-sphere-${radius}`, () => new THREE.SphereGeometry(radius, 8, 6))
    : geo(`hit-cyl-${radius}-${height}`, () => new THREE.CylinderGeometry(radius, radius, height, 10));
  const m = new THREE.Mesh(g, hitMaterial());
  m.position.y = y;
  m.userData.hit = true;
  group.add(m);
  return m;
}

let _hitMat = null;
function hitMaterial() {
  if (!_hitMat) _hitMat = new THREE.MeshBasicMaterial({ visible: false });
  return _hitMat;
}

/** Terapkan bayangan ke seluruh mesh di dalam grup. */
export function setShadows(obj, cast = true, receive = true) {
  obj.traverse((o) => {
    if (o.isMesh && !o.userData.hit) {
      o.castShadow = cast;
      o.receiveShadow = receive;
    }
  });
  return obj;
}
