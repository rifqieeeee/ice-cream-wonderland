// AssemblySystem: seluruh interaksi pembuatan es krim langsung pada objek 3D.
// Mendukung drag-and-drop dan tap-to-select, snap otomatis, highlight bahan berikutnya,
// tombol bantuan, undo, dan penyajian ke nampan.

import * as THREE from 'three';
import { IceCream } from '../objects/IceCream.js';
import { ScoopTool } from '../objects/Scoop.js';
import { createCone } from '../objects/Cone.js';
import { createCup, createBowl } from '../objects/Cup.js';
import { createToppingJar, createDecorationDisplay, createDecoration } from '../objects/Topping.js';
import { createSauceBottle } from '../objects/Sauce.js';
import { LAYOUT } from '../data/layout.js';
import { computeStage, STAGES, nextRequiredItem } from './ValidationSystem.js';
import { easeOutCubic, easeInOutCubic, easeOutBack, easeLinear, clamp } from '../core/Utils.js';
import { SOFT } from '../objects/SoftServeMachine.js';
import { addHitProxy } from '../core/Materials.js';

const TAP_DIST = 14; // px: di bawah ini dianggap ketukan

export class AssemblySystem {
  constructor({ shop, input, sceneMgr, tweens, particles, audio, callbacks }) {
    this.shop = shop;
    this.input = input;
    this.sceneMgr = sceneMgr;
    this.tweens = tweens;
    this.particles = particles;
    this.audio = audio;
    this.cb = callbacks || {};

    this.iceCream = new IceCream({ tweens, particles });
    this.iceCream.group.position.copy(shop.spotPos);
    sceneMgr.scene.add(this.iceCream.group);
    this.serveProxy = null;

    this.heldRoot = new THREE.Group();
    this.heldRoot.name = 'held';
    sceneMgr.scene.add(this.heldRoot);
    this.tool = new ScoopTool();
    this.tool.group.visible = false;
    this.heldRoot.add(this.tool.group);

    this.level = null;
    this.order = null;
    this.stage = null;
    this.enabled = false;
    this.busy = 0;
    this.drag = null;
    this.latched = false;
    this.pointer = { x: 0, y: 0 };
    this.pourTimer = 0;
    this.sauceSoundTimer = 0;
    this.autoSoft = null;
    this.softDownAt = 0;
    this._v = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this.items = {}; // category -> Map(id -> object)

    input.on('down', (e) => this._onDown(e));
    input.on('move', (e) => this._onMove(e));
    input.on('up', (e) => this._onUp(e));
  }

  // ------------------------------------------------------------ persiapan level
  setupLevel(level) {
    this.level = level;
    this.order = null;
    this.stage = null;
    this._releaseAll();
    const shop = this.shop;
    this.items = { containers: new Map(), toppings: new Map(), sauces: new Map(), decorations: new Map() };

    const containerObjs = level.containers.map((id) => {
      const info = id === 'cone' ? createCone() : id === 'bowl' ? createBowl() : createCup();
      info.group.userData.category = 'containers';
      info.group.userData.id = id;
      info.group.userData.haloR = id === 'bowl' ? 1.35 : 0.95;
      this.items.containers.set(id, info.group);
      return info.group;
    });
    shop.stations.containers.setItems(containerObjs, level.containers.includes('bowl') ? 2.7 : 2.4, 0.2, 0.9);

    const mk = (ids, factory, cat, station, spacing, z = 0.3, scale = 1) => {
      const objs = ids.map((id) => {
        const o = factory(id);
        o.userData.category = cat;
        o.userData.id = id;
        this.items[cat].set(id, o);
        return o;
      });
      station.setItems(objs, spacing, z, scale);
    };
    mk(level.toppings, createToppingJar, 'toppings', shop.stations.toppings, level.toppings.length > 5 ? 1.55 : 1.8);
    mk(level.sauces, createSauceBottle, 'sauces', shop.stations.sauces, 2.0);
    mk(level.decorations, createDecorationDisplay, 'decorations', shop.stations.decorations, 1.75);
    shop.freezer.setFlavors(level.flavors);
    shop.showMachine(false);
    shop.setTrayVisible(false);
    this.iceCream.clear();
    this._hideStations(null);
  }

  // ------------------------------------------------------------ pesanan
  startOrder(order) {
    this.order = order;
    this.busy = 0;
    this.drag = null;
    this.latched = false;
    this.autoSoft = null;
    this._releaseAll();
    this.audio.stopLoop('soft');
    this.iceCream.clear();
    this.iceCream.group.position.copy(this.shop.spotPos);
    this.iceCream.group.visible = true;
    this.iceCream.group.scale.setScalar(1);
    this.shop.machine.setSize(0);
    this.shop.machine.setTarget(order.kind === 'soft' ? order.softSize : 0);
    this.stage = null;
    this.enabled = true;
    this.refreshStage(true);
  }

