// Rendu 3D de l'exploration (three.js). La logique du jeu ne change pas : la scène 3D lit l'état de
// WorldScene (carte, joueur, PNJ, bouteilles sauvages…) et le dessine en volume. L'interface (dialogues,
// menus, bulles) reste dessinée par-dessus, sur le canvas 2D transparent.
//
// Repère : 1 tuile = 1 unité. La tuile (x, y) couvre [x, x+1] × [y, y+1] sur le sol (axe Z = lignes).
import * as THREE from 'three';
import { SOLID, COLORS, drawMap, drawTile } from './maps.js';
import { buildings } from './terrain.js';
import { W, H } from './ui.js';
import { WEATHERS } from './weather.js';
import { drawItemIcon } from './menus.js';
import { DB } from './data.js';
import { Battle3D } from './battle3d.js';
import { environment, createFx, AdaptiveQuality, WIND, addWind, groundNormalMap, OCC, OCC_R, addOcclusion } from './fx3d.js';
import { loadModels, instanced, cloneModel, buildCharacter, poseCharacter, buildCreature, blobShadow, facing, hasModel } from './models3d.js';

// ---------- Décors : quel modèle pour quelle tuile ----------
const PROPS = {
  F: { model: 'fence', orient: true }, L: { model: 'mesh_fence', orient: true }, v: { model: 'vine', orient: true },
  l: { model: 'lantern', light: { y: 1.25, color: '#ffcf80', power: 6, dist: 7 } },
  U: { model: 'lantern', light: { y: 1.25, color: '#ffcf80', power: 6, dist: 7 } },
  e: { model: 'campfire', light: { y: 0.5, color: '#ff8a3a', power: 9, dist: 8, flicker: true } },
  k: { model: 'candle', wall: 1.4, light: { y: 1.1, color: '#ffb060', power: 3, dist: 5, flicker: true } },
  B: { model: 'bench' }, s: { model: 'sign' }, P: { model: 'sign' }, '!': { model: 'flag' }, '%': { model: 'stall' },
  C: { model: 'register' }, b: { model: 'barrel' }, o: { model: 'barrel', tint: { wood: '#8a4a1e' } }, A: { model: 'barrel', scale: 0.6, tint: { wood: '#4a5a4a' } },
  'Æ': { model: 'barrel', scale: 1.1, tint: { wood: '#c8743a' } },
  t: { model: 'table' }, '&': { model: 'table' }, T: { model: 'table', tilt: true },
  S: { model: 'market_shelf' }, G: { model: 'freezer' }, O: { model: 'promo_bin' }, Z: { model: 'shelf' }, Q: { model: 'counter' },
  V: { model: 'car' }, x: { model: 'rubble' }, K: { model: 'crate' },
};
// Murs et blocs : hauteur, et texture prise sur la tuile 2D
const WALLS = { W: 1.4, k: 1.4, M: 1.4, Y: 1.2, X: 2.4, H: 0.45, '@': 0.95, $: 0.8, J: 0.8, 'ø': 0.9 };
const GENERIC_H = 0.6;

