// HUD gameplay: hanya informasi penting (level, pelanggan, pesanan bergambar, instruksi singkat,
// undo, bantuan, pause, suara) agar area 3D mendominasi layar.

import { iceCreamSVG } from './OrderIllustration.js';

export class HUD {
  constructor(root) {
    this.root = document.createElement('div');
    this.root.className = 'hud';
    this.root.hidden = true;
    this.root.innerHTML = `
      <div class="hud-top-left">
        <div class="pill level-pill"><span class="lvl-name"></span><span class="lvl-dots" aria-label="Pelanggan yang sudah dilayani"></span></div>
      </div>
      <div class="hud-top-right">
        <button class="round-btn" data-act="sound" aria-label="Suara"><span class="ico">🔊</span></button>
        <button class="round-btn" data-act="pause" aria-label="Jeda"><span class="ico">⏸</span></button>
      </div>
      <div class="order-bubble" hidden>
        <div class="bubble-label">Pesanan</div>
        <div class="order-art"></div>
        <div class="order-names"></div>
      </div>
      <div class="hud-bottom">
        <div class="hud-actions">
          <button class="big-btn undo-btn" data-act="undo" aria-label="Batalkan bahan terakhir"><span class="ico">↶</span><span>Batal</span></button>
          <button class="big-btn help-btn" data-act="help" aria-label="Bantuan"><span class="ico">💡</span><span>Bantu</span></button>
          <button class="big-btn reset-btn" data-act="reset" aria-label="Mulai lagi" hidden><span class="ico">🔄</span><span>Ulang</span></button>
        </div>
        <div class="instruction" role="status"></div>
      </div>
      <div class="toast" role="status" hidden></div>
      <div class="banner" hidden></div>
      <div class="hand" hidden>👆</div>
    `;
    root.appendChild(this.root);
    this.q = (s) => this.root.querySelector(s);
    this.handlers = {};
    this.root.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn || btn.disabled) return;
      const fn = this.handlers[btn.dataset.act];
      if (fn) fn(btn);
    });
    // cegah gestur bawaan browser pada HUD
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    this.toastTimer = null;
    this.bannerTimer = null;
    this.handAnim = null;
    this.bubblePos = { x: 0, y: 0, set: false };
  }

  on(act, fn) {
    this.handlers[act] = fn;
  }

  show() {
    this.root.hidden = false;
  }

  hide() {
    this.root.hidden = true;
    this.hideHand();
    this.hideBubble();
    this.clearToast();
  }

  setLevel(level, served, total) {
    this.q('.lvl-name').textContent = `Level ${level.id}`;
    this.setProgress(served, total);
  }

  setProgress(served, total) {
    const dots = this.q('.lvl-dots');
    dots.innerHTML = Array.from({ length: total }, (_, i) => `<i class="${i < served ? 'on' : ''}"></i>`).join('');
  }

  setOrder(order) {
    const bubble = this.q('.order-bubble');
    this.q('.order-art').innerHTML = iceCreamSVG(order, { size: 132 });
    bubble.hidden = false;
    bubble.classList.remove('pop');
    void bubble.offsetWidth; // restart animasi
    bubble.classList.add('pop');
    this.orderRef = order;
  }

  /** Perbarui ilustrasi dengan tanda bagian yang salah. */
  markOrder(order, marks) {
    this.q('.order-art').innerHTML = iceCreamSVG(order, { size: 132, marks });
  }

  hideBubble() {
    this.q('.order-bubble').hidden = true;
  }

  /** Posisikan gelembung pesanan di dekat kepala pelanggan (koordinat layar). */
  anchorBubble(x, y, viewW, viewH) {
    const b = this.q('.order-bubble');
    if (b.hidden) return;
    const w = b.offsetWidth || 150;
    const h = b.offsetHeight || 210;
    let tx = x + 54;
    let ty = y - h * 0.55;
    // jika tidak muat di kanan, letakkan di kiri
    let side = 'right';
    if (this.preferLeft && x - 54 - w > 8) {
      tx = x - 54 - w;
      side = 'left';
    } else if (tx + w > viewW - 8) {
      tx = x - 54 - w;
      side = 'left';
    }
    tx = Math.max(8, Math.min(viewW - w - 8, tx));
    ty = Math.max(54, Math.min(viewH * 0.55 - h * 0.3, ty));
    if (!this.bubblePos.set) {
      this.bubblePos = { x: tx, y: ty, set: true };
    } else {
      this.bubblePos.x += (tx - this.bubblePos.x) * 0.25;
      this.bubblePos.y += (ty - this.bubblePos.y) * 0.25;
    }
    b.style.transform = `translate(${this.bubblePos.x.toFixed(1)}px, ${this.bubblePos.y.toFixed(1)}px)`;
    b.dataset.side = side;
  }

  setInstruction(text, big = false) {
    const el = this.q('.instruction');
    el.textContent = text || '';
    el.classList.toggle('big', !!big);
    el.hidden = !text;
  }

  toast(text, kind = 'good', ms = 2200) {
    const el = this.q('.toast');
    el.textContent = text;
    el.className = `toast ${kind}`;
    el.hidden = false;
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => (el.hidden = true), 300);
    }, ms);
  }

  clearToast() {
    clearTimeout(this.toastTimer);
    const el = this.q('.toast');
    el.hidden = true;
    el.classList.remove('show');
  }

  banner(title, sub, ms = 2600) {
    const el = this.q('.banner');
    el.innerHTML = `<b>${title}</b><span>${sub || ''}</span>`;
    el.hidden = false;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => {
      el.classList.remove('show');
      this.bannerTimer = setTimeout(() => (el.hidden = true), 400);
    }, ms);
  }

  setUndoEnabled(on) {
    this.q('.undo-btn').disabled = !on;
  }

  pulseUndo(on) {
    this.q('.undo-btn').classList.toggle('pulse', !!on);
  }

  showReset(on) {
    this.q('.reset-btn').hidden = !on;
  }

  setHelpEnabled(on) {
    this.q('.help-btn').disabled = !on;
  }

  setSoundIcon(on) {
    this.q('[data-act="sound"] .ico').textContent = on ? '🔊' : '🔇';
  }

  /** Animasi tangan petunjuk dari titik layar `from` ke `to`. */
  showHand(from, to, kind = 'drag') {
    const hand = this.q('.hand');
    this.hideHand();
    hand.hidden = false;
    hand.dataset.kind = kind;
    const f = { x: from.x - 14, y: from.y - 6 };
    const t = to ? { x: to.x - 14, y: to.y - 6 } : f;
    if (kind === 'drag' && to) {
      this.handAnim = hand.animate(
        [
          { transform: `translate(${f.x}px, ${f.y}px) scale(1)`, opacity: 0 },
          { transform: `translate(${f.x}px, ${f.y}px) scale(0.88)`, opacity: 1, offset: 0.15 },
          { transform: `translate(${t.x}px, ${t.y}px) scale(0.88)`, opacity: 1, offset: 0.75 },
          { transform: `translate(${t.x}px, ${t.y}px) scale(1)`, opacity: 0 },
        ],
        { duration: 1800, iterations: Infinity, easing: 'ease-in-out' },
      );
    } else {
      this.handAnim = hand.animate(
        [
          { transform: `translate(${f.x}px, ${f.y}px) scale(1)`, opacity: 1 },
          { transform: `translate(${f.x}px, ${f.y}px) scale(0.8)`, opacity: 1 },
          { transform: `translate(${f.x}px, ${f.y}px) scale(1)`, opacity: 1 },
        ],
        { duration: 1000, iterations: Infinity, easing: 'ease-in-out' },
      );
    }
  }

  hideHand() {
    const hand = this.q('.hand');
    if (this.handAnim) this.handAnim.cancel();
    this.handAnim = null;
    hand.hidden = true;
  }

  get handVisible() {
    return !this.q('.hand').hidden;
  }

  /** Bintang melayang saat pesanan benar. */
  floatStar(x, y) {
    const s = document.createElement('div');
    s.className = 'float-star';
    s.textContent = '⭐';
    s.style.left = `${x}px`;
    s.style.top = `${y}px`;
    this.root.appendChild(s);
    setTimeout(() => s.remove(), 1500);
  }
}