  stop() {
    this.enabled = false;
    this._releaseAll();
    this.audio.stopLoop('soft');
    this.iceCream.clear();
    this._hideStations(null);
    this.shop.showMachine(false);
    this.shop.setTrayVisible(false);
    this.shop.setHalos({});
    this.order = null;
    this.stage = null;
  }

  getMade() {
    return this.iceCream.getMade();
  }

  /** Hitung ulang tahap dari es krim saat ini. */
  refreshStage(force = false) {
    if (!this.order) return;
    const made = this.iceCream.getMade();
    const next = computeStage(this.order, made);
    if (next !== this.stage || force) {
      const prev = this.stage;
      this.stage = next;
      this._applyStage(next);
      if (this.cb.onStage) this.cb.onStage(next, prev);
    } else {
      this._applyHighlight();
    }
  }

  _hideStations(except) {
    const st = this.shop.stations;
    Object.entries(st).forEach(([k, s]) => (k === except ? s.show() : s.hide()));
    if (except === 'freezer') this.shop.freezer.show();
    else this.shop.freezer.hide();
  }

  _restoreItems() {
    Object.values(this.shop.stations).forEach((s) => s.items.forEach((it) => {
      it.visible = true;
      it.userData.held = false;
      it.userData.busy = false;
    }));
    this.shop.freezer.items.forEach((it) => (it.visible = true));
  }

  _applyStage(stage) {
    const shop = this.shop;
    this._restoreItems();
    const wantMachine = stage === STAGES.SOFT_SERVE;
    shop.showMachine(wantMachine);
    shop.setTrayVisible(stage === STAGES.SERVE_ORDER);
    shop.machine.setHighlight(wantMachine);
    if (wantMachine) {
      shop.machine.setTarget(this.order.softSize);
      this._syncMachine();
    }
    switch (stage) {
      case STAGES.SELECT_CONTAINER:
        this._hideStations('containers');
        break;
      case STAGES.SCOOP_ICE_CREAM:
        this._hideStations('freezer');
        break;
      case STAGES.ADD_TOPPING:
        this._hideStations('toppings');
        break;
      case STAGES.ADD_SAUCE:
        this._hideStations('sauces');
        break;
      case STAGES.ADD_DECORATION:
        this._hideStations('decorations');
        break;
      default:
        this._hideStations(null);
        break;
    }
    this._setServeProxy(stage === STAGES.SERVE_ORDER);
    shop.setHalos({ spot: stage === STAGES.SELECT_CONTAINER, tray: stage === STAGES.SERVE_ORDER });
    this._applyHighlight();
  }

  _applyHighlight() {
    if (!this.order) return;
    const made = this.iceCream.getMade();
    const next = nextRequiredItem(this.order, made);
    const shop = this.shop;
    Object.values(shop.stations).forEach((s) => s.highlight(null));
    shop.freezer.highlight(null);
    if (!next) return;
    if (next.category === 'containers') shop.stations.containers.highlight(next.id);
    else if (next.category === 'flavors') shop.freezer.highlight(next.id);
    else if (next.category === 'toppings') shop.stations.toppings.highlight(next.id);
    else if (next.category === 'sauces') shop.stations.sauces.highlight(next.id);
    else if (next.category === 'decorations') shop.stations.decorations.highlight(next.id);
  }

  _syncMachine() {
    const ic = this.iceCream;
    const m = this.shop.machine;
    const s = ic.soft ? ic.soft.s : 0;
    m.setSize(s);
    const topY = ic.container ? ic.softTopWorldY() : LAYOUT.counterY + 2;
    m.setHeadY(topY - LAYOUT.counterY + 0.13);
  }

  _setServeProxy(on) {
    const g = this.iceCream.group;
    if (!this.serveProxy) {
      this.serveProxy = addHitProxy(g, { radius: 1.25, height: 3.8, y: 2.2 });
    }
    if (this.serveProxy.parent !== g) g.add(this.serveProxy);
    this.serveProxy.visible = on;
  }

  // ------------------------------------------------------------ utilitas
  _lock() {
    this.busy += 1;
  }

  _unlock() {
    this.busy = Math.max(0, this.busy - 1);
  }

  _commit(info) {
    if (this.cb.onMadeChanged) this.cb.onMadeChanged(this.iceCream.getMade(), info || {});
    this.refreshStage();
  }

  _interact() {
    if (this.cb.onInteract) this.cb.onInteract();
  }

  _nearRadius() {
    return clamp(Math.min(this.sceneMgr.width, this.sceneMgr.height) * 0.24, 105, 200);
  }

  /** Apakah pointer berada dekat es krim (jarak layar). */
  _nearIce(x, y, mult = 1) {
    const ic = this.iceCream;
    if (!ic.container) return false;
    const top = ic.topWorld(this._v, 0);
    const base = this._v2.set(0, ic.rimY, 0);
    ic.group.localToWorld(base);
    const mid = top.clone().add(base).multiplyScalar(0.5);
    const p = this.input.project(mid);
    return Math.hypot(p.x - x, p.y - y) < this._nearRadius() * mult;
  }