const hash = (x, y, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

export class World3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.82;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, W / H, 0.1, 200);
    this.camTarget = null;

    this.hemi = new THREE.HemisphereLight('#cfe6ff', '#4a3a2a', 1);
    this.sun = new THREE.DirectionalLight('#fff4e0', 2.4);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 60 });
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    // Lanternes : quelques lumières réutilisées, posées chaque image sur les sources les plus proches
    this.pool = Array.from({ length: 8 }, () => { const l = new THREE.PointLight('#ffcf80', 0, 7, 1.6); this.scene.add(l); return l; });
    this.playerLight = new THREE.PointLight('#ffd9a0', 0, 9, 1.5);
    this.scene.add(this.playerLight);

    this.mapRef = null;
    this.mapGroup = null;
    this.dyn = new THREE.Group(); // personnages, bouteilles, objets
    this.scene.add(this.dyn);
    this.objs = new Map();
    this.battle = new Battle3D(this.renderer);
    // Reflets d'environnement, occlusion ambiante, halo des lumières (qualité adaptative)
    const env = environment(this.renderer);
    this.scene.environment = env; this.scene.environmentIntensity = 0.18;
    this.battle.scene.environment = env; this.battle.scene.environmentIntensity = 0.55;
    this.fx = createFx(this.renderer, this.scene, this.camera);
    this.battle.fx = createFx(this.renderer, this.battle.scene, this.battle.camera, { bloom: 0.4 });
    this.quality = new AdaptiveQuality(this.renderer, (level) => {
      for (const f of [this.fx, this.battle.fx]) {
        if (f.gtao) f.gtao.enabled = false;
        if (level >= 2 && f.bloom) f.bloom.enabled = false;
      }
      if (level >= 2) { this.renderer.setPixelRatio(1); this.resize(); }
      console.info('[3D] qualité réduite :', level);
    });
    this.ready = loadModels().then(() => { this.loaded = true; });
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    if (!r.width) return;
    this.renderer.setSize(r.width, r.height, false);
    this.camera.aspect = r.width / r.height;
    this.camera.updateProjectionMatrix();
    this.fx?.setSize(r.width, r.height); this.battle?.fx?.setSize(r.width, r.height);
  }

  // ---------- Construction d'une carte ----------
  buildMap(map) {
    if (this.mapGroup) { this.scene.remove(this.mapGroup); disposeGroup(this.mapGroup); }
    for (const o of this.objs.values()) this.dyn.remove(o.group);
    this.objs.clear();
    this.mapRef = map;
    const g = new THREE.Group();
    const rows = map.rows, R = rows.length, Cn = rows[0].length;
    const at = (x, y) => rows[y]?.[x];
    this.lights = [];
    this.gates = [];

    // Sol : le rendu 2D de la carte, sans ce qui devient du volume, sert de texture
    const floorRows = rows.map((row, y) => [...row].map((c, x) => (SOLID.has(c) && c !== '~' ? floorUnder(map, x, y) : c)).join(''));
    const S = Math.max(16, Math.min(48, Math.floor(4096 / Math.max(R, Cn))));
    const cv = document.createElement('canvas');
    cv.width = Cn * S; cv.height = R * S;
    const ctx = cv.getContext('2d');
    ctx.scale(S / 16, S / 16);
    try { drawMap(ctx, { ...map, rows: floorRows, arches: null, facade: null }, 0, 0, Cn * 16, R * 16, 0); } catch (e) { console.warn('[3D] sol', e); }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const relief = groundNormalMap().clone();
    relief.repeat.set(Cn / 2.5, R / 2.5); relief.needsUpdate = true;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(Cn, R), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, normalMap: relief, normalScale: new THREE.Vector2(0.55, 0.55) }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(Cn / 2, 0, R / 2); ground.receiveShadow = true;
    const shellCol = map.outdoor ? null : roomColor(map);
    const outsideCol = map.outdoor ? '#2f5a2c' : '#' + shellCol.clone().multiplyScalar(map.dark ? 0.18 : 0.32).getHexString();
    const outside = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: outsideCol, roughness: 1 }));
    outside.rotation.x = -Math.PI / 2; outside.position.set(Cn / 2, -0.02, R / 2); outside.receiveShadow = true;
    g.add(ground, outside);
    this.scene.background = new THREE.Color(outsideCol).multiplyScalar(0.6);
    // Intérieur : une vraie pièce autour de la carte (murs hauts au fond, murs bas sur les côtés)
    if (!map.outdoor) g.add(roomShell(map, R, Cn, shellCol));
    // Brume de profondeur : le lointain s'estompe au lieu de s'arrêter net
    this.scene.fog = map.outdoor ? new THREE.Fog('#a9b8a4', 20, 46) : map.dark ? new THREE.Fog('#0c080a', 11, 28) : new THREE.Fog(new THREE.Color(outsideCol).multiplyScalar(0.8), 18, 44);

    // Murs, arbres, décors
    const byModel = new Map();
    const add = (name, item, tint) => {
      const k = `${name}|${tint ? JSON.stringify(tint) : ''}`;
      if (!byModel.has(k)) byModel.set(k, { name, tint, items: [] });
      byModel.get(k).items.push(item);
    };
    const wallsByChar = new Map();
    wallsByChar.rowCount = R;
    const water = [], tufts = [];
    for (let y = 0; y < R; y++) for (let x = 0; x < Cn; x++) {
      const c = at(x, y);
      const cx = x + 0.5, cz = y + 0.5;
      if (c === '~') { water.push([cx, cz]); continue; }
      if (c === 'h' || c === 'd') continue; // maisons à part
      if (c === '#') {
        if (map.outdoor) {
          const r = hash(x, y, 3);
          const pine = map.pines ? 0.12 : 0.62, round = map.pines ? 0.22 : 0.9;
          add(r < pine ? 'tree_round' : r < round ? 'bush' : 'tree_pine', { x: cx + (hash(x, y, 1) - 0.5) * 0.3, z: cz + (hash(x, y, 2) - 0.5) * 0.3, rot: hash(x, y, 4) * 6.28, scale: 0.95 + hash(x, y, 5) * 0.35 });
        } else pushWall(wallsByChar, 'W', x, y, 1.4);
        continue;
      }
      if (c === '"') { add('sunflower', { x: cx, z: cz, rot: (hash(x, y) - 0.5) * 0.6, scale: 0.9 + hash(x, y, 1) * 0.3 }); continue; }
      if ((c === ',' || c === 'w' || c === 'u') && map.outdoor !== false) {
        const n = c === ',' ? 4 : 2;
        for (let i = 0; i < n; i++) tufts.push([x + 0.15 + hash(x, y, i) * 0.7, y + 0.15 + hash(x, y, i + 9) * 0.7, 0.7 + hash(x, y, i + 4) * 0.6]);
        continue;
      }
      const prop = PROPS[c];
      if (prop) {
        if (prop.wall) pushWall(wallsByChar, c === 'k' ? 'W' : c, x, y, prop.wall);
        let rot = 0;
        if (prop.orient && (at(x, y - 1) === c || at(x, y + 1) === c) && at(x - 1, y) !== c && at(x + 1, y) !== c) rot = Math.PI / 2;
        if (c === 'V') rot = hash(x, y) > 0.5 ? Math.PI / 2 : 0;
        if (c === 'x' || c === 'b' || c === 'o') rot = hash(x, y) * 6.28;
        add(prop.model, { x: cx, z: cz, rot, scale: prop.scale ?? 1 }, prop.tint);
        if (prop.light) this.lights.push({ x: cx, y: prop.light.y, z: cz + (c === 'k' ? -0.2 : 0), ...prop.light });
        continue;
      }
      if (WALLS[c] != null) { pushWall(wallsByChar, c, x, y, WALLS[c]); continue; }
      if (SOLID.has(c)) pushWall(wallsByChar, c, x, y, GENERIC_H);
    }
    for (const { name, tint, items } of byModel.values()) if (hasModel(name)) g.add(instanced(name, items, tint));
    // Hors des limites d'une carte en plein air : la forêt continue au lieu d'un vide
    if (map.outdoor) {
      const ring = { tree_round: [], tree_pine: [] };
      for (let y = -7; y < R + 7; y++) for (let x = -7; x < Cn + 7; x++) {
        if (x >= 0 && y >= 0 && x < Cn && y < R) continue;
        if (hash(x + 500, y + 500, 7) < 0.35) continue;
        ring[hash(x, y, 8) < (map.pines ? 0.2 : 0.65) ? 'tree_round' : 'tree_pine'].push({ x: x + 0.5 + (hash(x, y, 1) - 0.5) * 0.6, z: y + 0.5 + (hash(x, y, 2) - 0.5) * 0.6, rot: hash(x, y, 4) * 6.28, scale: 1 + hash(x, y, 5) * 0.4 });
      }
      for (const [name, items] of Object.entries(ring)) {
        const grp = instanced(name, items);
        grp.traverse((m) => { if (m.isInstancedMesh) m.castShadow = false; });
        g.add(grp);
      }
    }

    // Murs texturés avec l'apparence 2D de la tuile
    for (const [c, list] of wallsByChar) {
      const t = tileTexture(map, c, list[0].x, list[0].y);
      const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 });
      const topMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(COLORS[c] ?? '#555').multiplyScalar(0.8), roughness: 0.9 });
      const geo = new THREE.BoxGeometry(1, 1, 1);
      const im = new THREE.InstancedMesh(geo, [mat, mat, topMat, mat, mat, mat], list.length);
      const m4 = new THREE.Matrix4();
      list.forEach((w, i) => { m4.makeScale(1, w.h, 1).setPosition(w.x + 0.5, w.h / 2, w.y + 0.5); im.setMatrixAt(i, m4); });
      im.castShadow = true; im.receiveShadow = true;
      g.add(im);
    }

    // Eau (et glace quand il gèle)
    if (water.length) {
      this.waterMat = new THREE.MeshStandardMaterial({ color: '#3a86b0', transparent: true, opacity: 0.5, roughness: 0.08, metalness: 0.2 });
      const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), this.waterMat, water.length);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), one = new THREE.Vector3(1, 1, 1);
      water.forEach(([x, z], i) => { m4.compose(new THREE.Vector3(x, 0.03, z), q, one); im.setMatrixAt(i, m4); });
      im.receiveShadow = true;
      g.add(im);
    } else this.waterMat = null;

    // Touffes d'herbe haute (là où l'on rencontre des bouteilles)
    if (tufts.length) {
      const geo = new THREE.ConeGeometry(0.07, 0.42, 4); geo.translate(0, 0.21, 0);
      const mat = new THREE.MeshStandardMaterial({ color: '#4f8a3a', roughness: 0.9, flatShading: true });
      addWind(mat, 0.16);
      const im = new THREE.InstancedMesh(geo, mat, tufts.length);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
      tufts.forEach(([x, z, s], i) => {
        e.set((hash(i, 1) - 0.5) * 0.5, hash(i, 2) * 6, (hash(i, 3) - 0.5) * 0.5); q.setFromEuler(e);
        m4.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(s, s * (0.8 + hash(i, 5) * 0.6), s)); im.setMatrixAt(i, m4);
        im.setColorAt(i, new THREE.Color().setHSL(0.27 + hash(i, 6) * 0.06, 0.45, 0.28 + hash(i, 7) * 0.12));
      });
      im.castShadow = true; im.receiveShadow = true;
      g.add(im);
      this.tufts = im;
    } else this.tufts = null;

    // Maisons
    this.windowMat = new THREE.MeshStandardMaterial({ color: '#3a4a5a', emissive: '#ffcf80', emissiveIntensity: 0, roughness: 0.2 });
    for (const b of buildings(map)) g.add(buildHouse(b, this.windowMat));

    // Grilles de la Distillerie
    for (const gt of map.gates ?? []) {
      if (!gt.grille) continue;
      const grp = new THREE.Group();
      const barM = new THREE.MeshStandardMaterial({ color: '#7a7a84', metalness: 0.8, roughness: 0.35 });
      for (let i = 0; i < 5; i++) { const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.4, 8), barM); bar.position.set(-0.4 + i * 0.2, 0.7, 0); bar.castShadow = true; grp.add(bar); }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(1, 0.08, 0.08), barM); rail.position.y = 1.38; grp.add(rail);
      grp.position.set(gt.x + 0.5, 0, gt.y + 0.5);
      g.add(grp);
      this.gates.push({ gt, grp });
    }

    // Décor qui peut cacher le joueur : il s'efface autour de lui (sauf le sol, l'eau, l'herbe)
    ground.userData.noOcc = outside.userData.noOcc = true;
    if (this.tufts) this.tufts.userData.noOcc = true;
    g.traverse((m) => {
      if (!(m.isMesh || m.isInstancedMesh) || m.userData.noOcc || m.material === this.waterMat) return;
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) addOcclusion(mat);
    });
    this.mapGroup = g;
    this.scene.add(g);
  }

  // ---------- Image ----------
  /** Dessine la scène d'exploration. Renvoie false tant que les modèles ne sont pas chargés. */
  render(ws, t) {
    if (!this.loaded) return false;
    if (ws.map !== this.mapRef) this.buildMap(ws.map);
    const st = ws.game.state;
    const pl = ws.player;
    const px = pl.px + 0.5, pz = pl.py + 0.5;
    const dt = this.lastT ? Math.min(0.1, (t - this.lastT) / 1000) : 0;
    this.lastT = t;

    // Caméra : suit le joueur en douceur, vue plongeante
    const target = new THREE.Vector3(px, 0, pz);
    if (!this.camTarget || this.camTarget.distanceTo(target) > 6) this.camTarget = target.clone();
    this.camTarget.lerp(target, 1 - Math.exp(-dt * 8));
    const indoorZoom = this.mapRef.outdoor ? 1 : 0.86;
    this.camera.position.set(this.camTarget.x, 11.2 * indoorZoom, this.camTarget.z + 9.4 * indoorZoom);
    this.camera.lookAt(this.camTarget.x, 0.4, this.camTarget.z);

    this.updateLights(ws, px, pz, t);
    this.syncActors(ws, st, t, dt);

    // Grilles : descendent dans le sol quand on les ouvre
    for (const { gt, grp } of this.gates) {
      const open = !!st.flags[gt.flag];
      grp.position.y += ((open ? -1.5 : 0) - grp.position.y) * Math.min(1, dt * 3);
      grp.visible = grp.position.y > -1.45;
    }
    // Eau qui miroite, glace quand il gèle
    if (this.waterMat) {
      const wz = ws.weather;
      const iceK = WEATHERS[wz.kind]?.freezes ? wz.fade : WEATHERS[wz.prev]?.freezes ? 1 - wz.fade : 0;
      this.waterMat.color.setRGB(0.23 + iceK * 0.62 + Math.sin(t / 900) * 0.02, 0.52 + iceK * 0.4, 0.69 + iceK * 0.27);
      this.waterMat.opacity = 0.5 + iceK * 0.42;
      this.waterMat.roughness = 0.08 + iceK * 0.2;
    }
    this.resizeIfNeeded();
    WIND.value = t / 1000;
    if (dt) this.quality.frame(dt * 1000);
    // Cercle de transparence autour du joueur, en pixels du tampon d'image
    const buf = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    const pv = new THREE.Vector3(px, 0.6, pz).project(this.camera);
    OCC.value.set((pv.x + 1) / 2 * buf.x, (pv.y + 1) / 2 * buf.y, pv.z * 0.5 + 0.5);
    OCC_R.value = buf.y * 0.12;
    this.fx.render();
    return true;
  }

  /** Image de combat en 3D (voir battle3d.js). Renvoie false tant que les modèles ne sont pas chargés. */
  renderBattle(theme, sides, shake, t) {
    if (!this.loaded) return false;
    this.resizeIfNeeded();
    WIND.value = t / 1000;
    if (this.lastBT) this.quality.frame(Math.min(100, t - this.lastBT));
    OCC_R.value = 0; // pas de transparence en combat
    this.lastBT = t;
    this.battle.render(theme, sides, shake, t);
    return true;
  }

  resizeIfNeeded() {
    const r = this.canvas.getBoundingClientRect();
    const pr = this.renderer.getPixelRatio();
    if (r.width && (Math.abs(this.canvas.width - r.width * pr) > 2 || Math.abs(this.canvas.height - r.height * pr) > 2)) {
      this.renderer.setSize(r.width, r.height, false);
      this.camera.aspect = r.width / r.height;
      this.camera.updateProjectionMatrix();
      this.fx.setSize(r.width, r.height); this.battle.fx.setSize(r.width, r.height);
    }
  }

  updateLights(ws, px, pz, t) {
    const map = this.mapRef;
    let night = 0, tint = [255, 255, 255];
    if (ws.hasDaylight) { const ph = ws.phase; night = ph.night; tint = ph.tint; }
    else if (map.night) night = 1;
    const dark = !!map.dark;
    const tc = new THREE.Color(`rgb(${tint.join(',')})`);
    if (map.outdoor || map.night) {
      this.sun.intensity = 3.1 * (1 - night) + 0.25;
      this.sun.color.copy(tc);
      this.hemi.intensity = 0.62 - night * 0.3;
      this.hemi.color.set(night > 0.5 ? '#6a7ac8' : '#cfe6ff').lerp(tc, 0.3);
      this.sun.position.set(px - 6, 14, pz + 8);
    } else {
      this.sun.intensity = dark ? 0.12 : 1.1;
      this.sun.color.set('#ffe6c8');
      this.hemi.intensity = dark ? 0.14 : 0.85;
      this.hemi.color.set('#ffe9cf');
      this.sun.position.set(px - 3, 12, pz + 5);
    }
    this.sun.target.position.set(px, 0, pz);
    if (map.outdoor) {
      this.scene.background = new THREE.Color('#2f5a2c').multiplyScalar(1 - night * 0.7);
      this.scene.fog?.color.set('#a9b8a4').lerp(new THREE.Color('#141a30'), night * 0.92).multiply(tc);
    }
    // Lanternes et bougies les plus proches
    const lampK = dark || !map.outdoor ? 1 : Math.max(0.15, night);
    const near = this.lights.map((l) => ({ l, d: (l.x - px) ** 2 + (l.z - pz) ** 2 })).sort((a, b) => a.d - b.d).slice(0, this.pool.length);
    this.pool.forEach((pl, i) => {
      const s = near[i];
      if (!s || s.d > 200) { pl.intensity = 0; return; }
      const l = s.l;
      pl.position.set(l.x, l.y, l.z);
      pl.color.set(l.color); pl.distance = l.dist;
      pl.intensity = l.power * lampK * (l.flicker ? 0.85 + Math.sin(t / 70 + l.x) * 0.08 + Math.sin(t / 37 + l.z) * 0.07 : 1);
    });
    if (map.disco) this.pool.forEach((pl, i) => {
      const a = t / 900 + i * 0.8;
      pl.position.set(px + Math.cos(a) * 4, 2.2, pz + Math.sin(a) * 3);
      pl.color.setHSL((t / 4000 + i / this.pool.length) % 1, 0.9, 0.55); pl.intensity = 5; pl.distance = 9;
    });
    // Lampe du joueur dans le noir et la nuit
    this.playerLight.position.set(px, 1.6, pz + 0.4);
    this.playerLight.intensity = dark ? 14 : night * 5;
    this.windowMat.emissiveIntensity = night * 1.6;
  }

  // ---------- Personnages et objets ----------
  obj(key, make) {
    let o = this.objs.get(key);
    if (!o) { o = make(); o.key = key; this.objs.set(key, o); this.dyn.add(o.group); }
    o.seen = true;
    return o;
  }

  syncActors(ws, st, t, dt) {
    for (const o of this.objs.values()) o.seen = false;
    const pl = ws.player;
    // Joueur (à pied ou en voiturette)
    const me = this.obj('player', () => buildCharacter('player'));
    const riding = !!st.riding;
    const cart = riding ? this.obj('player-cart', () => ({ group: cartGroup() })) : null;
    me.group.position.set(pl.px + 0.5, riding ? 0.32 : 0, pl.py + 0.5);
    poseCharacter(me, pl.dir, pl.moving && !riding ? t / 95 : 0, t);
    if (riding) {
      me.legs.forEach((l) => (l.rotation.x = -1.4));
      cart.group.position.set(pl.px + 0.5, 0, pl.py + 0.5);
      cart.group.rotation.y = me.group.rotation.y + Math.PI;
    }
    // PNJ
    for (const n of ws.npcs) {
      const key = `npc:${n.id}:${n.x},${n.y}`;
      if (n.kind === 'legend') {
        const o = this.obj(key, () => creatureObj(n.speciesId, true));
        o.group.position.set(n.x + 0.5, 0, n.y + 0.5);
        o.inner.position.y = Math.abs(Math.sin(t / 500)) * 0.1;
        o.group.scale.setScalar(1.25);
        if (o.halo) { o.halo.material.opacity = 0.6 + Math.sin(t / 200) * 0.25; }
        continue;
      }
      if (n.kind === 'cart') {
        const o = this.obj(key, () => ({ group: cartGroup() }));
        o.group.position.set(n.x + 0.5, 0, n.y + 0.5); o.group.rotation.y = facing(n.dir) + Math.PI;
        continue;
      }
      const o = this.obj(key, () => buildCharacter(n.style ?? n.id));
      o.group.position.set((n.px ?? n.x) + 0.5, 0, (n.py ?? n.y) + 0.5);
      poseCharacter(o, n.dir, 0, t + n.x * 997, n.kind === 'ko');
    }
    // Bouteilles sauvages
    for (const w of ws.wildlife.list) {
      const o = this.obj(w, () => creatureObj(w.speciesId, w.millesime, w.aged));
      const s = w.phase ?? 0;
      const hop = w.moving ? Math.abs(Math.sin(s * 14)) * 0.12 : w.state === 'clink' ? Math.abs(Math.sin(s * 9)) * 0.08 : 0;
      o.group.position.set(w.px + 0.5, 0, w.py + 0.5);
      o.inner.position.y = hop;
      o.inner.rotation.z = w.state === 'sleep' ? Math.PI / 2 * 0.9 : w.moving ? Math.sin(s * 14) * 0.15 : Math.sin(s * 1.7) * 0.04;
      o.group.rotation.y = facing(w.dir) * 0.3;
      o.group.scale.setScalar(w.appear ?? 1);
      if (o.halo) { o.halo.material.opacity = 0.5 + Math.sin(t / 200) * 0.2; o.halo.rotation.z = t / 800; }
    }
    // Compagnon
    const comp = ws.companion;
    if (comp?.visible && comp.creature) {
      const c = comp.creature;
      const o = this.obj(`comp:${c.speciesId}:${!!c.millesime}`, () => creatureObj(c.speciesId, c.millesime));
      const ko = c.hp <= 0;
      o.group.position.set(comp.px + 0.5, 0, comp.py + 0.5);
      o.inner.position.y = comp.moving ? Math.abs(Math.sin(comp.phase * 15)) * 0.1 : 0;
      o.inner.rotation.z = ko ? 0.4 : comp.moving ? Math.sin(comp.phase * 15) * 0.12 : Math.sin(comp.phase * 1.5) * 0.04;
      o.group.rotation.y = facing(comp.dir) * 0.3;
    }
    // Objets au sol : visibles (icône qui flotte) ou cachés (scintillement)
    for (const p of ws.pickups) {
      const o = this.obj(p, () => pickupObj(p));
      o.group.position.set(p.x + 0.5, 0, p.y + 0.5);
      if (o.icon) { o.icon.position.y = 0.55 + Math.sin(t / 400 + p.x) * 0.06; }
      if (o.spark) { const k = (Math.sin(t / 300 + p.x * 3) + 1) / 2; o.spark.material.opacity = k * k; o.spark.scale.setScalar(0.2 + k * 0.25); }
    }
    for (const [k, o] of this.objs) if (!o.seen) { this.dyn.remove(o.group); this.objs.delete(k); }
  }

  /** Position à l'écran (coordonnées logiques 320 × 240) d'un point du monde en tuiles. */
  project(tx, ty, h = 0) {
    const v = new THREE.Vector3(tx, h, ty).project(this.camera);
    return { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H, behind: v.z > 1 };
  }
}

