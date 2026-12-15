import React from 'react';
import { renderToReadableStream } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import App from '../App';
import { dbService, cleanText, cleanImgUrl } from '../services/db';

/**
 * Mirrors the category and collection mappers in src/services/db.ts (they are
 * module-private there). They must produce the same shape the client stores,
 * otherwise the payload would not match what the client renders.
 */
function toCategory(data: any): any {
  return {
    id: data.id,
    name: cleanText(data.name),
    nameAr: cleanText(data.name_ar || data.nameAr || data.name || ''),
    nameEn: cleanText(data.name_en || data.nameEn || data.name || ''),
    slug: data.slug,
    imageUrl: cleanImgUrl(data.image_url || data.imageUrl, data.id),
  };
}

function toCollection(data: any): any {
  return {
    id: data.id,
    nameAr: cleanText(data.name_ar || data.name || ''),
    nameEn: cleanText(data.name_en || data.name || ''),
    descriptionAr: cleanText(data.description_ar || data.description || ''),
    descriptionEn: cleanText(data.description_en || data.description || ''),
    imageUrl: cleanImgUrl(data.image_url || data.imageUrl, 'collections'),
  };
}

/**
 * Normalises a Supabase product row into the shape ProductCard and the homepage
 * sections expect. The same objects are embedded in the page payload and handed
 * to the client, so the prerendered markup and the first client render are built
 * from identical data.
 */
function normalizeProduct(row: any): any {
  const rawImages = Array.isArray(row.images)
    ? row.images
    : typeof row.images === 'string' && row.images.trim()
      ? (() => { try { const p = JSON.parse(row.images); return Array.isArray(p) ? p : [p]; } catch { return [row.images]; } })()
      : [];
  const images = [row.image_url, ...rawImages].filter((v: any, i: number, a: any[]) => typeof v === 'string' && v.trim() && a.indexOf(v) === i);
  const nameAr = row.name_ar || row.nameAr || (typeof row.name === 'string' ? row.name.split(' | ')[0] : '') || 'منتج سولته';
  const nameEn = row.name_en || row.nameEn || (typeof row.name === 'string' && row.name.includes(' | ') ? row.name.split(' | ')[1] : '') || 'Sulta Product';

  return {
    ...row,
    nameAr,
    nameEn,
    name: row.name || nameAr,
    images,
    imageUrl: row.image_url || images[0] || '',
    categoryAr: row.category_ar || row.categoryAr || row.category || 'بيجامات نسائية',
    // ProductPage reads these directly; without them the product route threw during SSR
    // ("Cannot read properties of undefined (reading 'slice')") and shipped a spinner.
    descriptionAr: row.description_ar || row.descriptionAr || row.description || '',
    descriptionEn: row.description_en || row.descriptionEn || '',
    shortDescription: row.short_description || row.shortDescription || '',
    material: row.material || row.fabric_ar || row.fabricAr || '',
    colors: Array.isArray(row.colors) && row.colors.length ? row.colors : [{ name: 'Rose', hex: '#DF8A9D' }],
    sizes: Array.isArray(row.sizes) && row.sizes.length ? row.sizes : ['One Size'],
    stock: Number(row.stock ?? 0),
    price: Number(row.price_sa ?? row.price ?? 99),
    salePriceSA: row.sale_price_sa ?? row.salePriceSA ?? null,
    isDiscountActive: !!(row.is_discount_active ?? row.isDiscountActive),
    discountPercent: Number(row.discount_percent ?? row.discountPercent ?? 0),
    isBestSeller: !!(row.is_best_seller ?? row.isBestSeller),
    status: row.status || 'active',
  };
}

export interface HomePayload {
  products: any[];
  settings: any;
  categories: any[];
  collections: any[];
  homepageSections: any[];
}

/**
 * Every dataset below is loaded through the same Supabase client and the same
 * mappers the client uses, so the markup rendered here and the first client
 * render are built from one identical dataset. A failure returns the value the
 * client itself starts from, which keeps hydration honest instead of inventing data.
 */
async function loadSettings(): Promise<any> {
  try {
    return (await dbService.getSettings()) || null;
  } catch (err: any) {
    console.warn('[SSR] settings load failed:', err?.message || err);
    return null;
  }
}

async function loadCategories(): Promise<any[]> {
  try {
    const sb: any = (dbService as any).supabase;
    const { data, error } = await sb.from('categories').select('id, name, slug');
    if (!error && Array.isArray(data) && data.length > 0) return data.map(toCategory);
    const { data: prods } = await sb.from('products').select('category, category_ar');
    if (Array.isArray(prods) && prods.length > 0) {
      const names = Array.from(new Set(prods.map((p: any) => p.category_ar || p.category).filter(Boolean)));
      return names.map((name: any, idx: number) => ({
        id: `fallback-${idx}`,
        name: String(name),
        nameAr: String(name),
        nameEn: String(name),
        slug: String(name).toLowerCase().replace(/\s+/g, '-'),
        imageUrl: '',
      }));
    }
    return [];
  } catch (err: any) {
    console.warn('[SSR] categories load failed:', err?.message || err);
    return [];
  }
}