  _pointerWorld(x, y, height) {
    return this.input.planePoint(x, y, height, new THREE.Vector3());
  }

  _worldOf(obj, out = new THREE.Vector3()) {
    obj.updateWorldMatrix(true, false);
    return obj.getWorldPosition(out);
  }

  _releaseAll() {
    // buang objek yang sedang dipegang
    for (const c of [...this.heldRoot.children]) if (c !== this.tool.group) this.heldRoot.remove(c);
    this.tool.group.visible = false;
    this.tool.setBall(null);
    this.drag = null;
    this.iceCream._cancelStroke();
    if (this.shop.machine) this.shop.machine.setPressed(false);
  }

  _makeHeld(cat, id) {
    let obj;
    if (cat === 'containers') {
      const info = id === 'cone' ? createCone() : id === 'bowl' ? createBowl() : createCup();
      obj = info.group;
      obj.scale.setScalar(0.9);
    } else if (cat === 'toppings') obj = createToppingJar(id);
    else if (cat === 'sauces') obj = createSauceBottle(id);
    else if (cat === 'decorations') {
      obj = new THREE.Group();
      const d = createDecoration(id);
      d.scale.setScalar(1.15);
      obj.add(d);
    }
    this.heldRoot.add(obj);
    return obj;
  }

  _flyBack(obj, toWorld, onDone, dur = 0.35) {
    const from = obj.position.clone();
    const s0 = obj.scale.clone();
    this.tweens.add(
      dur,
      (k) => {
        obj.position.lerpVectors(from, toWorld, k);
        obj.rotation.z *= 1 - k * 0.3;
      },
      {
        ease: easeInOutCubic,
        onDone: () => {
          obj.scale.copy(s0);
          if (obj.parent) obj.parent.remove(obj);
          if (onDone) onDone();
        },
      },
    );
  }

  _showItem(root) {
    if (root) {
      root.visible = true;
      root.userData.held = false;
    }
  }

  // ------------------------------------------------------------ input
  _pickRoots() {
    const sh = this.shop;
    switch (this.stage) {
      case STAGES.SELECT_CONTAINER:
        return sh.stations.containers.enabled ? sh.stations.containers.items : [];
      case STAGES.SCOOP_ICE_CREAM:
        return sh.freezer.enabled ? sh.freezer.items : [];
      case STAGES.ADD_TOPPING:
        return sh.stations.toppings.enabled ? sh.stations.toppings.items : [];
      case STAGES.ADD_SAUCE:
        return sh.stations.sauces.enabled ? sh.stations.sauces.items : [];
      case STAGES.ADD_DECORATION:
        return sh.stations.decorations.enabled ? sh.stations.decorations.items : [];
      case STAGES.SOFT_SERVE:
        return sh.machineT > 0.7 ? [sh.machine.leverPivot] : [];
      case STAGES.SERVE_ORDER:
        return [this.iceCream.group, sh.tray];
      default:
        return [];
    }
  }

  _onDown(e) {
    if (!this.enabled || this.drag) return;
    this.pointer.x = e.x;
    this.pointer.y = e.y;
    if (this.latched) {
      this._stopSoft();
      return;
    }
    if (this.busy) return;
    const roots = this._pickRoots();
    if (!roots.length) return;
    const hit = this.input.pick(roots, e.x, e.y);
    if (!hit) return;
    const root = hit.root;
    const cat = root === this.shop.machine.leverPivot ? 'lever' : root === this.iceCream.group || root === this.shop.tray ? 'serve' : root.userData.category;
    this._interact();
    this.drag = { cat, id: root.userData.id, root, sx: e.x, sy: e.y, t0: performance.now(), moved: false, held: null, near: false };
    if (cat === 'lever') this._startSoft();
  }

  _onMove(e) {
    this.pointer.x = e.x;
    this.pointer.y = e.y;
    const d = this.drag;
    if (!d) return;
    const dist = Math.hypot(e.x - d.sx, e.y - d.sy);
    if (!d.moved && dist > TAP_DIST && d.cat !== 'lever') {
      d.moved = true;
      this._beginDrag(d, e);
    }
    if (d.moved) this._dragMove(d, e);
  }

  _onUp(e) {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    this.pointer.x = e.x;
    this.pointer.y = e.y;
    this.shop.setHalos({ spot: this.stage === STAGES.SELECT_CONTAINER, tray: this.stage === STAGES.SERVE_ORDER });
    if (e.cancelled) {
      this._cancelDrag(d);
      return;
    }
    if (d.cat === 'lever') {
      const press = performance.now() - d.t0;
      this._endLever(press);
      return;
    }
    if (!d.moved) this._tap(d);
    else this._drop(d, e);
  }

