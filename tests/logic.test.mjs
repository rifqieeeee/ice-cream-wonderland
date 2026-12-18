// Tes logika murni (tanpa browser): validasi pesanan, pesanan per level, progres, state machine.
// Jalankan: npm test

import assert from 'node:assert/strict';
import { LEVELS, levelCustomerCount } from '../src/data/levels.js';
import { OrderSystem, orderFitsLevel, generateRandomOrder } from '../src/systems/OrderSystem.js';
import { compareOrder, computeStage, partialMismatch, emptyMade, STAGES, nextRequiredItem } from '../src/systems/ValidationSystem.js';
import { ProgressSystem } from '../src/systems/ProgressSystem.js';
import { GameState, S } from '../src/core/GameState.js';
import { makeRng } from '../src/core/Utils.js';

let passed = 0;
const test = (name, fn) => {
  try {
    fn();
    passed += 1;
    console.log(`  ok  ${name}`);
  } catch (e) {
    console.error(`FAIL  ${name}\n      ${e.message}`);
    process.exitCode = 1;
  }
};

const memStore = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};

// ---------------------------------------------------------------- level & pesanan
test('ada 8 level dengan jumlah pelanggan sesuai spesifikasi', () => {
  assert.equal(LEVELS.length, 8);
  assert.deepEqual(LEVELS.map(levelCustomerCount), [3, 4, 4, 5, 5, 5, 6, 8]);
});

test('semua pesanan tertulis hanya memakai bahan yang tersedia pada levelnya', () => {
  for (const lv of LEVELS.filter((l) => !l.random)) {
    for (const o of lv.orders) assert.ok(orderFitsLevel(o, lv), `level ${lv.id} order ${JSON.stringify(o)}`);
  }
});

test('level 8 menghasilkan 8 pesanan acak valid (1000 percobaan), minimal 2 soft serve', () => {
  const lv = LEVELS[7];
  for (let seed = 1; seed <= 1000; seed++) {
    const os = new OrderSystem(lv, seed);
    assert.equal(os.total, 8);
    let soft = 0;
    for (const o of os.queue) {
      assert.ok(orderFitsLevel(o, lv), `seed ${seed}: ${JSON.stringify(o)}`);
      if (o.kind === 'soft') soft += 1;
    }
    assert.ok(soft >= 2, `seed ${seed}: soft=${soft}`);
  }
});

test('OrderSystem tidak menggandakan pesanan dan berhenti di akhir antrean', () => {
  const os = new OrderSystem(LEVELS[0], 5);
  const ids = [];
  while (os.hasNext()) ids.push(os.next().id);
  assert.equal(ids.length, 3);
  assert.equal(new Set(ids).size, 3);
  assert.equal(os.next(), null);
});

test('level berbeda memiliki mekanik berbeda (bahan baru bertambah bertahap)', () => {
  assert.ok(LEVELS[0].maxScoops === 1 && LEVELS[2].maxScoops >= 3);
  assert.ok(LEVELS[3].toppings.length > 0 && LEVELS[2].toppings.length === 0);
  assert.ok(LEVELS[4].sauces.length > 0 && LEVELS[3].sauces.length === 0);
  assert.ok(LEVELS[5].soft && !LEVELS[4].soft);
  assert.ok(LEVELS[6].decorations.length > 0 && LEVELS[5].decorations.length === 0);
  assert.ok(LEVELS[7].soft && LEVELS[7].random);
});

// ---------------------------------------------------------------- validasi
const scoopOrder = (o = {}) => ({
  container: 'cone', kind: 'scoop', scoops: ['strawberry', 'vanilla'], softSize: 0, toppings: ['sprinkles'], sauces: ['chocolate'], decorations: ['cherry'], ...o,
});
const madeFor = (o, over = {}) => ({
  container: o.container, kind: o.kind, scoops: o.scoops.slice(), softSize: o.softSize, softDone: o.kind === 'soft',
  toppings: o.toppings.slice(), sauces: o.sauces.slice(), decorations: o.decorations.slice(), ...over,
});

test('validasi: pesanan yang sama persis dinyatakan benar', () => {
  const o = scoopOrder();
  assert.equal(compareOrder(o, madeFor(o)).ok, true);
});

