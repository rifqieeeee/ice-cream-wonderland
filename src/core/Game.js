// Game: orkestrasi seluruh permainan (state machine, level, pelanggan, UI, loop utama).

import * as THREE from 'three';
import { SceneManager } from './Scene.js';
import { Input } from './Input.js';
import { GameState, S } from './GameState.js';
import { Tweens, makeRng, wait } from './Utils.js';
import { IceCreamShop } from '../objects/IceCreamShop.js';
import { Customer } from '../objects/Customer.js';
import { IceCream } from '../objects/IceCream.js';
import { AssemblySystem } from '../systems/AssemblySystem.js';
import { OrderSystem } from '../systems/OrderSystem.js';
import { compareOrder, partialMismatch, STAGES } from '../systems/ValidationSystem.js';
import { ParticleSystem } from '../systems/ParticleSystem.js';
import { AudioSystem } from '../systems/AudioSystem.js';
import { ProgressSystem } from '../systems/ProgressSystem.js';
import { LEVELS, getLevel, levelCustomerCount } from '../data/levels.js';
import { FLAVOR_IDS } from '../data/flavors.js';
import { LAYOUT } from '../data/layout.js';
import { HUD } from '../ui/HUD.js';
import { MainMenu } from '../ui/MainMenu.js';
import { LevelSelection } from '../ui/LevelSelection.js';
import { ResultScreen } from '../ui/ResultScreen.js';

const PRAISE = ['Hebat! Pesanannya benar!', 'Wah, es krimnya cantik!', 'Kamu jago membuat es krim!'];

const STAGE_TEXT = {
  [STAGES.SELECT_CONTAINER]: 'Pilih wadahnya! Ketuk atau seret ke meja.',
  [STAGES.SCOOP_ICE_CREAM]: 'Ambil es krim: seret sendok atau ketuk bak rasa.',
  [STAGES.ADD_TOPPING]: 'Taburkan topping: ketuk toples atau seret ke es krim.',
  [STAGES.ADD_SAUCE]: 'Tuang saus: tahan botol, lalu gerakkan di atas es krim.',
  [STAGES.ADD_DECORATION]: 'Hias es krimnya: ketuk atau seret hiasan.',
  [STAGES.SOFT_SERVE]: 'Tahan tuas mesin, lepas saat bintang yang menyala tercapai.',
  [STAGES.SERVE_ORDER]: 'Antar ke pelanggan: seret es krim ke nampan atau ketuk.',
};

const TUTORIALS = {
  scoop: { stage: STAGES.SCOOP_ICE_CREAM, text: 'Ayo ambil es krim! Seret sendok dari bak ke cone, atau ketuk bak es krimnya.' },
  flavor: { stage: STAGES.SCOOP_ICE_CREAM, text: 'Lihat warna es krim di gambar pesanan, lalu pilih bak yang warnanya sama.' },
  stack: { stage: STAGES.SCOOP_ICE_CREAM, text: 'Susun scoop dari bawah ke atas, sama seperti gambar pesanan!' },
  topping: { stage: STAGES.ADD_TOPPING, text: 'Ketuk toples topping, atau seret ke atas es krim. Lihat topping di gambar pesanan!' },
  sauce: { stage: STAGES.ADD_SAUCE, text: 'Tahan botol saus lalu gerakkan di atas es krim. Atau cukup ketuk botolnya!' },
  soft: { stage: STAGES.SOFT_SERVE, text: 'Tahan tuas mesin. Lepaskan saat bintang yang menyala tercapai!' },
  decoration: { stage: STAGES.ADD_DECORATION, text: 'Ketuk hiasan atau seret ke atas es krim. Setiap hiasan hanya satu kali.' },
};

const sameList = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

