// Combats en 3D : arène en volume (thème selon le lieu), socles et bouteilles de verre éclairées.
// Les effets d'attaque, les panneaux et les dialogues restent dessinés en 2D par-dessus : la caméra
// est réglée pour que les bouteilles 3D tombent exactement aux positions qu'attendent ces effets.
import * as THREE from 'three';
import { W, H } from './ui.js';
import { instanced, buildCreature } from './models3d.js';

// Points d'ancrage à l'écran (logique 320 × 240) : base et hauteur des bouteilles, comme en 2D
const ANCHORS = { foe: { x: 230, y: 92, h: 60 }, player: { x: 80, y: 166, h: 78 } };

const THEMES = {
  outdoor: { sky: ['#8ec3e8', '#d8ecf2', '#a8c890'], ground: '#6f9a52', ground2: '#5a8442', pedestal: '#c9ae80', rim: '#8a6a44', hemi: ['#d8ecff', '#4a5a3a', 1.1], sun: ['#fff1d8', 2.6] },
  store: { sky: ['#f4f1ea', '#e9e4da', '#d8d2c6'], ground: '#f1ede4', ground2: '#e2dccf', pedestal: '#d63a3a', rim: '#8a2a28', hemi: ['#fffaf0', '#b8b0a4', 1.5], sun: ['#ffffff', 1.4] },
  cellar: { sky: ['#1a1214', '#2a1e1a', '#3a2a22'], ground: '#6b5a4e', ground2: '#54463c', pedestal: '#8a6a4a', rim: '#4a3424', hemi: ['#ffd9a8', '#2a1a14', 0.45], sun: ['#ffcf90', 1.1] },
  night: { sky: ['#0e1430', '#1e2448', '#2a2a40'], ground: '#454150', ground2: '#3a3646', pedestal: '#6a6a78', rim: '#2a2a34', hemi: ['#8a9ad8', '#1a1420', 0.55], sun: ['#aab8ff', 0.9] },
  palace: { sky: ['#1a0e12', '#3a1c22', '#2a1418'], ground: '#e8dcc8', ground2: '#c8b898', pedestal: '#d9b56a', rim: '#8a5a1a', hemi: ['#fff0d8', '#3a1a1a', 0.8], sun: ['#ffe8c8', 1.6] },
  club: { sky: ['#120a18', '#24102a', '#1a0e1e'], ground: '#2a1a2e', ground2: '#1e1222', pedestal: '#3a2a40', rim: '#d84a9a', hemi: ['#d8a8ff', '#1a0a1a', 0.5], sun: ['#ffd0f0', 0.9] },
};

