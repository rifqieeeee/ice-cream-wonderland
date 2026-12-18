// Sistem pesanan berbasis data. Menyediakan antrean pesanan per level
// dan generator acak untuk level terakhir.

import { makeRng } from '../core/Utils.js';
import { levelCustomerCount } from '../data/levels.js';

let orderCounter = 0;

export function cloneOrder(o) {
  orderCounter += 1;
  return {
    id: `order-${orderCounter}`,
    container: o.container,
    kind: o.kind,
    scoops: o.scoops.slice(),
    softSize: o.softSize || 0,
    toppings: o.toppings.slice(),
    sauces: o.sauces.slice(),
    decorations: o.decorations.slice(),
  };
}

/** Menghasilkan satu pesanan acak yang hanya memakai bahan yang tersedia pada level. */
export function generateRandomOrder(level, rng, index, total, forceSoft = false) {
  const progress = total > 1 ? index / (total - 1) : 0; // 0..1 (makin sulit)
  const soft = level.soft && forceSoft;
  const container = rng.pick(level.containers);

  const order = {
    container,
    kind: soft ? 'soft' : 'scoop',
    scoops: [],
    softSize: 0,
    toppings: [],
    sauces: [],
    decorations: [],
  };

  if (soft) {
    order.softSize = rng.int(1, 3);
  } else {
    const maxScoops = Math.max(1, level.maxScoops);
    const count = Math.min(maxScoops, 1 + rng.int(0, Math.round(progress * (maxScoops - 1) + 0.6)));
    for (let i = 0; i < count; i++) {
      // hindari dua scoop berurutan dengan rasa yang sama agar urutan terlihat jelas
      let flavor = rng.pick(level.flavors);
      let guard = 0;
      while (i > 0 && flavor === order.scoops[i - 1] && level.flavors.length > 1 && guard++ < 10) {
        flavor = rng.pick(level.flavors);
      }
      order.scoops.push(flavor);
    }
  }

  if (progress >= 0.2 && level.toppings.length) {
    const n = rng.int(0, progress > 0.6 ? 2 : 1);
    order.toppings = rng.shuffle(level.toppings).slice(0, n);
  }
  if (progress >= 0.35 && level.sauces.length && rng.chance(0.55)) {
    order.sauces = [rng.pick(level.sauces)];
  }
  if (progress >= 0.5 && level.decorations.length && rng.chance(0.6)) {
    order.decorations = rng.shuffle(level.decorations).slice(0, rng.chance(0.3) ? 2 : 1);
  }
  return order;
}

/** Periksa apakah pesanan hanya memakai bahan yang tersedia pada level. */
export function orderFitsLevel(order, level) {
  if (!level.containers.includes(order.container)) return false;
  if (order.kind === 'soft') {
    if (!level.soft) return false;
    if (![1, 2, 3].includes(order.softSize)) return false;
  } else {
    if (!order.scoops.length || order.scoops.length > level.maxScoops) return false;
    if (!order.scoops.every((f) => level.flavors.includes(f))) return false;
  }
  if (!order.toppings.every((t) => level.toppings.includes(t))) return false;
  if (!order.sauces.every((s) => level.sauces.includes(s))) return false;
  if (!order.decorations.every((d) => level.decorations.includes(d))) return false;
  return true;
}

export class OrderSystem {
  constructor(level, seed) {
    this.level = level;
    this.rng = makeRng(seed ?? (Date.now() ^ (level.id * 7919)) >>> 0);
    this.queue = [];
    this.cursor = 0;
    this.buildQueue();
  }

  buildQueue() {
    const total = levelCustomerCount(this.level);
    if (this.level.random) {
      // pastikan ada minimal dua pesanan soft serve di level acak
      const softSlots = new Set();
      if (this.level.soft) {
        while (softSlots.size < 2) softSlots.add(this.rng.int(1, total - 1));
      }
      for (let i = 0; i < total; i++) {
        this.queue.push(cloneOrder(generateRandomOrder(this.level, this.rng, i, total, softSlots.has(i))));
      }
    } else {
      this.queue = this.level.orders.map(cloneOrder);
    }
  }

  get total() {
    return this.queue.length;
  }

  get served() {
    return this.cursor;
  }

  hasNext() {
    return this.cursor < this.queue.length;
  }

  /** Ambil pesanan berikutnya (tanpa menggandakan). */
  next() {
    if (!this.hasNext()) return null;
    const order = this.queue[this.cursor];
    this.cursor += 1;
    return order;
  }
}