// ---------- Aides ----------
function pushWall(map, c, x, y, h) {
  // Le bas de la carte reste bas : la caméra regarde du sud, un grand mur y cacherait le joueur
  if (y >= map.rowCount - 1) h = Math.min(h, 0.35);
  if (!map.has(c)) map.set(c, []);
  map.get(c).push({ x, y, h });
}

/** Sol à dessiner sous une tuile pleine : le sol le plus courant autour d'elle. */
function floorUnder(map, x, y) {
  const counts = {};
  for (let r = 1; r <= 3; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const c = map.rows[y + dy]?.[x + dx];
      if (c && !SOLID.has(c)) counts[c] = (counts[c] ?? 0) + 1;
    }
    const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    if (best) return [',', 'w', 'u', 'y', 'i', 'r', 'z', '"'].includes(best[0]) ? (map.outdoor ? '.' : best[0]) : best[0];
  }
  return map.outdoor ? '.' : 'c';
}

const tileTexCache = new Map();
/** Tuile de mur dominante sur le bord haut de la carte : elle donne la matière et la couleur de la pièce. */
function roomWallChar(map) {
  const count = {};
  for (const c of map.rows[0]) if (WALLS[c] != null || (SOLID.has(c) && c !== '~')) count[c] = (count[c] ?? 0) + 1;
  return Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'W';
}
function roomColor(map) { return new THREE.Color(COLORS[roomWallChar(map)] ?? '#4a3f3a'); }

