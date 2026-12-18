// Lingkungan kedai es krim: lantai, dinding, meja, papan menu, lampu, nampan pelayanan, area pembuatan,
// serta tempat untuk station (freezer, rak wadah/topping/saus/dekorasi) dan mesin soft serve.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mat, geo, checkerTexture, stripeTexture, menuBoardTexture, trayTexture, addHitProxy, setShadows } from '../core/Materials.js';
import { LAYOUT } from '../data/layout.js';
import { Freezer } from './Freezer.js';
import { Station, createHalo } from './Station.js';
import { SoftServeMachine } from './SoftServeMachine.js';

export class IceCreamShop {
  /** @param {THREE.Scene} scene */
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.name = 'ice-cream-shop';
    scene.add(this.group);
    this.time = 0;
    this.lamps = [];

    this._buildRoom();
    this._buildCounter();
    this._buildDecor();

    const shelfY = LAYOUT.counterY + 0.2;
    // station pada rak depan
    this.freezer = new Freezer(shelfY);
    this.freezer.group.position.set(0, shelfY, LAYOUT.shelfZ);
    this.group.add(this.freezer.group);
    this.stations = {
      containers: new Station('containers', shelfY),
      toppings: new Station('toppings', shelfY),
      sauces: new Station('sauces', shelfY),
      decorations: new Station('decorations', shelfY),
    };
    for (const st of Object.values(this.stations)) {
      st.group.position.set(0, shelfY, LAYOUT.shelfZ);
      this.group.add(st.group);
    }
    this.freezer.baseY = shelfY;

    this._buildSpot();
    this._buildTray();

