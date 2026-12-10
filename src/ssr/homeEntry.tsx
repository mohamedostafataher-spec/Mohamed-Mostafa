import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import HomeView from '../components/HomeView';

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

export function renderHome(payload: HomePayload): string {
  const products = payload.products || [];
  const active = products.filter((p) => p.status === 'active' || !p.status);
  const catalogPool = active.length > 0 ? active : products;
  const bestSellers = catalogPool.slice(0, 4);
  const bestIds = new Set(bestSellers.map((p) => p.id));
  const remaining = catalogPool.filter((p) => !bestIds.has(p.id));
  const newArrivals = remaining.length > 0 ? remaining : catalogPool.slice(2, 6);
  const offers = catalogPool.filter((p) => p.isDiscountActive && (p.salePriceSA || p.discountPercent > 0));
  const noop = () => {};

  return renderToStaticMarkup(
    <HelmetProvider>
      <MemoryRouter initialEntries={['/']}>
        <HomeView
          {...({
            products,
            bestSellers,
            newArrivals,
            offers,
            isLoading: false,
            favorites: [],
            toggleFavorite: noop,
            handleSelectProduct: noop,
            handleAddToCart: noop,
            setTab: noop,
            homepageSections: [],
            subscribeSuccess: false,
            subscribeEmail: '',
            setSubscribeEmail: noop,
            handleSubscribe: noop,
            settings: payload.settings || {},
          } as any)}
        />
      </MemoryRouter>
    </HelmetProvider>
  );
}