/**
 * Coque de pièce autour d'une carte intérieure : soubassement texturé comme les murs de la carte,
 * corniche, puis mur haut plus sombre avec pilastres, qui remplit le fond au lieu d'un vide noir.
 */
function roomShell(map, R, Cn, base) {
  const grp = new THREE.Group();
  const wc = roomWallChar(map);
  const lowH = 2.0, highH = 8;
  const tiled = (rx, ry) => { const t = tileTexture(map, wc, 0, 0).clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.needsUpdate = true; return t; };
  const lowMat = (rx) => new THREE.MeshStandardMaterial({ map: tiled(rx, lowH), color: new THREE.Color(0xffffff).multiplyScalar(map.dark ? 0.55 : 0.82), roughness: 0.9 });
  const box = (w, h, d, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.receiveShadow = true; grp.add(m); return m; };
  const W2 = Cn + 2;
  // Fond (nord) : soubassement, corniche, mur haut
  box(W2, lowH, 0.6, Cn / 2, lowH / 2, -0.3, lowMat(W2));
  const dark = base.clone().multiplyScalar(map.dark ? 0.16 : 0.3);
  box(W2, 0.14, 0.9, Cn / 2, lowH + 0.07, -0.25, new THREE.MeshStandardMaterial({ color: dark, roughness: 0.6 }));
  box(W2, highH, 0.6, Cn / 2, lowH + 0.14 + highH / 2, -0.5, new THREE.MeshStandardMaterial({ map: upperWallTexture(base, map.dark, W2), roughness: 0.95 }));
  // Côtés : murs bas (la caméra les voit de biais, ils ne cachent jamais le joueur)
  for (const x of [-0.3, Cn + 0.3]) box(0.6, lowH, R + 0.6, x, lowH / 2, R / 2 - 0.3, lowMat(R + 0.6));
  grp.traverse((m) => { if (m.isMesh) m.castShadow = false; });
  return grp;
}

