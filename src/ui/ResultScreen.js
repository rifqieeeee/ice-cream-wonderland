// Layar hasil: jeda (pause), level selesai, dan permainan selesai (perayaan khusus).

export class ResultScreen {
  constructor(root) {
    this.el = document.createElement('div');
    this.el.className = 'screen result-screen';
    this.el.hidden = true;
    root.appendChild(this.el);
    this.handlers = {};
    this.el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (!b || b.disabled) return;
      const fn = this.handlers[b.dataset.act];
      if (fn) fn();
    });
  }

  on(act, fn) {
    this.handlers[act] = fn;
  }

  hide() {
    this.el.hidden = true;
    this.el.innerHTML = '';
  }

  showPause(soundOn) {
    this.el.className = 'screen result-screen pause';
    this.el.innerHTML = `
      <div class="panel">
        <h2>Istirahat dulu ya!</h2>
        <div class="panel-buttons">
          <button class="btn btn-primary" data-act="resume"><span class="ico">▶️</span> Lanjut Main</button>
          <button class="btn btn-secondary" data-act="restart"><span class="ico">🔄</span> Ulangi Level</button>
          <button class="btn btn-secondary" data-act="levels"><span class="ico">🗺️</span> Pilih Level</button>
          <button class="btn btn-secondary" data-act="menu"><span class="ico">🏠</span> Menu Utama</button>
        </div>
      </div>`;
    this.el.hidden = false;
  }

  /**
   * @param {{level:object, stars:number, score:number, newBest:boolean, hasNext:boolean, independent:number, total:number}} r
   */
  showLevelComplete(r) {
    const stars = [1, 2, 3]
      .map((s) => `<span class="big-star ${r.stars >= s ? 'on' : ''}" style="--d:${s * 0.35}s">★</span>`)
      .join('');
    const msg = r.stars === 3 ? 'Kamu jago membuat es krim!' : r.stars === 2 ? 'Hebat! Sedikit lagi bintang penuh!' : 'Wah, es krimnya cantik!';
    this.el.className = 'screen result-screen complete';
    this.el.innerHTML = `
      <div class="panel">
        <div class="panel-kicker">Level ${r.level.id} selesai!</div>
        <h2>${r.level.name}</h2>
        <div class="big-stars" aria-label="${r.stars} bintang">${stars}</div>
        <p class="panel-msg">${msg}</p>
        <div class="score-line"><span>Skor</span> <b>${r.score}</b>${r.newBest ? '<em>Rekor baru!</em>' : ''}</div>
        <div class="panel-buttons row">
          <button class="btn btn-secondary" data-act="replay"><span class="ico">🔄</span> Main Lagi</button>
          <button class="btn btn-secondary" data-act="levels"><span class="ico">🗺️</span> Pilih Level</button>
          ${r.hasNext ? '<button class="btn btn-primary" data-act="next"><span class="ico">➡️</span> Level Berikutnya</button>' : ''}
        </div>
      </div>`;
    this.el.hidden = false;
  }

  showGameComplete(r) {
    const stars = [1, 2, 3]
      .map((s) => `<span class="big-star ${r.stars >= s ? 'on' : ''}" style="--d:${s * 0.35}s">★</span>`)
      .join('');
    this.el.className = 'screen result-screen game-complete';
    this.el.innerHTML = `
      <div class="panel trophy">
        <div class="trophy-icon" aria-hidden="true">🏆</div>
        <div class="panel-kicker">Selamat!</div>
        <h2>Kamu Master Es Krim!</h2>
        <div class="big-stars">${stars}</div>
        <p class="panel-msg">Semua pelanggan senang dengan es krim buatanmu. Kamu jago membuat es krim!</p>
        <div class="score-line"><span>Skor</span> <b>${r.score}</b>${r.newBest ? '<em>Rekor baru!</em>' : ''}</div>
        <div class="panel-buttons row">
          <button class="btn btn-secondary" data-act="replay"><span class="ico">🔄</span> Main Lagi</button>
          <button class="btn btn-primary" data-act="levels"><span class="ico">🗺️</span> Pilih Level</button>
          <button class="btn btn-secondary" data-act="menu"><span class="ico">🏠</span> Menu Utama</button>
        </div>
      </div>`;
    this.el.hidden = false;
  }
}
