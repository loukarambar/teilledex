// Modèles 3D : décors et pièces de personnages faits dans Blender (assets/models/props.glb, voir
// tools/blender/build_models.py), bouteilles et cocktails tournés à partir des profils de sprites.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { STYLES } from './characters.js';
import { BOTTLES, GLASSES, COCKTAILS, widthAt } from './sprites.js';
import { addWind } from './fx3d.js';

const PROTOS = {};
let ready = null;

/** Charge le fichier de modèles une seule fois. */
export function loadModels() {
  ready ??= new GLTFLoader().loadAsync('assets/models/props.glb').then((gltf) => {
    for (const o of gltf.scene.children) {
      o.traverse((m) => {
        if (!m.isMesh) return;
        m.castShadow = true; m.receiveShadow = true;
        const mt = m.material;
        if (['glass', 'ice', 'held_glass', 'lens'].includes(mt.name)) { mt.transparent = true; mt.opacity = mt.name === 'lens' ? 0.8 : 0.45; mt.depthWrite = false; }
        if (mt.emissive && mt.emissiveIntensity > 0 && mt.emissive.getHex()) mt.toneMapped = false;
        // Végétation : elle ondule dans le vent
        if (/^leaf_|^pine$|^grape$/.test(mt.name)) addWind(mt, mt.name === 'pine' ? 0.035 : 0.05);
      });
      PROTOS[o.name] = o;
    }
    return PROTOS;
  });
  return ready;
}

export const hasModel = (name) => !!PROTOS[name];

/** Les maillages (un par matériau) d'un modèle, avec leur transformation locale. */
function meshesOf(name) {
  const root = PROTOS[name];
  const out = [];
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  root.traverse((m) => { if (m.isMesh) out.push({ geometry: m.geometry, material: m.material, matrix: new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld) }); });
  return out;
}

/** Copie d'un modèle (géométries partagées). tint : { nomDeMatériau: couleur } pour les matériaux « tint_… ». */
export function cloneModel(name, tint = null) {
  const g = PROTOS[name].clone(true);
  g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.set(1, 1, 1);
  if (tint) g.traverse((m) => {
    if (!m.isMesh || !(m.material.name in tint)) return;
    m.material = tintedMaterial(m.material, tint[m.material.name]);
  });
  return g;
}

const tintCache = new Map();
function tintedMaterial(base, color) {
  const key = `${base.name}|${color}`;
  if (!tintCache.has(key)) { const m = base.clone(); m.color.set(color); tintCache.set(key, m); }
  return tintCache.get(key);
}

/**
 * Beaucoup d'exemplaires d'un même modèle en quelques appels de dessin.
 * items : [{ x, z, rot, scale, sy }] (sy : étirement vertical facultatif).
 */
export function instanced(name, items, tint = null) {
  const group = new THREE.Group();
  if (!items.length || !PROTOS[name]) return group;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
  for (const part of meshesOf(name)) {
    const mat = tint && part.material.name in tint ? tintedMaterial(part.material, tint[part.material.name]) : part.material;
    const im = new THREE.InstancedMesh(part.geometry, mat, items.length);
    items.forEach((it, i) => {
      e.set(0, it.rot ?? 0, 0); q.setFromEuler(e);
      const k = it.scale ?? 1; s.set(k * (it.sx ?? 1), k * (it.sy ?? 1), k * (it.sz ?? 1));
      p.set(it.x, it.y ?? 0, it.z);
      m4.compose(p, q, s).multiply(part.matrix);
      im.setMatrixAt(i, m4);
    });
    im.castShadow = true; im.receiveShadow = true;
    group.add(im);
  }
  return group;
}

// ---------- Personnages ----------
// Pièces modélisées dans Blender (tools/blender/characters.py), assemblées et colorées selon le style 2D
// de chaque personnage (characters.js) : coiffure, couvre-chef, pilosité, lunettes, vêtements, objet tenu.
const BUILD_W = { slim: 0.9, average: 1, stocky: 1.1, heavy: 1.2, big: 1.18 };
const HAIR_MODEL = { short: 'c2_hair_short', buzz: 'c2_hair_buzz', slick: 'c2_hair_slick', curly: 'c2_hair_wild', wild: 'c2_hair_wild', ponytail: 'c2_hair_tail', bun: 'c2_hair_bun', long: 'c2_hair_long' };
const HELD = { glass: 'c2_held_glass', shaker: 'c2_held_shaker', flask: 'c2_held_flask', tray: 'c2_held_tray', tastevin: 'c2_held_tastevin' };
export const CHAR_SCALE = 1.12;

