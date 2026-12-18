// Pilih level: delapan level pada jalur perjalanan dengan ikon es krim berbeda, kunci, dan bintang.

import { LEVELS } from '../data/levels.js';
import { levelIconSVG } from './OrderIllustration.js';

export class LevelSelection {
  constructor(root, progress) {
    this.progress = progress;
    this.el = document.createElement('div');
    this.el.className = 'screen level-screen';
    this.el.hidden = true;
    this.el.innerHTML = `
      <div class="level-head">
        <button class="round-btn" data-act="back" aria-label="Kembali"><span class="ico">←</span></button>
        <h2>Pilih Level</h2>
        <div class="level-total"></div>
      </div>
      <div class="level-map">
        <svg class="path-svg" aria-hidden="true"></svg>
        <div class="level-nodes"></div>
      </div>
    `;
    root.appendChild(this.el);
    this.handlers = {};
    this.nodesEl = this.el.querySelector('.level-nodes');
    this.pathSvg = this.el.querySelector('.path-svg');
    this.el.addEventListener('click', (e) => {
      const back = e.target.closest('[data-act="back"]');
      if (back && this.handlers.back) return this.handlers.back();
      const node = e.target.closest('.level-node');
      if (node && !node.disabled) {
        const id = Number(node.dataset.level);
        if (this.handlers.select) this.handlers.select(id);
      }
    });
    window.addEventListener('resize', () => {
      if (this.el.hidden) return;
      const cols = window.innerWidth < 700 ? 2 : 4;
      if (cols !== this.cols) this.render();
      this.drawPath();
    });
  }

  on(act, fn) {
    this.handlers[act] = fn;
  }

  render() {
    const unlockedUpTo = this.progress.data.unlockedLevel;
    const cols = window.innerWidth < 700 ? 2 : 4;
    this.cols = cols;
    this.nodesEl.style.setProperty('--cols', cols);
    this.el.querySelector('.level-total').innerHTML = `<span>⭐</span> <b>${this.progress.totalStars}</b>/24`;
    this.nodesEl.innerHTML = LEVELS.map((lv, i) => {
      const info = this.progress.getLevel(lv.id);
      // jalur "ular": baris genap kiri-ke-kanan, baris ganjil kanan-ke-kiri
      const row = Math.floor(i / cols);
      const col = row % 2 === 0 ? i % cols : cols - 1 - (i % cols);
      const locked = lv.id > unlockedUpTo;
      const current = lv.id === unlockedUpTo;
      const stars = [1, 2, 3].map((s) => `<i class="${info.stars >= s ? 'on' : ''}">★</i>`).join('');
      return `<button class="level-node ${locked ? 'locked' : ''} ${current ? 'current' : ''} ${info.stars ? 'done' : ''}" data-level="${lv.id}" ${locked ? 'disabled' : ''} aria-label="Level ${lv.id}: ${lv.name}${locked ? ' (terkunci)' : ''}" style="--i:${i};grid-column:${col + 1};grid-row:${row + 1}">
        <span class="node-bubble"><span class="node-icon">${levelIconSVG(lv.icon, 62)}</span>
          ${locked ? '<span class="lock">🔒</span>' : ''}
          <span class="node-num">${lv.id}</span>
        </span>
        <span class="node-name">${lv.name}</span>
        <span class="node-stars">${stars}</span>
      </button>`;
    }).join('');
  }

  /** Hubungkan node dengan jalur putus-putus (dihitung dari posisi sebenarnya). */
  drawPath() {
    const nodes = [...this.nodesEl.querySelectorAll('.node-bubble')];
    if (nodes.length < 2) return;
    const box = this.el.querySelector('.level-map').getBoundingClientRect();
    const pts = nodes.map((n) => {
      const r = n.getBoundingClientRect();
      return { x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 - box.top };
    });
    this.pathSvg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
    this.pathSvg.setAttribute('width', box.width);
    this.pathSvg.setAttribute('height', box.height);
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const horizontal = Math.abs(a.y - b.y) < 20;
      const cx1 = horizontal ? mx : a.x + (b.x - a.x) * 0.1;
      const cy1 = horizontal ? a.y : my;
      d += ` Q ${cx1} ${cy1} ${mx} ${my} T ${b.x} ${b.y}`;
    }
    this.pathSvg.innerHTML = `<path d="${d}" fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round" opacity=".7"/>
      <path d="${d}" fill="none" stroke="#FFB7CE" stroke-width="5" stroke-linecap="round" stroke-dasharray="2 14"/>`;
  }

  show() {
    this.render();
    this.el.hidden = false;
    requestAnimationFrame(() => this.drawPath());
  }

  hide() {
    this.el.hidden = true;
  }
}
