// The 3D casino room (Three.js). Everything is built from primitives and canvas
// textures, so there are no model files to license or load. Person 2 can later swap
// any station for a GLB by replacing its group (see addStation()).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { loadModel } from '../../world/assetLoader.js';
import { doubleDoor, createDoorController } from '../../world/doors.js'; // the museum's own doors and their swing
import { addTableCrew } from './tableCrew.js';
import { createWalker, EYE } from './walker.js';
import { createTableBar } from './table3d/tablebar.js';
import { buildRouletteTable } from './table3d/roulette3d.js';
import { buildSlotCabinet } from './table3d/slots3d.js';

// Optional real 3D models, loaded with the shared assetLoader from public/assets/models/.
// Drop a .glb with one of these names there and it replaces the code-drawn object
// (scaled to the same footprint). Missing files are skipped, so the room always works.
export const MODEL_FILES = {
  'casino_slot_machine.glb': 'each of the 3 slot cabinets',
  'casino_roulette_table.glb': 'the roulette table',
  'casino_blackjack_table.glb': 'the blackjack table',
  'casino_poker_table.glb': 'the poker table',
};
import { getEra } from './eras.js';
import { THEMES } from './games/slotMath.js';
import { WHEEL_ORDER, colorOf } from './games/rouletteMath.js';

