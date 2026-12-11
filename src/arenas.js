// Décors de combat, un par type de lieu. Arrière-plan flouté (profondeur de champ),
// sol en perspective et deux socles éclairés pour les bouteilles.
import { W, H } from './ui.js';

const FOE = { x: 230, y: 92 }, ME = { x: 80, y: 168 };

/** Type de décor selon la carte où le combat a lieu. */
export function arenaTheme(mapId) {
  return { bourg: 'outdoor', route: 'outdoor', supermarche: 'store', cave: 'cellar', cave_oubliee: 'cellar', distillerie: 'cellar', ruelle: 'night', bar: 'club', pena: 'cellar', palais: 'palace' }[mapId] ?? 'outdoor';
}

function blurred(ctx, px, fn) {
  ctx.save();
  ctx.filter = `blur(${px}px)`;
  fn();
  ctx.restore();
}

function rand(i, s = 0) {
  const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** Socle : ellipse de sol éclairée, ombre douce, liseré. */
function platform(ctx, { x, y }, rx, ry, top, rim, shadow = 'rgba(0,0,0,.35)') {
  const sg = ctx.createRadialGradient(x, y + 4, 2, x, y + 4, rx * 1.15);
  sg.addColorStop(0, shadow); sg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sg;
  ctx.beginPath(); ctx.ellipse(x, y + 4, rx * 1.15, ry * 1.4, 0, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createRadialGradient(x - rx * 0.2, y - ry * 0.4, 2, x, y, rx);
  g.addColorStop(0, top[0]); g.addColorStop(1, top[1]);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = rim; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
}

function outdoor(ctx, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, 120);
  sky.addColorStop(0, '#8fb4c8'); sky.addColorStop(0.7, '#d8d4bc'); sky.addColorStop(1, '#e8d8b0');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 130);
  // Soleil voilé
  const sun = ctx.createRadialGradient(250, 30, 2, 250, 30, 90);
  sun.addColorStop(0, 'rgba(255,240,200,.85)'); sun.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = sun; ctx.fillRect(0, 0, W, 140);
  blurred(ctx, 1.5, () => {
    // Collines lointaines en couches
    [['#9fb0a0', 70, 14], ['#7f9a80', 84, 18], ['#5f805a', 98, 12]].forEach(([c, base, amp], k) => {
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 8) ctx.lineTo(x, base - Math.sin(x / (60 + k * 20) + k) * amp - Math.sin(x / 23 + k * 3) * 3);
      ctx.lineTo(W, H); ctx.fill();
    });
    // Lisière d'arbres
    for (let i = 0; i < 26; i++) {
      const x = i * 13 + rand(i) * 8, y = 104 + rand(i, 1) * 4, r = 7 + rand(i, 2) * 6;
      ctx.fillStyle = rand(i, 3) > 0.5 ? '#3f6a3a' : '#355c32';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  });
  // Prairie
  const field = ctx.createLinearGradient(0, 108, 0, H);
  field.addColorStop(0, '#7a9a58'); field.addColorStop(1, '#4f7038');
  ctx.fillStyle = field; ctx.fillRect(0, 108, W, H - 108);
  ctx.strokeStyle = 'rgba(40,70,30,.35)'; ctx.lineWidth = 0.6;
  for (let i = 0; i < 160; i++) {
    const x = rand(i, 4) * W, y = 112 + rand(i, 5) ** 0.7 * (H - 112), h = 1.5 + (y - 110) / 30;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.sin(t / 900 + i) * 0.6, y - h); ctx.stroke();
  }
  platform(ctx, FOE, 56, 12, ['#9ab874', '#5f803f'], 'rgba(40,60,25,.6)');
  platform(ctx, ME, 70, 15, ['#9ab874', '#557638'], 'rgba(40,60,25,.6)');
}

