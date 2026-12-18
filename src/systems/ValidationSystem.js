// Order Validation System: membandingkan pesanan pelanggan dengan es krim buatan pemain.

import { flavorName } from '../data/flavors.js';
import { itemName, SOFT_SIZES } from '../data/ingredients.js';

export const STAGES = {
  SELECT_CONTAINER: 'SELECT_CONTAINER',
  SCOOP_ICE_CREAM: 'SCOOP_ICE_CREAM',
  SOFT_SERVE: 'SOFT_SERVE',
  ADD_TOPPING: 'ADD_TOPPING',
  ADD_SAUCE: 'ADD_SAUCE',
  ADD_DECORATION: 'ADD_DECORATION',
  SERVE_ORDER: 'SERVE_ORDER',
};

export function emptyMade() {
  return { container: null, kind: null, scoops: [], softSize: 0, softDone: false, toppings: [], sauces: [], decorations: [] };
}

const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

/**
 * Menentukan tahap yang harus dikerjakan berikutnya. Tahap yang tidak dibutuhkan
 * oleh pesanan dilewati otomatis.
 */
export function computeStage(order, made) {
  if (!made.container) return STAGES.SELECT_CONTAINER;
  if (order.kind === 'scoop') {
    if (made.scoops.length < order.scoops.length) return STAGES.SCOOP_ICE_CREAM;
  } else if (!(made.softDone && made.softSize === order.softSize)) {
    return STAGES.SOFT_SERVE;
  }
  if (made.toppings.length < order.toppings.length) return STAGES.ADD_TOPPING;
  if (made.sauces.length < order.sauces.length) return STAGES.ADD_SAUCE;
  if (made.decorations.length < order.decorations.length) return STAGES.ADD_DECORATION;
  return STAGES.SERVE_ORDER;
}

function checkList(label, category, wanted, got) {
  const missing = wanted.filter((x) => !got.includes(x));
  const extra = got.filter((x) => !wanted.includes(x));
  const hints = [];
  missing.forEach((m) => hints.push(`Tambahkan ${itemName(category, m)}`));
  extra.forEach((m) => hints.push(`${itemName(category, m)} tidak ada di pesanan`));
  return { ok: !missing.length && !extra.length, missing, extra, hints, label };
}

/**
 * Perbandingan lengkap pesanan vs es krim. Hasil:
 * { ok, parts: { container, base, toppings, sauces, decorations }, hints: string[], wrong: string[] }
 */
export function compareOrder(order, made) {
  const parts = {};
  const hints = [];

  // wadah
  parts.container = { ok: made.container === order.container, hints: [] };
  if (!parts.container.ok) {
    parts.container.hints.push(`Wadahnya harus ${itemName('containers', order.container)}`);
  }

  // dasar es krim (scoop / soft serve)
  if (order.kind === 'scoop') {
    const base = { ok: true, wrongIndexes: [], hints: [] };
    if (made.kind !== 'scoop') {
      base.ok = false;
      base.hints.push('Pesanan ini memakai scoop es krim');
    } else {
      if (made.scoops.length < order.scoops.length) {
        base.ok = false;
        base.hints.push(`Tambahkan ${order.scoops.length - made.scoops.length} scoop lagi`);
      } else if (made.scoops.length > order.scoops.length) {
        base.ok = false;
        base.hints.push('Scoopnya terlalu banyak');
      }
      order.scoops.forEach((f, i) => {
        if (made.scoops[i] !== undefined && made.scoops[i] !== f) {
          base.ok = false;
          base.wrongIndexes.push(i);
          base.hints.push(`Scoop ke-${i + 1} dari bawah harus ${flavorName(f)}`);
        }
      });
    }
    parts.base = base;
  } else {
    const base = { ok: true, hints: [] };
    if (made.kind !== 'soft') {
      base.ok = false;
      base.hints.push('Pesanan ini memakai mesin soft serve');
    } else if (made.softSize !== order.softSize) {
      base.ok = false;
      base.hints.push(
        made.softSize < order.softSize
          ? `Es krimnya kurang tinggi, harus ukuran ${SOFT_SIZES[order.softSize]}`
          : `Es krimnya terlalu tinggi, harus ukuran ${SOFT_SIZES[order.softSize]}`,
      );
    }
    parts.base = base;
  }

  parts.toppings = checkList('Topping', 'toppings', order.toppings, made.toppings);
  parts.sauces = checkList('Saus', 'sauces', order.sauces, made.sauces);
  parts.decorations = checkList('Dekorasi', 'decorations', order.decorations, made.decorations);

  const wrong = Object.entries(parts)
    .filter(([, p]) => !p.ok)
    .map(([k]) => k);
  Object.values(parts).forEach((p) => hints.push(...p.hints));

  return { ok: wrong.length === 0, parts, hints, wrong };
}

/**
 * Pemeriksaan parsial untuk umpan balik lembut saat pemain bekerja:
 * hanya melaporkan bagian yang SUDAH dikerjakan tetapi tidak sesuai pesanan.
 */
export function partialMismatch(order, made) {
  const bad = [];
  if (made.container && made.container !== order.container) bad.push('container');
  if (order.kind === 'scoop') {
    const mismatch = made.scoops.some((f, i) => order.scoops[i] !== f);
    if (mismatch || made.scoops.length > order.scoops.length) bad.push('base');
  }
  if (made.toppings.some((t) => !order.toppings.includes(t))) bad.push('toppings');
  if (made.sauces.some((t) => !order.sauces.includes(t))) bad.push('sauces');
  if (made.decorations.some((t) => !order.decorations.includes(t))) bad.push('decorations');
  return bad;
}

/** Hitung kesesuaian dua daftar bahan (untuk tes). */
export function sameIngredientSet(a, b) {
  return sameSet(a, b);
}

/**
 * Bahan berikutnya yang harus digunakan (dipakai highlight dan tombol bantuan).
 * Mengembalikan { stage, category, id } atau null jika sudah siap disajikan.
 */
export function nextRequiredItem(order, made) {
  const stage = computeStage(order, made);
  switch (stage) {
    case STAGES.SELECT_CONTAINER:
      return { stage, category: 'containers', id: order.container };
    case STAGES.SCOOP_ICE_CREAM:
      return { stage, category: 'flavors', id: order.scoops[made.scoops.length] };
    case STAGES.SOFT_SERVE:
      return { stage, category: 'soft', id: 'soft' };
    case STAGES.ADD_TOPPING:
      return { stage, category: 'toppings', id: order.toppings.find((t) => !made.toppings.includes(t)) };
    case STAGES.ADD_SAUCE:
      return { stage, category: 'sauces', id: order.sauces.find((t) => !made.sauces.includes(t)) };
    case STAGES.ADD_DECORATION:
      return { stage, category: 'decorations', id: order.decorations.find((t) => !made.decorations.includes(t)) };
    default:
      return { stage, category: 'serve', id: 'serve' };
  }
}