const ROOM = { w: 22, d: 16, h: 6 };

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function floorTexture(era) {
  const { floorA, floorB, floorPattern, neon } = era.room;
  const t = canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = floorA; c.fillRect(0, 0, w, h);
    c.strokeStyle = floorB; c.fillStyle = floorB;
    if (floorPattern === 'carpet') {
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        c.save(); c.translate(x * 64 + 32, y * 64 + 32); c.rotate(Math.PI / 4);
        c.fillRect(-14, -14, 28, 28); c.restore();
        c.beginPath(); c.arc(x * 64, y * 64, 6, 0, 7); c.fillStyle = '#d4a640'; c.fill(); c.fillStyle = floorB;
      }
    } else if (floorPattern === 'grid') {
      c.strokeStyle = neon; c.globalAlpha = 0.5; c.lineWidth = 2;
      for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, h); c.moveTo(0, i * 64); c.lineTo(w, i * 64); c.stroke(); }
    } else if (floorPattern === 'hex') {
      c.strokeStyle = neon; c.globalAlpha = 0.35; c.lineWidth = 1.5;
      const r = 32, hh = Math.sqrt(3) * r;
      for (let y = -1; y < 7; y++) for (let x = -1; x < 7; x++) {
        const cx = x * r * 1.5 + 16, cy = y * hh + (x % 2 ? hh / 2 : 0);
        c.beginPath();
        for (let k = 0; k < 6; k++) c.lineTo(cx + r * Math.cos((k * Math.PI) / 3), cy + r * Math.sin((k * Math.PI) / 3));
        c.closePath(); c.stroke();
      }
    } else {
      // organic: soft cells
      for (let i = 0; i < 70; i++) {
        const x = Math.random() * w, y = Math.random() * h, r = 10 + Math.random() * 40;
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, i % 3 ? 'rgba(157,255,106,.25)' : 'rgba(176,108,255,.25)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 4);
  return t;
}

function labelSprite(text, color = '#fff', scale = 1) {
  const tex = canvasTex(512, 128, (c, w, h) => {
    c.font = 'bold 64px system-ui, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.shadowColor = color; c.shadowBlur = 24;
    c.fillStyle = color; c.fillText(text, w / 2, h / 2);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  s.scale.set(3 * scale, 0.75 * scale, 1);
  return s;
}

export class CasinoRoom {
  constructor(container, opts = {}) {
    const { onSelect, onHover } = opts;
    this.opts = opts; // onSelect, onHover, onPrompt (floor), onTip (at a table)
    this.container = container;
    this.onSelect = onSelect || (() => {});
    this.onHover = onHover || (() => {});
    this.clock = new THREE.Clock();
    this.pickables = [];
    this.animated = [];
    this.coins = [];
    this.eraObjects = [];
    this.disposed = false;

    // Two ways to run: standalone (own renderer + bloom, inside the casino overlay) or as a WING of the
    // museum (opts.host = { scene, camera, renderer, player, origin }): the room is built at `origin`
    // in the museum's own scene, drawn by the museum's renderer, and you walk it with the museum's
    // player controller, like every other room.
    const host = opts.host || null;
    this.host = host;
    this.O = host?.origin ? host.origin.clone() : new THREE.Vector3();
    const w = container.clientWidth || window.innerWidth, h = container.clientHeight || window.innerHeight;
    if (host) {
      this.renderer = host.renderer;
      this.world = host.scene;
      this.scene = new THREE.Group(); this.scene.name = 'casino-wing'; this.scene.position.copy(this.O);
      this.world.add(this.scene);
      this.camera = host.camera;
      this.bloom = { strength: 0, threshold: 1 }; // the museum renders without bloom
    } else {
      this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5)); // 2x + bloom was heavy next to the museum renderer
      this.renderer.setSize(w, h);
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.shadowMap.enabled = true;
      this.renderer.domElement.className = 'casino-canvas';
      container.appendChild(this.renderer.domElement);
      this.scene = new THREE.Scene();
      this.world = this.scene;
      this.camera = new THREE.PerspectiveCamera(55, w / h, 0.1, 100);
    }
    this.camera.position.set(this.O.x, 9, this.O.z + 18);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(this.O.x, 1.2, this.O.z - 1);
    this.controls.enableDamping = true;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 14;
    this.controls.maxPolarAngle = Math.PI * 0.47;
    this.controls.minPolarAngle = Math.PI * 0.18;
    this.controls.enablePan = false;
    this.controls.enabled = false;

    if (!host) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.55, 0.5, 0.82);
      this.composer.addPass(this.bloom);
      this.composer.addPass(new OutputPass());
    }

    this.buildRoom();
    this.buildStations();
    this.scene.updateMatrixWorld(true); // tableCrew and the games read world positions right away (wing offset)
    // Chrono's hologram deals at the card tables, with NPC players seated around (tableCrew.js)
    this.crews = { blackjack: addTableCrew(this, 'blackjack'), poker: addTableCrew(this, 'poker', { looks: ['lou', 'ace', 'rosa'] }) }; // Hold'em regulars (games/holdemBots.js)
    this.loadModels();
    this.bindEvents();
    // You walk in like any museum room: first person, through the casino's double doors.
    this.buildEntrance();
    this.tableBar = createTableBar(this.world); // the game's options as buttons on the table (world coords)
    const O = this.O;
    this.walker = createWalker(this.camera, this.renderer.domElement, {
      bounds: { minX: O.x - ROOM.w / 2 + 0.3, maxX: O.x + ROOM.w / 2 - 0.3, minZ: O.z - ROOM.d / 2 + 0.3, maxZ: O.z + ROOM.d / 2 - 0.3 },
      colliders: () => this.colliders(),
      external: host ? { lock: () => host.player.lock() } : null, // the museum's player does the walking
    });
    this.loop = this.loop.bind(this);
    if (host) { this.inside = false; this.scene.visible = false; return; } // enter() brings you in
    this.inside = true;
    this.enterWalk();
    this.startEntrance();
    this.renderer.setAnimationLoop(this.loop);
  }

  /** Stand in the foyer facing the closed doors; they open and you walk in. */
  startEntrance() {
    this.camera.position.set(this.O.x, this.O.y + EYE, this.O.z + ROOM.d / 2 - 0.3);
    this.camera.rotation.set(0.06, 0, 0, 'YXZ'); // a look up at the doors and the sign
    if (this.door) { this.door.allow = false; this.door.forced = false; this.door.angle = 0; }
    this.entrance = { t: 0 };
    this._wasIn = false;
  }

  /** Wing mode: walk in from the museum (the casino door in the rotunda). */
  enter() {
    if (!this.host || this.inside) return;
    this.inside = true;
    this.scene.visible = true;
    this.applyAtmosphere();
    this.host.player.setColliders(this.liveColliders());
    this.enterWalk();
    this.startEntrance();
  }
  /** Wing mode: you walked back out through the foyer. */
  exit() {
    if (!this.host || !this.inside) return;
    this.inside = false;
    this.entrance = null;
    this.scene.visible = false;
    this.opts.onPrompt?.(null);
    if (this.baseFov) { this.camera.fov = this.baseFov; this.camera.updateProjectionMatrix(); this.baseFov = null; } // the museum's own lens
    this.host.player.setEnabled(true);
    this.opts.onExit?.();
  }

  // ---------- building ----------
  buildRoom() {
    const { w, d, h } = ROOM;
    this.mats = {
      floor: new THREE.MeshStandardMaterial({ roughness: 0.85 }),
      wall: new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.BackSide }),
      trim: new THREE.MeshStandardMaterial({ emissiveIntensity: 1.4, roughness: 0.3, metalness: 0.6 }),
      felt: new THREE.MeshStandardMaterial({ roughness: 1 }),
      wood: new THREE.MeshStandardMaterial({ color: 0x3a2314, roughness: 0.6, metalness: 0.1 }),
      cabinet: new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.5 }),
      chrome: new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.15, metalness: 1 }),
    };
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), this.mats.floor);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const shell = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.mats.wall);
    shell.position.y = h / 2 - 0.001;
    this.scene.add(shell);

    // glowing trim lines along the walls
    const trimGeo = new THREE.BoxGeometry(w, 0.06, 0.06);
    const trimGeoSide = new THREE.BoxGeometry(0.06, 0.06, d);
    for (const y of [0.9, h - 0.3]) {
      const a = new THREE.Mesh(trimGeo, this.mats.trim); a.position.set(0, y, -d / 2 + 0.05);
      const b = new THREE.Mesh(trimGeoSide, this.mats.trim); b.position.set(-w / 2 + 0.05, y, 0);
      const c = new THREE.Mesh(trimGeoSide, this.mats.trim); c.position.set(w / 2 - 0.05, y, 0);
      this.scene.add(a, b, c);
    }

    this.ambient = new THREE.HemisphereLight(0xffffff, 0x222222, 0.5);
    this.scene.add(this.ambient);
    this.keyLight = new THREE.SpotLight(0xffffff, 60, 30, Math.PI / 4, 0.5, 1.2);
    this.keyLight.position.set(0, h - 0.2, 4);
    this.keyLight.target.position.set(0, 0, -2);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.scene.add(this.keyLight, this.keyLight.target);
    this.stationLights = [];

    // big sign on the back wall
    this.sign = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.6), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false }));
    this.sign.position.set(0, h - 1.3, -d / 2 + 0.06);
    this.scene.add(this.sign);
  }

  /** Foyer wall across the room with the casino's double doors (src/world/doors.js, 'casino' theme). */
  buildEntrance() {
    const { w, d } = ROOM, z = d / 2 - 2.5, gap = 1.15, wallH = 4.2, doorH = 2.8;
    this.mats.partition = new THREE.MeshStandardMaterial({ roughness: 0.85 });
    const seg = (x0, x1, y0, y1) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.24), this.mats.partition);
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z); m.receiveShadow = true; this.scene.add(m);
      return m;
    };
    seg(-w / 2, -gap, 0, wallH); seg(gap, w / 2, 0, wallH); seg(-gap, gap, doorH, wallH);
    // brass frame and a lit sign over the doors, both sides
    const brass = new THREE.MeshStandardMaterial({ color: 0xc9a14a, metalness: 1, roughness: 0.3 });
    for (const x of [-gap, gap]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.1, doorH, 0.34), brass); f.position.set(x, doorH / 2, z); this.scene.add(f); }
    const top = new THREE.Mesh(new THREE.BoxGeometry(gap * 2 + 0.1, 0.1, 0.34), brass); top.position.set(0, doorH, z); this.scene.add(top);
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const g = c.getContext('2d'); g.fillStyle = '#ffd98a'; g.font = '700 64px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = '#ffb347'; g.shadowBlur = 18; g.fillText('CASINO', 256, 66);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    for (const side of [1, -1]) {
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.55), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
      sign.position.set(0, doorH + 0.6, z + side * 0.13); if (side < 0) sign.rotation.y = Math.PI; this.scene.add(sign);
    }
    this.doors = createDoorController();
    const { group, door } = doubleDoor(gap * 2, doorH, { theme: 'casino' });
    group.position.set(0, 0, z); group.rotation.y = Math.PI; // swings into the casino (-z)
    this.scene.add(group);
    this.door = this.doors.add(door, group, { allow: false });
    this.door.radius = 2.6;
    // the foyer is lit warm, so the doors read before they open
    const lamp = new THREE.PointLight(0xffd9a0, 9, 6, 1.6); lamp.position.set(0, 3.4, z + 1.2); this.scene.add(lamp);
    this.foyer = { z, gap, wallH };
  }

  /** Things you can't walk through: the foyer wall, and every table / machine footprint. */
  colliders() {
    const { w, d } = ROOM, { z: fz, gap } = this.foyer, O = this.O, z = O.z + fz;
    if (!this._colliders || this._collidersAt !== this._modelsVersion) {
      const list = [
        { minX: O.x - w / 2, maxX: O.x - gap, minZ: z - 0.15, maxZ: z + 0.15 },
        { minX: O.x + gap, maxX: O.x + w / 2, minZ: z - 0.15, maxZ: z + 0.15 },
      ];
      if (this.host) { // the museum player has no room bounds: the four walls
        list.push({ minX: O.x - w / 2 - 1, maxX: O.x - w / 2 + 0.3, minZ: O.z - d / 2 - 1, maxZ: O.z + d / 2 + 1 });
        list.push({ minX: O.x + w / 2 - 0.3, maxX: O.x + w / 2 + 1, minZ: O.z - d / 2 - 1, maxZ: O.z + d / 2 + 1 });
        list.push({ minX: O.x - w / 2 - 1, maxX: O.x + w / 2 + 1, minZ: O.z - d / 2 - 1, maxZ: O.z - d / 2 + 0.3 });
        list.push({ minX: O.x - w / 2 - 1, maxX: O.x + w / 2 + 1, minZ: O.z + d / 2 - 0.3, maxZ: O.z + d / 2 + 1 });
      }
      const box = new THREE.Box3(), tmp = new THREE.Box3();
      for (const st of Object.values(this.stations || {})) {
        box.makeEmpty();
        st.updateMatrixWorld(true);
        st.traverse((o) => { if (o.isMesh && o.visible && !o.userData.decor) { tmp.setFromObject(o); if (tmp.max.y > 0.3 + O.y && tmp.min.y < 1.5 + O.y) box.union(tmp); } });
        if (!box.isEmpty()) list.push({ minX: box.min.x, maxX: box.max.x, minZ: box.min.z, maxZ: box.max.z, station: st.userData.station });
      }
      this._colliders = list;
      this._collidersAt = this._modelsVersion;
    }
    // the doors block you while they are closed
    return this.door && this.door.angle < 0.6 ? [...this._colliders, { minX: O.x - gap, maxX: O.x + gap, minZ: z - 0.1, maxZ: z + 0.1 }] : this._colliders;
  }
  /** One array, refreshed in place every frame, handed to the museum's player controller (wing mode). */
  liveColliders() {
    this._live ??= [];
    const src = this.entrance ? [{ minX: -1e5, maxX: 1e5, minZ: -1e5, maxZ: 1e5 }] : this.colliders(); // frozen while the doors open
    this._live.length = 0; this._live.push(...src);
    return this._live;
  }

  /** Back to walking (on the floor, nobody seated). */
  enterWalk() {
    this.controls.enabled = false;
    this.walker?.setEnabled(true);
    if (this.host && !this.walking) this.host.player.setEnabled(true);
    this.walking = true;
  }
  /** Leave walking for a seat or a game camera: the orbit camera takes over from where you look. */
  leaveWalk(keepLock = false) {
    if (!this.walking) return;
    this.walking = false;
    this.walker.setEnabled(false, keepLock);
    this.host?.player.setEnabled(false, keepLock); // the museum stops walking (no pause screen: the host knows)
    const dir = this.camera.getWorldDirection(new THREE.Vector3());
    this.controls.target.copy(this.camera.position).addScaledVector(dir, 2);
    this.controls.enabled = true;
    this.entrance = null;
  }
  walkKey(code, down) { this.walker?.key(code, down); }

  addStation(id, group, { label, color, opts, position }) {
    group.position.copy(position);
    group.userData = { ...group.userData, station: id, opts };
    group.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.userData.stationRoot = group;
        this.pickables.push(o);
      }
    });
    const lbl = labelSprite(label, color, 0.9);
    lbl.position.set(0, id === 'poker' ? 2.2 : 3.1, 0);
    group.userData.labelY = lbl.position.y;
    group.add(lbl);
    group.userData.label = lbl;
    const light = new THREE.PointLight(0xffffff, 8, 6, 1.5);
    light.position.set(0, 3.2, 0.6);
    group.add(light);
    this.stationLights.push(light);
    this.scene.add(group);
    return group;
  }

  slotCabinet(theme) {
    // detailed cabinet with real drum reels (table3d/slots3d.js)
    return buildSlotCabinet(theme, this.mats);
  }

  paintSlotScreens() {
    for (const cab of this.cabinets) cab.userData.paint?.(this.era);
  }

  rouletteTable() {
    // detailed wheel, ball and betting layout (table3d/roulette3d.js)
    const g = buildRouletteTable(this.mats);
    this.animated.push((dt) => g.userData.spinIdle(dt));
    return g;
  }

  cardTable(kind) {
    const g = new THREE.Group();
    const r = 1.6;
    const shape = kind === 'blackjack'
      ? new THREE.CylinderGeometry(r, r, 0.12, 48, 1, false, 0, Math.PI)
      : new THREE.CapsuleGeometry(0.9, 1.6, 8, 24);
    const top = new THREE.Mesh(shape, this.mats.felt);
    if (kind === 'blackjack') { top.position.y = 0.9; top.rotation.y = Math.PI / 2; }
    else { top.rotation.z = Math.PI / 2; top.scale.set(0.08, 1, 1); top.position.y = 0.9; }
    const rimGeo = kind === 'blackjack'
      ? new THREE.TorusGeometry(r, 0.08, 12, 48, Math.PI)
      : new THREE.TorusGeometry(1.25, 0.08, 12, 64);
    const rim = new THREE.Mesh(rimGeo, this.mats.wood);
    rim.rotation.x = Math.PI / 2;
    if (kind === 'blackjack') rim.rotation.z = Math.PI; // follows the felt's arc (felt half-disc is on -z)
    else rim.scale.set(1.35, 0.75, 1);
    rim.position.y = 0.95;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, 0.85, 16), this.mats.wood);
    leg.position.y = 0.42;
    g.add(top, rim, leg);
    // a few cards & chips
    this.tableCards = this.tableCards || [];
    for (let i = 0; i < (kind === 'blackjack' ? 4 : 5); i++) {
      const card = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.32), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, side: THREE.DoubleSide }));
      card.rotation.x = -Math.PI / 2;
      card.rotation.z = (Math.random() - 0.5) * 0.3;
      card.position.set(-0.5 + i * 0.26, 0.975, kind === 'blackjack' ? 0.5 : 0);
      card.userData.decor = true;
      // which card it shows: [column 0..12 (2..A), row 0..3 (suit)], or the back for the last blackjack card
      card.userData.cell = kind === 'blackjack' && i === 3 ? [0, 4] : [Math.floor(Math.random() * 13), Math.floor(Math.random() * 4)];
      g.add(card);
      this.tableCards.push(card);
    }
    const chipCols = [0xc1121f, 0x1d4ed8, 0x15803d, 0x111111, 0xf59e0b];
    for (let s = 0; s < 4; s++) {
      const n = 3 + Math.floor(Math.random() * 6);
      for (let k = 0; k < n; k++) {
        const chip = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 20), new THREE.MeshStandardMaterial({ color: chipCols[(s + k) % 5] }));
        chip.position.set(-0.6 + s * 0.4, 0.98 + k * 0.032, kind === 'blackjack' ? -0.3 : 0.45);
        chip.userData.decor = true;
        g.add(chip);
      }
    }
    return g;
  }

  buildStations() {
    const { d } = ROOM;
    this.cabinets = [];
    const themes = Object.keys(THEMES);
    const slotsGroup = new THREE.Group();
    themes.forEach((t, i) => {
      const cab = this.slotCabinet(t);
      cab.position.set((i - 1) * 1.7, 0, 0);
      cab.userData.subTheme = t;
      slotsGroup.add(cab);
      this.cabinets.push(cab);
    });
    this.stations = {
      slots: this.addStation('slots', slotsGroup, { label: 'SLOTS', color: '#ffd166', position: new THREE.Vector3(0, 0, -d / 2 + 1.4) }),
      roulette: this.addStation('roulette', this.rouletteTable(), { label: 'ROULETTE', color: '#ff5c7a', position: new THREE.Vector3(-6.2, 0, -1.5) }),
      blackjack: this.addStation('blackjack', this.cardTable('blackjack'), { label: 'BLACKJACK', color: '#7dffb2', position: new THREE.Vector3(6.2, 0, -1.5) }),
      poker: this.addStation('poker', this.cardTable('poker'), { label: 'POKER', color: '#8fe9ff', position: new THREE.Vector3(0, 0, 2.6) }),
    };
    this.stations.roulette.rotation.y = 0.5;
    this.stations.blackjack.rotation.y = -0.5;
  }

  // ---------- optional GLB models ----------
  async loadModels() {
    const tryLoad = (name) => loadModel(`casino_${name}.glb`);
    const swap = (target, model) => {
      // fit the model to the footprint of the code-drawn object it replaces.
      // Measure in the target's local space by briefly resetting its transform.
      // userData.keepOnSwap: things placed AT the station (e.g. the table crew), not part of it.
      const procedural = target.children.filter((c) => !c.isSprite && !c.isLight && !c.userData.keepOnSwap);
      const saved = { p: target.position.clone(), r: target.rotation.clone(), parent: target.parent };
      const parentMatrix = target.parent?.matrixWorld.clone();
      target.position.set(0, 0, 0); target.rotation.set(0, 0, 0);
      if (target.parent) target.parent.matrixWorld.identity();
      target.updateMatrixWorld(true);
      const box = new THREE.Box3();
      procedural.forEach((c) => box.expandByObject(c));
      target.position.copy(saved.p); target.rotation.copy(saved.r);
      if (target.parent) target.parent.matrixWorld.copy(parentMatrix);
      target.updateMatrixWorld(true);
      const size = box.getSize(new THREE.Vector3());
      const mSize = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
      const k = Math.min(size.x / (mSize.x || 1), size.z / (mSize.z || 1), (size.y * 1.4) / (mSize.y || 1));
      model.scale.multiplyScalar(k);
      model.updateMatrixWorld(true);
      const mb = new THREE.Box3().setFromObject(model);
      const mc = mb.getCenter(new THREE.Vector3());
      const bc = box.getCenter(new THREE.Vector3());
      model.position.x += bc.x - mc.x;
      model.position.z += bc.z - mc.z;
      model.position.y += box.min.y - mb.min.y;
      const keep = new Set([target.userData.screen, target.userData.topper]);
      procedural.forEach((c) => { if (!keep.has(c)) c.visible = false; });
      if (target.userData.topper) target.userData.topper.position.y = (mb.max.y - mb.min.y) + 0.35;
      if (target.userData.screen) target.userData.screen.visible = false;
      model.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = o.receiveShadow = true;
          o.userData.stationRoot = this.stations[target.userData.station || 'slots'] || target;
          this.pickables.push(o);
        }
      });
      target.add(model);
    };
    const jobs = [
      ['roulette_table', [this.stations.roulette]],
      ['blackjack_table', [this.stations.blackjack]],
      ['poker_table', [this.stations.poker]],
      ['slot_machine', this.cabinets],
    ];
    for (const [name, targets] of jobs) {
      const scene = await tryLoad(name);
      if (!scene || this.disposed) continue;
      targets.forEach((t, i) => swap(t, i === 0 ? scene : scene.clone(true)));
      this._modelsVersion = (this._modelsVersion || 0) + 1; // table footprints changed: re-measure colliders
      console.info(`[casino] loaded assets/models/casino_${name}.glb`);
    }
  }

  // ---------- era skins ----------
  /** Show the era's image deck on the cards lying on the tables. */
  applyDeck(url) {
    if (!url || !this.tableCards?.length) return;
    this._deckTex = this._deckTex || {};
    const apply = (base) => {
      if (this.disposed || this._deckUrl !== url) return;
      for (const card of this.tableCards) {
        const [col, row] = card.userData.cell;
        const t = base.clone();
        t.repeat.set(1 / 13, 1 / 5);
        t.offset.set(col / 13, 1 - (row + 1) / 5);
        t.needsUpdate = true;
        card.material.map?.dispose();
        card.material.map = t;
        card.material.needsUpdate = true;
      }
    };
    this._deckUrl = url;
    if (this._deckTex[url]) return apply(this._deckTex[url]);
    new THREE.TextureLoader().load(url, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      this._deckTex[url] = tex;
      apply(tex);
    }, undefined, () => {});
  }

  applyAtmosphere() {
    if (!this.atmos || (this.host && !this.inside)) return;
    const w = this.world;
    if (w.background?.isColor) w.background.set(this.atmos.bg); else w.background = new THREE.Color(this.atmos.bg);
    if (w.fog) { w.fog.color.set(this.atmos.fog); w.fog.near = 14; w.fog.far = 34; } else w.fog = new THREE.Fog(this.atmos.fog, 14, 34);
  }

  setEra(eraId, deckUrl) {
    const era = getEra(eraId);
    this.applyDeck(deckUrl);
    this.era = era;
    const r = era.room;
    this.atmos = { bg: r.background, fog: r.fog };
    this.applyAtmosphere();
    this.mats.floor.map?.dispose();
    this.mats.floor.map = floorTexture(era);
    this.mats.floor.needsUpdate = true;
    this.mats.wall.color.set(r.wall);
    this.mats.partition?.color.set(r.wall).offsetHSL(0, 0, 0.04);
    this.mats.trim.color.set(r.trim);
    this.mats.trim.emissive.set(r.trim);
    this.mats.felt.color.set(r.felt);
    this.mats.cabinet.color.set(r.cabinet);
    this.mats.wood.color.set(eraId >= 3 ? 0x1b2a33 : 0x3a2314);
    this.mats.wood.metalness = eraId >= 3 ? 0.7 : 0.1;
    this.ambient.color.set(r.ambient);
    this.ambient.intensity = r.ambientIntensity;
    this.keyLight.color.set(r.key);
    this.keyLight.intensity = r.keyIntensity;
    this.stationLights.forEach((l, i) => l.color.set(i % 2 ? r.accent : r.key));
    this.bloom.strength = this._bloomStrength = eraId === 1 ? 0.45 : 0.75;
    if (this.activeGame) this.bloom.strength *= 0.6;

    const signTex = canvasTex(1024, 200, (c, w, h) => {
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.shadowColor = r.neon; c.shadowBlur = 30;
      c.fillStyle = r.neon;
      c.font = `bold 96px ${era.ui['--font-display']}`;
      c.fillText(`CASINO ${era.years}`, w / 2, h * 0.42);
      c.font = `40px ${era.ui['--font-body']}`;
      c.fillText(era.name.toUpperCase(), w / 2, h * 0.84);
    });
    this.sign.material.map?.dispose();
    this.sign.material.map = signTex;
    this.sign.material.needsUpdate = true;

    this.paintSlotScreens();
    this.buildEraProps(r.props);
  }

  buildEraProps(kind) {
    for (const o of this.eraObjects) { this.scene.remove(o); o.traverse?.((m) => { m.geometry?.dispose(); }); }
    this.eraObjects = [];
    this.eraAnim = null;
    const add = (o) => { this.scene.add(o); this.eraObjects.push(o); return o; };
    const { w, d, h } = ROOM;
    if (kind === 'chandeliers') {
      for (const x of [-6.5, 6.5]) {
        const g = new THREE.Group();
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.05, 8, 32), this.mats.chrome);
        ring.rotation.x = Math.PI / 2;
        g.add(ring);
        for (let k = 0; k < 10; k++) {
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffe2a0, toneMapped: false }));
          bulb.position.set(Math.cos((k / 10) * Math.PI * 2) * 0.7, -0.05, Math.sin((k / 10) * Math.PI * 2) * 0.7);
          g.add(bulb);
          const drop = new THREE.Mesh(new THREE.OctahedronGeometry(0.06), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0 }));
          drop.position.set(bulb.position.x * 0.8, -0.35, bulb.position.z * 0.8);
          g.add(drop);
        }
        g.position.set(x, h - 0.7, 1);
        add(g);
      }
    } else if (kind === 'neonTubes') {
      const cols = [0xff4fc3, 0x37e2ff, 0x7b5cff];
      for (let i = 0; i < 9; i++) {
        const tube = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 1.6, 4, 8), new THREE.MeshBasicMaterial({ color: cols[i % 3], toneMapped: false }));
        tube.rotation.z = Math.PI / 2 + (i % 2 ? 0.5 : -0.5);
        tube.position.set(-w / 2 + 0.1, 2 + (i % 3) * 0.9, -d / 2 + 2 + i * 1.4);
        tube.rotation.y = Math.PI / 2;
        add(tube);
        const t2 = tube.clone();
        t2.position.x = w / 2 - 0.1;
        add(t2);
      }
      this.eraAnim = (t) => this.eraObjects.forEach((o, i) => (o.material.color.setHSL(((t * 0.05 + i * 0.07) % 1), 1, 0.6)));
    } else if (kind === 'holoRings') {
      const mat = new THREE.MeshBasicMaterial({ color: 0x3df5ff, wireframe: true, transparent: true, opacity: 0.55, toneMapped: false });
      const rings = Object.values(this.stations).map((s) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.02, 6, 48), mat);
        ring.position.copy(s.position).add(new THREE.Vector3(0, 3.8, 0));
        ring.rotation.x = Math.PI / 2;
        return add(ring);
      });

      this.eraAnim = (t) => {
        rings.forEach((r, i) => { r.rotation.z = t * (0.4 + i * 0.1); r.position.y = 3.8 + Math.sin(t * 1.5 + i) * 0.12; });
      };
    } else if (kind === 'spores') {
      const n = 500;
      const pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * w; pos[i * 3 + 1] = Math.random() * h; pos[i * 3 + 2] = (Math.random() - 0.5) * d; }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const pts = add(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x9dff6a, size: 0.06, transparent: true, opacity: 0.9, toneMapped: false })));
      const vines = [];
      for (let i = 0; i < 6; i++) {
        const curve = new THREE.CatmullRomCurve3(Array.from({ length: 6 }, (_, k) => new THREE.Vector3((i < 3 ? -1 : 1) * (5.5 + (i % 3) * 1.8) + Math.sin(k) * 0.6, h - k * 0.5, -d / 2 + 0.3 + Math.cos(k) * 0.2)));
        vines.push(add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.04, 6), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xb06cff : 0x9dff6a, toneMapped: false }))));
      }
      this.eraAnim = (t, dt) => {
        const a = geo.attributes.position;
        for (let i = 0; i < n; i++) { let y = a.getY(i) + dt * 0.15; if (y > h) y = 0; a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(t + i) * dt * 0.05); }
        a.needsUpdate = true;
        pts.material.opacity = 0.6 + Math.sin(t * 2) * 0.3;
        vines.forEach((v, i) => v.material.color.setHSL(i % 2 ? 0.75 : 0.28, 1, 0.45 + Math.sin(t * 1.5 + i) * 0.15));
      };
    }
  }

  // ---------- interaction ----------
  bindEvents() {
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    const el = this.renderer.domElement;
    this._down = null;
    this._onMove = (e) => {
      if (!this.inside) return;
      const r = el.getBoundingClientRect();
      if (this.walker?.locked || this.seatLocked()) this.pointer.set(0, 0); // mouse locked: you aim with the crosshair
      else this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      this.pointerPx = { x: e.clientX - r.left, y: e.clientY - r.top };
      if (this._sliding && this._down) {
        this.raycaster.setFromCamera(this.pointer, this.camera);
        const f = this.tableBar.slideFrac(this.raycaster, this._sliding);
        if (f != null) this.opts.onBarAct?.(this._sliding.id, f);
        return;
      }
      this.updateHover();
    };
    this._onDown = (e) => {
      this._down = { x: e.clientX, y: e.clientY };
      this._sliding = null;
      if (!this.inside || !this.activeGame || this.seatLocked()) return;
      // pressing on a slider bar (poker raise): drag along it to set the amount
      this._onMove(e);
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const b = this.tableBar.hit(this.raycaster);
      if (b?.wide && b.control.on !== false) { this._sliding = b; this.opts.onBarAct?.(b.id, b.frac); }
    };
    // seated: mouse locked -> look around; cursor free -> drag to look
    this._onLookMove = (e) => {
      if (!this.inside || !this.seatLook || this._sliding) return;
      if (this.seatLocked()) this.seatTurn(e.movementX, e.movementY, 0.0022);
      else if (this._down && e.buttons & 1) this.seatTurn(e.movementX, e.movementY, 0.004);
    };
    document.addEventListener('mousemove', this._onLookMove);
    // the scroll wheel zooms (lens), walking or seated; standing up / leaving puts the lens back
    this._onWheel = (e) => {
      if (!this.inside || this.controls.enabled) return;
      e.preventDefault();
      const cam = this.camera;
      this.baseFov ??= cam.fov;
      cam.fov = Math.max(20, Math.min(80, cam.fov * Math.exp(e.deltaY * 0.0012)));
      cam.updateProjectionMatrix();
    };
    el.addEventListener('wheel', this._onWheel, { passive: false });
    this._onUp = (e) => {
      if (!this.inside) return;
      if (this._sliding) { this._sliding = null; this._down = null; return; }
      if (!this._down || Math.hypot(e.clientX - this._down.x, e.clientY - this._down.y) > 6) return;
      this._onMove(e);
      if (this.activeGame) {
        // playing at a table: clicks go to the game (chips on the layout, slot buttons...)
        this.raycaster.setFromCamera(this.pointer, this.camera);
        const b = this.tableBar.hit(this.raycaster);
        if (b) { if (b.control.on !== false) this.opts.onBarAct?.(b.id, b.frac); return; }
        const bank = this.bankroll?.hit(this.raycaster);
        if (bank) { if (bank.can && this.bankroll.pick(bank.value)) { this.opts.onBankPick?.(bank.value); } return; }
        // cursor free and nothing under it: the click takes the mouse back for looking around
        if (!this.seatLocked() && !this.activeGame.hoverInfo?.(this.raycaster)) { this.lockSeat(); return; }
        this.activeGame.pick?.(this.raycaster);
        return;
      }
      if (this.walking && !this.hovered && !this.walker.locked && !this.entrance) { this.walker.lock(); return; }
      if (this.hovered) {
        const { station, opts } = this.hovered.root.userData;
        const theme = this.hovered.cabinet?.userData.subTheme;
        if (this.hovered.cabinet) this.pullLever(this.hovered.cabinet);
        this.onSelect(station, { ...opts, ...(theme ? { theme } : {}) });
      }
    };
    this._onResize = () => this.resize();
    this._onLeave = () => { this.pointerPx = null; this.opts.onTip?.(null); };
    el.addEventListener('pointerleave', this._onLeave);
    el.addEventListener('pointermove', this._onMove);
    el.addEventListener('pointerdown', this._onDown);
    el.addEventListener('pointerup', this._onUp);
    window.addEventListener('resize', this._onResize);
  }

  updateHover() {
    if (this.activeGame) {
      // GTA-style tooltip: what the thing under the cursor does, and its key
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const b = this.tableBar.hit(this.raycaster);
      const bank = !b && this.bankroll ? this.bankroll.hit(this.raycaster) : null;
      const tip = bank ? this.bankroll.tip(bank) : b ? `<b>${b.control.label}</b>${b.control.caps?.length ? ` · key ${b.control.caps.map((k) => `<kbd>${k}</kbd>`).join('')}` : ''}${b.control.on === false ? ' · not now' : ''}`
        : this.activeGame.hoverInfo?.(this.raycaster) || null;
      this.renderer.domElement.style.cursor = tip ? 'pointer' : 'grab';
      const el = this.renderer.domElement;
      this.opts.onTip?.(tip, this.seatLocked() ? { x: el.clientWidth / 2, y: el.clientHeight / 2 } : this.pointerPx);
      return;
    }
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hit = this.raycaster.intersectObjects(this.pickables, false)[0];
    const root = hit?.object.userData.stationRoot || null;
    let cabinet = null;
    if (root?.userData.station === 'slots') { let o = hit.object; while (o && !o.userData.subTheme) o = o.parent; cabinet = o; }
    const key = root ? root.userData.station + (cabinet ? cabinet.userData.subTheme : '') : null;
    if (key === this.hoverKey) return;
    this.hoverKey = key;
    this.hovered = root ? { root, cabinet } : null;
    this.renderer.domElement.style.cursor = root ? 'pointer' : 'grab';
    Object.values(this.stations).forEach((s) => (s.userData.label.material.opacity = s === root ? 1 : 0.75));
    this.onHover(root ? root.userData.station : null, cabinet ? cabinet.userData.subTheme : null);
  }

  pullLever(cab) {
    const lever = cab.userData.lever;
    let t = 0;
    const anim = (dt) => {
      t += dt;
      lever.rotation.x = Math.sin(Math.min(1, t / 0.5) * Math.PI) * 0.9;
      return t < 0.5;
    };
    this.oneShots = this.oneShots || [];
    this.oneShots.push(anim);
  }

  /** Rain 3D coins from the ceiling (big wins). */
  celebrate(amount = 100) {
    const n = Math.min(120, 20 + Math.floor(amount / 10));
    const geo = this._coinGeo || (this._coinGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.025, 20));
    const mat = this._coinMat || (this._coinMat = new THREE.MeshStandardMaterial({ color: 0xffcc33, metalness: 1, roughness: 0.25, emissive: 0x332200 }));
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set((Math.random() - 0.5) * 10, ROOM.h + Math.random() * 3, (Math.random() - 0.5) * 8);
      m.userData.v = new THREE.Vector3((Math.random() - 0.5) * 1, -Math.random() * 2, (Math.random() - 0.5) * 1);
      m.userData.spin = new THREE.Vector3(Math.random() * 8, Math.random() * 8, 0);
      m.userData.life = 4 + Math.random();
      this.scene.add(m);
      this.coins.push(m);
    }
  }

  /** Sit at a card table: first-person seat facing Chrono the dealer. */
  seat(station) {
    const crew = this.crews?.[station];
    if (!crew) return this.focus(station);
    this.leaveWalk(true);
    const c = this.controls;
    this.saved ??= { fov: this.camera.fov, min: c.minDistance, max: c.maxDistance, minP: c.minPolarAngle, maxP: c.maxPolarAngle, zoom: c.enableZoom, minA: c.minAzimuthAngle, maxA: c.maxAzimuthAngle };
    c.minDistance = 0.1; c.maxDistance = 5; c.minPolarAngle = 0.2; c.maxPolarAngle = Math.PI * 0.62; c.enableZoom = false;
    c.minAzimuthAngle = -Infinity; c.maxAzimuthAngle = Infinity;
    this.seatedAt = station;
    this.intro = null; // never fight the opening camera move
    this.flyTo = { t: 0, fromT: c.target.clone(), toT: crew.playerSeat.look.clone(), fromP: this.camera.position.clone(), toP: crew.playerSeat.eye.clone(), seat: true };
    crew.dealer.lookAt(crew.playerSeat.eye);
    this.camera.fov = crew.playerSeat.fov || this.saved.fov; this.camera.updateProjectionMatrix();
    this.applyViewShift();
  }

  /**
   * Playing a game at its table (table3d/*): the camera moves to eye and looks at look,
   * you can still drag to look around. Station labels and the props lying on that table
   * are hidden while you play.
   */
  lookFrom(eye, look, opts = {}) {
    this.leaveWalk(true);
    const c = this.controls;
    this.saved ??= { fov: this.camera.fov, min: c.minDistance, max: c.maxDistance, minP: c.minPolarAngle, maxP: c.maxPolarAngle, zoom: c.enableZoom, minA: c.minAzimuthAngle, maxA: c.maxAzimuthAngle };
    c.minDistance = 0.05; c.maxDistance = 6; c.minPolarAngle = 0.15; c.maxPolarAngle = Math.PI * 0.7; c.enableZoom = true;
    c.minAzimuthAngle = -Infinity; c.maxAzimuthAngle = Infinity;
    this.intro = null;
    // seated you look around like in an FPS (mouse locked, crosshair) instead of orbiting the table
    c.enabled = false;
    this.seatLook = null;
    const fromT = this.camera.position.clone().add(this.camera.getWorldDirection(new THREE.Vector3()));
    this.flyTo = { t: 0, fromT, toT: look.clone(), fromP: this.camera.position.clone(), toP: eye.clone(), look: true };
    this.homeView = { eye: eye.clone(), look: look.clone(), opts }; // Q comes back here
    const bar = opts.bar || (opts.onTable ? this.tableSpot(eye, look, opts.barY) : null);
    if (bar) this.tableBar.placeAt(bar, eye); else this.tableBar.place(eye, look);
    this.applyViewShift();
    if (!this.seatLocked()) this.lockSeat();
  }

  /**
   * The table surface you see at screen height ndcY (-1 bottom .. 1 top) from this seat: the first
   * table mesh along that line of sight, so what goes there is never hidden behind a rail. Or null.
   */
  tableSpot(eye, look, ndcY = -0.62, ndcX = 0, { flat = false } = {}) {
    const cam = new THREE.PerspectiveCamera(this.camera.fov, this.camera.aspect || 1.6, 0.05, 20);
    cam.position.copy(eye); cam.lookAt(look); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(ndcX, ndcY), cam); rc.camera = cam;
    const hit = rc.intersectObjects(Object.values(this.stations), true)
      .find((h) => h.object.isMesh && !h.object.isSprite && h.object.visible && h.object.material?.visible !== false && !h.object.material?.transparent);
    if (!hit || eye.y - hit.point.y < 0.2 || eye.y - hit.point.y > 1.4) return null;
    if (flat && hit.face && hit.face.normal.clone().transformDirection(hit.object.matrixWorld).y < 0.95) return null; // a rail, not the felt
    return hit.point.clone().add(new THREE.Vector3(0, 0.03, 0));
  }
  /** Your money as chip stacks on the table (table3d/bankroll.js): to the right of your cards. */
  setBankroll(bank, { ndcX = 0.34, ndcY = -0.34 } = {}) {
    this.bankroll = bank;
    const v = this.homeView;
    if (!bank || !v) return;
    let at = null;
    // the first flat bit of table around that spot of the screen (never the rail or the floor)
    const tries = [[0, 0], [0, 0.1], [-0.1, 0], [0, 0.2], [-0.15, 0.1], [0.1, 0.1], [-0.2, 0.2], [0, -0.1]];
    for (const [dx, dy] of tries) { at = this.tableSpot(v.eye, v.look, ndcY + dy, ndcX + dx, { flat: true }); if (at && Math.abs(at.y - v.eye.y) < 1.3) break; at = null; }
    if (!at) { // nothing to lie on (slot machine): hold it in front of you, lower right
      const f = v.look.clone().sub(v.eye).normalize();
      const right = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize();
      at = v.eye.clone().addScaledVector(f, 0.78).addScaledVector(right, 0.42).add(new THREE.Vector3(0, -0.36, 0));
    }
    bank.placeAt(at.add(new THREE.Vector3(0, -0.028, 0)), v.eye);
  }
  seatLocked() { return document.pointerLockElement === this.renderer.domElement; }
  lockSeat() {
    const el = this.renderer.domElement;
    try {
      const r = el.requestPointerLock?.({ unadjustedMovement: true });
      r?.catch?.(() => { try { el.requestPointerLock?.()?.catch?.(() => {}); } catch { /* refused: drag to look */ } });
    } catch { try { el.requestPointerLock?.(); } catch { /* refused: drag to look */ } }
  }
  /** Seated mouse look: yaw around your seat, pitch clamped (spikes ignored, like the walker). */
  seatTurn(mx, my, k) {
    const L = this.seatLook;
    if (!L || Math.abs(mx) > 400 || Math.abs(my) > 400) return;
    mx = Math.max(-120, Math.min(120, mx)); my = Math.max(-120, Math.min(120, my));
    L.yaw = Math.max(L.base - 1.9, Math.min(L.base + 1.9, L.yaw - mx * k));
    L.pitch = Math.max(-1.25, Math.min(0.7, L.pitch - my * k));
    this.camera.rotation.set(L.pitch, L.yaw, 0, 'YXZ');
    if (this.seatLocked()) { this.pointer.set(0, 0); this.updateHover(); }
  }

  /** The way in: the casino doors swing open and you walk through them. */
  updateEntrance(dt) {
    const e = this.entrance;
    e.t += dt;
    if (e.t > 1.0 && !e.opened) { e.opened = true; this.door.allow = true; this.door.forced = true; this.opts.onDoor?.(); }
    if (e.t > 1.7 && !e.walked) { e.walked = true; this.walker.walkTo(new THREE.Vector3(this.O.x, this.O.y + EYE, this.O.z + this.foyer.z - 0.75), 2.4); }
    if (e.walked && !this.walker.busy) this.entrance = null;
  }

  /** The station the floor prompt points at: the one you aim at (crosshair or cursor), else the closest one in front of you. */
  promptTarget() {
    if (this.hovered) return { station: this.hovered.root.userData.station, theme: this.hovered.cabinet?.userData.subTheme || null, obj: this.hovered.root, aimed: true };
    const p = this.camera.position, fwd = this.camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
    let best = null, bestD = 3.2;
    for (const c of this.colliders()) {
      if (!c.station) continue;
      const cx = Math.max(c.minX, Math.min(c.maxX, p.x)), cz = Math.max(c.minZ, Math.min(c.maxZ, p.z));
      const d = Math.hypot(cx - p.x, cz - p.z);
      const to = new THREE.Vector3((c.minX + c.maxX) / 2 - p.x, 0, (c.minZ + c.maxZ) / 2 - p.z).normalize();
      if (to.dot(fwd) < 0.25 || d > bestD) continue;
      bestD = d; best = { station: c.station, theme: null, obj: this.stations[c.station] };
    }
    return best;
  }

  /** F on the floor: turn to face the table in the prompt. Q at a table: back to the game's view. */
  recenter() {
    if (this.activeGame) { if (this.homeView) this.lookFrom(this.homeView.eye, this.homeView.look, this.homeView.opts); return; }
    if (!this.walking) return;
    const p = this.promptTarget();
    if (!p) return;
    const box = this.colliders().find((k) => k.station === p.station);
    const look = box ? new THREE.Vector3((box.minX + box.maxX) / 2, 1.0, (box.minZ + box.maxZ) / 2) : p.obj.position.clone().setY(1);
    if (p.obj !== this.stations[p.station]) p.obj.getWorldPosition(look).setY(1.3);
    this.walker.faceTo(look);
  }

  updatePrompt() {
    if (!this.opts.onPrompt || !this.inside) return;
    if (this.activeGame || this.seatedAt || !this.walking || this.entrance) { if (this._prompt) { this._prompt = null; this.opts.onPrompt(null); } return; }
    if (this.walker.locked) { this.pointer.set(0, 0); this.updateHover(); } // aim with the crosshair
    const p = this.promptTarget();
    if (!p) { if (this._prompt) { this._prompt = null; this.opts.onPrompt(null); } return; }
    const w = p.obj.position.clone().setY(p.obj.userData.labelY ? p.obj.userData.labelY - 0.55 : 1.8);
    if (p.obj !== this.stations[p.station]) p.obj.getWorldPosition(w).add(new THREE.Vector3(0, 2.3, 0));
    const v = w.project(this.camera);
    if (v.z > 1) { this.opts.onPrompt(null); this._prompt = null; return; }
    const el = this.renderer.domElement;
    this._prompt = p;
    this.opts.onPrompt({ ...p, x: (v.x * 0.5 + 0.5) * el.clientWidth, y: (-v.y * 0.5 + 0.5) * el.clientHeight });
  }

  /** Enter or leave play mode for a station. */
  setPlaying(station, game) {
    this.activeGame = game || null;
    if (!game) { this.homeView = null; this.seatLook = null; this.opts.onTip?.(null); this.tableBar.hide(); }
    this.seatedAt = game ? station : null;
    Object.entries(this.stations).forEach(([id, s]) => {
      s.userData.label.visible = !game;
      s.traverse((o) => { if (o.userData.decor) o.visible = !(game && id === station); });
    });
    if (game) this.crews?.[station]?.dealer.lookAt(this.camera.position);
    // white cards under table lights must not bloom: raise the glow threshold while playing
    this.bloom.threshold = game ? 0.97 : 0.82;
    this.bloom.strength = game ? this._bloomStrength * 0.6 : this._bloomStrength;
    this.applyViewShift();
  }

  /** While seated the game panel covers the bottom of the screen: shift the picture up so the table stays visible. */
  applyViewShift() {
    const w = this.container.clientWidth || window.innerWidth, h = this.container.clientHeight || window.innerHeight;
    // the key bar at the bottom is small: shift the picture up a little so the table stays clear of it
    if (this.seatedAt) this.camera.setViewOffset(w, h, 0, h * (this.activeGame ? 0.07 : 0.26), w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  /** Leave the seat and go back to the free floor view. */
  /** Get up from a table: you end up standing in front of it, walking again. */
  stand(which) {
    const station = which || this.seatedAt || this.focused;
    this.focused = null;
    if (!station || this.walking) return;
    this.seatedAt = null;
    this.applyViewShift();
    const c = this.controls, s = this.saved;
    if (s) { this.camera.fov = s.fov; this.camera.updateProjectionMatrix(); this.saved = null; }
    c.minDistance = 0.01; c.maxDistance = 60; c.minPolarAngle = 0; c.maxPolarAngle = Math.PI; c.minAzimuthAngle = -Infinity; c.maxAzimuthAngle = Infinity; c.enableZoom = false;
    const st = this.stations[station];
    const box = this.colliders().find((k) => k.station === station);
    const centre = box ? new THREE.Vector3((box.minX + box.maxX) / 2, 0, (box.minZ + box.maxZ) / 2) : st.position.clone();
    const half = box ? Math.hypot(box.maxX - box.minX, box.maxZ - box.minZ) / 2 : 1.5;
    const dir = this.camera.position.clone().sub(centre).setY(0);
    if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
    dir.normalize();
    const spot = centre.clone().addScaledVector(dir, Math.min(half * 0.8 + 0.9, 3.2));
    const O = this.O;
    spot.x = Math.max(O.x - ROOM.w / 2 + 0.8, Math.min(O.x + ROOM.w / 2 - 0.8, spot.x));
    spot.z = Math.max(O.z - ROOM.d / 2 + 0.8, Math.min(O.z + this.foyer.z - 0.7, spot.z));
    spot.y = O.y + EYE;
    const look = centre.clone().setY(1.0);
    this.seatLook = null;
    const fromT = this.camera.position.clone().add(this.camera.getWorldDirection(new THREE.Vector3()));
    this.flyTo = { t: 0, fromT, toT: look, fromP: this.camera.position.clone(), toP: spot, walkAfter: true };
  }

  /** The dealer's dealing gesture (called on every dealt card while seated). */
  dealerDeal() { if (this.seatedAt) this.crews[this.seatedAt]?.dealer.gesture('deal'); }

  focus(station) {
    const s = this.stations[station];
    if (!s) return;
    this.leaveWalk();
    this.focused = station;
    const target = s.position.clone().add(new THREE.Vector3(0, 1.2, 0));
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    this.flyTo = { t: 0, fromT: this.controls.target.clone(), toT: target, fromP: this.camera.position.clone(), toP: target.clone().add(dir.multiplyScalar(6)).setY(4.2) };
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth, h = this.container.clientHeight || window.innerHeight;
    if (!this.host) this.camera.aspect = w / h;
    this.applyViewShift();
    if (this.host) return; // the museum sizes its own renderer
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  }

  /** Wing mode: the museum calls this every frame (it renders the shared scene itself). */
  update() { if (!this.disposed) this.loop(); }

  loop() {
    if (this.disposed) return;
    const raw = this.clock.getDelta();
    if (this.host && !this.inside) return; // nothing to animate while you are in the museum
    const dt = Math.min(0.05, raw);
    // games keep real time on slow machines (up to 4 fps); timeScale is a test hook
    const gameDt = Math.min(0.25, raw) * (this.timeScale || 1);
    const t = this.clock.elapsedTime;
    if (this.intro && this.intro.t < 1) {
      this.intro.t = Math.min(1, this.intro.t + dt / 2.2);
      const e = 1 - Math.pow(1 - this.intro.t, 3);
      this.camera.position.lerpVectors(this.intro.from, this.intro.to, e);
    }
    const walkDt = Math.min(0.1, raw) * (this.timeScale || 1);
    if (this.walking) {
      if (this.entrance) this.updateEntrance(walkDt);
      this.walker.update(walkDt);
    }
    this.doors?.update(walkDt, this.camera.position);
    if (this.host) {
      this.liveColliders(); // the museum player reads this array
      // walking back out through the doors returns you to the museum
      const lz = this.camera.position.z - this.O.z;
      if (this.walking && !this.entrance) {
        if (lz < this.foyer.z - 0.6) this._wasIn = true;
        else if (this._wasIn && lz > this.foyer.z + 0.9) this.exit();
      }
    }
    if ((this._promptT = (this._promptT || 0) + dt) > 0.08) { this._promptT = 0; this.updatePrompt(); }
    if (this.flyTo && this.flyTo.t < 1) {
      this.flyTo.t = Math.min(1, this.flyTo.t + walkDt / 0.9);
      const e = 1 - Math.pow(1 - this.flyTo.t, 3);
      this.controls.target.lerpVectors(this.flyTo.fromT, this.flyTo.toT, e);
      this.camera.position.lerpVectors(this.flyTo.fromP, this.flyTo.toP, e);
      if (this.flyTo.look) {
        this.camera.rotation.order = 'YXZ';
        this.camera.lookAt(this.controls.target);
        if (this.flyTo.t >= 1) {
          const r = this.camera.rotation;
          this.seatLook = { yaw: r.y, pitch: r.x, base: r.y };
          this.camera.rotation.set(r.x, r.y, 0, 'YXZ');
          this.flyTo = null;
        }
      } else if (this.flyTo.t >= 1 && this.flyTo.walkAfter) { this.camera.lookAt(this.flyTo.toT); this.flyTo = null; this.enterWalk(); }
    }
    this.animated.forEach((f) => f(dt, t));
    this.activeGame?.update?.(gameDt, t);
    if (this.activeGame) this.bankroll?.update();
    if (!this.activeGame) this.cabinets?.forEach((c) => c.userData.idle?.(t));
    this.eraAnim?.(t, dt);
    if (this.oneShots) this.oneShots = this.oneShots.filter((f) => f(dt));
    Object.values(this.stations).forEach((s, i) => (s.userData.label.position.y = s.userData.labelY + Math.sin(t * 2 + i) * 0.06));
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.userData.v.y -= 9.8 * dt;
      c.position.addScaledVector(c.userData.v, dt);
      c.rotation.x += c.userData.spin.x * dt;
      c.rotation.y += c.userData.spin.y * dt;
      if (c.position.y < 0.02) { c.position.y = 0.02; c.userData.v.y *= -0.35; c.userData.v.x *= 0.7; c.userData.v.z *= 0.7; c.userData.spin.multiplyScalar(0.6); }
      c.userData.life -= dt;
      if (c.userData.life <= 0) { this.scene.remove(c); this.coins.splice(i, 1); }
    }
    if (!this.walking && !this.seatLook && !this.flyTo?.look) this.controls.update();
    this.composer?.render();
  }

  dispose() {
    this.disposed = true;
    Object.values(this.crews || {}).forEach((c) => c.dispose?.());
    this.walker?.dispose();
    if (this.host) {
      this.world.remove(this.scene); this.world.remove(this.tableBar.group);
      const el = this.renderer.domElement;
      el.removeEventListener('pointermove', this._onMove); el.removeEventListener('pointerleave', this._onLeave);
      el.removeEventListener('pointerdown', this._onDown); document.removeEventListener('mousemove', this._onLookMove); el.removeEventListener('wheel', this._onWheel); el.removeEventListener('pointerup', this._onUp);
      window.removeEventListener('resize', this._onResize);
      this.controls.dispose();
      this.scene.traverse((o) => { o.geometry?.dispose(); const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []; ms.forEach((m) => { m.map?.dispose(); m.dispose(); }); });
      return;
    }
    this.renderer.setAnimationLoop(null);
    const el = this.renderer.domElement;
    el.removeEventListener('pointermove', this._onMove);
    el.removeEventListener('pointerleave', this._onLeave);
    el.removeEventListener('pointerdown', this._onDown); document.removeEventListener('mousemove', this._onLookMove); el.removeEventListener('wheel', this._onWheel);
    el.removeEventListener('pointerup', this._onUp);
    window.removeEventListener('resize', this._onResize);
    this.controls.dispose();
    this.scene.traverse((o) => {
      o.geometry?.dispose();
      const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      ms.forEach((m) => { m.map?.dispose(); m.dispose(); });
    });
    this.composer.dispose?.();
    this.renderer.dispose();
    el.remove();
  }
}