export class Battle3D {
  constructor(renderer) {
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, W / H, 0.1, 200);
    this.camBase = new THREE.Vector3(0, 3.2, 7.5);
    this.camLook = new THREE.Vector3(0, 0.6, 0);
    this.camera.position.copy(this.camBase);
    this.camera.lookAt(this.camLook);
    this.camera.updateMatrixWorld();
    this.theme = null;
    this.objs = {};
    // Ancrage : point du sol sous chaque bouteille et taille d'un pixel à cette distance
    this.anchor = {};
    const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    for (const [side, a] of Object.entries(ANCHORS)) {
      ray.setFromCamera(new THREE.Vector2((a.x / W) * 2 - 1, 1 - (a.y / H) * 2), this.camera);
      const p = new THREE.Vector3();
      ray.ray.intersectPlane(ground, p);
      const depth = p.clone().sub(this.camera.position).dot(this.camera.getWorldDirection(new THREE.Vector3()));
      const k = (2 * depth * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))) / H; // unités par pixel
      this.anchor[side] = { pos: p, k, hW: a.h * k };
    }
  }

  build(theme) {
    this.theme = theme;
    for (const c of [...this.scene.children]) this.scene.remove(c);
    this.objs = {};
    const T = THEMES[theme] ?? THEMES.outdoor;
    this.T = T;
    this.scene.background = skyTexture(T.sky);
    this.scene.fog = new THREE.Fog(T.sky[1], 18, 42);
    const hemi = new THREE.HemisphereLight(T.hemi[0], T.hemi[1], T.hemi[2]);
    const sun = new THREE.DirectionalLight(T.sun[0], T.sun[1]);
    sun.position.set(-4, 9, 6); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
    this.scene.add(hemi, sun);
    // Lumière d'appoint sur les bouteilles (reflets dans le verre)
    const rim = new THREE.PointLight('#ffffff', 6, 12, 1.5); rim.position.set(2, 3, 5);
    this.scene.add(rim);

    // Sol
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ map: groundTexture(theme, T), roughness: theme === 'store' ? 0.35 : 0.95 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
    this.scene.add(ground);
    // Socles
    for (const side of ['foe', 'player']) {
      const a = this.anchor[side];
      const r = a.hW * 0.62;
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.06, 0.14, 40), new THREE.MeshStandardMaterial({ color: T.pedestal, roughness: 0.7 }));
      ped.position.set(a.pos.x, 0.0, a.pos.z); ped.receiveShadow = true; ped.castShadow = true;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 1.02, 0.035, 8, 48), new THREE.MeshStandardMaterial({ color: T.rim, roughness: 0.4, metalness: 0.3, emissive: theme === 'club' ? T.rim : '#000', emissiveIntensity: theme === 'club' ? 1.5 : 0 }));
      ring.rotation.x = Math.PI / 2; ring.position.set(a.pos.x, 0.07, a.pos.z);
      this.scene.add(ped, ring);
    }
    // Décor de fond
    const f = this.anchor.foe.pos;
    const S = 2.0; // le décor est à l'échelle des bouteilles de combat
    const back = (n, z0, spread, fn) => Array.from({ length: n }, (_, i) => fn(i, (i / Math.max(1, n - 1) - 0.5) * spread, z0));
    this.lights = [];
    if (theme === 'outdoor') {
      const trees = back(14, f.z - 6, 34, (i, x, z) => ({ x: x + Math.sin(i * 7) * 1.2, z: z - (i % 3) * 1.6, rot: i, scale: S * (0.9 + (i % 4) * 0.12) }));
      this.scene.add(instanced('tree_round', trees.filter((_, i) => i % 3)), instanced('tree_pine', trees.filter((_, i) => !(i % 3))));
      this.scene.add(instanced('bush', back(8, f.z - 3, 22, (i, x, z) => ({ x: x + 1.5, z, rot: i, scale: S * 0.8 }))));
      this.scene.add(instanced('fence', back(12, f.z - 2.2, 24, (i, x, z) => ({ x, z, scale: S }))));
    } else if (theme === 'store') {
      for (const dz of [0, -3.2]) this.scene.add(instanced('market_shelf', back(10, f.z - 3.5 + dz, 22, (i, x, z) => ({ x, z, scale: S }))));
      this.scene.add(instanced('freezer', back(3, f.z + 1.5, 16, (i, x, z) => ({ x: x - 5, z: z - 6, scale: S }))));
      this.scene.add(instanced('promo_bin', [{ x: f.x + 3.2, z: f.z + 0.5, scale: S * 0.8 }, { x: -5, z: 1.5, scale: S * 0.8 }]));
    } else if (theme === 'cellar') {
      this.scene.add(instanced('barrel', back(9, f.z - 3, 20, (i, x, z) => ({ x, z: z - (i % 2) * 1.2, rot: i, scale: S * 1.1 }))));
      this.scene.add(instanced('shelf', back(6, f.z - 5.5, 22, (i, x, z) => ({ x, z, scale: S }))));
      this.wall('#4a3f3a', f.z - 7);
      for (let i = 0; i < 4; i++) this.light('#ffb060', -9 + i * 6, 2.6, f.z - 6.6, 10, 9, true);
    } else if (theme === 'night') {
      this.wall('#3a3646', f.z - 6);
      this.scene.add(instanced('lantern', back(4, f.z - 4.5, 20, (i, x, z) => ({ x, z, scale: S }))));
      this.scene.add(instanced('crate', back(5, f.z - 3, 18, (i, x, z) => ({ x: x + 1, z, rot: i, scale: S * 0.9 }))));
      for (let i = 0; i < 4; i++) this.light('#ffcf80', -10 + i * 6.7, 2.8, f.z - 4.5, 12, 10);
    } else if (theme === 'palace') {
      // Salle du Conseil : rideaux pourpres, colonnes de marbre, chandeliers
      this.wall('#5a1a2a', f.z - 6);
      const marble = new THREE.MeshStandardMaterial({ color: '#e8dcc8', roughness: 0.3 });
      for (let i = 0; i < 6; i++) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 7, 16), marble);
        col.position.set(-12 + i * 4.8, 3.5, f.z - 4.5); col.castShadow = true; col.receiveShadow = true;
        this.scene.add(col);
      }
      for (let i = 0; i < 4; i++) this.light('#ffcf80', -9 + i * 6, 3.2, f.z - 3.5, 12, 11, true);
    } else if (theme === 'club') {
      this.wall('#1a0e1e', f.z - 6);
      this.scene.add(instanced('counter', back(9, f.z - 3.2, 18, (i, x, z) => ({ x, z, scale: S }))));
      this.scene.add(instanced('shelf', back(6, f.z - 5.4, 20, (i, x, z) => ({ x, z, scale: S }))));
      for (let i = 0; i < 4; i++) this.light('#ff4aa8', -6 + i * 4, 3.5, -1, 14, 12, false, true);
    }
    this.scene.traverse((m) => { if (m.isMesh || m.isInstancedMesh) { m.receiveShadow = true; } });
  }

  wall(color, z) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(60, 8, 0.5), new THREE.MeshStandardMaterial({ color, roughness: 0.95 }));
    w.position.set(0, 4, z); w.receiveShadow = true;
    this.scene.add(w);
  }

  light(color, x, y, z, power, dist, flicker = false, disco = false) {
    const l = new THREE.PointLight(color, power, dist, 1.4);
    l.position.set(x, y, z);
    this.scene.add(l);
    this.lights.push({ l, power, flicker, disco, x, z });
  }

  /** Bouteille de combat : matériaux propres (transparence, éclat, gris du K.O.). */
  creatureObj(side, creature) {
    const key = `${creature.speciesId}|${creature.millesime ? 1 : 0}`;
    const cur = this.objs[side];
    if (cur?.key === key) return cur;
    if (cur) this.scene.remove(cur.group);
    const a = this.anchor[side];
    const group = new THREE.Group();
    const pivot = new THREE.Group();
    const holder = new THREE.Group();
    const model = buildCreature(creature.speciesId);
    const mats = [];
    const sloshMats = [];
    model.traverse((m) => {
      if (!m.isMesh) return;
      m.material = upgradeMaterial(m, sloshMats);
      m.material.userData = { opacity: m.material.opacity, color: m.material.color.clone(), transparent: m.material.transparent };
      if (!m.material.emissive) m.material.emissive = new THREE.Color(0);
      m.castShadow = true;
      mats.push(m.material);
    });
    // Reflets de verre : liseré lumineux sur les bords et deux traits de lumière verticaux
    const overlays = [];
    const glassMeshes = [];
    model.traverse((m) => { if (m.isMesh && m.name === 'glass') glassMeshes.push(m); });
    for (const m of glassMeshes) {
      const u = { uAlpha: { value: 1 } };
      const sheen = new THREE.Mesh(m.geometry, glassSheenMaterial(u));
      sheen.scale.setScalar(1.004); sheen.renderOrder = 5; sheen.name = 'sheen';
      m.add(sheen); overlays.push(u);
    }
    model.scale.multiplyScalar(a.hW);
    holder.add(model); pivot.add(holder); group.add(pivot);
    group.position.copy(a.pos).setY(0.07);
    let halo = null;
    if (creature.millesime) {
      halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      halo.scale.set(a.hW * 1.4, a.hW * 1.6, 1); halo.position.y = a.hW * 0.5;
      group.add(halo);
    }
    this.scene.add(group);
    this.objs[side] = { key, group, pivot, holder, mats, halo, overlays, slosh: { mats: sloshMats, x: 0, y: 0, vx: 0, vy: 0, px: 0, py: 0 } };
    return this.objs[side];
  }

  /**
   * Une image de combat. sides : { foe?, player? } avec { creature, vis } (mouvements de l'attaque,
   * mêmes champs qu'en 2D : dx, dy en pixels, rot, scale, sx, sy, alpha, flash, glow, tint, frost)
   * ou { creature, faint: pose, dir } pendant la chute d'un K.O. shake : tremblement en pixels.
   */
  render(theme, sides, shake, t) {
    if (this.theme !== theme) this.build(theme);
    for (const side of ['foe', 'player']) {
      const s = sides[side];
      if (!s) { if (this.objs[side]) this.objs[side].group.visible = false; continue; }
      const o = this.creatureObj(side, s.creature);
      o.group.visible = true;
      const a = this.anchor[side], k = a.k, hW = a.hW;
      const v = { scale: 1, alpha: 1, flash: 0, dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, glow: 0, ...(s.vis ?? {}) };
      const bob = Math.sin(t / 350) * 1.2;
      let grey = 0;
      if (s.faint) {
        const p = s.faint;
        const off = s.dir * hW * 0.14;
        o.group.position.set(a.pos.x, 0.07, a.pos.z);
        o.pivot.position.set(off, 0, 0); o.holder.position.set(-off, 0, 0);
        o.pivot.rotation.z = -p.rot; o.pivot.scale.set(1, 1, 1);
        v.alpha = p.alpha; v.flash = p.flash; grey = p.grey;
      } else {
        o.group.position.set(a.pos.x + v.dx * k, 0.07 - (v.dy + bob) * k, a.pos.z);
        o.pivot.position.set(0, hW / 2, 0); o.holder.position.set(0, -hW / 2, 0);
        o.pivot.rotation.z = -v.rot;
        o.pivot.scale.set(v.scale * v.sx, v.scale * v.sy, v.scale);
        o.group.visible = v.scale > 0.01 && v.alpha > 0;
      }
      // Liquide qui bouge : ressort amorti excité par les mouvements de la bouteille
      const sl = o.slosh;
      if (sl.mats.length) {
        const mx = s.faint ? 0 : v.dx, my = s.faint ? 0 : v.dy + bob;
        sl.vx += ((mx - sl.px) * 0.012) - sl.x * 0.09 - sl.vx * 0.12;
        sl.vy += ((my - sl.py) * 0.006) - sl.y * 0.09 - sl.vy * 0.12;
        sl.px = mx; sl.py = my;
        sl.x = Math.max(-0.35, Math.min(0.35, sl.x + sl.vx)); sl.y = Math.max(-0.25, Math.min(0.25, sl.y + sl.vy));
        const idle = Math.sin(t / 520 + (side === 'foe' ? 1.7 : 0)) * 0.035;
        for (const u of sl.mats) { u.uTilt.value.set(sl.x + idle - (s.faint ? s.faint.rot * 0.6 : v.rot * 0.6), sl.y + Math.cos(t / 610) * 0.02); u.uTime.value = t / 1000; }
      }
      const tint = { ice: '#4ab8ff', poison: '#8a3ad8', burn: '#ff5a1a', gloom: '#000000' }[v.tint];
      for (const m of o.mats) {
        const ud = m.userData;
        m.opacity = ud.opacity * v.alpha;
        m.transparent = ud.transparent || v.alpha < 1;
        m.color.copy(ud.color);
        if (grey) m.color.lerp(new THREE.Color(0.45, 0.45, 0.45), grey);
        if (v.tint === 'gloom') m.color.multiplyScalar(0.6);
        if (v.flash > 0) { m.emissive.set('#ffffff'); m.emissiveIntensity = v.flash * 1.2; }
        else if (v.frost > 0) { m.emissive.set('#dff2ff'); m.emissiveIntensity = v.frost * 0.6; }
        else if (tint && v.tint !== 'gloom') { m.emissive.set(tint); m.emissiveIntensity = 0.45; }
        else m.emissiveIntensity = 0;
      }
      for (const u of o.overlays) u.uAlpha.value = v.alpha * (1 - grey * 0.7);
      if (o.halo) o.halo.material.opacity = Math.min(1, 0.35 + v.glow * 0.3);
    }
    // Lumières vivantes : bougies qui vacillent, projecteurs de boîte de nuit
    for (const L of this.lights) {
      if (L.flicker) L.l.intensity = L.power * (0.85 + Math.sin(t / 70 + L.x) * 0.08 + Math.sin(t / 37 + L.z) * 0.07);
      if (L.disco) { const a = t / 700 + L.x; L.l.position.x = L.x + Math.cos(a) * 3; L.l.color.setHSL((t / 3000 + L.x / 12) % 1, 0.9, 0.55); }
    }
    // Caméra : légère respiration, et tremblement des gros coups
    const sway = Math.sin(t / 2600) * 0.08;
    this.camera.position.set(this.camBase.x + sway + shake.x * 0.02, this.camBase.y - shake.y * 0.02, this.camBase.z);
    this.camera.lookAt(this.camLook.x + sway, this.camLook.y, this.camLook.z);
    if (this.fx) this.fx.render(); else this.renderer.render(this.scene, this.camera);
  }
}