    // mesin soft serve (muncul hanya saat dibutuhkan)
    this.machine = new SoftServeMachine();
    this.machine.group.position.set(LAYOUT.machine.x, LAYOUT.counterY, LAYOUT.machine.z);
    this.machine.group.visible = false;
    this.machineT = 0;
    this.machineTarget = 0;
    this.group.add(this.machine.group);
  }

  get spotPos() {
    return new THREE.Vector3(LAYOUT.spot.x, LAYOUT.counterY + 0.1, LAYOUT.spot.z);
  }

  get trayPos() {
    return new THREE.Vector3(LAYOUT.tray.x, LAYOUT.counterY + 0.1, LAYOUT.tray.z);
  }

  _buildRoom() {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 50), mat('#FFFFFF', { map: checkerTexture('#FFF4DE', '#FFD8E6', 44), rough: 0.9 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -10);
    floor.receiveShadow = true;
    this.group.add(floor);

    // dinding belakang bergaris pastel + lis bawah mint
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 18),
      mat('#FFFFFF', { map: stripeTexture('#FFE5EF', '#FFF4DE', 60, 'wall'), rough: 1 }),
    );
    wall.position.set(0, 9, -8.5);
    wall.receiveShadow = true;
    this.group.add(wall);
    const wainscot = new THREE.Mesh(new THREE.BoxGeometry(90, 2.4, 0.3), mat('#B8E8D0', { rough: 0.7 }));
    wainscot.position.set(0, 1.2, -8.35);
    wainscot.receiveShadow = true;
    this.group.add(wainscot);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(90, 0.18, 0.4), mat('#FFFFFF', { rough: 0.6 }));
    rail.position.set(0, 2.45, -8.3);
    this.group.add(rail);
  }

  _buildCounter() {
    const { counterY, counterBackZ, counterFrontZ } = LAYOUT;
    const depth = counterFrontZ - counterBackZ;
    const cz = (counterFrontZ + counterBackZ) / 2;
    const body = new THREE.Mesh(new RoundedBoxGeometry(60, counterY, depth, 3, 0.12), mat('#FFC9DC', { rough: 0.6 }));
    body.position.set(0, counterY / 2, cz);
    body.receiveShadow = true;
    body.castShadow = true;
    this.group.add(body);
    const top = new THREE.Mesh(new RoundedBoxGeometry(60, 0.16, depth + 0.3, 3, 0.07), mat('#FFF4DE', { rough: 0.5 }));
    top.position.set(0, counterY - 0.02, cz);
    top.receiveShadow = true;
    this.group.add(top);
    // pita mint di tepi depan meja
    const trim = new THREE.Mesh(new THREE.BoxGeometry(60, 0.18, 0.06), mat('#B8E8D0', { rough: 0.5 }));
    trim.position.set(0, counterY - 0.4, counterFrontZ + 0.17);
    this.group.add(trim);
    // papan rak depan (rak dekorasi)
    const shelfY = counterY + 0.1;
    const board = new THREE.Mesh(new RoundedBoxGeometry(11.4, 0.2, 3.3, 3, 0.07), mat('#F2D3A4', { rough: 0.7 }));
    board.position.set(0, shelfY, LAYOUT.shelfZ);
    board.receiveShadow = true;
    board.castShadow = true;
    this.group.add(board);
    const boardTrim = new THREE.Mesh(new RoundedBoxGeometry(11.5, 0.06, 3.4, 2, 0.03), mat('#FFFFFF', { rough: 0.6 }));
    boardTrim.position.set(0, shelfY + 0.1, LAYOUT.shelfZ);
    this.group.add(boardTrim);
    this.board = board;
  }

  _buildDecor() {
    // papan menu bergambar
    const menu = new THREE.Mesh(
      new THREE.PlaneGeometry(2.9, 3.62),
      new THREE.MeshStandardMaterial({ map: menuBoardTexture(), roughness: 0.8 }),
    );
    menu.position.set(-5.6, 4.7, -8.15);
    this.group.add(menu);
    const menuFrame = new THREE.Mesh(new RoundedBoxGeometry(3.15, 3.87, 0.2, 2, 0.06), mat('#C98F5A', { rough: 0.7 }));
    menuFrame.position.set(-5.6, 4.7, -8.3);
    this.group.add(menuFrame);

    // jendela dengan awan
    const winFrame = new THREE.Mesh(new RoundedBoxGeometry(3.6, 3.0, 0.22, 2, 0.08), mat('#FFFFFF', { rough: 0.5 }));
    winFrame.position.set(5.6, 4.6, -8.3);
    this.group.add(winFrame);
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.6), new THREE.MeshBasicMaterial({ color: '#BCE4FA' }));
    sky.position.set(5.6, 4.6, -8.16);
    this.group.add(sky);
    [[-0.5, 0.3, 0.35], [0.1, 0.4, 0.45], [0.7, 0.28, 0.3]].forEach(([x, y, r]) => {
      const c = new THREE.Mesh(new THREE.CircleGeometry(r, 16), new THREE.MeshBasicMaterial({ color: '#FFFFFF' }));
      c.position.set(5.6 + x, 4.6 + y, -8.14);
      this.group.add(c);
    });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.6, 0.06), mat('#FFFFFF'));
    bar.position.set(5.6, 4.6, -8.1);
    this.group.add(bar);

    // papan nama es krim 3D di atas
    const sign = new THREE.Group();
    const cone = new THREE.Mesh(
      geo('sign-cone', () => {
        const g = new THREE.ConeGeometry(0.55, 1.5, 20);
        g.rotateX(Math.PI);
        return g;
      }),
      mat('#E9B872', { rough: 0.7 }),
    );
    cone.position.y = 0.2;
    sign.add(cone);
    const s1 = new THREE.Mesh(geo('sign-s1', () => new THREE.SphereGeometry(0.7, 20, 16)), mat('#FFB7CE', { rough: 0.5 }));
    s1.position.y = 1.2;
    sign.add(s1);
    const s2 = new THREE.Mesh(geo('sign-s2', () => new THREE.SphereGeometry(0.55, 20, 16)), mat('#B8E8D0', { rough: 0.5 }));
    s2.position.y = 1.95;
    sign.add(s2);
    const cherry = new THREE.Mesh(geo('sign-cherry', () => new THREE.SphereGeometry(0.17, 12, 10)), mat('#E0203F', { rough: 0.3 }));
    cherry.position.y = 2.5;
    sign.add(cherry);
    sign.position.set(0, 5.1, -8.0);
    sign.scale.setScalar(1.15);
    this.sign = sign;
    this.group.add(sign);

    // lampu gantung
    [-3.8, 3.8].forEach((x, i) => {
      const lamp = new THREE.Group();
      const cord = new THREE.Mesh(geo('lamp-cord', () => new THREE.CylinderGeometry(0.02, 0.02, 3.6, 4)), mat('#795548'));
      cord.position.y = 1.8;
      lamp.add(cord);
      const shade = new THREE.Mesh(geo('lamp-shade', () => new THREE.SphereGeometry(0.5, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62)), mat(i ? '#BCE4FA' : '#DCC8FF', { rough: 0.5, side: THREE.DoubleSide }));
      shade.position.y = -0.1;
      lamp.add(shade);
      const bulb = new THREE.Mesh(geo('lamp-bulb', () => new THREE.SphereGeometry(0.2, 10, 8)), new THREE.MeshBasicMaterial({ color: '#FFF3C4' }));
      bulb.position.y = -0.15;
      lamp.add(bulb);
      lamp.position.set(x, 6.2, -6.2);
      this.lamps.push(lamp);
      this.group.add(lamp);
    });

    // bendera segitiga warna-warni
    const flagGeo = geo('flag', () => {
      const s = new THREE.Shape();
      s.moveTo(-0.28, 0);
      s.lineTo(0.28, 0);
      s.lineTo(0, -0.55);
      s.closePath();
      return new THREE.ShapeGeometry(s);
    });
    const colors = ['#FFB7CE', '#B8E8D0', '#DCC8FF', '#BCE4FA', '#FFE08A'];
    for (let i = 0; i < 30; i++) {
      const x = -15 + i;
      const sag = Math.sin(((x + 15) / 30) * Math.PI) * -0.9;
      const f = new THREE.Mesh(flagGeo, new THREE.MeshBasicMaterial({ color: colors[i % colors.length], side: THREE.DoubleSide }));
      f.position.set(x, 7.6 + sag, -7.9);
      this.group.add(f);
    }
  }

  _buildSpot() {
    const { x, z } = LAYOUT.spot;
    const plate = new THREE.Group();
    const disc = new THREE.Mesh(geo('spot-plate', () => new THREE.CylinderGeometry(1.15, 1.2, 0.1, 40)), mat('#FFFFFF', { rough: 0.45 }));
    disc.position.y = 0.05;
    plate.add(disc);
    const ring = new THREE.Mesh(geo('spot-ring', () => new THREE.TorusGeometry(1.0, 0.05, 8, 40)), mat('#FFB7CE', { rough: 0.5 }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.11;
    plate.add(ring);
    const inner = new THREE.Mesh(geo('spot-inner', () => new THREE.CircleGeometry(0.86, 36)), mat('#FFE9F1', { rough: 0.8 }));
    inner.rotation.x = -Math.PI / 2;
    inner.position.y = 0.106;
    plate.add(inner);
    setShadows(plate, false, true);
    plate.position.set(x, LAYOUT.counterY, z);
    this.group.add(plate);
    this.spotPlate = plate;
    this.spotHalo = createHalo(1.4);
    this.spotHalo.position.y = 0.14;
    plate.add(this.spotHalo);
  }

  _buildTray() {
    const { x, z } = LAYOUT.tray;
    const tray = new THREE.Group();
    tray.name = 'service-tray';
    const base = new THREE.Mesh(geo('tray-base', () => new THREE.CylinderGeometry(1.25, 1.3, 0.12, 36)), mat('#FFB7CE', { rough: 0.45 }));
    base.position.y = 0.06;
    tray.add(base);
    const face = new THREE.Mesh(
      geo('tray-face', () => new THREE.CircleGeometry(1.1, 36)),
      new THREE.MeshStandardMaterial({ map: trayTexture(), roughness: 0.7 }),
    );
    face.rotation.x = -Math.PI / 2;
    face.position.y = 0.125;
    tray.add(face);
    tray.position.set(x, LAYOUT.counterY, z);
    addHitProxy(tray, { radius: 1.5, height: 1.2, y: 0.5 });
    setShadows(tray, true, true);
    this.group.add(tray);
    this.tray = tray;
    this.trayHalo = createHalo(1.7);
    this.trayHalo.position.y = 0.14;
    tray.add(this.trayHalo);
    tray.userData.id = 'tray';
    tray.userData.category = 'serve';
    tray.visible = false;
  }

  /** Sorot area pembuatan atau nampan. */
  setHalos({ spot = false, tray = false }) {
    this.spotHalo.visible = spot;
    this.trayHalo.visible = tray;
  }

  setTrayVisible(on) {
    this.tray.visible = on;
  }

  /** Mesin soft serve meluncur masuk/keluar. */
  showMachine(on) {
    this.machineTarget = on ? 1 : 0;
    if (on) this.machine.group.visible = true;
  }

  update(dt) {
    this.time += dt;
    this.freezer.update(dt);
    for (const st of Object.values(this.stations)) st.update(dt);

    if (this.machineT !== this.machineTarget) {
      const step = dt * 2.6;
      this.machineT = this.machineT < this.machineTarget ? Math.min(1, this.machineT + step) : Math.max(0, this.machineT - step);
    }
    const e = this.machineTarget ? 1 - Math.pow(1 - this.machineT, 3) : this.machineT * this.machineT;
    this.machine.group.scale.set(1, Math.max(0.001, e), 1);
    this.machine.group.position.z = LAYOUT.machine.z - (1 - e) * 1.2;
    if (this.machineT <= 0.001 && this.machineTarget === 0) this.machine.group.visible = false;
    this.machine.update(dt);

    const p = 0.5 + 0.5 * Math.sin(this.time * 4.5);
    if (this.spotHalo.visible) this.spotHalo.scale.setScalar(1 + p * 0.08);
    if (this.trayHalo.visible) this.trayHalo.scale.setScalar(1 + p * 0.08);
    this.lamps.forEach((l, i) => (l.rotation.z = Math.sin(this.time * 0.8 + i) * 0.03));
    this.sign.rotation.y = Math.sin(this.time * 0.6) * 0.25;
  }
}