  _cancelDrag(d) {
    if (d.cat === 'lever') this._stopSoft();
    if (d.held) {
      if (d.cat === 'flavors') this._toolReturn(d);
      else if (d.cat === 'serve') this._glideHome();
      else {
        const back = d.root ? this._worldOf(d.root) : new THREE.Vector3();
        this._flyBack(d.held, back, () => this._showItem(d.root));
      }
    }
    if (d.cat === 'sauces') this.iceCream._cancelStroke();
  }

  // ------------------------------------------------------------ drag
  _beginDrag(d, e) {
    const ic = this.iceCream;
    switch (d.cat) {
      case 'containers':
      case 'toppings':
      case 'sauces':
      case 'decorations': {
        d.held = this._makeHeld(d.cat, d.id);
        d.root.visible = false;
        d.root.userData.held = true;
        if (d.cat === 'sauces') ic.beginSauce(d.id);
        break;
      }
      case 'flavors': {
        d.held = this.tool.group;
        this.tool.group.visible = true;
        this.tool.setBall(d.id);
        this.tool.inner.rotation.z = -0.25;
        this.audio.play('scoopPick');
        this.shop.freezer.dip(d.id);
        this._popBall();
        break;
      }
      case 'serve':
        d.held = ic.group;
        break;
      default:
        break;
    }
    if (d.cat !== 'containers' && d.cat !== 'serve') this.shop.setHalos({ spot: false });
    if (d.cat === 'flavors' || d.cat === 'toppings' || d.cat === 'sauces' || d.cat === 'decorations') {
      // petunjuk target: sorot es krim
      this.shop.setHalos({ spot: !!this.iceCream.container });
    }
  }

  _popBall() {
    const b = this.tool.ball;
    if (!b) return;
    b.scale.setScalar(0.1);
    this.tweens.add(0.3, (k) => b.scale.setScalar(0.1 + 0.9 * k), { ease: easeOutBack });
  }

  _dragMove(d, e) {
    const ic = this.iceCream;
    const pts = e.points || [{ x: e.x, y: e.y }];
    switch (d.cat) {
      case 'containers': {
        const p = this._pointerWorld(e.x, e.y, 2.6);
        if (p) d.held.position.copy(p);
        d.near = this._pointerNearSpot(e.x, e.y);
        break;
      }
      case 'flavors': {
        const p = this._pointerWorld(e.x, e.y, 3.4);
        if (p) this.tool.group.position.copy(p);
        d.near = this._nearIce(e.x, e.y);
        this.shop.setHalos({ spot: d.near });
        break;
      }
      case 'toppings': {
        const p = this._pointerWorld(e.x, e.y, 4.2);
        if (p) d.held.position.copy(p);
        d.near = this._nearIce(e.x, e.y, 1.1);
        break;
      }
      case 'sauces': {
        const hitAny = pts.some((pt) => {
          const ray = this.input.setRayFromScreen(pt.x, pt.y);
          return ic.sauceTo(ray);
        });
        d.drawing = hitAny;
        // posisi botol: ujung nozzle di titik permukaan bila mengenai, jika tidak mengambang di atas es krim
        const ray = this.input.setRayFromScreen(e.x, e.y);
        const hit = ic.surfaceHit(ray);
        let tip;
        if (hit) tip = ic.group.localToWorld(hit.p.clone()).add(new THREE.Vector3(0, 0.12, 0));
        else tip = this._pointerWorld(e.x, e.y, 4.0) || d.held.position.clone();
        d.tip = tip;
        break;
      }
      case 'decorations': {
        const p = this._pointerWorld(e.x, e.y, 4.2);
        if (p) d.held.position.copy(p);
        d.near = this._nearIce(e.x, e.y, 1.1);
        break;
      }
      case 'serve': {
        const p = this._pointerWorld(e.x, e.y, LAYOUT.counterY + 0.1);
        if (p) {
          ic.group.position.set(clamp(p.x, -4.5, 4.5), LAYOUT.counterY + 0.1 + 0.35, clamp(p.z, -3, 3));
        }
        const tp = this.input.project(this.shop.trayPos);
        d.near = Math.hypot(tp.x - e.x, tp.y - e.y) < this._nearRadius() * 1.25;
        this.shop.setHalos({ tray: true });
        break;
      }
      default:
        break;
    }
  }

