// Icônes Lucide (licence ISC, fichiers dans assets/icons/) dessinées sur le canvas.
// Chaque SVG est recoloré à la volée et mis en cache par couleur.
const NAMES = [
  'swords', 'backpack', 'users', 'footprints', 'save', 'book-open', 'x', 'heart', 'shopping-basket',
  'flask-conical', 'glass-water', 'citrus', 'key-round', 'archive', 'star', 'arrow-up-down', 'wine',
  'martini', 'eye', 'chevron-left', 'chevron-right', 'volume-2',
];
const sources = {};
const cache = new Map();

export async function loadIcons() {
  await Promise.all(NAMES.map(async (n) => {
    try {
      const res = await fetch(`assets/icons/${n}.svg`);
      if (res.ok) sources[n] = await res.text();
    } catch { /* icône facultative */ }
  }));
}

function image(name, color) {
  const key = `${name}|${color}`;
  if (!cache.has(key) && sources[name]) {
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
      sources[name].replace(/currentColor/g, color).replace(/width="24"/, 'width="96"').replace(/height="24"/, 'height="96"'),
    )}`;
    cache.set(key, img);
  }
  return cache.get(key);
}

export function drawIcon(ctx, name, x, y, size, color) {
  const img = image(name, color);
  if (img?.complete && img.naturalWidth) ctx.drawImage(img, x, y, size, size);
}
