import React from 'react';
import { renderToReadableStream } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import App from '../App';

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
  settings?: any;
  categories?: any[];
  collections?: any[];
}

export function buildHomePayload(rows: any[], settings?: any, categories?: any[], collections?: any[]): HomePayload {
  return {
    products: (rows || []).map(normalizeProduct),
    settings: settings || null,
    categories: categories || [],
    collections: collections || [],
  };
}

/**
 * Minimal browser surface so the app can render in Node. Anything the app does
 * not explicitly need answers with a no-op, which keeps render-time access safe
 * without pretending to be a real DOM.
 */
function installBrowserStubs(payload: any) {
  const g = globalThis as any;
  if (g.window && g.window.__PRERENDER__) return;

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
    __PRERENDER__: { products: payload.products },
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
export async function renderApp(payload: HomePayload): Promise<string> {
  installBrowserStubs(payload);

  const stream = await renderToReadableStream(
    <HelmetProvider>
      <MemoryRouter initialEntries={['/']}>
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