function store(ctx, t) {
  ctx.fillStyle = '#e9e4da'; ctx.fillRect(0, 0, W, H);
  blurred(ctx, 2.5, () => {
    // Rayons au fond
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 40; i++) {
        const x = i * 8 + rand(i, row) * 3, y = 34 + row * 22;
        ctx.fillStyle = ['#c8a03a', '#8a1f3a', '#2e6a3a', '#3f6e95', '#d8d4cc', '#b8622a'][Math.floor(rand(i, row + 7) * 6)];
        ctx.fillRect(x, y, 6, 15);
      }
      ctx.fillStyle = '#9aa0a8'; ctx.fillRect(0, 50 + row * 22, W, 3);
    }
  });
  // Néons du plafond
  for (let i = 0; i < 4; i++) {
    const x = 20 + i * 80;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x, 6, 50, 3);
    const g = ctx.createRadialGradient(x + 25, 8, 2, x + 25, 8, 50);
    g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 25, 0, 100, 60);
  }
  // Sol carrelé en perspective
  const floor = ctx.createLinearGradient(0, 110, 0, H);
  floor.addColorStop(0, '#d8d2c6'); floor.addColorStop(1, '#bfb7a8');
  ctx.fillStyle = floor; ctx.fillRect(0, 110, W, H - 110);
  ctx.strokeStyle = 'rgba(0,0,0,.08)'; ctx.lineWidth = 0.6;
  for (let i = -10; i <= 20; i++) { ctx.beginPath(); ctx.moveTo(W / 2 + i * 12, 110); ctx.lineTo(W / 2 + i * 48, H); ctx.stroke(); }
  for (let y = 116, k = 6; y < H; y += k, k *= 1.25) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  platform(ctx, FOE, 54, 11, ['#f4f0e8', '#cfc7b8'], 'rgba(120,110,95,.5)', 'rgba(0,0,0,.18)');
  platform(ctx, ME, 68, 14, ['#f4f0e8', '#c9c0b0'], 'rgba(120,110,95,.5)', 'rgba(0,0,0,.2)');
}

