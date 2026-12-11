// Prépare le dossier `dist/` servi par Vercel : le jeu tel quel + les modules three.js / zustand
// (installés par Vercel avec `npm install`, puis copiés sous dist/node_modules pour l'import map).
import { cpSync, mkdirSync, rmSync, readdirSync } from 'node:fs';

const OUT = 'dist';
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT);
const copy = (p) => cpSync(p, `${OUT}/${p}`, { recursive: true });
for (const p of ['index.html', 'src', 'build', 'assets', 'Home music.mp3', 'fight music.mp3']) copy(p);
for (const f of readdirSync('.')) if (f.endsWith('.json') && !/^(package|tsconfig)/.test(f)) copy(f);
copy('node_modules/zustand/esm');
copy('node_modules/three/build/three.module.js');
copy('node_modules/three/examples/jsm');
console.log('dist/ prêt');
