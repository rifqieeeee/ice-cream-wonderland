// Utilitas umum: matematika, easing, RNG, dan sistem tween ringan.

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;

export const easeLinear = (t) => t;
export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
export const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOutBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
export const easeOutBounce = (t) => {
  const n1 = 7.5625;
  const d1 = 2.75;
  if (t < 1 / d1) return n1 * t * t;
  if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
  if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
  return n1 * (t -= 2.625 / d1) * t + 0.984375;
};

/** RNG deterministik (mulberry32). */
export function makeRng(seed = Date.now() >>> 0) {
  let a = seed >>> 0;
  const fn = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  fn.int = (min, max) => Math.floor(fn() * (max - min + 1)) + min;
  fn.pick = (arr) => arr[Math.floor(fn() * arr.length)];
  fn.chance = (p) => fn() < p;
  fn.shuffle = (arr) => {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(fn() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  return fn;
}

/**
 * Sistem tween sederhana. update(dt) dipanggil dari game loop sehingga
 * seluruh animasi otomatis berhenti ketika game dijeda.
 */
export class Tweens {
  constructor() {
    this.list = [];
  }

  /**
   * @param {number} duration detik
   * @param {(k:number, raw:number)=>void} onUpdate k = nilai setelah easing (0..1)
   * @param {{ease?:Function, delay?:number, onDone?:Function, tag?:any}} opts
   */
  add(duration, onUpdate, opts = {}) {
    const tw = {
      t: -(opts.delay || 0),
      dur: Math.max(0.0001, duration),
      ease: opts.ease || easeOutCubic,
      onUpdate,
      onDone: opts.onDone,
      tag: opts.tag,
      dead: false,
    };
    this.list.push(tw);
    return tw;
  }

  cancel(tw) {
    if (tw) tw.dead = true;
  }

  cancelTag(tag) {
    for (const tw of this.list) if (tw.tag === tag) tw.dead = true;
  }

  clear() {
    this.list.length = 0;
  }

  update(dt) {
    if (!this.list.length) return;
    const list = this.list;
    for (let i = 0; i < list.length; i++) {
      const tw = list[i];
      if (tw.dead) continue;
      tw.t += dt;
      if (tw.t < 0) continue;
      const raw = Math.min(1, tw.t / tw.dur);
      tw.onUpdate(tw.ease(raw), raw);
      if (raw >= 1) {
        tw.dead = true;
        if (tw.onDone) tw.onDone();
      }
    }
    // buang tween yang selesai (iterasi mundur agar aman jika callback menambah tween)
    for (let i = list.length - 1; i >= 0; i--) if (list[i].dead) list.splice(i, 1);
  }
}

export function wait(tweens, seconds, fn) {
  return tweens.add(seconds, () => {}, { onDone: fn, ease: easeLinear });
}

export const isCoarsePointer = () =>
  typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

export function hexToCss(hex) {
  if (typeof hex === 'string') return hex;
  return '#' + hex.toString(16).padStart(6, '0');
}
