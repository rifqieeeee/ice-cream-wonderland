// Penyimpanan progres permainan di LocalStorage (tanpa backend).

import { TOTAL_LEVELS } from '../data/levels.js';

const KEY = 'ice-cream-wonderland:v1';

function defaults() {
  return {
    version: 1,
    unlockedLevel: 1,
    levels: {},
    audio: { music: true, sfx: true },
    tutorialsSeen: {},
  };
}

function safeStorage() {
  try {
    const s = window.localStorage;
    const probe = '__icw_probe__';
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    // mode privat / storage diblokir: gunakan memori
    const mem = new Map();
    return {
      getItem: (k) => (mem.has(k) ? mem.get(k) : null),
      setItem: (k, v) => mem.set(k, String(v)),
      removeItem: (k) => mem.delete(k),
    };
  }
}

export class ProgressSystem {
  constructor(storage) {
    this.storage = storage || safeStorage();
    this.data = defaults();
    this.load();
  }

  load() {
    try {
      const raw = this.storage.getItem(KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== 1) return;
      const base = defaults();
      this.data = {
        ...base,
        ...parsed,
        audio: { ...base.audio, ...(parsed.audio || {}) },
        levels: parsed.levels || {},
        tutorialsSeen: parsed.tutorialsSeen || {},
      };
      this.data.unlockedLevel = Math.min(TOTAL_LEVELS, Math.max(1, Number(this.data.unlockedLevel) || 1));
    } catch {
      this.data = defaults();
    }
  }

  save() {
    try {
      this.storage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      /* abaikan: kuota penuh dsb. */
    }
  }

  isUnlocked(levelId) {
    return levelId <= this.data.unlockedLevel;
  }

  getLevel(levelId) {
    return this.data.levels[levelId] || { stars: 0, bestScore: 0, plays: 0 };
  }

  get totalStars() {
    return Object.values(this.data.levels).reduce((s, l) => s + (l.stars || 0), 0);
  }

  static starsFor(independent, total) {
    if (total <= 0) return 0;
    if (independent >= total) return 3;
    if (independent >= Math.ceil(total / 2)) return 2;
    return 1;
  }

  /**
   * Catat hasil level. Skor tertinggi dan bintang terbaik disimpan, level berikutnya terbuka.
   * @returns {{stars:number, score:number, newBest:boolean, unlockedNext:boolean}}
   */
  completeLevel(levelId, { score, independent, total }) {
    const stars = ProgressSystem.starsFor(independent, total);
    const prev = this.getLevel(levelId);
    const newBest = score > prev.bestScore || stars > prev.stars;
    this.data.levels[levelId] = {
      stars: Math.max(prev.stars || 0, stars),
      bestScore: Math.max(prev.bestScore || 0, score),
      plays: (prev.plays || 0) + 1,
    };
    let unlockedNext = false;
    if (levelId < TOTAL_LEVELS && this.data.unlockedLevel < levelId + 1) {
      this.data.unlockedLevel = levelId + 1;
      unlockedNext = true;
    }
    this.save();
    return { stars, score, newBest, unlockedNext };
  }

  setAudio(partial) {
    this.data.audio = { ...this.data.audio, ...partial };
    this.save();
  }

  hasSeenTutorial(key) {
    return !!this.data.tutorialsSeen[key];
  }

  markTutorialSeen(key) {
    if (!key || this.data.tutorialsSeen[key]) return;
    this.data.tutorialsSeen[key] = true;
    this.save();
  }

  reset() {
    this.data = defaults();
    this.save();
  }
}