/**
 * Personnage articulé : { group, body, head, eyes, legs: [g, d], arms: [g, d] } ; animer avec poseCharacter.
 */
export function buildCharacter(styleName) {
  const s = STYLES[styleName] ?? STYLES.player;
  const skin = s.skin ?? '#e8b994';
  const base = {
    tint_skin: skin, tint_top: s.top ?? '#666', tint_inner: s.inner ?? '#e6e1d6', tint_coat: s.coat ?? '#f1efe8',
    tint_bottom: s.bottom ?? '#333', tint_shoes: s.shoes ?? '#222', tint_hair: s.hair ?? '#3a2a1a', tint_hat: s.hatColor ?? '#444',
    tint_apron: s.apron ?? '#efe6d4', tint_tie: s.tie ?? s.bowtie ?? '#7a2a30', tint_pack: s.backpack ?? '#a87a34', tint_iris: s.eyes ?? '#4a3420',
  };
  const torsoTint = { ...base, tint_top: s.vest ?? s.top ?? '#666' };
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const wk = BUILD_W[s.build] ?? 1, hk = s.height ?? 1;
  body.scale.set(CHAR_SCALE * wk, CHAR_SCALE * hk, CHAR_SCALE * wk);
  const add = (parent, name, tint = base, pos = null) => {
    if (!PROTOS[name]) return null;
    const m = cloneModel(name, tint);
    if (pos) m.position.set(...pos);
    parent.add(m);
    return m;
  };
  // Tronc et vêtements
  add(body, 'c2_hips');
  add(body, 'c2_torso', torsoTint);
  if (s.inner || s.vest) add(body, 'c2_inner', { ...base, tint_inner: s.vest ? s.top : s.inner });
  if (s.coat) add(body, 'c2_coat');
  if (s.bottomType === 'skirt') add(body, 'c2_skirt');
  if (s.apron) add(body, s.apronType === 'waist' ? 'c2_apron_waist' : 'c2_apron_bib');
  if (s.tie) add(body, 'c2_tie');
  if (s.bowtie) add(body, 'c2_bowtie', { ...base, tint_tie: s.bowtie });
  if (s.backpack) add(body, 'c2_backpack');
  if (s.badge) add(body, 'c2_badge');
  // Jambes et bras
  const legName = s.bottomType === 'skirt' ? 'c2_leg_bare' : 'c2_leg';
  const legs = [-1, 1].map((k) => { const g = new THREE.Group(); g.position.set(0.065 * k, 0.375, 0); add(g, legName); body.add(g); return g; });
  const armName = s.topType === 'tank' ? 'c2_arm_bare' : ['tshirt', 'polo'].includes(s.topType) ? 'c2_arm_short' : 'c2_arm';
  const arms = [-1, 1].map((k) => {
    const g = new THREE.Group(); g.position.set(0.165 * k, 0.695, 0); g.rotation.z = 0.08 * k;
    add(g, armName, s.coat ? { ...base, tint_top: s.coat } : base);
    body.add(g); return g;
  });
  if (s.holds && HELD[s.holds]) add(arms[1], HELD[s.holds], base, [0, -0.29, 0]);
  // Tête : visage, yeux (qui clignent), coiffure, couvre-chef, barbe, lunettes
  const head = new THREE.Group();
  head.position.y = 0.74;
  head.scale.set(1 / wk, 1, 1 / wk); // la tête garde sa taille, quelle que soit la carrure
  body.add(head);
  add(head, 'c2_head');
  const eyes = new THREE.Group(); eyes.position.y = 0.17;
  const eyeModel = add(eyes, 'c2_eyes'); if (eyeModel) eyeModel.position.y = -0.17;
  head.add(eyes);
  add(head, 'c2_brows');
  const hairName = s.hairStyle === 'bald' ? null : HAIR_MODEL[s.hairStyle] ?? 'c2_hair_short';
  if (s.hat === 'cap') { add(head, 'c2_cap'); if (['ponytail', 'long', 'bun'].includes(s.hairStyle)) add(head, hairName); else if (hairName) add(head, 'c2_hair_buzz'); }
  else if (s.hat === 'beanie') { if (hairName) add(head, hairName === 'c2_hair_wild' ? 'c2_hair_short' : hairName); add(head, 'c2_beret'); }
  else if (hairName) add(head, hairName);
  if (s.beard === 'full') add(head, 'c2_beard');
  else if (s.beard === 'goatee') add(head, 'c2_goatee');
  if (s.mustache) add(head, 'c2_mustache');
  if (s.shades) add(head, 'c2_shades'); else if (s.glasses) add(head, 'c2_glasses');
  const shadow = blobShadow(0.3);
  group.add(shadow);
  group.traverse((m) => { if (m.isMesh && m !== shadow) { m.castShadow = true; m.receiveShadow = true; } });
  return { group, body, head, eyes, legs, arms, holds: !!s.holds, seed: Math.random() * 10 };
}