function cellar(ctx, t) {
  ctx.fillStyle = '#1a1214'; ctx.fillRect(0, 0, W, H);
  blurred(ctx, 2, () => {
    // Voûtes de pierre
    for (let i = 0; i < 4; i++) {
      const x = i * 100 - 10;
      ctx.fillStyle = '#3a2e2a';
      ctx.beginPath(); ctx.moveTo(x, 120); ctx.lineTo(x, 50); ctx.arc(x + 45, 50, 45, Math.PI, 0); ctx.lineTo(x + 90, 120); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#20171a';
      ctx.beginPath(); ctx.moveTo(x + 10, 120); ctx.lineTo(x + 10, 55); ctx.arc(x + 45, 55, 35, Math.PI, 0); ctx.lineTo(x + 80, 120); ctx.closePath(); ctx.fill();
      // Tonneaux dans l'arche
      for (let b = 0; b < 2; b++) {
        ctx.fillStyle = '#5a3a22';
        ctx.beginPath(); ctx.ellipse(x + 30 + b * 30, 100, 13, 16, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(x + 30 + b * 30, 100, 9, 16, 0, 0, Math.PI * 2); ctx.stroke();
      }
    }
  });
  // Bougies
  for (const x of [52, 152, 252]) {
    const f = Math.sin(t / 90 + x) * 0.6;
    const g = ctx.createRadialGradient(x, 30, 1, x, 30, 60);
    g.addColorStop(0, 'rgba(255,180,90,.45)'); g.addColorStop(1, 'rgba(255,180,90,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 60, 0, 120, 100);
    ctx.fillStyle = '#efe6d0'; ctx.fillRect(x - 1, 32, 2, 6);
    ctx.fillStyle = '#ffcf6a'; ctx.beginPath(); ctx.ellipse(x + f * 0.3, 29.5, 1.2, 2.4, 0, 0, Math.PI * 2); ctx.fill();
  }
  const floor = ctx.createLinearGradient(0, 118, 0, H);
  floor.addColorStop(0, '#3a302a'); floor.addColorStop(1, '#241c1a');
  ctx.fillStyle = floor; ctx.fillRect(0, 118, W, H - 118);
  ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 0.7;
  for (let y = 124, k = 7; y < H; y += k, k *= 1.22) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  platform(ctx, FOE, 54, 11, ['#7a2a30', '#4a1820'], 'rgba(212,175,55,.5)');
  platform(ctx, ME, 68, 14, ['#7a2a30', '#4a1820'], 'rgba(212,175,55,.5)');
}

function night(ctx, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, 120);
  sky.addColorStop(0, '#0e1028'); sky.addColorStop(1, '#2a1e3e');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 130);
  blurred(ctx, 1.8, () => {
    for (let i = 0; i < 11; i++) {
      const x = i * 32 - 6, h = 50 + rand(i, 1) * 50;
      ctx.fillStyle = '#1a1424'; ctx.fillRect(x, 118 - h, 30, h);
      for (let wy = 118 - h + 6; wy < 112; wy += 9) for (let wx = x + 4; wx < x + 26; wx += 8) {
        if (rand(wx, wy) > 0.55) { ctx.fillStyle = 'rgba(255,205,120,.75)'; ctx.fillRect(wx, wy, 4, 5); }
      }
    }
  });
  // Bokeh de néons
  for (let i = 0; i < 16; i++) {
    const x = rand(i, 8) * W, y = 40 + rand(i, 9) * 70, r = 4 + rand(i, 10) * 10;
    const col = ['255,70,160', '60,200,255', '255,180,60', '150,110,255'][i % 4];
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${col},${0.35 + Math.sin(t / 600 + i) * 0.1})`); g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Pavés mouillés et reflets
  const floor = ctx.createLinearGradient(0, 118, 0, H);
  floor.addColorStop(0, '#2a2636'); floor.addColorStop(1, '#16131e');
  ctx.fillStyle = floor; ctx.fillRect(0, 118, W, H - 118);
  for (let i = 0; i < 6; i++) {
    const x = 20 + i * 55, col = ['255,70,160', '60,200,255', '255,180,60'][i % 3];
    const g = ctx.createLinearGradient(0, 120, 0, H);
    g.addColorStop(0, `rgba(${col},.18)`); g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g; ctx.fillRect(x, 120, 6, H - 120);
  }
  platform(ctx, FOE, 54, 11, ['#4a4458', '#2a2636'], 'rgba(255,120,190,.45)');
  platform(ctx, ME, 68, 14, ['#4a4458', '#2a2636'], 'rgba(60,200,255,.45)');
}

function club(ctx, t) {
  ctx.fillStyle = '#120a16'; ctx.fillRect(0, 0, W, H);
  // Faisceaux de projecteurs qui balayent
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ['255,60,150', '60,200,255', '140,255,140'].forEach((col, i) => {
    const a = Math.sin(t / 1300 + i * 2) * 0.5;
    const ox = 60 + i * 100;
    const g = ctx.createLinearGradient(ox, 0, ox + Math.sin(a) * 120, 140);
    g.addColorStop(0, `rgba(${col},.35)`); g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(ox - 3, 0); ctx.lineTo(ox + 3, 0);
    ctx.lineTo(ox + Math.sin(a) * 140 + 40, 150); ctx.lineTo(ox + Math.sin(a) * 140 - 40, 150); ctx.fill();
  });
  ctx.restore();
  blurred(ctx, 3, () => {
    for (let i = 0; i < 22; i++) {
      const x = rand(i, 2) * W, y = 20 + rand(i, 3) * 90, r = 3 + rand(i, 4) * 7;
      ctx.fillStyle = `hsla(${(i * 47 + t / 30) % 360},80%,65%,.35)`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  });
  // Piste de danse en perspective
  const rows = 6;
  for (let r = 0; r < rows; r++) {
    const y0 = 116 + (r * r) * 3.5, y1 = 116 + ((r + 1) * (r + 1)) * 3.5;
    for (let c = -8; c < 8; c++) {
      const sx = (y) => W / 2 + c * (12 + (y - 116) * 0.55);
      const hue = (c * 53 + r * 97 + Math.floor(t / 450) * 70) % 360;
      ctx.fillStyle = `hsla(${hue},42%,${(c + r + Math.floor(t / 450)) % 2 ? 34 : 16}%,.9)`;
      ctx.beginPath();
      ctx.moveTo(sx(y0), y0); ctx.lineTo(W / 2 + (c + 1) * (12 + (y0 - 116) * 0.55), y0);
      ctx.lineTo(W / 2 + (c + 1) * (12 + (y1 - 116) * 0.55), y1); ctx.lineTo(sx(y1), y1);
      ctx.fill();
    }
  }
  platform(ctx, FOE, 54, 11, ['#3a2a40', '#1e1426'], 'rgba(217,181,106,.6)');
  platform(ctx, ME, 68, 14, ['#3a2a40', '#1e1426'], 'rgba(217,181,106,.6)');
}

export function drawArena(ctx, theme, t) {
  ({ outdoor, store, cellar, night, club, palace: club }[theme] ?? outdoor)(ctx, t);
}
