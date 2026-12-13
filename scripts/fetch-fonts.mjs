// Materialises the self-hosted webfonts in public/fonts/ before vite build.
//
// Two sources, in order:
//   1. fonts-src/*.b64  - bytes committed to the repo as text, decoded here. Wins when present.
//   2. Google Fonts     - anything still missing is fetched from the same CSS the site used
//                         to load at runtime, so the build never depends on hand-placed binaries.
// A network failure only warns: the page then falls back to the system font, which shifts
// nothing, instead of breaking the build.
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const src = join(root, 'fonts-src');
const out = join(root, 'public', 'fonts');
if (!existsSync(out)) mkdirSync(out, { recursive: true });

let decoded = 0;
if (existsSync(src)) {
  for (const name of readdirSync(src)) {
    if (!name.endsWith('.b64')) continue;
    const b64 = readFileSync(join(src, name), 'utf8').replace(/\s+/g, '');
    const bytes = Buffer.from(b64, 'base64');
    if (bytes.length < 1000) {
      console.error(`[fonts] ${name} decoded to ${bytes.length} bytes, refusing to write`);
      process.exit(1);
    }
    writeFileSync(join(out, name.slice(0, -4)), bytes);
    decoded += 1;
  }
}
console.log(`[fonts] decoded ${decoded} file(s) from fonts-src`);

const CSS_URL = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=Inter:wght@400;500;600&display=swap';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

function localName(family, weight, range) {
  const subset = range.startsWith('U+0600-06FF') ? 'arabic' : range.startsWith('U+0000-00FF') ? 'latin' : null;
  if (!subset) return null;
  if (family.startsWith('Inter')) return subset === 'latin' ? 'inter-400-latin.woff2' : null;
  return `ibm-plex-sans-arabic-${weight}-${subset}.woff2`;
}

try {
  const css = await fetch(CSS_URL, { headers: { 'User-Agent': UA } }).then((r) => r.text());
  const blocks = css.match(/@font-face\s*\{[^}]*\}/g) || [];
  const wanted = new Map();
  for (const b of blocks) {
    const family = (b.match(/font-family:\s*'([^']+)'/) || [])[1] || '';
    const weight = (b.match(/font-weight:\s*(\d+)/) || [])[1] || '';
    const range = ((b.match(/unicode-range:\s*([^;]+);/) || [])[1] || '').trim();
    const url = (b.match(/url\((https:\/\/[^)]+\.woff2)\)/) || [])[1];
    if (!url) continue;
    const name = localName(family, weight, range);
    if (name && !wanted.has(name)) wanted.set(name, url);
  }

  let fetched = 0;
  for (const [name, url] of wanted) {
    const target = join(out, name);
    if (existsSync(target)) continue;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
    const bytes = Buffer.from(await res.arrayBuffer());
    if (bytes.length < 1000) throw new Error(`${name}: only ${bytes.length} bytes`);
    writeFileSync(target, bytes);
    fetched += 1;
    console.log(`[fonts] fetched ${name} ${bytes.length} bytes`);
  }
  console.log(`[fonts] fetched ${fetched} file(s); ${wanted.size} referenced by the stylesheet`);
} catch (err) {
  console.warn('[fonts] could not fetch from Google Fonts, continuing without them:', err?.message || err);
}