const FACING = { down: 0, up: Math.PI, left: -Math.PI / 2, right: Math.PI / 2 };
export const facing = (dir) => FACING[dir] ?? 0;

/** Pose de marche (walk : phase en radians, 0 = immobile), respiration, regard et clignement des yeux. */
export function poseCharacter(c, dir, walk, t, lying = false) {
  const target = facing(dir);
  let d = target - c.group.rotation.y;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  c.group.rotation.y += d * 0.35;
  const sw = walk ? Math.sin(walk) : 0;
  c.legs[0].rotation.x = sw * 0.6; c.legs[1].rotation.x = -sw * 0.6;
  c.arms[0].rotation.x = -sw * 0.55;
  c.arms[1].rotation.x = c.holds ? -0.55 + sw * 0.1 : sw * 0.55;
  const breathe = Math.sin(t / 650 + (c.seed ?? 0));
  c.body.position.y = walk ? Math.abs(Math.cos(walk)) * 0.035 : breathe * 0.004;
  c.body.rotation.y = walk ? Math.sin(walk) * 0.08 : 0;
  c.head.rotation.y = walk ? -Math.sin(walk) * 0.06 : Math.sin(t / 2300 + (c.seed ?? 0)) * 0.22;
  c.head.rotation.x = walk ? 0 : Math.sin(t / 3100 + (c.seed ?? 0)) * 0.05;
  if (c.eyes) { const ph = (t / 1000 + (c.seed ?? 0)) % 3.7; c.eyes.scale.y = ph < 0.11 ? 0.12 : 1; }
  if (lying) { c.body.rotation.z = Math.PI / 2; c.body.position.set(0.5, 0.12, 0); if (c.eyes) c.eyes.scale.y = 0.12; }
  else { c.body.rotation.z = 0; c.body.position.x = 0; }
}

let shadowTex = null;
/** Ombre douce sous les personnages et les bouteilles. */
export function blobShadow(r) {
  if (!shadowTex) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const g = cv.getContext('2d');
    const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, 'rgba(0,0,0,.45)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
    shadowTex = new THREE.CanvasTexture(cv);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.012; m.renderOrder = 1;
  return m;
}

// ---------- Bouteilles et cocktails ----------
const lathe = (pts, n = 28) => new THREE.LatheGeometry(pts.map(([y, r]) => new THREE.Vector2(Math.max(0.001, r), y)), n);

/** Profil fermé (fond plat) à partir d'un profil de sprite [[hauteur, demi-largeur]…]. */
function closedProfile(p, inset = 0, top = 1) {
  const pts = [[p[0][0], 0]];
  for (const [y, w] of p) if (y <= top) pts.push([y, Math.max(0.001, w - inset)]);
  if (pts.at(-1)[0] < top) pts.push([top, Math.max(0.001, widthAt(p, top) - inset)]);
  return pts;
}

const bottleCache = new Map();

/**
 * Bouteille ou cocktail en 3D, hauteur 1 (à mettre à l'échelle). Le verre est translucide, le liquide
 * remplit l'intérieur jusqu'à son niveau, et les étiquettes dessinées pour les sprites s'enroulent autour.
 */