  _drop(d, e) {
    const ic = this.iceCream;
    switch (d.cat) {
      case 'containers': {
        // snap otomatis ke area pembuatan di mana pun dilepas
        const from = d.held.position.clone();
        this.heldRoot.remove(d.held);
        this._placeContainer(d.id, from);
        break;
      }
      case 'flavors': {
        if (d.near || this._nearIce(e.x, e.y, 1.15)) {
          const from = this.tool.group.position.clone();
          const ball = this.tool.ball;
          if (ball) ball.getWorldPosition(from);
          this.tool.setBall(null);
          this.audio.play('scoopPlace');
          ic.addScoop(d.id, from, () => this._commit({ kind: 'scoop' }));
          this._toolReturn(d);
        } else {
          this.audio.play('whoosh');
          this._toolReturn(d);
        }
        break;
      }
      case 'toppings': {
        this._flyBack(d.held, this._worldOf(d.root), () => this._showItem(d.root));
        if (d.poured) this._commit({ kind: 'topping' });
        break;
      }
      case 'sauces': {
        const done = ic.endSauce();
        this._flyBack(d.held, this._worldOf(d.root), () => this._showItem(d.root));
        if (done) this._commit({ kind: 'sauce' });
        else this.audio.play('whoosh');
        break;
      }
      case 'decorations': {
        if (d.near || this._nearIce(e.x, e.y, 1.2)) {
          const from = d.held.position.clone();
          this.heldRoot.remove(d.held);
          this.audio.play('deco');
          const obj = ic.addDecoration(d.id, from, () => this._commit({ kind: 'decoration' }));
          if (!obj) {
            this._showItem(d.root);
            this.audio.play('oops');
          }
        } else {
          this._flyBack(d.held, this._worldOf(d.root), () => this._showItem(d.root));
          this.audio.play('whoosh');
        }
        break;
      }
      case 'serve': {
        if (d.near) this._serve();
        else this._glideHome();
        break;
      }
      default:
        break;
    }
  }

  _toolReturn(d) {
    const tool = this.tool.group;
    const to = d && d.id ? this.shop.freezer.surfaceWorld(d.id).add(new THREE.Vector3(0, 1.0, 0)) : tool.position.clone();
    const from = tool.position.clone();
    this._lock();
    this.tweens.add(
      0.32,
      (k) => {
        tool.position.lerpVectors(from, to, k);
        tool.scale.setScalar(1 - k * 0.8);
      },
      {
        ease: easeInOutCubic,
        onDone: () => {
          tool.visible = false;
          tool.scale.setScalar(1);
          this.tool.setBall(null);
          this._unlock();
        },
      },
    );
  }

  _pointerNearSpot(x, y) {
    const p = this.input.project(this.shop.spotPos);
    return Math.hypot(p.x - x, p.y - y) < this._nearRadius() * 1.4;
  }

  // ------------------------------------------------------------ tap (ketuk) = otomatis
  _tap(d) {
    switch (d.cat) {
      case 'containers':
        d.root.visible = false;
        this._placeContainer(d.id, this._worldOf(d.root).add(new THREE.Vector3(0, 0.2, 0)));
        break;
      case 'flavors':
        this._autoScoop(d.id);
        break;
      case 'toppings':
        this._autoTopping(d.id, d.root);
        break;
      case 'sauces':
        this._autoSauce(d.id, d.root);
        break;
      case 'decorations':
        this._autoDecoration(d.id, d.root);
        break;
      case 'serve':
        this._serve();
        break;
      default:
        break;
    }
  }

  _placeContainer(type, fromWorld) {
    const ic = this.iceCream;
    ic.setContainer(type);
    this._setServeProxy(false);
    const g = ic.group;
    const to = this.shop.spotPos;
    const from = fromWorld.clone();
    g.position.copy(from);
    g.scale.setScalar(0.9);
    this._lock();
    this.audio.play('scoopPlace');
    this.tweens.add(
      0.5,
      (k) => {
        g.position.lerpVectors(from, to, k);
        g.position.y += Math.sin(k * Math.PI) * 0.9;
        g.scale.setScalar(0.9 + 0.1 * k);
      },
      {
        ease: easeOutCubic,
        onDone: () => {
          g.position.copy(to);
          g.scale.setScalar(1);
          this.particles.puff(to.clone().add(new THREE.Vector3(0, 0.2, 0)), ['#FFFFFF', '#FFB7CE'], 8);
          this._unlock();
          this._commit({ kind: 'container' });
        },
      },
    );
  }

  _autoScoop(flavor) {
    const ic = this.iceCream;
    if (!ic.container) return;
    const tool = this.tool.group;
    const top = this.shop.freezer.surfaceWorld(flavor).clone();
    const tubStart = top.clone().add(new THREE.Vector3(0, 1.1, 0.2));
    const dip = top.clone().add(new THREE.Vector3(0, 0.25, 0.1));
    const target = ic.nextScoopWorld(new THREE.Vector3()).add(new THREE.Vector3(0, 1.2, 0));
    this._lock();
    tool.visible = true;
    this.tool.setBall(null);
    tool.position.copy(tubStart);
    this.tool.inner.rotation.z = -0.25;
    // 1) celup
    this.tweens.add(
      0.22,
      (k) => tool.position.lerpVectors(tubStart, dip, k),
      {
        ease: easeOutCubic,
        onDone: () => {
          this.audio.play('scoopPick');
          this.shop.freezer.dip(flavor);
          this.tool.setBall(flavor);
          this._popBall();
          // 2) angkat dan pindah ke es krim
          this.tweens.add(
            0.55,
            (k) => {
              tool.position.lerpVectors(dip, target, k);
              tool.position.y += Math.sin(k * Math.PI) * 0.8;
            },
            {
              ease: easeInOutCubic,
              delay: 0.15,
              onDone: () => {
                const from = new THREE.Vector3();
                if (this.tool.ball) this.tool.ball.getWorldPosition(from);
                this.tool.setBall(null);
                this.audio.play('scoopPlace');
                ic.addScoop(flavor, from, () => this._commit({ kind: 'scoop' }));
                // 3) sendok kembali
                this.tweens.add(
                  0.3,
                  (k) => {
                    tool.position.lerpVectors(target, tubStart, k);
                    tool.scale.setScalar(1 - k * 0.8);
                  },
                  {
                    ease: easeInOutCubic,
                    onDone: () => {
                      tool.visible = false;
                      tool.scale.setScalar(1);
                      this._unlock();
                    },
                  },
                );
              },
            },
          );
        },
      },
    );
  }

