// Scene: renderer, kamera semi-isometrik tetap, pencahayaan lembut, dan penyesuaian kualitas perangkat.

import * as THREE from 'three';

export function detectLowEnd() {
  const nav = typeof navigator !== 'undefined' ? navigator : {};
  const cores = nav.hardwareConcurrency || 4;
  const mem = nav.deviceMemory || 4;
  const coarse = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  return cores <= 4 || mem <= 3 || (coarse && cores <= 6);
}

const TIERS = [
  { name: 'tinggi', dpr: 2, shadow: 1024, shadows: true },
  { name: 'sedang', dpr: 1.5, shadow: 512, shadows: true },
  { name: 'rendah', dpr: 1, shadow: 0, shadows: false },
];

export class SceneManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.tier = detectLowEnd() ? 1 : 0;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#FFE9F1');
    this.scene.fog = new THREE.Fog('#FFE9F1', 38, 90);

    this.camera = new THREE.PerspectiveCamera(36, 1, 0.5, 200);
    this.target = new THREE.Vector3(0, 1.9, -0.3);
    this.pitch = THREE.MathUtils.degToRad(41);
    this.sway = 0; // amplitudo goyangan lembut (hanya di menu)
    this.time = 0;
    this.camBase = new THREE.Vector3();

    this.fpsAcc = 0;
    this.fpsFrames = 0;
    this.fpsChecks = 0;

    this._setupLights();
    this.applyTier(this.tier);
    this.resize();
  }

  _setupLights() {
    const hemi = new THREE.HemisphereLight('#FFF6FB', '#F4D9E6', 1.25);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#FFF2DA', 2.1);
    sun.position.set(-5, 13, 9);
    sun.target.position.set(0, 1, -0.5);
    sun.castShadow = true;
    const cam = sun.shadow.camera;
    cam.left = -9;
    cam.right = 9;
    cam.top = 9;
    cam.bottom = -9;
    cam.near = 2;
    cam.far = 40;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 3;
    this.scene.add(sun, sun.target);
    this.sun = sun;

    const fill = new THREE.DirectionalLight('#DDEBFF', 0.55);
    fill.position.set(7, 6, 4);
    this.scene.add(fill);
  }

  applyTier(tier) {
    this.tier = Math.max(0, Math.min(TIERS.length - 1, tier));
    const t = TIERS[this.tier];
    this.maxDpr = t.dpr;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, t.dpr)); // maksimal 2
    this.renderer.shadowMap.enabled = t.shadows;
    this.sun.castShadow = t.shadows;
    if (t.shadows) {
      this.sun.shadow.mapSize.set(t.shadow, t.shadow);
      if (this.sun.shadow.map) {
        this.sun.shadow.map.dispose();
        this.sun.shadow.map = null;
      }
    }
    // material harus dikompilasi ulang ketika shadow dimatikan/dinyalakan
    this.scene.traverse((o) => {
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => (m.needsUpdate = true));
    });
    this.resize();
  }

  get quality() {
    return TIERS[this.tier];
  }

  resize() {
    const w = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const h = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    this.width = w;
    this.height = h;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.maxDpr || 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this._fitCamera();
  }

  /** Kamera tetap: jarak dihitung agar meja dan rak selalu terlihat penuh (tidak terpotong). */
  _fitCamera() {
    const aspect = this.camera.aspect;
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    const needW = 10.4; // lebar dunia minimum yang harus terlihat
    const needH = 11.6; // tinggi (bidang pandang) minimum
    const dW = needW / 2 / Math.tan(hFov / 2);
    const dH = needH / 2 / Math.tan(vFov / 2);
    this.distance = Math.max(dW, dH);
    // pada layar potret, naikkan target sedikit agar rak depan tidak tertutup tombol bawah
    this.targetShiftY = aspect < 0.8 ? 0.15 : 0;
    this.camera.updateProjectionMatrix();
    this._placeCamera(0);
  }

  _placeCamera(yaw) {
    const d = this.distance;
    const t = this.target;
    const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(yaw) * Math.cos(this.pitch));
    this.camera.position.copy(t).addScaledVector(dir, d);
    this.camera.position.y += this.targetShiftY || 0;
    this.camera.lookAt(t.x, t.y + (this.targetShiftY || 0), t.z);
  }

  /** Perbarui kamera + pantau FPS untuk menurunkan kualitas otomatis bila perangkat lambat. */
  update(dt) {
    this.time += dt;
    const yaw = this.sway ? Math.sin(this.time * 0.35) * this.sway : 0;
    this._placeCamera(yaw);

    // adaptasi kualitas: periksa tiap ~2 detik, maksimal 3 kali setelah mulai
    if (this.fpsChecks < 4 && dt > 0 && dt < 0.5) {
      this.fpsAcc += dt;
      this.fpsFrames += 1;
      if (this.fpsAcc >= 2) {
        const fps = this.fpsFrames / this.fpsAcc;
        this.fpsAcc = 0;
        this.fpsFrames = 0;
        this.fpsChecks += 1;
        if (fps < 38 && this.tier < TIERS.length - 1) this.applyTier(this.tier + 1);
      }
    }
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.renderer.dispose();
  }
}