/**
 * Matériaux de combat : verre à transmission (réfraction, reflets), liquide opaque qui ondule.
 * Le liquide reste visible à travers le verre (la transmission ne montre que les objets opaques).
 */
function upgradeMaterial(mesh, sloshMats) {
  const src = mesh.material;
  if (mesh.name === 'glass') {
    const tint = src.color.clone();
    return new THREE.MeshPhysicalMaterial({
      color: tint.clone().lerp(new THREE.Color('#ffffff'), 0.55), transmission: 1, thickness: 0.08, ior: 1.5,
      roughness: 0.03, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, specularIntensity: 1,
      attenuationColor: tint, attenuationDistance: 0.45 / Math.max(0.15, src.opacity), envMapIntensity: 1.6,
      side: THREE.FrontSide, transparent: false,
    });
  }
  if (mesh.name === 'ice') return new THREE.MeshPhysicalMaterial({ color: '#e4f4ff', roughness: 0.04, clearcoat: 1, sheen: 0.4, sheenColor: '#ffffff' });
  // Alcool limpide : on ne le dessine pas, le verre réfracte le décor (lecture « liquide clair »)
  if (mesh.name === 'liquid_clear') { const m = src.clone(); m.visible = false; return m; }
  if (mesh.name === 'liquid') {
    const clear = false;
    const mat = new THREE.MeshPhysicalMaterial({
      color: clear ? new THREE.Color(src.color).lerp(new THREE.Color('#dfeaf0'), 0.6) : src.color,
      roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.05, sheen: clear ? 0.6 : 0.25, sheenColor: '#ffffff',
      envMapIntensity: 1.3, transparent: false,
    });
    mesh.geometry.computeBoundingBox();
    const top = mesh.geometry.boundingBox.max.y;
    const u = { uTilt: { value: new THREE.Vector2() }, uTop: { value: top }, uTime: { value: 0 } };
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform vec2 uTilt; uniform float uTop; uniform float uTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float surf = smoothstep(uTop - 0.06, uTop, transformed.y);
          transformed.y += surf * (transformed.x * uTilt.x * 1.6 + transformed.z * uTilt.y * 1.6
            + sin(transformed.x * 40.0 + uTime * 3.0) * 0.004 + sin(transformed.z * 36.0 - uTime * 2.4) * 0.003);`);
    };
    mat.customProgramCacheKey = () => 'liquid-slosh';
    sloshMats.push(u);
    return mat;
  }
  return src.clone();
}

/** Couche additive posée sur le verre : effet de Fresnel + reflets de fenêtre (lecture « verre » immédiate). */
function glassSheenMaterial(u) {
  return new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uAlpha; varying vec3 vN; varying vec3 vV;
      void main() {
        vec3 n = normalize(vN);
        float f = pow(1.0 - clamp(abs(dot(n, vV)), 0.0, 1.0), 2.6);
        float s1 = smoothstep(-0.62, -0.5, n.x) * (1.0 - smoothstep(-0.42, -0.3, n.x));
        float s2 = smoothstep(0.52, 0.58, n.x) * (1.0 - smoothstep(0.62, 0.68, n.x));
        float top = smoothstep(0.35, 0.8, n.y);
        float a = f * 0.55 + s1 * 0.5 + s2 * 0.22 + top * 0.25;
        gl_FragColor = vec4(vec3(1.0, 0.98, 0.94) * a * uAlpha, 1.0);
      }`,
  });
}