async function loadCollections(): Promise<any[]> {
  try {
    const sb: any = (dbService as any).supabase;
    const { data, error } = await sb.from('collections').select('id, name, description, image_url, created_at');
    if (error || !Array.isArray(data)) return [];
    return data.map(toCollection);
  } catch (err: any) {
    console.warn('[SSR] collections load failed:', err?.message || err);
    return [];
  }
}

async function loadHomepageSections(): Promise<any[]> {
  try {
    const sb: any = (dbService as any).supabase;
    const { data, error } = await sb.from('homepage_sections').select('*');
    if (error || !Array.isArray(data)) return [];
    return data;
  } catch (err: any) {
    console.warn('[SSR] homepage sections load failed:', err?.message || err);
    return [];
  }
}

export async function buildHomePayload(rows: any[]): Promise<HomePayload> {
  const [settings, categories, collections, homepageSections] = await Promise.all([
    loadSettings(),
    loadCategories(),
    loadCollections(),
    loadHomepageSections(),
  ]);

  return {
    products: (rows || []).map(normalizeProduct),
    settings,
    categories,
    collections,
    homepageSections,
  };
}

/**
 * Minimal browser surface so the app can render in Node. Anything the app does
 * not explicitly need answers with a no-op, which keeps render-time access safe
 * without pretending to be a real DOM.
 */
function installBrowserStubs(payload: any) {
  const g = globalThis as any;
  // Each route renders with its own payload, so an existing stub must take the new one
  // (returning early left product renders reading the homepage payload, which has no
  // product, so ProductPage fell back to its loading skeleton).
  if (g.window && g.window.__PRERENDER__) { g.window.__PRERENDER__ = payload; return; }

  const noop = () => {};
  const makeStorage = () => {
    const store: Record<string, string> = {};
    return {
      getItem: (k: string) => (k in store ? store[k] : null),
      setItem: (k: string, v: string) => { store[k] = String(v); },
      removeItem: (k: string) => { delete store[k]; },
      clear: () => { for (const k of Object.keys(store)) delete store[k]; },
      key: (i: number) => Object.keys(store)[i] ?? null,
      get length() { return Object.keys(store).length; },
    };
  };

  const stub: any = {
    __PRERENDER__: payload,
    location: { pathname: '/', search: '', hash: '', href: 'https://sulta.vercel.app/', origin: 'https://sulta.vercel.app', hostname: 'sulta.vercel.app' },
    navigator: { userAgent: 'sulta-ssr', language: 'ar', languages: ['ar'], onLine: true },
    localStorage: makeStorage(),
    sessionStorage: makeStorage(),
    innerWidth: 1280,
    innerHeight: 800,
    scrollY: 0,
    scrollX: 0,
    devicePixelRatio: 1,
    matchMedia: () => ({ matches: false, media: '', addEventListener: noop, removeEventListener: noop, addListener: noop, removeListener: noop, onchange: null, dispatchEvent: () => false }),
    requestAnimationFrame: (cb: any) => setTimeout(cb, 0),
    cancelAnimationFrame: noop,
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
  };

  const proxy = new Proxy(stub, {
    get(target, prop) {
      if (prop in target) return (target as any)[prop];
      return noop;
    },
    has() { return true; },
  });

  g.window = proxy;
  g.self = proxy;
  g.document = new Proxy({
    title: 'سولته',
    documentElement: { style: {}, lang: 'ar', dir: 'rtl' },
    body: { style: {}, classList: { add: noop, remove: noop, toggle: noop, contains: () => false }, appendChild: noop, removeChild: noop },
    head: { appendChild: noop, removeChild: noop, querySelector: () => null },
    createElement: () => ({ style: {}, setAttribute: noop, appendChild: noop, classList: { add: noop, remove: noop }, remove: noop }),
    querySelector: () => null,
    querySelectorAll: () => [],
    getElementById: () => null,
    addEventListener: noop,
    removeEventListener: noop,
    cookie: '',
    visibilityState: 'visible',
  }, {
    get(target, prop) {
      if (prop in target) return (target as any)[prop];
      return noop;
    },
    has() { return true; },
  });
}

/**
 * Renders the whole app shell (header, homepage, footer) so the HTML the browser
 * receives is the same tree React renders on mount. Card counts match because
 * both sides read the products from the payload.
 */
async function renderAt(payload: any, path: string): Promise<string> {
  installBrowserStubs(payload);

  const stream = await renderToReadableStream(
    <HelmetProvider>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </HelmetProvider>,
    { onError: (err) => { console.warn('[SSR] render error:', (err as any)?.message || err); } }
  );
  await stream.allReady;

  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let html = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    html += decoder.decode(value, { stream: true });
  }
  return html;
}

export async function renderApp(payload: HomePayload): Promise<string> {
  return renderAt(payload, '/');
}

/**
 * Renders a single product route. The payload carries the product itself as well as the
 * catalogue, so ProductPage's first client render starts from the same product the server
 * used and hydration does not swap a loading skeleton for the real page.
 */
export async function renderProduct(payload: any, slug: string): Promise<string> {
  return renderAt(payload, `/product/${slug}`);
}

/** Renders any React route (store, category, offers...) with the shared payload. */
export async function renderRoute(payload: any, path: string): Promise<string> {
  return renderAt(payload, path);
}