  _autoTopping(type, root) {
    const ic = this.iceCream;
    if (!ic.container) return;
    this._lock();
    const jar = this._makeHeld('toppings', type);
    const start = this._worldOf(root);
    root.visible = false;
    jar.position.copy(start);
    const above = ic.topWorld(new THREE.Vector3(), 1.5);
    this.tweens.add(
      0.45,
      (k) => {
        jar.position.lerpVectors(start, above, k);
        jar.position.y += Math.sin(k * Math.PI) * 0.7;
      },
      {
        ease: easeInOutCubic,
        onDone: () => {
          let bursts = 0;
          const pour = () => {
            if (bursts >= 6) {
              this.tweens.add(0.25, () => {}, {
                onDone: () => {
                  this._flyBack(jar, start, () => {
                    this._showItem(root);
                    this._unlock();
                    this._commit({ kind: 'topping' });
                  });
                },
              });
              return;
            }
            bursts += 1;
            ic.dropTopping(type, 3, jar.position.clone().add(new THREE.Vector3(0, -0.3, 0)));
            this.audio.play('sprinkle');
            this.tweens.add(0.12, () => {}, { onDone: pour });
          };
          // miringkan toples
          this.tweens.add(0.25, (k) => (jar.rotation.z = -k * 2.3), { ease: easeOutCubic, onDone: pour });
        },
      },
    );
  }

  _autoSauce(type, root) {
    const ic = this.iceCream;
    if (!ic.container) return;
    this._lock();
    const bottle = this._makeHeld('sauces', type);
    const start = this._worldOf(root);
    root.visible = false;
    bottle.position.copy(start);
    const above = ic.topWorld(new THREE.Vector3(), 0.9);
    const tipOffset = new THREE.Vector3(0, 1.52, 0);
    this.tweens.add(
      0.45,
      (k) => {
        bottle.position.lerpVectors(start, above, k);
        bottle.position.y += Math.sin(k * Math.PI) * 0.7;
        bottle.rotation.z = Math.PI * 0.85 * k;
      },
      {
        ease: easeInOutCubic,
        onDone: () => {
          const q = new THREE.Quaternion().setFromEuler(bottle.rotation);
          ic.autoSauce(
            type,
            () => {
              this._flyBack(bottle, start, () => {
                this._showItem(root);
                this._unlock();
                this._commit({ kind: 'sauce' });
              });
            },
            (i) => {
              const st = ic.stroke;
              if (!st || !st.points.length) return;
              const tipWorld = ic.group.localToWorld(st.points[st.points.length - 1].clone());
              bottle.position.copy(tipWorld).sub(tipOffset.clone().applyQuaternion(q)).add(new THREE.Vector3(0, 0.1, 0));
              if (i % 10 === 0) this.audio.play('sauce');
            },
          );
        },
      },
    );
  }

  _autoDecoration(type, root) {
    const ic = this.iceCream;
    if (!ic.container) return;
    this._lock();
    const from = this._worldOf(root).add(new THREE.Vector3(0, 0.6, 0));
    root.visible = false;
    this.audio.play('deco');
    const obj = ic.addDecoration(type, from, () => {
      this._unlock();
      this._commit({ kind: 'decoration' });
    });
    if (!obj) {
      this._unlock();
      this._showItem(root);
    }
  }

  // ------------------------------------------------------------ soft serve
  _startSoft() {
    const ic = this.iceCream;
    if (!ic.container) return;
    this.softDownAt = performance.now();
    ic.startExtrude();
    this.shop.machine.setPressed(true);
    this.shop.machine.setHighlight(false);
    this.audio.play('lever');
    this.audio.startLoop('soft');
  }

  _endLever(pressMs) {
    // ketukan singkat: kunci tuas (latch) agar anak kecil tidak perlu menahan
    if (pressMs < 240 && !this.autoSoft) {
      this.latched = true;
      if (this.cb.onLatch) this.cb.onLatch(true);
      return;
    }
    this._stopSoft();
  }