/** Mur haut : dégradé sombre vers le haut et pilastres réguliers. */
function upperWallTexture(base, dark, width) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
  const g = cv.getContext('2d');
  const c = (k) => '#' + base.clone().multiplyScalar(k).getHexString();
  const lg = g.createLinearGradient(0, 256, 0, 0);
  lg.addColorStop(0, c(dark ? 0.3 : 0.55)); lg.addColorStop(1, c(dark ? 0.06 : 0.16));
  g.fillStyle = lg; g.fillRect(0, 0, 512, 256);
  const n = Math.max(2, Math.round(width / 5));
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n) * 512;
    g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x - 7, 0, 14, 256);
    g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(x - 7, 0, 2, 256);
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function tileTexture(map, c, x, y) {
  const key = `${c}|${map.dark ? 1 : 0}`;
  if (tileTexCache.has(key)) return tileTexCache.get(key);
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const ctx = cv.getContext('2d');
  ctx.scale(4, 4);
  ctx.fillStyle = COLORS[c] ?? '#555'; ctx.fillRect(0, 0, 16, 16);
  try { drawTile(ctx, map, c, x, y, 0, 0, 0, false); } catch { /* tuile sans dessin */ }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tileTexCache.set(key, tex);
  return tex;
}

const ROOFS = ['#a8483a', '#4a5a78', '#8a4e34', '#5a6a4a'];
let plasterTex = null;
function plaster() {
  if (plasterTex) return plasterTex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = '#ece0c6'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${hash(i, 1) > 0.5 ? '255,255,255' : '120,100,70'},${0.05 + hash(i, 2) * 0.06})`; g.fillRect(hash(i, 3) * 128, hash(i, 4) * 128, 2 + hash(i, 5) * 4, 2); }
  g.fillStyle = '#7a5a3a'; g.fillRect(0, 0, 128, 5); g.fillRect(0, 0, 5, 128); g.fillRect(123, 0, 5, 128);
  g.fillStyle = '#b8a888'; g.fillRect(0, 112, 128, 16);
  plasterTex = new THREE.CanvasTexture(cv);
  plasterTex.colorSpace = THREE.SRGBColorSpace;
  return plasterTex;
}

/** Maison : murs enduits, toit à deux pans, portes, fenêtres (allumées la nuit), cheminée. */
function buildHouse(b, windowMat) {
  const g = new THREE.Group();
  const w = b.x1 - b.x0 + 1, d = b.y1 - b.y0 + 1;
  const wallH = 1.35, roofH = Math.min(1.1, 0.45 + d * 0.18);
  const walls = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, wallH, d - 0.1), new THREE.MeshStandardMaterial({ map: plaster(), roughness: 0.95 }));
  walls.position.set(w / 2, wallH / 2, d / 2);
  const roofMat = new THREE.MeshStandardMaterial({ color: ROOFS[b.seed % ROOFS.length], roughness: 0.8, flatShading: true });
  const roof = new THREE.Mesh(gableGeometry(w + 0.3, d + 0.35, roofH), roofMat);
  roof.position.set(w / 2, wallH, d / 2);
  const chim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.7, 0.28), new THREE.MeshStandardMaterial({ color: '#8a5a4a', roughness: 0.9 }));
  chim.position.set(w * 0.72, wallH + roofH * 0.7, d * 0.35);
  g.add(walls, roof, chim);
  const doorM = new THREE.MeshStandardMaterial({ color: '#5a3a22', roughness: 0.7 });
  const front = d - 0.05;
  for (const dx of b.doors) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.95, 0.06), doorM);
    door.position.set(dx - b.x0 + 0.5, 0.475, front);
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.3), new THREE.MeshStandardMaterial({ color: '#9a9088', roughness: 0.9 }));
    step.position.set(dx - b.x0 + 0.5, 0.03, front + 0.12);
    g.add(door, step);
  }
  for (let i = 0; i < w; i++) {
    if (b.doors.includes(b.x0 + i) || i % 2 === (b.doors[0] - b.x0) % 2) continue;
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.04), windowMat);
    win.position.set(i + 0.5, 0.82, front);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.1), doorM);
    sill.position.set(i + 0.5, 0.59, front + 0.02);
    g.add(win, sill);
  }
  g.position.set(b.x0, 0, b.y0);
  g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return g;
}

/** Toit à deux pans (faîtage le long de X), centré, base à y = 0. */
function gableGeometry(w, d, h) {
  const x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2;
  const v = [
    // pan avant
    x0, 0, z1, x1, 0, z1, x1, h, 0, x0, 0, z1, x1, h, 0, x0, h, 0,
    // pan arrière
    x1, 0, z0, x0, 0, z0, x0, h, 0, x1, 0, z0, x0, h, 0, x1, h, 0,
    // pignons
    x0, 0, z0, x0, 0, z1, x0, h, 0, x1, 0, z1, x1, 0, z0, x1, h, 0,
    // dessous
    x0, 0, z0, x1, 0, z0, x1, 0, z1, x0, 0, z0, x1, 0, z1, x0, 0, z1,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geo.computeVertexNormals();
  return geo;
}

function cartGroup() {
  const g = new THREE.Group();
  g.add(cloneModel('golf_cart'));
  return g;
}

/** Bouteille posée sur la carte : ombre, petite taille, halo doré si millésimée. */
function creatureObj(speciesId, millesime = false, aged = false) {
  const group = new THREE.Group();
  const inner = new THREE.Group();
  const isCocktail = !!DB.cocktails?.[speciesId];
  const model = buildCreature(speciesId);
  model.scale.multiplyScalar(isCocktail ? 0.62 : 0.72);
  inner.add(model);
  if (aged) model.traverse((m) => { if (m.isMesh && m.material.color) { m.material = m.material.clone(); m.material.color.multiplyScalar(0.8); } });
  group.add(inner, blobShadow(0.24));
  let halo = null;
  if (millesime) {
    halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('255,214,106'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.set(1.1, 1.1, 1); halo.position.y = 0.4;
    group.add(halo);
  }
  return { group, inner, halo };
}

const glowCache = new Map();
function glowTexture(rgb) {
  if (glowCache.has(rgb)) return glowCache.get(rgb);
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  rg.addColorStop(0, `rgba(${rgb},.9)`); rg.addColorStop(0.35, `rgba(${rgb},.35)`); rg.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(cv);
  glowCache.set(rgb, t);
  return t;
}

function pickupObj(p) {
  const group = new THREE.Group();
  if (p.visible) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 96;
    const ctx = cv.getContext('2d');
    ctx.scale(4, 4);
    try { drawItemIcon(ctx, DB.items[p.item], 12, 12, 20); } catch { /* icône manquante */ }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
    icon.scale.set(0.6, 0.6, 1);
    group.add(icon, blobShadow(0.2));
    return { group, icon };
  }
  const spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('255,246,200'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  spark.position.y = 0.25;
  group.add(spark);
  return { group, spark };
}

function disposeGroup(g) {
  g.traverse((m) => {
    if (m.isMesh || m.isInstancedMesh) {
      if (m.isInstancedMesh) m.dispose();
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mt of mats) { if (mt.map && mt.map !== plasterTex && ![...tileTexCache.values()].includes(mt.map)) mt.map.dispose(); }
    }
  });
}