test('validasi: urutan scoop diperhatikan dari bawah ke atas', () => {
  const o = scoopOrder();
  const r = compareOrder(o, madeFor(o, { scoops: ['vanilla', 'strawberry'] }));
  assert.equal(r.ok, false);
  assert.deepEqual(r.parts.base.wrongIndexes, [0, 1]);
  assert.ok(r.hints.some((h) => h.includes('Scoop ke-1')));
});

test('validasi: wadah, topping, saus, dekorasi yang salah/kurang terdeteksi', () => {
  const o = scoopOrder();
  assert.equal(compareOrder(o, madeFor(o, { container: 'cup' })).parts.container.ok, false);
  assert.equal(compareOrder(o, madeFor(o, { toppings: [] })).parts.toppings.ok, false);
  assert.equal(compareOrder(o, madeFor(o, { toppings: ['sprinkles', 'chips'] })).parts.toppings.ok, false);
  assert.equal(compareOrder(o, madeFor(o, { sauces: ['caramel'] })).parts.sauces.ok, false);
  assert.equal(compareOrder(o, madeFor(o, { decorations: [] })).parts.decorations.ok, false);
  const r = compareOrder(o, madeFor(o, { scoops: ['strawberry'] }));
  assert.equal(r.ok, false);
});

test('validasi: urutan topping tidak berpengaruh (himpunan)', () => {
  const o = scoopOrder({ toppings: ['chips', 'oreo'] });
  assert.equal(compareOrder(o, madeFor(o, { toppings: ['oreo', 'chips'] })).ok, true);
});

test('validasi soft serve: ukuran harus sama', () => {
  const o = { container: 'cone', kind: 'soft', scoops: [], softSize: 2, toppings: [], sauces: [], decorations: [] };
  assert.equal(compareOrder(o, madeFor(o)).ok, true);
  assert.equal(compareOrder(o, madeFor(o, { softSize: 1 })).ok, false);
  assert.equal(compareOrder(o, madeFor(o, { softSize: 3 })).ok, false);
  assert.equal(compareOrder(o, madeFor(o, { kind: 'scoop', scoops: ['vanilla'], softSize: 0 })).ok, false);
});

test('tahap otomatis dilewati bila tidak dibutuhkan pesanan', () => {
  const o = { container: 'cone', kind: 'scoop', scoops: ['vanilla'], softSize: 0, toppings: [], sauces: [], decorations: [] };
  const m = emptyMade();
  assert.equal(computeStage(o, m), STAGES.SELECT_CONTAINER);
  m.container = 'cone';
  assert.equal(computeStage(o, m), STAGES.SCOOP_ICE_CREAM);
  m.scoops = ['vanilla'];
  m.kind = 'scoop';
  assert.equal(computeStage(o, m), STAGES.SERVE_ORDER); // topping/saus/dekorasi dilewati
  const full = scoopOrder();
  const m2 = emptyMade();
  m2.container = 'cone';
  m2.kind = 'scoop';
  m2.scoops = ['strawberry', 'vanilla'];
  assert.equal(computeStage(full, m2), STAGES.ADD_TOPPING);
  m2.toppings = ['sprinkles'];
  assert.equal(computeStage(full, m2), STAGES.ADD_SAUCE);
  m2.sauces = ['chocolate'];
  assert.equal(computeStage(full, m2), STAGES.ADD_DECORATION);
  m2.decorations = ['cherry'];
  assert.equal(computeStage(full, m2), STAGES.SERVE_ORDER);
});

test('tahap soft serve selesai hanya saat ukuran pas dan tuas dilepas', () => {
  const o = { container: 'cone', kind: 'soft', scoops: [], softSize: 2, toppings: [], sauces: [], decorations: [] };
  const m = emptyMade();
  m.container = 'cone';
  assert.equal(computeStage(o, m), STAGES.SOFT_SERVE);
  m.kind = 'soft';
  m.softSize = 1;
  m.softDone = true;
  assert.equal(computeStage(o, m), STAGES.SOFT_SERVE);
  m.softSize = 2;
  assert.equal(computeStage(o, m), STAGES.SERVE_ORDER);
});

