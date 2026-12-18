// Menu utama: judul, tombol Mulai Bermain, Pilih Level, dan pengaturan suara.

export class MainMenu {
  constructor(root, progress, audio) {
    this.progress = progress;
    this.audio = audio;
    this.el = document.createElement('div');
    this.el.className = 'screen menu-screen';
    this.el.hidden = true;
    this.el.innerHTML = `
      <div class="menu-card">
        <h1 class="title" aria-label="Ice Cream Wonderland">
          <span class="t1">Ice Cream</span>
          <span class="t2">Wonderland</span>
        </h1>
        <p class="tagline">Ayo buat es krim yang lezat!</p>
        <div class="menu-buttons">
          <button class="btn btn-primary" data-act="play"><span class="ico">🍦</span> Mulai Bermain</button>
          <button class="btn btn-secondary" data-act="levels"><span class="ico">🗺️</span> Pilih Level</button>
        </div>
        <div class="sound-row">
          <button class="chip" data-act="music" aria-pressed="true"><span class="ico">🎵</span> Musik</button>
          <button class="chip" data-act="sfx" aria-pressed="true"><span class="ico">🔔</span> Efek Suara</button>
        </div>
        <div class="menu-stars" aria-label="Total bintang"></div>
      </div>
    `;
    root.appendChild(this.el);
    this.handlers = {};
    this.el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'music') {
        this.progress.setAudio({ music: !this.audio.musicOn });
        this.audio.setMusic(!this.audio.musicOn);
        this.refresh();
        return;
      }
      if (act === 'sfx') {
        this.progress.setAudio({ sfx: !this.audio.sfxOn });
        this.audio.setSfx(!this.audio.sfxOn);
        this.audio.play('click');
        this.refresh();
        return;
      }
      if (this.handlers[act]) this.handlers[act]();
    });
  }

  on(act, fn) {
    this.handlers[act] = fn;
  }

  refresh() {
    const set = (act, on) => {
      const b = this.el.querySelector(`[data-act="${act}"]`);
      b.setAttribute('aria-pressed', String(on));
      b.classList.toggle('off', !on);
    };
    set('music', this.audio.musicOn);
    set('sfx', this.audio.sfxOn);
    const stars = this.progress.totalStars;
    this.el.querySelector('.menu-stars').innerHTML = `<span>⭐</span> <b>${stars}</b> / ${8 * 3}`;
  }

  show() {
    this.refresh();
    this.el.hidden = false;
  }

  hide() {
    this.el.hidden = true;
  }
}