  _stopSoft() {
    const ic = this.iceCream;
    this.latched = false;
    if (this.cb.onLatch) this.cb.onLatch(false);
    if (!ic.extruding) return;
    ic.stopExtrude();
    this.shop.machine.setPressed(false);
    this.audio.stopLoop('soft');
    this._syncMachine();
    const size = ic.softSize;
    if (this.cb.onSoftResult) this.cb.onSoftResult(size, this.order ? this.order.softSize : 0);
    this._commit({ kind: 'soft' });
    if (this.stage === STAGES.SOFT_SERVE) this.shop.machine.setHighlight(true);
  }

  // ------------------------------------------------------------ penyajian
  _serve() {
    if (this.stage !== STAGES.SERVE_ORDER || this.busy) return;
    const ic = this.iceCream;
    const g = ic.group;
    const from = g.position.clone();
    const to = this.shop.trayPos.clone().add(new THREE.Vector3(0, 0.02, 0));
    this._lock();
    this.audio.play('serve');
    this.tweens.add(
      0.55,
      (k) => {
        g.position.lerpVectors(from, to, k);
        g.position.y += Math.sin(k * Math.PI) * 1.0;
      },
      {
        ease: easeInOutCubic,
        onDone: () => {
          g.position.copy(to);
          ic._squash(g, 0.08);
          this.audio.play('bell');
          this._unlock();
          if (this.cb.onServed) this.cb.onServed(ic.getMade());
        },
      },
    );
  }

  _glideHome() {
    const g = this.iceCream.group;
    const from = g.position.clone();
    const to = this.shop.spotPos;
    this._lock();
    this.tweens.add(
      0.35,
      (k) => g.position.lerpVectors(from, to, k),
      { ease: easeOutCubic, onDone: () => { g.position.copy(to); this._unlock(); } },
    );
  }

  /** Dipanggil Game setelah validasi gagal: kembalikan es krim ke meja kerja. */
  returnAfterFail(result) {
    this._glideHome();
    this._lock();
    this.tweens.add(0.45, () => {}, {
      onDone: () => {
        this._unlock();
        const idx = result.parts.base && result.parts.base.wrongIndexes ? result.parts.base.wrongIndexes : [];
        result.wrong.forEach((part) => this.iceCream.wobble(part, idx));
      },
    });
    this.audio.play('oops');
  }

  /** Dipanggil Game setelah validasi benar: es krim diambil pelanggan. */
  deliver(customerWorld, onDone) {
    const g = this.iceCream.group;
    const from = g.position.clone();
    const to = customerWorld.clone();
    this._lock();
    this.tweens.add(
      0.6,
      (k) => {
        g.position.lerpVectors(from, to, k);
        g.position.y += Math.sin(k * Math.PI) * 0.8;
        g.scale.setScalar(1 - k * 0.45);
      },
      {
        ease: easeInOutCubic,
        delay: 0.2,
        onDone: () => {
          g.visible = false;
          g.scale.setScalar(1);
          this._unlock();
          if (onDone) onDone();
        },
      },
    );
  }

  /** Hentikan aksi yang sedang berlangsung (mis. saat pause). */
  interrupt() {
    if (this.latched || (this.iceCream.extruding && !this.autoSoft)) this._stopSoft();
    if (this.drag) {
      const d = this.drag;
      this.drag = null;
      this._cancelDrag(d);
    }
  }

  // ------------------------------------------------------------ undo / bantuan
  undo() {
    if (!this.enabled || this.busy || this.drag || !this.order) return false;
    const e = this.iceCream.undo();
    if (!e) return false;
    this.audio.play('undo');
    this.shop.machine.setSize(0);
    this._syncMachine();
    this.refreshStage(true);
    if (this.cb.onMadeChanged) this.cb.onMadeChanged(this.iceCream.getMade(), { kind: 'undo' });
    return true;
  }

  resetOrder() {
    if (!this.enabled || this.busy || !this.order) return;
    const o = this.order;
    this.iceCream.clear();
    this.audio.stopLoop('soft');
    this.shop.machine.setSize(0);
    this._syncMachine();
    this.stage = null;
    this.refreshStage(true);
    if (this.cb.onMadeChanged) this.cb.onMadeChanged(this.iceCream.getMade(), { kind: 'reset', order: o });
  }

  /** Jalankan bahan berikutnya secara otomatis (tombol bantuan). */
  help() {
    if (!this.enabled || this.busy || this.drag || !this.order) return false;
    const made = this.iceCream.getMade();
    const next = nextRequiredItem(this.order, made);
    if (!next) return false;
    switch (next.category) {
      case 'containers': {
        const root = this.items.containers.get(next.id);
        if (!root) return false;
        root.visible = false;
        this._placeContainer(next.id, this._worldOf(root).add(new THREE.Vector3(0, 0.2, 0)));
        return true;
      }
      case 'flavors':
        this._autoScoop(next.id);
        return true;
      case 'toppings':
        this._autoTopping(next.id, this.items.toppings.get(next.id));
        return true;
      case 'sauces':
        this._autoSauce(next.id, this.items.sauces.get(next.id));
        return true;
      case 'decorations':
        this._autoDecoration(next.id, this.items.decorations.get(next.id));
        return true;
      case 'soft': {
        this._autoSoftServe();
        return true;
      }
      case 'serve':
        this._serve();
        return true;
      default:
        return false;
    }
  }