test('partialMismatch dan nextRequiredItem untuk bantuan', () => {
  const o = scoopOrder();
  const m = emptyMade();
  m.container = 'cone';
  m.kind = 'scoop';
  m.scoops = ['vanilla'];
  assert.deepEqual(partialMismatch(o, m), ['base']);
  m.scoops = ['strawberry'];
  assert.deepEqual(partialMismatch(o, m), []);
  const n = nextRequiredItem(o, m);
  assert.equal(n.category, 'flavors');
  assert.equal(n.id, 'vanilla');
});

// ---------------------------------------------------------------- progres
test('progres: level terbuka otomatis, bintang dan skor tertinggi tersimpan', () => {
  const store = memStore();
  const p = new ProgressSystem(store);
  assert.ok(p.isUnlocked(1));
  assert.ok(!p.isUnlocked(2));
  const r = p.completeLevel(1, { score: 300, independent: 3, total: 3 });
  assert.equal(r.stars, 3);
  assert.equal(r.unlockedNext, true);
  assert.ok(p.isUnlocked(2));
  const r2 = p.completeLevel(1, { score: 300, independent: 1, total: 3 });
  assert.equal(r2.stars, 1);
  assert.equal(p.getLevel(1).stars, 3, 'bintang terbaik tidak turun');
  // pulihkan dari penyimpanan
  const p2 = new ProgressSystem(store);
  assert.ok(p2.isUnlocked(2));
  assert.equal(p2.getLevel(1).bestScore, 300);
  assert.equal(p2.totalStars, 3);
});

test('progres: rumus bintang dan level terakhir tidak membuka level 9', () => {
  assert.equal(ProgressSystem.starsFor(4, 4), 3);
  assert.equal(ProgressSystem.starsFor(2, 4), 2);
  assert.equal(ProgressSystem.starsFor(0, 4), 1);
  const p = new ProgressSystem(memStore());
  for (let i = 1; i <= 8; i++) p.completeLevel(i, { score: 100, independent: 1, total: 1 });
  assert.equal(p.data.unlockedLevel, 8);
});

test('progres: data rusak diabaikan dengan aman', () => {
  const store = memStore();
  store.setItem('ice-cream-wonderland:v1', '{bukan json');
  const p = new ProgressSystem(store);
  assert.equal(p.data.unlockedLevel, 1);
});

// ---------------------------------------------------------------- state machine
test('state machine: alur normal satu pesanan hingga level selesai', () => {
  const g = new GameState();
  const path = [S.CUSTOMER_ORDER, S.SELECT_CONTAINER, S.SCOOP_ICE_CREAM, S.ADD_TOPPING, S.ADD_SAUCE, S.ADD_DECORATION, S.SERVE_ORDER, S.ORDER_COMPLETE, S.LEVEL_COMPLETE, S.GAME_COMPLETE, S.MAIN_MENU];
  for (const s of path) assert.ok(g.go(s), `transisi ke ${s}`);
});

test('state machine: transisi tidak valid/ganda ditolak', () => {
  const g = new GameState();
  assert.equal(g.go(S.SERVE_ORDER), false);
  assert.equal(g.go(S.ORDER_COMPLETE), false);
  g.go(S.CUSTOMER_ORDER);
  g.go(S.SERVE_ORDER);
  assert.equal(g.go(S.ORDER_COMPLETE), true);
  assert.equal(g.go(S.ORDER_COMPLETE), false, 'tidak boleh menyelesaikan pesanan dua kali');
});

test('state machine: pause dan resume kembali ke state sebelumnya', () => {
  const g = new GameState();
  g.go(S.CUSTOMER_ORDER);
  g.go(S.SOFT_SERVE);
  assert.ok(g.pause());
  assert.equal(g.current, S.PAUSED);
  assert.ok(g.resume());
  assert.equal(g.current, S.SOFT_SERVE);
  assert.equal(g.resume(), false);
});

test('acak deterministik: seed sama menghasilkan pesanan sama', () => {
  const a = generateRandomOrder(LEVELS[7], makeRng(42), 5, 8, false);
  const b = generateRandomOrder(LEVELS[7], makeRng(42), 5, 8, false);
  assert.deepEqual(a, b);
});

console.log(`\n${passed} tes lulus${process.exitCode ? ' (ADA YANG GAGAL)' : ''}`);