export function buildCreature(speciesId) {
  if (!bottleCache.has(speciesId)) bottleCache.set(speciesId, COCKTAILS[speciesId] ? buildCocktail(speciesId) : buildBottle(speciesId));
  const g = bottleCache.get(speciesId).clone(true);
  return g;
}

function glassMaterial(color, opacity = 0.32) {
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.08, metalness: 0, transparent: true, opacity, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide, depthWrite: false });
}

function buildBottle(id) {
  const spec = BOTTLES[id];
  const g = new THREE.Group();
  if (!spec) { g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.8, 16), new THREE.MeshStandardMaterial({ color: '#888' }))); return g; }
  const p = spec.p;
  if (spec.ceramic) {
    const body = new THREE.Mesh(lathe(closedProfile(p)), new THREE.MeshPhysicalMaterial({ color: spec.ceramic, roughness: 0.25, clearcoat: 0.8 }));
    body.castShadow = true; g.add(body);
  } else {
    const fill = spec.fill ?? 0.8;
    const liquid = new THREE.Mesh(lathe(closedProfile(p, 0.022, fill)), new THREE.MeshPhysicalMaterial({
      color: spec.liquid ?? '#d8a22a', roughness: 0.15, transparent: true, opacity: spec.clearLiquid ? 0.35 : 0.85,
    }));
    liquid.castShadow = true;
    liquid.name = spec.clearLiquid ? 'liquid_clear' : 'liquid';
    const glass = new THREE.Mesh(lathe(closedProfile(p)), glassMaterial(spec.glass ?? '#e8eef0', 0.25 + (spec.tint ?? 0.1)));
    glass.renderOrder = 2; glass.name = 'glass';
    g.add(liquid, glass);
  }
  for (const lb of spec.labels ?? []) g.add(labelBand(p, lb));
  // Bouchon
  const top = p.at(-1);
  const cap = spec.cap ?? {};
  const capH = cap.kind === 'cork' ? 0.07 : 0.09;
  const capM = new THREE.Mesh(new THREE.CylinderGeometry(top[1] * 1.12, top[1] * 1.12, capH, 16), new THREE.MeshStandardMaterial({ color: cap.color ?? '#222', roughness: cap.kind === 'cork' ? 0.9 : 0.35, metalness: cap.kind === 'cork' ? 0 : 0.4 }));
  capM.position.y = top[0] + capH / 2 - 0.01; capM.castShadow = true;
  g.add(capM);
  if (cap.band) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(top[1] * 1.14, top[1] * 1.14, 0.02, 16), new THREE.MeshStandardMaterial({ color: cap.band, metalness: 0.6, roughness: 0.3 }));
    band.position.y = top[0] - 0.005; g.add(band);
  }
  return g;
}

/** Étiquette : la fonction de dessin du sprite peinte sur un morceau de cylindre, face à la caméra. */
function labelBand(p, lb) {
  const y0 = lb.y0, y1 = lb.y1, mid = (y0 + y1) / 2;
  const r = widthAt(p, mid) + 0.004;
  const arc = 2.3; // radians couverts
  const w = 256, hh = Math.max(32, Math.round((w * (y1 - y0)) / (r * 2)));
  const cv = document.createElement('canvas'); cv.width = w; cv.height = hh;
  const ctx = cv.getContext('2d');
  ctx.textBaseline = 'top';
  try { lb.draw(ctx, 0, 0, w, hh); } catch { ctx.fillStyle = '#eee'; ctx.fillRect(0, 0, w, hh); }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  // Cylindre ouvert : la couture est à l'arrière (thetaStart centré sur +Z)
  const geo = new THREE.CylinderGeometry(r, r, y1 - y0, 24, 1, true, -arc / 2, arc);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, transparent: true, alphaTest: 0.05 }));
  m.position.y = mid; m.renderOrder = 3;
  return m;
}

