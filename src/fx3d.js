// Rendu soigné : reflets d'environnement, occlusion ambiante (ombres de contact), halo des lumières,
// anticrénelage, et vent dans la végétation. La qualité baisse toute seule si l'ordinateur peine.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const SIMPLE = typeof location !== 'undefined' && new URLSearchParams(location.search).has('simple');

let envTex = null;
/** Environnement (pièce éclairée) pour les reflets du verre, du métal et du vernis. */
export function environment(renderer) {
  if (!envTex) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
  }
  return envTex;
}

/** Chaîne d'effets pour une scène et sa caméra. */
export function createFx(renderer, scene, camera, { ao = true, bloom = 0.32 } = {}) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  let gtao = null, bloomPass = null;
  if (ao && !SIMPLE) {
    gtao = new GTAOPass(scene, camera, size.x, size.y);
    gtao.blendIntensity = 0.85;
    gtao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: 12 });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    composer.addPass(gtao);
  }
  if (bloom && !SIMPLE) {
    bloomPass = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), bloom, 0.5, 2.2); // seules les vraies lumières débordent
    composer.addPass(bloomPass);
  }
  composer.addPass(new OutputPass());
  const fx = {
    composer, gtao, bloom: bloomPass,
    setSize(w, h) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); },
    render() { composer.render(); },
  };
  return fx;
}

/**
 * Qualité adaptative : si les images mettent trop longtemps, on coupe d'abord l'occlusion,
 * puis on baisse la définition. On ne remonte jamais en cours de partie (pas de clignotement).
 */
export class AdaptiveQuality {
  constructor(renderer, onChange) { this.renderer = renderer; this.onChange = onChange; this.samples = []; this.level = SIMPLE ? 2 : 0; this.cool = 3; }
  frame(ms) {
    // Onglet caché ou à-coup isolé (changement de carte, d'onglet) : on ne juge pas là-dessus
    if (document.hidden || ms > 120) return;
    if ((this.cool -= ms / 1000) > 0 || this.level >= 2) return;
    this.samples.push(ms);
    if (this.samples.length < 90) return;
    const avg = this.samples.reduce((a, b) => a + b, 0) / this.samples.length;
    this.samples = [];
    if (avg > 26) { this.level++; this.cool = 3; this.onChange(this.level); }
  }
}

// ---------- Vent ----------
export const WIND = { value: 0 };
/** Fait onduler un matériau de végétation (plus fort en haut des plantes). */
export function addWind(mat, strength = 0.05) {
  if (mat.userData.wind) return;
  mat.userData.wind = true;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = WIND;
    sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 wp = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      #else
        vec3 wp = vec3(0.0);
      #endif
      float hgt = max(position.y, 0.0);
      float sway = sin(uWind * 1.5 + wp.x * 0.7 + wp.z * 0.45) * 0.6 + sin(uWind * 3.3 + wp.x * 1.7 + wp.z) * 0.25;
      transformed.x += sway * ${strength.toFixed(3)} * hgt;
      transformed.z += cos(uWind * 1.2 + wp.z * 0.8) * ${(strength * 0.5).toFixed(3)} * hgt;`);
  };
  mat.customProgramCacheKey = () => `wind${strength}`;
  mat.needsUpdate = true;
}

// ---------- Relief du sol ----------
let groundNormal = null;
/** Petite carte de relief répétée : grain de terre et d'herbe, pour que le sol accroche la lumière. */
export function groundNormalMap() {
  if (groundNormal) return groundNormal;
  const N = 256;
  const h = new Float32Array(N * N);
  const rnd = (i) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  for (let k = 0; k < 900; k++) {
    const cx = rnd(k) * N, cy = rnd(k + 9999) * N, r = 2 + rnd(k + 5000) * 9, a = (rnd(k + 777) - 0.4) * 1.0;
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const d = Math.hypot(x - cx, y - cy) / r;
      if (d < 1) h[((y + N) % N) * N + ((x + N) % N)] += a * (1 - d * d);
    }
  }
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const hx = h[y * N + ((x + 1) % N)] - h[y * N + ((x - 1 + N) % N)];
    const hy = h[((y + 1) % N) * N + x] - h[((y - 1 + N) % N) * N + x];
    const nx = -hx * 1.5, ny = -hy * 1.5, nz = 1, l = Math.hypot(nx, ny, nz);
    const i = (y * N + x) * 4;
    img.data[i] = (nx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[i + 2] = (nz / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  groundNormal = new THREE.CanvasTexture(cv);
  groundNormal.wrapS = groundNormal.wrapT = THREE.RepeatWrapping;
  return groundNormal;
}

// ---------- Joueur jamais caché ----------
// Le décor placé entre la caméra et le joueur s'efface dans un cercle autour de lui (bord tramé, doux).
// OCC.value = (x, y en pixels du tampon d'image, profondeur du joueur 0..1) ; OCC_R = rayon (0 = inactif).
export const OCC = { value: new THREE.Vector3() };
export const OCC_R = { value: 0 };
export function addOcclusion(mat) {
  if (mat.userData.occ) return;
  mat.userData.occ = true;
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey?.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.uniforms.uOcc = OCC; sh.uniforms.uOccR = OCC_R;
    sh.fragmentShader = 'uniform vec3 uOcc;\nuniform float uOccR;\n' + sh.fragmentShader.replace('void main() {', `void main() {
      if (uOccR > 0.0) {
        float occD = length(gl_FragCoord.xy - uOcc.xy) / uOccR;
        if (occD < 1.0 && gl_FragCoord.z < uOcc.z - 0.0008) {
          float occN = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
          if (occD < 0.7 || occN > (occD - 0.7) / 0.3) discard;
        }
      }`);
  };
  mat.customProgramCacheKey = () => `${prevKey ? prevKey() : ''}|occ`;
  mat.needsUpdate = true;
}
