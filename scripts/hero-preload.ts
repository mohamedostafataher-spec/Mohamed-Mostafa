/**
 * Starts the homepage's largest-contentful-paint image download with the HTML.
 *
 * The storefront is client-rendered: product images only start downloading
 * after the JS bundle is parsed and the Supabase request returns. On a slow
 * phone that pushed LCP past 11s. The prerendered HTML already contains the
 * top product card's image, so this script preloads that exact URL and marks
 * the tag eager, letting the download start at document parse time.
 */
import fs from 'fs';
import path from 'path';

function productPages(): string[] {
  const dir = path.join(process.cwd(), 'dist', 'product');
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      const nested = path.join(dir, entry.name, 'index.html');
      if (fs.existsSync(nested)) out.push(nested);
    } else if (entry.isFile() && entry.name.endsWith('.html')) {
      out.push(path.join(dir, entry.name));
    }
  }
  return out;
}

/**
 * Product pages get the same treatment as the homepage: the template's stale
 * homepage preload is dropped, the page's own hero image is rewritten to the
 * resized proxy URL and preloaded, so LCP starts at document parse instead of
 * waiting for the JS bundle and a full-size 4K original.
 */
function preloadFirstImage(file: string, width: number): boolean {
  let html = fs.readFileSync(file, 'utf-8');
  html = html.replace(/\n?\s*<link[^>]+rel="preload"[^>]+as="image"[^>]*>/g, '');

  const imgs = [...html.matchAll(/<img\s[^>]*>/g)];
  const pick = imgs.find((m) => {
    const tag = m[0];
    const src = (tag.match(/src="([^"]+)"/) || [])[1] || '';
    if (!src || /facebook\.com|google-analytics|doubleclick/.test(src)) return false;
    const w = (tag.match(/width="(\d+)"/) || [])[1];
    return !w || Number(w) >= 200;
  });
  if (!pick) return false;

  const raw = (pick[0].match(/src="([^"]+)"/) || [])[1] || '';
  let url = raw;
  if (raw.includes('supabase.co/storage/v1/object/public/')) {
    url = `https://wsrv.nl/?url=${encodeURIComponent(raw)}&w=${width}&q=78&output=webp`;
  } else if (raw.includes('wsrv.nl')) {
    // The component already asked the proxy for a size (1400 on the product hero).
    // Rebuild the proxy URL at the width this page paints on a phone. The attribute in
    // the HTML carries &amp; entities, so unescape before parsing.
    try {
      const u = new URL(raw.replace(/&amp;/g, '&'));
      const target = u.searchParams.get('url') || '';
      url = `https://wsrv.nl/?url=${encodeURIComponent(target)}&w=${width}&q=78&output=webp`;
    } catch {}
  }

  // Drop srcSet on the hero: with a responsive srcSet the browser picks its own
  // candidate (480-640w on a phone) while the preload points at another file, so the
  // page downloaded two versions of the same image. One URL for both.
  const stripped = pick[0]
    .replace(/\s+srcSet="[^"]*"/i, '')
    .replace(/\s+sizes="[^"]*"/i, '')
    .replace('loading="lazy"', 'loading="eager"')
    .replace(/\s+fetchpriority="[^"]*"/i, '')
    .replace(`src="${raw}"`, `src="${url}"`);
  html = html.replace(pick[0], stripped);

  // Product pages keep the hero preload but not at fetchpriority=high: measured, the
  // high-priority image wins the race against the four font preloads, the Arabic face
  // lands after first paint and the footer shifts 0.14. Normal priority lets the fonts
  // arrive first while the image still starts at document parse.
  const preload = `<link rel="preload" as="image" href="${url}" />`;
  html = html.replace('</head>', `  ${preload}\n</head>`);
  fs.writeFileSync(file, html, 'utf-8');
  return true;
}

async function run() {
  const distIndex = path.join(process.cwd(), 'dist', 'index.html');
  if (!fs.existsSync(distIndex)) {
    console.log('[lcp-preload] dist/index.html not found, skipping');
    return;
  }

  // Product pages first: they ship their own hero and must not carry the homepage preload.
  const products = productPages();
  let done = 0;
  for (const file of products) {
    if (preloadFirstImage(file, 800)) done += 1;
  }
  console.log(`[lcp-preload] product pages handled: ${done}/${products.length}`);

  let html = fs.readFileSync(distIndex, 'utf-8');
  // Drop any stale image preload from the template (the old one pointed at a
  // wsrv URL the page never requests, so it downloaded a copy for nothing).
  html = html.replace(/\n?\s*<link[^>]+rel="preload"[^>]+as="image"[^>]*>/g, '');

  // Skip the Meta Pixel noscript beacon and any 1x1 tracking images.
  const imgs = [...html.matchAll(/<img\s[^>]*>/g)];
  const pick = imgs.find(m => {
    const tag = m[0];
    const src = (tag.match(/src="([^"]+)"/) || [])[1] || '';
    if (!src || /facebook\.com|google-analytics|doubleclick/.test(src)) return false;
    const w = (tag.match(/width="(\d+)"/) || [])[1];
    return !w || Number(w) >= 200;
  });
  const firstImg = pick ? [pick[0], (pick[0].match(/src="([^"]+)"/) || [])[1]] : null;
  if (!firstImg) {
    console.log('[lcp-preload] no image in the prerendered HTML, skipping');
    return;
  }

  const raw = firstImg[1];
  // React requests the wsrv-resized copy (w=480 on a phone), so the prerendered
  // tag must point at the same URL or the browser downloads the 4K original too.
  const url = raw.includes('supabase.co/storage/v1/object/public/')
    ? `https://wsrv.nl/?url=${encodeURIComponent(raw)}&w=480&q=78&output=webp`
    : raw;
  // The first prerendered card is above the fold: load it eagerly.
  html = html.replace(firstImg[0], firstImg[0]
    .replace('loading="lazy"', 'loading="eager"')
    .replace(/\s+fetchpriority="[^"]*"/i, '')
    .replace(`src="${raw}"`, `src="${url}"`));

  const preload = `<link rel="preload" as="image" href="${url}" fetchpriority="high" />`;
  html = html.replace('</head>', `  ${preload}\n</head>`);
  fs.writeFileSync(distIndex, html, 'utf-8');
  console.log('[lcp-preload] preloaded', url.slice(0, 90));
}

run();