function skyTexture([top, mid, bottom]) {
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 256;
  const g = cv.getContext('2d');
  const lg = g.createLinearGradient(0, 0, 0, 256);
  lg.addColorStop(0, top); lg.addColorStop(0.55, mid); lg.addColorStop(1, bottom);
  g.fillStyle = lg; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function groundTexture(theme, T) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512;
  const g = cv.getContext('2d');
  g.fillStyle = T.ground; g.fillRect(0, 0, 512, 512);
  const rnd = (i) => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); };
  if (theme === 'store' || theme === 'club') {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { if ((x + y) % 2) { g.fillStyle = T.ground2; g.fillRect(x * 64, y * 64, 64, 64); } }
  } else if (theme === 'cellar' || theme === 'night') {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      g.fillStyle = rnd(x * 9 + y) > 0.5 ? T.ground : T.ground2;
      g.fillRect(x * 64 + (y % 2) * 32 + 2, y * 64 + 2, 60, 60);
    }
  } else {
    for (let i = 0; i < 3000; i++) { g.fillStyle = rnd(i) > 0.5 ? 'rgba(150,190,110,.35)' : 'rgba(60,100,40,.3)'; g.fillRect(rnd(i + 1) * 512, rnd(i + 2) * 512, 2, 5); }
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 10); t.anisotropy = 8;
  return t;
}

let haloTex = null;
function haloTexture() {
  if (haloTex) return haloTex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  rg.addColorStop(0, 'rgba(255,214,106,.7)'); rg.addColorStop(1, 'rgba(255,214,106,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
  haloTex = new THREE.CanvasTexture(cv);
  return haloTex;
}