function buildCocktail(id) {
  const spec = COCKTAILS[id], gl = GLASSES[spec.glass] ?? GLASSES.highball;
  const g = new THREE.Group();
  const k = gl.scale ?? 1;
  const p = gl.p;
  const y0 = p[0][0], yTop = p.at(-1)[0];
  const bowl = closedProfile(p);
  const glassMat = gl.copper
    ? new THREE.MeshStandardMaterial({ color: '#c8743a', metalness: 0.9, roughness: 0.3 })
    : gl.ceramic ? new THREE.MeshStandardMaterial({ color: '#b8956a', roughness: 0.6 }) : glassMaterial('#eef6f8', 0.22);
  const glass = new THREE.Mesh(lathe(bowl), glassMat);
  glass.renderOrder = 2; glass.castShadow = true;
  if (!gl.copper && !gl.ceramic) glass.name = 'glass';
  g.add(glass);
  if (gl.stem) {
    const glassSolid = glassMaterial('#eef6f8', 0.4);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, gl.stem, 10), glassSolid);
    stem.position.y = gl.stem / 2;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(gl.foot, gl.foot, 0.015, 24), glassSolid);
    foot.position.y = 0.008;
    g.add(stem, foot);
  }
  // Liquide
  const level = y0 + (yTop - y0) * (spec.fill ?? 0.8);
  const liq = new THREE.Mesh(lathe(closedProfile(p, 0.01, level)), new THREE.MeshPhysicalMaterial({
    color: spec.c, roughness: 0.2, transparent: true, opacity: 0.55 + (spec.cloudy ?? 0) * 0.4,
  }));
  liq.name = 'liquid';
  g.add(liq);
  if (spec.foam) {
    const foam = new THREE.Mesh(new THREE.CylinderGeometry(widthAt(p, level) - 0.01, widthAt(p, level) - 0.01, 0.05, 20), new THREE.MeshStandardMaterial({ color: spec.foam, roughness: 0.9 }));
    foam.position.y = level + 0.02; g.add(foam);
  }
  if (spec.ice) {
    const iceM = new THREE.MeshPhysicalMaterial({ color: '#f4fbff', roughness: 0.05, transparent: true, opacity: 0.55 });
    const n = spec.ice === 'big' ? 1 : 3;
    for (let i = 0; i < n; i++) {
      const s = spec.ice === 'big' ? widthAt(p, level) * 1.1 : 0.08;
      const cube = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), iceM);
      cube.name = 'ice';
      const a = i * 2.1;
      cube.position.set(Math.cos(a) * (n > 1 ? 0.05 : 0), level - s * 0.3, Math.sin(a) * (n > 1 ? 0.05 : 0));
      cube.rotation.set(a, a * 0.7, 0);
      g.add(cube);
    }
  }
  // Quelques garnitures simples
  const rimR = widthAt(p, yTop);
  for (const gar of spec.garnish ?? []) {
    if (gar.startsWith('straw')) {
      const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, (yTop - y0) * 0.9 + 0.2, 8), new THREE.MeshStandardMaterial({ color: gar.split(':')[1] ?? '#e33', roughness: 0.5 }));
      straw.position.set(rimR * 0.4, y0 + (yTop - y0) * 0.5 + 0.12, 0); straw.rotation.z = -0.2;
      g.add(straw);
    } else if (/lime|lemon|orange|grapefruit|cucumber|apple/i.test(gar)) {
      const col = /lime|cucumber/i.test(gar) ? '#7ab83a' : /lemon/i.test(gar) ? '#f0d84a' : /grapefruit/i.test(gar) ? '#f08a7a' : /apple/i.test(gar) ? '#d8e070' : '#f09a2a';
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 14), new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 }));
      wheel.position.set(-rimR, yTop, 0); wheel.rotation.z = Math.PI / 2.4;
      g.add(wheel);
    } else if (/cherry/i.test(gar)) {
      const ch = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8), new THREE.MeshStandardMaterial({ color: '#b0101e', roughness: 0.2 }));
      ch.position.set(rimR * 0.3, level + 0.03, 0.03); g.add(ch);
    } else if (/mint/i.test(gar)) {
      const mint = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0), new THREE.MeshStandardMaterial({ color: '#3a9a3a', roughness: 0.7, flatShading: true }));
      mint.position.set(-rimR * 0.3, level + 0.04, 0); g.add(mint);
    } else if (/pineapple/i.test(gar)) {
      const pa = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 5), new THREE.MeshStandardMaterial({ color: '#f0c43a', roughness: 0.6 }));
      pa.position.set(rimR, yTop + 0.04, 0); g.add(pa);
    }
  }
  g.scale.setScalar(k);
  const outer = new THREE.Group(); outer.add(g);
  return outer;
}