export class Game {
  constructor(canvas, uiRoot) {
    this.canvas = canvas;
    this.sceneMgr = new SceneManager(canvas);
    this.input = new Input(canvas, this.sceneMgr);
    this.tweens = new Tweens();
    this.state = new GameState();
    this.progress = new ProgressSystem();
    this.audio = new AudioSystem();
    this.audio.musicOn = this.progress.data.audio.music;
    this.audio.sfxOn = this.progress.data.audio.sfx;
    this.particles = new ParticleSystem(this.sceneMgr.scene, { low: this.sceneMgr.tier >= 1 });
    this.shop = new IceCreamShop(this.sceneMgr.scene);
    this.rng = makeRng();

    this.assembly = new AssemblySystem({
      shop: this.shop,
      input: this.input,
      sceneMgr: this.sceneMgr,
      tweens: this.tweens,
      particles: this.particles,
      audio: this.audio,
      callbacks: {
        onStage: (stage, prev) => this._onStage(stage, prev),
        onMadeChanged: (made, info) => this._onMadeChanged(made, info),
        onServed: (made) => this._onServed(made),
        onSoftResult: (size, target) => this._onSoftResult(size, target),
        onInteract: () => this._onInteract(),
        onLatch: (on) => this._onLatch(on),
      },
    });

    // UI
    this.hud = new HUD(uiRoot);
    this.menu = new MainMenu(uiRoot, this.progress, this.audio);
    this.levelSel = new LevelSelection(uiRoot, this.progress);
    this.result = new ResultScreen(uiRoot);
    this._bindUI();

    this.actors = []; // pelanggan yang aktif di scene
    this.customer = null;
    this.level = null;
    this.orders = null;
    this.stats = null;
    this.ctx = null;
    this.tutorial = null;
    this.idle = 0;
    this.lastBad = [];
    this.menuIce = null;
    this.menuCustomer = null;
    this.running = false;
    this.last = 0;
    this._v = new THREE.Vector3();

    this._bindWindow();
    this.showMenu();
  }

  // ------------------------------------------------------------------ UI & window
  _bindUI() {
    this.menu.on('play', () => {
      this.audio.play('click');
      const target = Math.min(this.progress.data.unlockedLevel, LEVELS.length);
      this.startLevel(target);
    });
    this.menu.on('levels', () => {
      this.audio.play('click');
      this.showLevels();
    });
    this.levelSel.on('back', () => {
      this.audio.play('click');
      this.showMenu();
    });
    this.levelSel.on('select', (id) => {
      this.audio.play('click');
      this.startLevel(id);
    });

    this.hud.on('undo', () => this.assembly.undo());
    this.hud.on('help', () => this._useHelp());
    this.hud.on('reset', () => {
      this.audio.play('click');
      this.assembly.resetOrder();
    });
    this.hud.on('pause', () => this.pause());
    this.hud.on('sound', () => this._toggleSound());

    this.result.on('resume', () => this.resume());
    this.result.on('restart', () => this.startLevel(this.level.id));
    this.result.on('levels', () => this.showLevels());
    this.result.on('menu', () => this.showMenu());
    this.result.on('replay', () => this.startLevel(this.level.id));
    this.result.on('next', () => this.startLevel(Math.min(LEVELS.length, this.level.id + 1)));
    this.hud.setSoundIcon(this.audio.allOn);
  }