  _autoSoftServe() {
    const ic = this.iceCream;
    if (!ic.container) return;
    this._lock();
    this.autoSoft = { target: this.order.softSize + 0.05 };
    ic.startExtrude();
    this.shop.machine.setPressed(true);
    this.shop.machine.setHighlight(false);
    this.audio.play('lever');
    this.audio.startLoop('soft');
  }

  /** Jalur petunjuk untuk animasi tangan: dari item ke tujuan (koordinat dunia). */
  hintPath() {
    if (!this.order || !this.enabled) return null;
    const made = this.iceCream.getMade();
    const next = nextRequiredItem(this.order, made);
    if (!next) return null;
    const ic = this.iceCream;
    const up = (v, y) => v.add(new THREE.Vector3(0, y, 0));
    switch (next.category) {
      case 'containers': {
        const it = this.items.containers.get(next.id);
        return it ? { kind: 'drag', from: up(this._worldOf(it), 1.0), to: up(this.shop.spotPos.clone(), 1.0) } : null;
      }
      case 'flavors': {
        const t = this.shop.freezer.surfaceWorld(next.id).clone();
        return { kind: 'drag', from: up(t, 0.2), to: ic.container ? up(ic.nextScoopWorld(new THREE.Vector3()), 0.3) : null };
      }
      case 'toppings':
      case 'sauces':
      case 'decorations': {
        const it = this.items[next.category].get(next.id);
        return it ? { kind: 'drag', from: up(this._worldOf(it), 0.9), to: ic.topWorld(new THREE.Vector3(), 0.1) } : null;
      }
      case 'soft': {
        const k = this._worldOf(this.shop.machine.knob);
        return { kind: 'hold', from: k, to: k };
      }
      case 'serve':
        return { kind: 'drag', from: ic.topWorld(new THREE.Vector3(), 0.1), to: up(this.shop.trayPos.clone(), 0.5) };
      default:
        return null;
    }
  }

  // ------------------------------------------------------------ per frame
  update(dt) {
    const ic = this.iceCream;
    ic.update(dt);

    // gerakan tuas otomatis atau manual
    if (ic.extruding) {
      const rate = this.autoSoft ? 1.0 : 0.62;
      const ok = ic.updateExtrude(dt, rate);
      this._syncMachine();
      if (this.autoSoft && ic.soft && ic.soft.s >= this.autoSoft.target) {
        this.autoSoft = null;
        this._unlock();
        this._stopSoft();
      } else if (!ok && !this.autoSoft) {
        // sudah maksimum: berhenti otomatis
        this._stopSoft();
        this.drag = null;
      } else if (!ok && this.autoSoft) {
        this.autoSoft = null;
        this._unlock();
        this._stopSoft();
      }
    }

    const d = this.drag;
    if (d && d.moved) {
      // toples miring dan menaburkan topping saat berada di atas es krim
      if (d.cat === 'toppings' && d.held) {
        const target = d.near ? -2.3 : 0;
        d.held.rotation.z += (target - d.held.rotation.z) * Math.min(1, dt * 10);
        if (d.near && ic.container) {
          this.pourTimer -= dt;
          if (this.pourTimer <= 0) {
            this.pourTimer = 0.09;
            const n = ic.dropTopping(d.id, 2, d.held.position.clone().add(new THREE.Vector3(0, -0.3, 0)));
            if (n > 0) {
              d.poured = true;
              this.audio.play('sprinkle');
            }
          }
        }
      }
      // botol saus: miring dengan ujung di titik gambar
      if (d.cat === 'sauces' && d.held) {
        d.held.rotation.z += (Math.PI * 0.85 - d.held.rotation.z) * Math.min(1, dt * 10);
        if (d.tip) {
          const q = new THREE.Quaternion().setFromEuler(d.held.rotation);
          const off = new THREE.Vector3(0, 1.52, 0).applyQuaternion(q);
          d.held.position.copy(d.tip).sub(off);
        }
        if (d.drawing) {
          this.sauceSoundTimer -= dt;
          if (this.sauceSoundTimer <= 0) {
            this.sauceSoundTimer = 0.16;
            this.audio.play('sauce');
          }
        }
      }
      if (d.cat === 'flavors') {
        this.tool.inner.rotation.z += ((d.near ? 0.5 : -0.25) - this.tool.inner.rotation.z) * Math.min(1, dt * 10);
      }
      if (d.cat === 'decorations' && d.held) {
        d.held.rotation.z += ((d.near ? -0.4 : 0) - d.held.rotation.z) * Math.min(1, dt * 8);
      }
    }
  }
}

export { SOFT, easeLinear };
