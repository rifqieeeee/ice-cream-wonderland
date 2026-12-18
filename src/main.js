import './style.css';
import { Game } from './core/Game.js';

const canvas = document.getElementById('game-canvas');
const uiRoot = document.getElementById('ui-root');
const boot = document.getElementById('boot');

function showFatal(message) {
  if (boot) {
    boot.innerHTML = `<div class="boot-cone">🍦</div><div class="boot-text">${message}</div>`;
  }
}

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

if (!webglAvailable()) {
  showFatal('Maaf, perangkat ini belum mendukung WebGL. Coba buka dengan browser lain ya.');
} else {
  try {
    const game = new Game(canvas, uiRoot);
    window.__game = game; // memudahkan pengujian dan debugging
    game.start();
    requestAnimationFrame(() => boot && boot.remove());
  } catch (err) {
    console.error(err);
    showFatal('Ups, ada masalah saat memulai permainan. Muat ulang halaman ya.');
  }
}
