// Input: Pointer Events (mouse + touch + pen) dan raycasting objek 3D.

import * as THREE from 'three';

export class Input {
  /** @param {HTMLCanvasElement} canvas @param {import('./Scene.js').SceneManager} sceneMgr */
  constructor(canvas, sceneMgr) {
    this.canvas = canvas;
    this.sceneMgr = sceneMgr;
    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.listeners = { down: [], move: [], up: [] };
    this.enabled = true;
    this.activeId = null;
    this.isDown = false;
    this.x = 0;
    this.y = 0;
    this.startX = 0;
    this.startY = 0;
    this.startTime = 0;
    this._plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this._tmp = new THREE.Vector3();

    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', this._onDown);
    canvas.addEventListener('pointermove', this._onMove);
    canvas.addEventListener('pointerup', this._onUp);
    canvas.addEventListener('pointercancel', this._onUp);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    // cegah scroll/zoom bawaan browser ketika menyentuh area game
    canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  }

  on(type, fn) {
    this.listeners[type].push(fn);
    return () => {
      this.listeners[type] = this.listeners[type].filter((f) => f !== fn);
    };
  }

  _local(e) {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
  }

  _payload(e, type) {
    const p = this._local(e);
    this.x = p.x;
    this.y = p.y;
    this.ndc.set((p.x / p.w) * 2 - 1, -(p.y / p.h) * 2 + 1);
    const points = [];
    if (type === 'move' && e.getCoalescedEvents) {
      for (const ce of e.getCoalescedEvents()) {
        const q = this._local(ce);
        points.push({ x: q.x, y: q.y });
      }
    }
    if (!points.length) points.push({ x: p.x, y: p.y });
    return {
      type,
      x: p.x,
      y: p.y,
      points,
      dx: p.x - this.startX,
      dy: p.y - this.startY,
      dist: Math.hypot(p.x - this.startX, p.y - this.startY),
      duration: performance.now() - this.startTime,
      pointerType: e.pointerType,
      raw: e,
    };
  }

  _emit(type, payload) {
    for (const fn of this.listeners[type]) fn(payload);
  }

  _onDown = (e) => {
    if (!this.enabled || !e.isPrimary || this.isDown) return;
    e.preventDefault();
    this.isDown = true;
    this.activeId = e.pointerId;
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      /* abaikan */
    }
    const p = this._local(e);
    this.startX = p.x;
    this.startY = p.y;
    this.startTime = performance.now();
    this._emit('down', this._payload(e, 'down'));
  };

  _onMove = (e) => {
    if (!e.isPrimary) return;
    if (!this.enabled && !this.isDown) return;
    this._emit('move', this._payload(e, 'move'));
  };

  _onUp = (e) => {
    if (!e.isPrimary || !this.isDown) return;
    this.isDown = false;
    try {
      this.canvas.releasePointerCapture(e.pointerId);
    } catch {
      /* abaikan */
    }
    this._emit('up', this._payload(e, 'up'));
  };

  /** Batalkan interaksi yang sedang berlangsung (mis. saat pause). */
  cancel() {
    if (!this.isDown) return;
    this.isDown = false;
    this._emit('up', { type: 'up', x: this.x, y: this.y, points: [{ x: this.x, y: this.y }], dx: 0, dy: 0, dist: 999, duration: 0, cancelled: true });
  }

  // ---------- raycast ----------
  setRayFromScreen(x, y) {
    const w = this.sceneMgr.width;
    const h = this.sceneMgr.height;
    this.ndc.set((x / w) * 2 - 1, -(y / h) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.sceneMgr.camera);
    return this.raycaster.ray;
  }

  /**
   * Cari root interaktif yang tertembak. Setiap root memuat mesh hit-proxy (userData.hit = true)
   * yang area sentuhnya sengaja dibuat besar agar mudah bagi anak-anak.
   */
  pick(roots, x = this.x, y = this.y) {
    this.setRayFromScreen(x, y);
    const proxies = [];
    const owner = new Map();
    for (const root of roots) {
      if (!root || !root.visible || root.userData.enabled === false) continue;
      root.traverse((o) => {
        if (o.userData && o.userData.hit && isVisible(o, root)) {
          proxies.push(o);
          owner.set(o, root);
        }
      });
    }
    if (!proxies.length) return null;
    const hits = this.raycaster.intersectObjects(proxies, false);
    if (!hits.length) return null;
    return { root: owner.get(hits[0].object), point: hits[0].point, object: hits[0].object, distance: hits[0].distance };
  }

  /** Titik pada bidang horizontal y = height di bawah posisi pointer. */
  planePoint(x, y, height, target = new THREE.Vector3()) {
    const ray = this.setRayFromScreen(x, y);
    this._plane.constant = -height;
    const hit = ray.intersectPlane(this._plane, this._tmp);
    if (!hit) return null;
    return target.copy(hit);
  }

  /** Proyeksikan titik dunia ke koordinat layar (px relatif ke canvas). */
  project(v3) {
    const v = this._tmp.copy(v3).project(this.sceneMgr.camera);
    return { x: ((v.x + 1) / 2) * this.sceneMgr.width, y: ((1 - v.y) / 2) * this.sceneMgr.height, z: v.z };
  }
}

function isVisible(obj, root) {
  let o = obj;
  while (o) {
    if (!o.visible) return false;
    if (o === root) return true;
    o = o.parent;
  }
  return true;
}