  _bindWindow() {
    const unlock = () => this.audio.unlock();
    window.addEventListener('pointerdown', unlock, { capture: true });
    window.addEventListener('keydown', unlock, { capture: true });
    window.addEventListener('resize', () => this.sceneMgr.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.sceneMgr.resize(), 150));
    if (window.ResizeObserver) new ResizeObserver(() => this.sceneMgr.resize()).observe(this.canvas);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this._suspend();
      else this._resumeLoop();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (this.state.is(S.PAUSED)) this.resume();
        else this.pause();
      } else if (e.key === 'z' || e.key === 'Z') this.assembly.undo();
    });
  }

  _toggleSound() {
    const on = !this.audio.allOn;
    this.audio.setAll(on);
    this.progress.setAudio({ music: this.audio.musicOn, sfx: this.audio.sfxOn });
    this.hud.setSoundIcon(on);
    if (on) this.audio.play('click');
  }

  // ------------------------------------------------------------------ loop
  start() {
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this._frame);
  }

  _frame = (now) => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this._frame);
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.update(dt);
    this.sceneMgr.render();
  };

  _suspend() {
    // animasi dijeda ketika tab tidak aktif
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.audio.suspend();
    if (this.state.isPlaying && !this.state.is(S.PAUSED)) this.pause(true);
  }

  _resumeLoop() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this._frame);
    this.audio.resume();
  }

  update(dt) {
    const paused = this.state.is(S.PAUSED);
    if (!paused) {
      this.tweens.update(dt);
      this.shop.update(dt);
      this.assembly.update(dt);
      this.particles.update(dt);
      if (this.menuIce) this.menuIce.update(dt);
      for (const a of this.actors) a.update(dt);
      this._updateBubble();
      this._updateHints(dt);
      if (this.menuIce && this.menuIce.group.visible) this.menuIce.group.rotation.y += dt * 0.5;
    }
    this.sceneMgr.update(paused ? 0 : dt);
  }

  _updateBubble() {
    if (!this.customer || !this.state.isPlaying) return;
    const head = this.customer.head.getWorldPosition(this._v);
    const p = this.input.project(head);
    this.hud.anchorBubble(p.x, p.y, this.sceneMgr.width, this.sceneMgr.height);
  }

  _updateHints(dt) {
    const a = this.assembly;
    if (!(this.state.isWorking && a.enabled)) {
      if (this.hud.handVisible) this.hud.hideHand();
      return;
    }
    if (a.busy || a.drag || a.latched || a.iceCream.extruding) {
      this.idle = 0;
      if (this.hud.handVisible) this.hud.hideHand();
      return;
    }
    this.idle += dt;
    const threshold = this.tutorial ? 1.0 : 6.5;
    if (this.idle > threshold && !this.hud.handVisible) {
      const path = a.hintPath();
      if (!path) return;
      const from = this.input.project(path.from);
      const to = path.to ? this.input.project(path.to) : null;
      this.hud.showHand(from, to, path.kind);
    }
  }

  _onInteract() {
    this.idle = 0;
    if (this.hud.handVisible) this.hud.hideHand();
  }

  // ------------------------------------------------------------------ latar belakang menu
  _clearActors() {
    for (const a of this.actors) this.sceneMgr.scene.remove(a.group);
    this.actors = [];
    this.customer = null;
    this.menuCustomer = null;
  }

  _resetBackdrop() {
    this.tweens.clear();
    this.particles.clear();
    this.assembly.stop();
    this._clearActors();
    this.hud.hide();
    this.result.hide();
    this.tutorial = null;
    this.lastBad = [];
    const shop = this.shop;
    shop.freezer.setFlavors(FLAVOR_IDS);
    shop.freezer.show();
    Object.values(shop.stations).forEach((s) => s.hide());
    shop.showMachine(false);
    shop.setTrayVisible(false);
    shop.setHalos({});
    this.sceneMgr.sway = 0.06;
    this._buildMenuScene();
  }

  _buildMenuScene() {
    if (!this.menuIce) {
      this.menuIce = new IceCream({ tweens: this.tweens, particles: this.particles });
      this.sceneMgr.scene.add(this.menuIce.group);
    }
    const ic = this.menuIce;
    ic.group.visible = true;
    ic.group.position.copy(this.shop.spotPos);
    ic.group.rotation.set(0, 0, 0);
    ic.setContainer('cone');
    ic.addScoop('rainbow', null);
    wait(this.tweens, 0.35, () => ic.addScoop('strawberry', null));
    wait(this.tweens, 0.7, () => ic.addScoop('mint', null));
    wait(this.tweens, 1.2, () => ic.addDecoration('cherry', null));
    const c = new Customer(this.rng, 2);
    c.group.position.set(LAYOUT.customerStand.x, 0, LAYOUT.customerStand.z);
    this.sceneMgr.scene.add(c.group);
    c.setMood('happy');
    c.wave(99999);
    this.actors.push(c);
    this.menuCustomer = c;
  }

  showMenu() {
    this._resetBackdrop();
    this.state.go(S.MAIN_MENU);
    this.levelSel.hide();
    this.menu.show();
  }

  showLevels() {
    this._resetBackdrop();
    this.state.go(S.LEVEL_SELECTION);
    this.menu.hide();
    this.levelSel.show();
  }

  // ------------------------------------------------------------------ level
  startLevel(id) {
    const level = getLevel(id);
    if (!this.progress.isUnlocked(level.id)) return;
    this.tweens.clear();
    this.particles.clear();
    this._clearActors();
    if (this.menuIce) this.menuIce.group.visible = false;
    this.menu.hide();
    this.levelSel.hide();
    this.result.hide();
    this.level = level;
    this.sceneMgr.sway = 0;
    this.assembly.stop();
    this.assembly.setupLevel(level);
    this.orders = new OrderSystem(level);
    this.stats = { score: 0, independent: 0, done: 0 };
    this.ctx = null;
    this.tutorial = null;
    this.lastBad = [];
    this.audio.stopAllLoops();

    if (!this.state.is(S.CUSTOMER_ORDER)) {
      if (!this.state.go(S.CUSTOMER_ORDER)) {
        // jalan keluar yang aman bila transisi tidak valid (mis. dari state kerja)
        this.state.current = S.CUSTOMER_ORDER;
      }
    }
    this.hud.show();
    this.hud.setLevel(level, 0, this.orders.total);
    this.hud.hideBubble();
    this.hud.setInstruction('');
    this.hud.pulseUndo(false);
    this.hud.showReset(false);
    this.hud.setUndoEnabled(false);
    this.hud.banner(`Level ${level.id}: ${level.name}`, level.mechanic, 2400);
    this._nextCustomer();
  }

  _nextCustomer() {
    if (!this.orders.hasNext()) {
      this._levelComplete();
      return;
    }
    const order = this.orders.next();
    this.ctx = { order, help: false, attempts: 0, done: false };
    this.lastBad = [];
    if (!this.state.is(S.CUSTOMER_ORDER)) this.state.go(S.CUSTOMER_ORDER);
    this.hud.hideBubble();
    this.hud.bubblePos.set = false;
    this.hud.pulseUndo(false);
    this.hud.showReset(false);
    this.hud.setUndoEnabled(false);
    this.hud.setHelpEnabled(false);
    this.hud.setInstruction('Ada pelanggan datang!');
    this.hud.setProgress(this.stats.done, this.orders.total);

    const c = new Customer(this.rng, this.stats.done);
    c.group.position.set(LAYOUT.customerEnterX, 0, LAYOUT.customerStand.z);
    this.sceneMgr.scene.add(c.group);
    this.actors.push(c);
    this.customer = c;
    this.audio.play('whoosh');
    this.standX = order.kind === 'soft' ? LAYOUT.customerStandSoftX : LAYOUT.customerStand.x;
    this.hud.preferLeft = order.kind === 'soft';
    c.walkTo(this.tweens, this.standX, 1.5, () => {
      c.wave(1.2);
      c.setMood('neutral');
      this.audio.play('bell');
      this.hud.setOrder(order);
      this.hud.setInstruction('Lihat gambar pesanannya!');
      wait(this.tweens, 0.9, () => {
        this.hud.setHelpEnabled(true);
        this.assembly.startOrder(order);
      });
    });
  }

  // ------------------------------------------------------------------ callback assembly
  _onStage(stage) {
    this.state.go(stage);
    this.idle = 0;
    this.hud.hideHand();
    // tutorial interaktif untuk mekanik baru
    const key = this.level && this.level.tutorial;
    const tut = key ? TUTORIALS[key] : null;
    if (tut && tut.stage === stage && !this.progress.hasSeenTutorial(key) && (key !== 'stack' || this.ctx.order.scoops.length >= 2)) {
      this.tutorial = { key, ...tut };
      this.hud.setInstruction(tut.text, true);
    } else {
      this.tutorial = null;
      this.hud.setInstruction(STAGE_TEXT[stage] || '', false);
    }
    this.hud.setUndoEnabled(!!this.assembly.iceCream.container);
  }

  _onMadeChanged(made, info = {}) {
    const order = this.ctx && this.ctx.order;
    if (!order) return;
    this.hud.setUndoEnabled(!!made.container);
    if (info.kind !== 'undo' && info.kind !== 'reset' && this.tutorial) {
      this.progress.markTutorialSeen(this.tutorial.key);
      this.tutorial = null;
    }
    const bad = partialMismatch(order, made);
    const wrongScoops = [];
    made.scoops.forEach((f, i) => {
      if (order.scoops[i] !== f) wrongScoops.push(i);
    });
    if (bad.length) {
      this.hud.markOrder(order, { parts: bad, wrongScoops });
      if (info.kind !== 'undo' && info.kind !== 'reset' && !sameList(bad, this.lastBad)) {
        this.hud.toast('Hmm, belum sama dengan gambar pesanan. Tekan Batal ya!', 'hint', 3200);
        this.audio.play('oops');
        this.hud.pulseUndo(true);
        this.hud.showReset(true);
      }
    } else {
      this.hud.markOrder(order, {});
      this.hud.pulseUndo(false);
      this.hud.showReset(false);
    }
    this.lastBad = bad;
    if (info.kind === 'reset') this.hud.showReset(false);
  }

  _onSoftResult(size, target) {
    if (size === target) this.hud.toast('Pas sekali!', 'good', 1600);
    else if (size < target) this.hud.toast('Kurang tinggi. Tekan tuasnya lagi!', 'hint', 2400);
    else {
      this.hud.toast('Terlalu tinggi! Tekan Batal untuk mengulang.', 'hint', 3200);
      this.hud.pulseUndo(true);
    }
  }

  _onLatch(on) {
    if (on) this.hud.setInstruction('Es krim keluar! Ketuk di mana saja untuk berhenti.', true);
    else if (this.assembly.stage) this.hud.setInstruction(STAGE_TEXT[this.assembly.stage] || '');
  }

  _useHelp() {
    if (!this.ctx || this.ctx.done) return;
    if (this.assembly.help()) {
      this.ctx.help = true;
      this.audio.play('click');
      this.idle = 0;
    }
  }

  // ------------------------------------------------------------------ penyajian
  _onServed(made) {
    if (!this.ctx || this.ctx.done) return;
    const result = compareOrder(this.ctx.order, made);
    if (result.ok) this._completeOrder();
    else this._failServe(result);
  }

  _failServe(result) {
    const ctx = this.ctx;
    ctx.attempts += 1;
    this.assembly.returnAfterFail(result);
    this.customer.setMood('think');
    this.hud.markOrder(ctx.order, { parts: result.wrong, wrongScoops: result.parts.base.wrongIndexes || [] });
    this.hud.toast('Ayo, coba sekali lagi!', 'hint', 2600);
    this.hud.setInstruction(result.hints.slice(0, 2).join('. '), false);
    this.hud.pulseUndo(true);
    this.hud.showReset(true);
    wait(this.tweens, 2.6, () => {
      if (this.customer && !ctx.done) this.customer.setMood('neutral');
    });
  }

  _completeOrder() {
    const ctx = this.ctx;
    if (ctx.done) return; // cegah skor ganda
    ctx.done = true;
    this.state.go(S.ORDER_COMPLETE);
    this.stats.score += 100;
    this.stats.done += 1;
    if (!ctx.help && ctx.attempts === 0) this.stats.independent += 1;
    this.hud.setProgress(this.stats.done, this.orders.total);
    this.hud.setInstruction('');
    this.hud.pulseUndo(false);
    this.hud.showReset(false);
    this.hud.setUndoEnabled(false);
    this.hud.setHelpEnabled(false);
    this.hud.hideHand();

    const cust = this.customer;
    const head = cust.head.getWorldPosition(new THREE.Vector3());
    const hand = new THREE.Vector3(this.standX ?? LAYOUT.customerStand.x, 2.1, LAYOUT.customerStand.z + 0.9);
    this.assembly.deliver(hand, () => {
      cust.setMood('happy');
      cust.jump();
      this.audio.play('happy');
      this.particles.starBurst(head.clone().add(new THREE.Vector3(0, 0.6, 0.6)), 10);
      this.particles.confettiBurst(head.clone().add(new THREE.Vector3(0, 0.8, 0.4)), 50);
      const p = this.input.project(head);
      this.hud.floatStar(p.x, p.y);
      wait(this.tweens, 0.25, () => this.audio.play('star'));
      this.hud.toast(PRAISE[(this.stats.done - 1) % PRAISE.length], 'good', 2000);
    });
    wait(this.tweens, 1.9, () => {
      this.hud.hideBubble();
      this.assembly.stop();
      cust.setMood('happy');
      cust.walkTo(this.tweens, LAYOUT.customerExitX, 1.7, () => {
        this.sceneMgr.scene.remove(cust.group);
        this.actors = this.actors.filter((a) => a !== cust);
      });
      wait(this.tweens, 1.0, () => {
        if (this.orders.hasNext()) this._nextCustomer();
        else wait(this.tweens, 0.6, () => this._levelComplete());
      });
    });
  }

  // ------------------------------------------------------------------ level selesai
  _levelComplete() {
    const level = this.level;
    const total = this.orders.total;
    const res = this.progress.completeLevel(level.id, {
      score: this.stats.score,
      independent: this.stats.independent,
      total,
    });
    this.audio.play('levelComplete');
    this.hud.hide();
    const hasNext = level.id < LEVELS.length;
    const payload = { level, ...res, hasNext, independent: this.stats.independent, total };
    this.state.go(S.LEVEL_COMPLETE);
    this._confettiRain(level.id === LEVELS.length ? 7 : 3);
    if (level.id === LEVELS.length) {
      this.state.go(S.GAME_COMPLETE);
      this._celebrateCrowd();
      wait(this.tweens, 1.2, () => this.result.showGameComplete(payload));
    } else {
      wait(this.tweens, 0.6, () => this.result.showLevelComplete(payload));
    }
  }

  _confettiRain(waves) {
    for (let i = 0; i < waves; i++) {
      wait(this.tweens, i * 0.6, () => {
        const x = (this.rng() - 0.5) * 9;
        this.particles.confettiBurst(new THREE.Vector3(x, 3.2 + this.rng() * 1.5, -1 + this.rng() * 2), 60);
        this.particles.starBurst(new THREE.Vector3(x, 3.4, 0.5), 8);
      });
    }
  }

  /** Perayaan khusus level 8: pelanggan bersorak dan kembang api confetti. */
  _celebrateCrowd() {
    [-6, -3, 3, 6].forEach((x, i) => {
      const c = new Customer(this.rng, i + 3);
      c.group.position.set(x, 0, LAYOUT.customerStand.z + 0.2);
      c.setMood('happy');
      this.sceneMgr.scene.add(c.group);
      this.actors.push(c);
      for (let k = 0; k < 6; k++) wait(this.tweens, 0.4 + i * 0.2 + k * 0.9, () => c.jump());
    });
  }

  // ------------------------------------------------------------------ pause
  pause(silent = false) {
    if (!this.state.isPlaying || this.state.is(S.PAUSED)) return;
    this.input.cancel();
    this.assembly.interrupt();
    this.audio.stopAllLoops();
    this.hud.hideHand();
    if (this.state.pause()) {
      if (!silent) this.audio.play('click');
      this.result.showPause(this.audio.allOn);
    }
  }

  resume() {
    if (!this.state.is(S.PAUSED)) return;
    this.result.hide();
    this.state.resume();
    this.idle = 0;
    this.audio.play('click');
  }
}
