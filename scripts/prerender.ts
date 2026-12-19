import { INFO_PAGES } from '../src/data/infoPages.js';
import { DELIVERY_CITIES, cityTitle, cityDesc } from '../src/data/deliveryCities.js';
import fs from 'fs';
import path from 'path';
import { createClient } from '@supabase/supabase-js';
import { getProductSlug } from '../src/utils/slugify.js';
import { SEED_FALLBACK_PRODUCTS } from '../src/data/fallbackProducts.js';
import dotenv from 'dotenv';

dotenv.config();

// One site-wide price. Mirrors SITE_PRICE_SA in src/services/db.ts (importing that module would pull the Supabase client in at build time).
const SITE_PRICE_SA = 99;

const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || 'https://fwadgmhabzaudusxghnh.supabase.co';
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || 'sb_publishable_pYBVo5mba3tEpuMDxUlt6g_3aCk67gj';

const supabase = createClient(supabaseUrl, supabaseKey);
const BASE_URL = 'https://sulta.vercel.app';

function cleanImgUrl(url: any): string {
  if (!url || typeof url !== 'string' || url.trim() === '') {
    return '/img/sulta_default_1_1781140865386.webp';
  }
  return url.trim();
}

function truncateWordBoundary(text: string, maxLen = 154): string {
  if (!text || text.length <= maxLen) return text || '';
  const sub = text.substring(0, maxLen);
  const lastSpace = sub.lastIndexOf(' ');
  return (lastSpace > 0 ? sub.substring(0, lastSpace) : sub).trim();
}

function buildPageHtml(
  template: string,
  routePath: string,
  meta: {
    title: string;
    description: string;
    image?: string;
    type?: string;
    noindex?: boolean;
    jsonLd?: any[];
    bodyHtml?: string;
    lang?: string;
    dir?: string;
    locale?: string;
  }
): string {
  const cleanPath = routePath.split('?')[0].trim().replace(/^\/+/, '').replace(/\/+$/, '');
  const fullUrl = cleanPath ? `${BASE_URL}/${cleanPath}` : BASE_URL;
  
  const pageTitle = meta.title || 'بيجامات نسائية قطنية ومريحة في السعودية | سولته';
  const pageDesc = truncateWordBoundary(meta.description || 'تسوقي بيجامات نسائية قطنية ومريحة في السعودية من متجر سولته. أقمشة قطن ناعم وكوريشة بمقاس واحد 45-80 كجم مع توصيل سريع.');
  const rawImage = meta.image || '/img/sulta_hero_banner_real.webp';
  const absImage = rawImage.startsWith('http') ? rawImage : `${BASE_URL}${rawImage.startsWith('/') ? '' : '/'}${rawImage}`;

  let html = template;

  // Clean out template defaults to avoid duplicate canonical / description / OG tags
  html = html.replace(/<title>.*?<\/title>/gi, '');
  html = html.replace(/<meta\s+name=["']description["'][^>]*>/gi, '');
  html = html.replace(/<link\s+rel=["']canonical["'][^>]*>/gi, '');
  html = html.replace(/<meta\s+property=["']og:title["'][^>]*>/gi, '');
  html = html.replace(/<meta\s+property=["']og:description["'][^>]*>/gi, '');
  html = html.replace(/<meta\s+property=["']og:url["'][^>]*>/gi, '');
  html = html.replace(/<meta\s+property=["']og:type["'][^>]*>/gi, '');
  html = html.replace(/<meta\s+property=["']og:site_name["'][^>]*>/gi, '');
  html = html.replace(/<meta\s+name=["']twitter:title["'][^>]*>/gi, '');
  html = html.replace(/<meta\s+name=["']twitter:description["'][^>]*>/gi, '');
  html = html.replace(/<meta\s+property=["']og:locale["'][^>]*>/gi, '');

  if (meta.lang) {
    html = html.replace(/<html[^>]*>/i, `<html lang="${meta.lang}" dir="${meta.dir || 'ltr'}">`);
  }

  if (meta.noindex) {
    html = html.replace(/<meta\s+name=["']robots["'][^>]*>/gi, '');
  }

  const headTags = [
    `<title>${pageTitle}</title>`,
    `<meta name="description" content="${pageDesc}" />`,
    `<link rel="canonical" href="${fullUrl}" />`,
    `<meta property="og:type" content="${meta.type || 'website'}" />`,
    `<meta property="og:title" content="${pageTitle}" />`,
    `<meta property="og:description" content="${pageDesc}" />`,
    `<meta property="og:url" content="${fullUrl}" />`,
    `<meta property="og:site_name" content="سولته" />`,
    `<meta property="og:locale" content="${meta.locale || 'ar_SA'}" />`,
    `<meta property="og:image" content="${absImage}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:type" content="${absImage.endsWith('.webp') ? 'image/webp' : 'image/jpeg'}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${pageTitle}" />`,
    `<meta name="twitter:description" content="${pageDesc}" />`,
    `<meta name="twitter:image" content="${absImage}" />`
  ];

  if (!meta.noindex) {
    const isEnglishPage = cleanPath === 'en';
    const alternates = isEnglishPage
      ? [
          { hreflang: 'en', href: `${BASE_URL}/en` },
          { hreflang: 'ar', href: BASE_URL },
          { hreflang: 'x-default', href: BASE_URL }
        ]
      : [
          { hreflang: 'ar', href: fullUrl },
          { hreflang: 'en', href: `${BASE_URL}/en` },
          { hreflang: 'x-default', href: fullUrl }
        ];
    alternates.forEach(alt => {
      headTags.push(`<link rel="alternate" hreflang="${alt.hreflang}" href="${alt.href}" />`);
    });
  }

  if (meta.noindex) {
    headTags.push(`<meta name="robots" content="noindex, nofollow" />`);
  }

  if (meta.jsonLd && meta.jsonLd.length > 0) {
    meta.jsonLd.forEach(schema => {
      headTags.push(`<script type="application/ld+json">${JSON.stringify(schema)}</script>`);
    });
  }

  html = html.replace('</head>', `  ${headTags.join('\n  ')}\n</head>`);

  if (meta.bodyHtml) {
    if (html.includes('<div id="root"></div>')) {
      html = html.replace('<div id="root"></div>', `<div id="root">${meta.bodyHtml}</div>`);
    } else {
      html = html.replace(/<div id="root">[\s\S]*?<\/div>/i, `<div id="root">${meta.bodyHtml}</div>`);
    }
  }

  return html;
}

// Builds FAQPage JSON-LD from <details><summary>Q</summary><p>A</p></details> blocks in a hand-written page body.
function extractFaqJsonLd(bodyHtml?: string): any[] {
  if (!bodyHtml) return [];
  const items: any[] = [];
  const re = /<details[^>]*>\s*<summary[^>]*>([\s\S]*?)<\/summary>\s*<p[^>]*>([\s\S]*?)<\/p>\s*<\/details>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(bodyHtml)) !== null) {
    const q = m[1].replace(/<[^>]+>/g, '').trim();
    const a = m[2].replace(/<[^>]+>/g, '').trim();
    if (q && a) items.push({ "@type": "Question", "name": q, "acceptedAnswer": { "@type": "Answer", "text": a } });
  }
  return items.length > 0 ? [{ "@context": "https://schema.org", "@type": "FAQPage", "mainEntity": items }] : [];
}

async function runPrerender() {
  console.log('[Prerender] Starting static HTML generation...');

  const distDir = path.resolve(process.cwd(), 'dist');
  const templatePath = path.join(distDir, 'index.html');

  if (!fs.existsSync(templatePath)) {
    console.error('[Prerender] ERROR: dist/index.html does not exist. Run vite build first.');
    process.exit(1);
  }

  const template = fs.readFileSync(templatePath, 'utf-8');

  let rawProducts: any[] = [];
  try {
    const { data, error } = await supabase.from('products').select('*');
    if (!error && data && data.length > 0) {
      rawProducts = data.filter((p: any) => p.status !== 'archived');
      console.log(`[Prerender] Fetched ${rawProducts.length} active products from Supabase.`);
    } else if (error) {
      console.warn('[Prerender] Supabase fetch warning, using fallback products:', error.message);
    }
  } catch (err) {
    console.warn('[Prerender] Supabase product fetch warning:', err);
  }

  if (rawProducts.length === 0) {
    rawProducts = SEED_FALLBACK_PRODUCTS.filter((p: any) => p.status !== 'archived');
    console.log(`[Prerender] Using ${rawProducts.length} seed fallback active products.`);
  }

  if (!rawProducts || rawProducts.length === 0) {
    console.error('[Prerender] FATAL: 0 products found. Halting build.');
    process.exit(1);
  }

  // ---- Homepage markup rendered at build time from the real catalogue ----
  // The client seeds its product state from the payload below, so the HTML and the
  // first client render are built from identical data and nothing shifts on mount.
  let homeSsrHtml = '';
  let homePayloadJson = '';
  // Kept outside the try so the product loop below can render its own routes with the
  // same payload and the same renderer.
  let ssrMod: any = null;
  let basePayload: any = null;
  try {
    const ssrPath = path.join(process.cwd(), '.ssr-out', 'homeEntry.js');
    if (!fs.existsSync(ssrPath)) throw new Error('.ssr-out/homeEntry.js not found - run the SSR build before prerender');
    const { pathToFileURL } = await import('node:url');
    const ssr: any = await import(pathToFileURL(ssrPath).href);
    ssrMod = ssr;
    const payload = await ssr.buildHomePayload(rawProducts);
    basePayload = payload;
    homeSsrHtml = await ssr.renderApp(payload);
    homePayloadJson = JSON.stringify(payload).replace(/</g, '\\u003c');
    console.log(`[Prerender] Homepage markup: ${homeSsrHtml.length} chars, ${payload.products.length} products in payload (${homePayloadJson.length} chars).`);
    console.log(`[Prerender] Payload datasets: settings=${payload.settings ? 'yes' : 'no'}, categories=${payload.categories.length}, collections=${payload.collections.length}, homepageSections=${payload.homepageSections.length}.`);
  } catch (err: any) {
    console.warn('[Prerender] Homepage SSR skipped:', err?.message || err);
  }

  // Pre-rendered Static Pages
  const staticRoutes = [
    {
      path: '',
      title: 'بيجامات نسائية قطنية ومريحة في السعودية | سولته',
      description: truncateWordBoundary('تسوقي بيجامات نسائية قطنية ومريحة في السعودية من متجر سولته. أقمشة قطن ناعم وكوريشة بمقاس واحد يناسب 45 إلى 80 كجم مع توصيل سريع وتغليف أنيق.'),
      image: '/img/sulta_hero_banner_real.webp',
      bodyHtml: `<main dir="rtl" class="max-w-7xl mx-auto px-4 py-8">
        <h1 class="text-3xl sm:text-4xl font-extrabold text-center my-6 text-gray-900">بيجامات نسائية قطنية ومريحة في السعودية — متجر سولته</h1>
        <div class="text-center text-gray-600 max-w-3xl mx-auto mb-8 text-sm sm:text-base leading-relaxed">
          <p>
            مرحباً بكِ في سولته، وجهتكِ الأولى لاختيار البيجامات النسائية القطنية في السعودية. نختار لكِ خامات القطن المريح عالي التهوية والقطن الكوريشة الناعم بقصّات أنثوية مريحة للمنزل والنوم. تتوفر تشكيلتنا بمقاس واحد عملي يناسب الأوزان من 45 إلى 80 كيلو مع شحن سريع وتوصيل لجميع مناطق المملكة.
          </p>
        </div>
        <section class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
          ${rawProducts.map((p: any) => {
            const slug = getProductSlug({ id: p.id, nameEn: p.name_en || p.nameEn, nameAr: p.name_ar || p.nameAr, slug: p.slug });
            const nameAr = p.name_ar || p.nameAr || p.name;
            const price = SITE_PRICE_SA;
            const stock = Number(p.stock ?? 0);
            const material = p.material || p.fabricAr || p.fabric_ar || 'قطن ناعم ومريح';
            const imgUrl = cleanImgUrl(Array.isArray(p.images) ? p.images[0] : p.image_url);
            const imageAlt = `${nameAr} من ${material} — متجر سولته`;
            return `
            <article class="border border-gray-200 rounded-2xl p-4 bg-white shadow-xs hover:shadow-md transition-shadow">
              <a href="/product/${slug}" class="block group">
                <img src="${imgUrl}" alt="${imageAlt}" class="w-full aspect-[3/4] object-cover rounded-xl" loading="lazy" width="600" height="800" />
                <h2 class="text-lg font-bold mt-4 text-gray-900 group-hover:text-[#A44C5C] transition-colors">${nameAr}</h2>
              </a>
              <p class="text-sm text-gray-500 mt-1">${material} — وان سايز (45-80 كجم)</p>
              <div class="mt-3 flex items-center justify-between">
                <span class="text-xl font-bold text-gray-900">${price} ر.س</span>
                <span class="text-xs bg-rose-50 text-rose-700 px-2.5 py-1 rounded-full font-medium">${stock > 0 ? `متوفر (${stock} قطع)` : 'نفدت الكمية'}</span>
              </div>
            </article>
          `;
          }).join('')}
        </section>
      </main>`
    },
    {
      path: 'store',
      title: 'بيجامات نسائية قطن وملابس نوم قطنية | سولته',
      description: truncateWordBoundary('تصفحي تشكيلة بيجامات نسائية قطن وملابس نوم نسائية قطنية من متجر سولته بالسعودية. موديلات قطن كوريشة وقطن ناعم مقاس واحد 45-80 كجم مع شحن سريع.'),
      bodyHtml: `<main dir="rtl" class="max-w-7xl mx-auto px-4 py-8">
        <h1 class="text-3xl font-extrabold my-6 text-gray-900">بيجامات نسائية قطن — تشكيلة ملابس نوم قطنية من سولته</h1>
        <div class="text-gray-600 max-w-3xl mb-8 text-sm sm:text-base leading-relaxed">
          <p>
            استكشفي متجر سولته واختاري بيجامتكِ المفضلة من تشكيلة بيجامات نسائية قطن وملابس نوم قطنية مصممة لتناسب مختلف الأوقات المنزلية. تشمل التشكيلة بيجامات قطن كوريشة بطبعات زهرية وبيجامات قطن بحمالات ربط وموديلات ناعمة بمقاس واحد مريح يناسب من 45 إلى 80 كجم.
          </p>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
          ${rawProducts.map((p: any) => {
            const slug = getProductSlug({ id: p.id, nameEn: p.name_en || p.nameEn, nameAr: p.name_ar || p.nameAr, slug: p.slug });
            const nameAr = p.name_ar || p.nameAr || p.name;
            const price = SITE_PRICE_SA;
            const stock = Number(p.stock ?? 0);
            const material = p.material || p.fabricAr || p.fabric_ar || 'قطن ناعم ومريح';
            const imgUrl = cleanImgUrl(Array.isArray(p.images) ? p.images[0] : p.image_url);
            const imageAlt = `${nameAr} من ${material} — متجر سولته`;
            return `
            <article class="border border-gray-200 rounded-2xl p-4 bg-white shadow-xs hover:shadow-md transition-shadow">
              <a href="/product/${slug}" class="block group">
                <img src="${imgUrl}" alt="${imageAlt}" class="w-full aspect-[3/4] object-cover rounded-xl" loading="lazy" width="600" height="800" />
                <h2 class="text-lg font-bold mt-3 text-gray-900 group-hover:text-[#A44C5C] transition-colors">${nameAr}</h2>
              </a>
              <p class="text-sm text-gray-500 mt-1">${material}</p>
              <div class="mt-2 flex items-center justify-between">
                <span class="text-lg font-bold text-gray-900">${price} ر.س</span>
                <span class="text-xs text-rose-600 font-medium">${stock > 0 ? `متوفر (${stock} قطع)` : 'نفدت الكمية'}</span>
              </div>
            </article>
          `;
          }).join('')}
        </div>
      </main>`
    },
    {
      path: 'new-arrivals',
      title: 'أحدث بيجامات نسائية قطنية وصل حديثًا | سولته',
      description: truncateWordBoundary('اكتشفي أحدث تصاميم ملابس النوم والبيجامات النسائية القطنية التي وصلت حديثاً إلى متجر سولته بالسعودية بمقاس واحد يناسب 45-80 كجم.'),
      bodyHtml: `<main dir="rtl" class="max-w-7xl mx-auto px-4 py-8">
        <h1 class="text-3xl font-extrabold my-6 text-gray-900">أحدث البيجامات النسائية القطنية من سولته</h1>
        <p class="text-gray-600 max-w-2xl mb-8 leading-relaxed">
          وصل حديثاً إلى متجر سولته: أحدث موديلات البيجامات النسائية بأقمشة قطنية ناعمة ومقاس وان سايز يناسب الأوزان من 45 إلى 80 كيلو. تسوقي أحدث الإضافات بكميات محدودة لضمان التميز.
        </p>
        <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
          ${rawProducts.slice(0, 6).map((p: any) => {
            const slug = getProductSlug({ id: p.id, nameEn: p.name_en || p.nameEn, nameAr: p.name_ar || p.nameAr, slug: p.slug });
            const nameAr = p.name_ar || p.nameAr || p.name;
            const price = SITE_PRICE_SA;
            const material = p.material || p.fabricAr || p.fabric_ar || 'قطن ناعم ومريح';
            const imgUrl = cleanImgUrl(Array.isArray(p.images) ? p.images[0] : p.image_url);
            return `
            <article class="border border-gray-200 rounded-2xl p-4 bg-white shadow-xs">
              <a href="/product/${slug}" class="block group">
                <img src="${imgUrl}" alt="${nameAr}" class="w-full aspect-[3/4] object-cover rounded-xl" loading="lazy" />
                <h2 class="text-lg font-bold mt-3 text-gray-900 group-hover:text-[#A44C5C]">${nameAr}</h2>
              </a>
              <p class="text-sm text-gray-500 mt-1">${material}</p>
              <span class="text-lg font-bold text-gray-900 mt-2 block">${price} ر.س</span>
            </article>
          `;
          }).join('')}
        </div>
      </main>`
    },
    {
      path: 'best-sellers',
      title: 'بيجامات نسائية قطن الأكثر طلباً ومبيعاً | سولته',
      description: truncateWordBoundary('تسوقي أكثر موديلات البيجامات النسائية القطنية طلباً في متجر سولته بالسعودية. خامات قطن ناعم ومقاس واحد مريح 45-80 كجم.'),
      bodyHtml: `<main dir="rtl" class="max-w-7xl mx-auto px-4 py-8">
        <h1 class="text-3xl font-extrabold my-6 text-gray-900">بيجامات نسائية قطن الأكثر طلباً — متجر سولته</h1>
        <p class="text-gray-600 max-w-2xl mb-8 leading-relaxed">
          القطع الأكثر طلباً وإعجاباً من عميلات سولته في السعودية: بيجامات قطن ناعم وقطن كوريشة بتصاميم مريحة ومقاس واحد انسيابي يناسب من 45 إلى 80 كيلو.
        </p>
        <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
          ${rawProducts.filter((p: any) => p.is_best_seller || p.isBestSeller || true).slice(0, 6).map((p: any) => {
            const slug = getProductSlug({ id: p.id, nameEn: p.name_en || p.nameEn, nameAr: p.name_ar || p.nameAr, slug: p.slug });
            const nameAr = p.name_ar || p.nameAr || p.name;
            const price = SITE_PRICE_SA;
            const material = p.material || p.fabricAr || p.fabric_ar || 'قطن ناعم ومريح';
            const imgUrl = cleanImgUrl(Array.isArray(p.images) ? p.images[0] : p.image_url);
            return `
            <article class="border border-gray-200 rounded-2xl p-4 bg-white shadow-xs">
              <a href="/product/${slug}" class="block group">
                <img src="${imgUrl}" alt="${nameAr}" class="w-full aspect-[3/4] object-cover rounded-xl" loading="lazy" />
                <h2 class="text-lg font-bold mt-3 text-gray-900 group-hover:text-[#A44C5C]">${nameAr}</h2>
              </a>
              <p class="text-sm text-gray-500 mt-1">${material}</p>
              <span class="text-lg font-bold text-gray-900 mt-2 block">${price} ر.س</span>
            </article>
          `;
          }).join('')}
        </div>
      </main>`
    },
    {
      path: 'offers',
      title: 'عروض وتخفيضات بيجامات نسائية قطن | سولته',
      description: truncateWordBoundary('عروض وتخفيضات حصرية على تشكيلة بيجامات نسائية قطن من متجر سولته بالسعودية. تسوقي بأفضل الأسعار مع توصيل سريع.'),
      bodyHtml: `<main dir="rtl" class="max-w-7xl mx-auto px-4 py-8">
        <h1 class="text-3xl font-extrabold my-6 text-gray-900">عروض وتخفيضات البيجامات النسائية القطنية — سولته</h1>
        <p class="text-gray-600 max-w-2xl mb-8 leading-relaxed">
          استفيدي من عروض وتخفيضات سولته على تشكيلة البيجامات النسائية القطنية المريحة. جميع القطع بمقاس وان سايز 45-80 كجم مع خيارات دفع آمنة وتوصيل موثوق.
        </p>
        <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
          ${rawProducts.map((p: any) => {
            const slug = getProductSlug({ id: p.id, nameEn: p.name_en || p.nameEn, nameAr: p.name_ar || p.nameAr, slug: p.slug });
            const nameAr = p.name_ar || p.nameAr || p.name;
            const price = SITE_PRICE_SA;
            const material = p.material || p.fabricAr || p.fabric_ar || 'قطن ناعم ومريح';
            const imgUrl = cleanImgUrl(Array.isArray(p.images) ? p.images[0] : p.image_url);
            return `
            <article class="border border-gray-200 rounded-2xl p-4 bg-white shadow-xs">
              <a href="/product/${slug}" class="block group">
                <img src="${imgUrl}" alt="${nameAr}" class="w-full aspect-[3/4] object-cover rounded-xl" loading="lazy" />
                <h2 class="text-lg font-bold mt-3 text-gray-900 group-hover:text-[#A44C5C]">${nameAr}</h2>
              </a>
              <p class="text-sm text-gray-500 mt-1">${material}</p>
              <span class="text-lg font-bold text-gray-900 mt-2 block">${price} ر.س</span>
            </article>
          `;
          }).join('')}
        </div>
      </main>`
    },
    {
      path: 'about',
      title: 'عن متجر سولته للبيجامات النسائية | قصتنا',
      description: truncateWordBoundary('تعرفي على متجر سولته السعودي المتخصص في أزياء النوم والبيجامات النسائية القطنية المريحة بمقاس وان سايز يناسب من 45 إلى 80 كجم.'),
      bodyHtml: `<main dir="rtl" class="max-w-4xl mx-auto px-4 py-12">
        <h1 class="text-3xl sm:text-4xl font-extrabold text-gray-900 mb-6 text-center">عن متجر سولته لأزياء النوم والبيجامات النسائية</h1>
        <div class="prose prose-lg text-gray-700 leading-relaxed space-y-4">
          <p>
            تأسس متجر سولته في المملكة العربية السعودية برؤية تركز على تقديم بيجامات وملابس نوم نسائية تجمع بين النعومة الفائقة، والأناقة الهادئة، والراحة اليومية داخل المنزل.
          </p>
          <p>
            نعتمد في خاماتنا على القطن الطبيعي المعالج والقطن الكوريشة خفيف الوزن عالي التهوية ليضمن راحة البشرة طوال الليل وأثناء جلسات البيت المريحة.
          </p>
          <p>
            تعتمد تشكيلتنا نظام المقاس الموحد (وان سايز) المدروس بعناية ليناسب الأوزان من 45 إلى 80 كجم بقصّات مرنة ومريحة بدون أي ضغط.
          </p>
          <div class="mt-8 pt-6 border-t border-gray-200 text-center">
            <a href="/store" class="inline-block bg-[#A44C5C] text-white font-bold px-8 py-3 rounded-xl hover:bg-[#8e3f4d] transition-colors">
              تصفحي تشكيلة البيجامات
            </a>
          </div>
        </div>
      </main>`
    },
    {
      path: 'faq',
      title: 'الأسئلة الشائعة حول المقاسات والخامات والتوصيل | سولته',
      description: truncateWordBoundary('إجابات شاملة حول مقاسات بيجامات سولته (45-80 كجم)، خامات القطن وطرق الغسيل، الشحن لمدن السعودية وسياسة الاستبدال.'),
      bodyHtml: `<main dir="rtl" class="max-w-4xl mx-auto px-4 py-12">
        <h1 class="text-3xl font-extrabold text-gray-900 mb-8 text-center">الأسئلة الشائعة حول بيجامات سولته النسائية</h1>
        <div class="space-y-4">
          <details class="border border-gray-200 rounded-xl p-4 bg-white" open>
            <summary class="font-bold text-gray-900 cursor-pointer">ما هو نظام المقاس في بيجامات سولته؟</summary>
            <p class="mt-2 text-gray-600 leading-relaxed text-sm">تتوفر قطع سولته بنظام المقاس الموحد (One Size) الانسيابي والمريح، وهو مصمم بقصّة مرنة ومدروسة تناسب الأوزان من 45 إلى 80 كجم.</p>
          </details>
          <details class="border border-gray-200 rounded-xl p-4 bg-white">
            <summary class="font-bold text-gray-900 cursor-pointer">ما هي خامات البيجامات المستخدمة؟</summary>
            <p class="mt-2 text-gray-600 leading-relaxed text-sm">نستخدم خامات قطنية مريحة تشمل القطن الناعم المبرد والقطن الكوريشة خفيف الوزن عالي التهوية اللطيف على البشرة.</p>
          </details>
          <details class="border border-gray-200 rounded-xl p-4 bg-white">
            <summary class="font-bold text-gray-900 cursor-pointer">كيف أحافظ على البيجامة أثناء الغسيل؟</summary>
            <p class="mt-2 text-gray-600 leading-relaxed text-sm">يُفضل غسل القطع بماء بارد وبدون مبيضات (كلور)، مع تجنب التجفيف بحرارة عالية للحفاظ على نعومة النسيج وألوانه.</p>
          </details>
          <details class="border border-gray-200 rounded-xl p-4 bg-white">
            <summary class="font-bold text-gray-900 cursor-pointer">كم مدة ورسوم التوصيل في السعودية؟</summary>
            <p class="mt-2 text-gray-600 leading-relaxed text-sm">نوفر توصيلاً سريعاً لكافة مدن المملكة خلال 2 إلى 4 أيام عمل. رسوم الشحن 40 ر.س، والشحن مجاني للطلبات فوق 299 ر.س.</p>
          </details>
        </div>
      </main>`
    },
    {
      path: 'returns',
      title: 'سياسة الاستبدال والاسترجاع | متجر سولته',
      description: truncateWordBoundary('تعرفي على شروط وسياسة الاستبدال والاسترجاع المرنة في متجر سولته خلال 14 يوماً من الاستلام مع شروط الحفاظ على جودة القطعة.'),
      bodyHtml: `<main dir="rtl" class="max-w-4xl mx-auto px-4 py-12">
        <h1 class="text-3xl font-extrabold text-gray-900 mb-6 text-center">سياسة الاستبدال والاسترجاع في متجر سولته</h1>
        <div class="bg-white border border-gray-200 rounded-2xl p-6 text-gray-700 leading-relaxed space-y-4">
          <p>
            في متجر سولته، نحرص على رضاكِ التام وراحتكِ عند التسوق. ندعم سياسة استبدال واسترجاع مرنة وفق الشروط التالية:
          </p>
          <ul class="list-disc list-inside space-y-2 text-sm">
            <li>مدة الاسترجاع والاستبدال هي 14 يوماً من تاريخ استلام الطلب.</li>
            <li>يجب أن تكون القطعة في حالتها الأصلية غير ملبوسة وبكامل بطاقاتها وتغليفها الأصلي.</li>
            <li>يتم التواصل مباشرة مع خدمة العملاء عبر الواتساب لتنسيق استلام الشحنة وإعادة المبلغ أو استبدال القطعة.</li>
          </ul>
        </div>
      </main>`
    },
    {
      path: 'blog',
      title: 'مجلة ومقالات أزياء النوم والبيجامات | سولته',
      description: truncateWordBoundary('مقالات وأدلة متخصصة في أزياء النوم، العناية بأقمشة القطن الطبيعي والقطن الكوريشة، ونصائح اختيار بيجامات وان سايز من سولته.'),
      bodyHtml: `<main dir="rtl" class="max-w-4xl mx-auto px-4 py-12">
        <h1 class="text-3xl font-extrabold text-gray-900 mb-6 text-center">مجلة سولته لأزياء النوم والراحة المنزلية</h1>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
          <article class="border border-gray-200 rounded-2xl p-6 bg-white shadow-xs">
            <h2 class="text-xl font-bold text-gray-900 mb-2"><a href="/blog/ultimate-womens-sleepwear-cotton-guide" class="hover:text-[#A44C5C]">دليل بيجامات النوم النسائية — كيف تختارين بين القطن الطبيعي والقطن الكوريشة؟</a></h2>
            <p class="text-gray-600 text-sm leading-relaxed mb-4">دليل شامل ومفصل لاختيار بيجامات النوم القطنية والقطن الكوريشة ومقاس وان سايز من دار سولته في السعودية.</p>
            <a href="/blog/ultimate-womens-sleepwear-cotton-guide" class="text-[#A44C5C] font-bold text-sm">اقرئي الدليل الكامل ←</a>
          </article>
          <article class="border border-gray-200 rounded-2xl p-6 bg-white shadow-xs">
            <h2 class="text-xl font-bold text-gray-900 mb-2"><a href="/blog/one-size-pajama-45-80-kg-guide" class="hover:text-[#A44C5C]">كيف تعرفين إن بيجامة سولته وان سايز تناسبك؟</a></h2>
            <p class="text-gray-600 text-sm leading-relaxed mb-4">بيجامات سولته بمقاس واحد (وان سايز) يناسب من 45 إلى 80 كيلو. تعرفي كيف تختارين وتتأكدين قبل الطلب.</p>
            <a href="/blog/one-size-pajama-45-80-kg-guide" class="text-[#A44C5C] font-bold text-sm">اقرئي المقال ←</a>
          </article>
          <article class="border border-gray-200 rounded-2xl p-6 bg-white shadow-xs">
            <h2 class="text-xl font-bold text-gray-900 mb-2"><a href="/blog/how-to-wash-crinkle-cotton-pajamas" class="hover:text-[#A44C5C]">طريقة غسيل بيجامة قطن كوريشة</a></h2>
            <p class="text-gray-600 text-sm leading-relaxed mb-4">تعليمات الغسيل اللطيف لبيجامات القطن الكوريشة من سولته عشان تحافظين على نعومتها وألوانها.</p>
            <a href="/blog/how-to-wash-crinkle-cotton-pajamas" class="text-[#A44C5C] font-bold text-sm">اقرئي المقال ←</a>
          </div>
          <div class="border border-gray-200 rounded-2xl p-5 bg-white">
            <h2 class="text-xl font-bold text-gray-900 mb-2"><a href="/blog/cotton-pajama-saudi-heat-guide" class="hover:text-[#A44C5C]">بيجامة القطن في حر السعودية: كيف تختارين الخامة والقصّة</a></h2>
            <p class="text-sm text-gray-600 leading-relaxed mb-3">الفرق بين القطن العادي والكوريشة، وليه القصّة الواسعة أهم من المقاس، وكيف تغسلينها في الصيف.</p>
            <a href="/blog/cotton-pajama-saudi-heat-guide" class="text-[#A44C5C] font-bold text-sm">اقرئي المقال ←</a>
          </article>
          <article class="border border-gray-200 rounded-2xl p-6 bg-white shadow-xs">
            <h2 class="text-xl font-bold text-gray-900 mb-2"><a href="/blog/order-shipping-returns-sulta-saudi" class="hover:text-[#A44C5C]">كيف تطلبين من سولته: الشحن والدفع والاسترجاع</a></h2>
            <p class="text-gray-600 text-sm leading-relaxed mb-4">كل ما تحتاجين تعرفينه قبل الطلب من سولته: الشحن داخل السعودية، طرق الدفع، الاسترجاع والاستبدال.</p>
            <a href="/blog/order-shipping-returns-sulta-saudi" class="text-[#A44C5C] font-bold text-sm">اقرئي المقال ←</a>
          </article>
        </div>
      </main>`
    },
    {
      path: 'blog/ultimate-womens-sleepwear-cotton-guide',
      title: 'دليل بيجامات النوم النسائية — قطن طبيعي وكوريشة | سولته',
      description: truncateWordBoundary('دليل شامل ومفصل لاختيار بيجامات النوم القطنية والقطن الكوريشة ومقاس وان سايز 45-80 كجم من دار سولته للأزياء في السعودية.'),
      bodyHtml: `<article dir="rtl" class="max-w-3xl mx-auto px-4 py-12">
        <h1 class="text-3xl sm:text-4xl font-extrabold text-gray-900 mb-6">دليل بيجامات النوم النسائية — كيف تختارين بين القطن الطبيعي والقطن الكوريشة؟</h1>
        <div class="prose prose-lg text-gray-700 leading-relaxed space-y-4">
          <p>تعتبر ملابس النوم والبيجامات النسائية ركيزة أساسية في جودة الراحة والاسترخاء اليومي داخل المنزل. في هذا الدليل التخصصي من دار سولته، نستعرض الفروقات الجوهرية بين القطن الطبيعي المعالج عالي النعومة وأقمشة قطن الكوريشة (Seersucker Crinkle Cotton) الباردة المقاومة للحرارة.</p>
          <h2 class="text-2xl font-bold text-gray-900 mt-6">1. ما هو قطن الكوريشة (Seersucker) ولماذا يناسب صيف السعودية؟</h2>
          <p>يتميز نسيج الكوريشة بتموجاته الطبيعية الخفيفة التي تبعد القماش عن الالتصاق المباشر بالبشرة، مما يخلق قنوات تهوية مستمرة تمنح إحساساً دائماً بالانتعاش والبرودة حتى في درجات الحرارة المرتفعة، دون الحاجة للكي المستمر.</p>
          <h2 class="text-2xl font-bold text-gray-900 mt-6">2. سر نجاح المقاس الموحد (One Size) من 45 إلى 80 كجم</h2>
          <p>صُممت بيجامات سولته بقصّة انسيابية مدروسة بعناية لتلائم الأوزان من 45 إلى 80 كجم بمرونة تامة وتمنح حرية الحركة المطلقة في أوقات النوم والاسترخاء المنزلي.</p>
          <div class="mt-8 pt-6 border-t border-gray-200">
            <a href="/store" class="inline-block bg-[#A44C5C] text-white font-bold px-8 py-3 rounded-xl hover:bg-[#8e3f4d] transition-colors">تصفحي تشكيلة بيجامات سولته الآن</a>
          </div>
        </div>
      </article>`
    },
    {
      path: 'blog/one-size-pajama-45-80-kg-guide',
      title: 'كيف تعرفين إن بيجامة سولته وان سايز تناسبك؟ | سولته',
      description: 'بيجامات سولته بمقاس واحد (وان سايز) يناسب من 45 إلى 80 كيلو. تعرفي كيف تختارين وتتأكدين قبل الطلب.',
      bodyHtml: `<article dir="rtl" class="max-w-3xl mx-auto px-4 py-12">
        <h1 class="text-3xl sm:text-4xl font-extrabold text-gray-900 mb-6">كيف تعرفين إن بيجامة سولته وان سايز تناسبك؟</h1>
        <div class="text-gray-700 leading-relaxed space-y-4">
          <p>كل بيجامات سولته بمقاس واحد (وان سايز)، وهو يناسب الوزن من 45 إلى 80 كيلو. يعني ما تحتاجين تحتارين بين S وM وL.</p>
          <h2 class="text-2xl font-bold text-gray-900 mt-6">قبل ما تطلبين</h2>
          <p>إذا وزنك بين 45 و80 كيلو، المقاس يناسبك. وإذا كنتِ قريبة من أحد الطرفين وعندك سؤال عن الطول أو القصّة، راسلينا على واتساب قبل الطلب ونرد عليك.</p>
          <h2 class="text-2xl font-bold text-gray-900 mt-6">ولو ما ناسبك المقاس؟</h2>
          <p>عندك استبدال واسترجاع خلال 14 يوم من استلام الطلب، بشرط تكون القطعة بحالتها الأصلية.</p>
          <p><a href="/size-guide" class="text-[#A44C5C] font-bold">شوفي دليل المقاسات الكامل</a></p>
        </div>
      </article>`
    },
    {
      path: 'blog/cotton-pajama-saudi-heat-guide',
      title: 'بيجامة القطن في حر السعودية: كيف تختارين الخامة والقصّة | سولته',
      description: truncateWordBoundary('دليل عملي لاختيار بيجامة قطنية تناسب جو السعودية: الفرق بين القطن العادي والكوريشة، وليه القصّة الواسعة أهم من المقاس، وكيف تغسلينها في الصيف.'),
      bodyHtml: `<article dir="rtl" class="max-w-3xl mx-auto px-4 py-12">
        <p class="text-xs text-gray-500 mb-3">فريق سولته · <time datetime="2026-12-19">2026-12-19</time></p>
        <h1 class="text-3xl sm:text-4xl font-extrabold text-gray-900 mb-6">بيجامة القطن في حر السعودية: كيف تختارين الخامة والقصّة</h1>
        <p class="text-lg font-bold text-gray-900 leading-relaxed border-r-4 border-[#A44C5C] pr-4 mb-6">للنوم في جو السعودية الحار، الأنسب بيجامة قطنية خفيفة بقصّة واسعة: القطن يمتص العرق ويسمح للهواء بالمرور، والقصّة الفضفاضة تعمل أبرد من الضيقة حتى لو كانت من نفس القماش.</p>
        <div class="text-gray-700 leading-relaxed space-y-4">
          <p>الحرارة في السعودية مش رقم واحد: الرياض جافة وجدة رطبة، والفرق بينهما يغيّر إحساسك بالقماش نفسه. اللي يريحك في الرياض قد يكون تقيلًا في جدة. المقال ده يشرح إزاي تختارين البيجامة على أساس الجو والخامة والقصّة، مش على أساس الصور بس.</p>
          <h2 class="text-2xl font-bold text-gray-900 mt-6">ليه القطن قبل أي خامة تانية؟</h2>
          <p>القطن يمتص العرق ويسمح للهواء يعدّي من خلال النسيج، فالجسم يبرد بالتبخير بدل ما يتحبس العرق. الألياف الصناعية زي البوليستر أقل في الخاصيتين، ولذلك تحسّسين بدفء أو لزوجة أكتر في الليالي الحارة.</p>
          <h2 class="text-2xl font-bold text-gray-900 mt-6">كوريشة ولا قطن عادي؟</h2>
          <p>قطن الكوريشة منسوج بطريقة تعمل تجعّدات صغيرة دائمة، وده اللي يخليه أخف على الجسم وأكثر تهوية، ومش محتاج مكواة. القطن العادي أنعم وأكثر استواءً في الملمس. الاختيار بينهما حسب إحساسك: الكوريشة للنوم في الحر، والقطن العادي لو بتحبين الملمس الأملس.</p>
          <h2 class="text-2xl font-bold text-gray-900 mt-6">القصّة أهم من المقاس</h2>
          <p>بيجامة ضيقة من قطن مش هتكون أبرد من بيجامة واسعة من نفس القماش. الاتساع يسمح بطبقة هواء بين الجسم والقماش، وده اللي يعمل الفرق في الليالي الحارة. كل بيجامات سولته بمقاس واحد يناسب من 45 إلى 80 كجم، والقصّة فيها مساحة كافية للحركة والنوم.</p>
          <h2 class="text-2xl font-bold text-gray-900 mt-6">الألوان والطبقات</h2>
          <p>الألوان الفاتحة تعكس جزءًا من حرارة الشمس لو كنتِ في مكان مكشوف، ومهمة أكتر لو البيت بيوصله شمس مباشرة. في الليل الحرارة مش فارقة كتير بين الألوان، لكن الفاتح بيبان أنضف وأسهل في الغسيل المتكرر في الصيف.</p>
          <h2 class="text-2xl font-bold text-gray-900 mt-6">الغسيل في الصيف</h2>
          <ul class="list-disc pr-6 space-y-2">
            <li>اغسلي بماء بارد أو فاتر، مش ساخن، عشان القطن ما ينكمشش.</li>
            <li>استخدمي دورة لطيفة وكيس غسيل للقطع الرقيقة.</li>
            <li>جففي في الظل، والشمس المباشرة الطويلة تضعّف النسيج.</li>
            <li>بلاش كلور أو مبيّض على القطن الملوّن.</li>
          </ul>
          <h2 class="text-2xl font-bold text-gray-900 mt-6">لو بتغيّرين البيجامة أكتر من مرة</h2>
          <p>في جدة والمناطق الرطبة، الجسم يعرق أكتر والقماش يبقى مبلول أطول. خلي عندك قطعتين على الأقل بدل قطعة واحدة، عشان كل واحدة تنشف تمامًا قبل ما تلبسيها تاني.</p>
          <h2 class="text-2xl font-bold text-gray-900 mt-6">الخلاصة</h2>
          <p>اختاري قطنًا، وخفيفًا، وواسعًا، بلون فاتح لو البيت مشع. ولو محتارة بين قطعتين، القصّة الأوسع هي اللي هتريحك أكتر في الحر.</p>
          <div class="mt-8 pt-6 border-t border-gray-200">
            <a href="/store" class="inline-block bg-[#A44C5C] text-white font-bold px-8 py-3 rounded-xl hover:bg-[#8e3f4d] transition-colors">تصفحي تشكيلة البيجامات القطنية</a>
          </div>
          <p class="text-xs text-gray-500 mt-6">المصادر: <a href="/size-guide" class="text-[#A44C5C]">دليل المقاسات</a> · <a href="/returns" class="text-[#A44C5C]">الاستبدال والاسترجاع</a></p>
        </div>
      </article>`
    },
    {
      path: 'blog/how-to-wash-crinkle-cotton-pajamas',
      title: 'طريقة غسيل بيجامة قطن كوريشة | سولته',
      description: 'تعليمات الغسيل اللطيف لبيجامات القطن الكوريشة من سولته عشان تحافظين على نعومتها وألوانها.',
      bodyHtml: `<article dir="rtl" class="max-w-3xl mx-auto px-4 py-12">
        <h1 class="text-3xl sm:text-4xl font-extrabold text-gray-900 mb-6">طريقة غسيل بيجامة قطن كوريشة</h1>
        <div class="text-gray-700 leading-relaxed space-y-4">
          <p>بيجامات سولته من قطن كوريشة ناعم. عشان تبقى ناعمة ومرتبة مع الغسيل، اتبعي هالخطوات البسيطة.</p>
          <h2 class="text-2xl font-bold text-gray-900 mt-6">الغسيل</h2>
          <ul class="list-disc list-inside space-y-2"><li>غسيل لطيف بماء بارد، وهذي تعليمات الغسيل المكتوبة في صفحة المنتج.</li><li>افصلي القطع الفاتحة (الأبيض العاجي والوردي) عن الألوان الغامقة والحمراء.</li><li>لا تتركينها مبللة لفترة طويلة داخل الغسالة أو السلة.</li></ul>
          <h2 class="text-2xl font-bold text-gray-900 mt-6">نصيحة</h2>
          <p>اقرئي تعليمات العناية في صفحة كل منتج قبل الغسيل، لأن التعليمات الخاصة بالقطعة هي الأساس.</p>
          <p><a href="/store" class="text-[#A44C5C] font-bold">تصفحي بيجامات سولته</a></p>
        </div>
      </article>`
    },
    {
      path: 'blog/order-shipping-returns-sulta-saudi',
      title: 'كيف تطلبين من سولته: الشحن والدفع والاسترجاع | سولته',
      description: 'كل ما تحتاجين تعرفينه قبل الطلب من سولته: الشحن داخل السعودية، طرق الدفع، الاسترجاع والاستبدال.',
      bodyHtml: `<article dir="rtl" class="max-w-3xl mx-auto px-4 py-12">
        <h1 class="text-3xl sm:text-4xl font-extrabold text-gray-900 mb-6">كيف تطلبين من سولته: الشحن والدفع والاسترجاع</h1>
        <div class="text-gray-700 leading-relaxed space-y-4">
          <p>هنا ملخص واضح لخطوات الطلب من سولته داخل السعودية.</p>
          <h2 class="text-2xl font-bold text-gray-900 mt-6">الشحن</h2>
          <ul class="list-disc list-inside space-y-2"><li>نوصّل لجميع مدن المملكة، والتوصيل من 2 إلى 4 أيام عمل.</li><li>الشحن 40 ر.س، ومجاني للطلبات فوق 299 ر.س.</li></ul>
          <h2 class="text-2xl font-bold text-gray-900 mt-6">الدفع</h2>
          <p>الدفع عند الاستلام أو بالتحويل البنكي.</p>
          <h2 class="text-2xl font-bold text-gray-900 mt-6">الاستبدال والاسترجاع</h2>
          <ul class="list-disc list-inside space-y-2"><li>استبدال واسترجاع خلال 14 يوم من استلام الطلب، والقطعة بحالتها الأصلية.</li><li>إذا وصلتك القطعة فيها ضرر، بلغينا خلال 48 ساعة.</li></ul>
          <p><a href="/shipping" class="text-[#A44C5C] font-bold">تفاصيل الشحن</a> · <a href="/returns" class="text-[#A44C5C] font-bold">سياسة الاسترجاع</a></p>
        </div>
      </article>`
    },
    {
      path: 'en',
      lang: 'en',
      dir: 'ltr',
      locale: 'en_US',
      title: "Sulta | Women's pajamas, delivered across Saudi Arabia",
      description: "Sulta sells women's crinkle cotton pajamas in one size (45-80 kg). Delivery across Saudi Arabia in 2-4 business days. Cash on delivery or bank transfer. 14-day returns.",
      bodyHtml: `<main dir="ltr" lang="en" class="max-w-3xl mx-auto px-4 py-12">
        <h1 class="text-3xl font-extrabold text-gray-900 mb-4">Sulta women's pajamas</h1>
        <p class="text-gray-700 mb-4">Crinkle cotton pajamas in one size (45 to 80 kg), delivered to cities across Saudi Arabia. The store itself is in Arabic.</p>
        <ul class="list-disc ps-5 text-gray-700 space-y-1 text-sm">
          <li>Delivery in 2 to 4 business days</li>
          <li>Shipping 40 SAR, free over 299 SAR</li>
          <li>Cash on delivery or bank transfer</li>
          <li>Return or exchange within 14 days of receiving your order</li>
        </ul>
        <p class="mt-4"><a href="/store" class="text-[#A44C5C] font-bold">Shop pajamas</a> | <a href="/returns" class="text-[#A44C5C] font-bold">Returns</a></p>
      </main>`
    },
    {
      path: 'gift',
      title: 'هدية بيجامة نسائية من سولته',
      description: 'اطلبي بيجامة نسائية من سولته كهدية. وان سايز يناسب من 45 إلى 80 كيلو، توصيل لجميع مدن المملكة، واستبدال خلال 14 يوم.',
      bodyHtml: `<main dir="rtl" class="max-w-3xl mx-auto px-4 py-12">
        <h1 class="text-3xl font-extrabold text-gray-900 mb-4">بيجامة هدية من سولته</h1>
        <p class="text-gray-700 mb-4">مقاس واحد يناسب من 45 إلى 80 كيلو. في الطلب اكتبي اسم وعنوان ورقم المستلمة. التوصيل 2 إلى 4 أيام عمل، والشحن 40 ر.س ومجاني فوق 299 ر.س.</p>
        <p><a href="/store" class="text-[#A44C5C] font-bold">تصفحي البيجامات</a></p>
      </main>`
    },
    ...DELIVERY_CITIES.map((c) => ({
      path: `delivery/${c.slug}`,
      title: cityTitle(c.ar),
      description: cityDesc(c.ar),
      bodyHtml: `<main dir="rtl" class="max-w-3xl mx-auto px-4 py-12">
        <h1 class="text-3xl font-extrabold text-gray-900 mb-4">بيجامات سولته مع توصيل إلى ${c.ar}</h1>
        <p class="text-gray-700 mb-4">نوصّل بيجامات سولته النسائية إلى ${c.ar} وإلى جميع مدن المملكة.</p>
        <ul class="list-disc pr-6 space-y-2 text-gray-700">
          <li>التوصيل خلال 2 إلى 4 أيام عمل.</li>
          <li>الشحن 40 ر.س، ومجاني للطلبات فوق 299 ر.س.</li>
          <li>الدفع عند الاستلام أو بالتحويل البنكي.</li>
          <li>مقاس واحد يناسب من 45 إلى 80 كيلو.</li>
          <li>استبدال واسترجاع خلال 14 يوم من الاستلام.</li>
        </ul>
        <p class="mt-4"><a href="/store" class="text-[#A44C5C] font-bold">تصفحي البيجامات</a> | <a href="/shipping" class="text-[#A44C5C] font-bold">تفاصيل الشحن</a></p>
      </main>`
    })),
    {
      path: 'blog/how-to-track-your-sulta-order',
      title: 'كيف تتبعين طلبك من سولته؟ | سولته',
      description: 'خطوات تتبع طلبك من سولته، ومتى توصل الشحنة، وكيف تتواصلين معنا إذا احتجتِ مساعدة.',
      bodyHtml: `<article dir="rtl" class="max-w-3xl mx-auto px-4 py-12">
        <h1 class="text-3xl font-extrabold text-gray-900 mb-6">كيف تتبعين طلبك من سولته؟</h1>
        <p class="text-gray-700 mb-4">بعد إرسال الطلب ادخلي صفحة تتبع الطلب واكتبي رقم الطلب. التوصيل يكون خلال 2 إلى 4 أيام عمل. إذا احتجتِ مساعدة راسلينا على واتساب 0552823677.</p>
        <p><a href="/track-order" class="text-[#A44C5C] font-bold">تتبعي طلبك</a></p>
      </article>`
    },
    {
      path: 'blog/how-to-order-from-sulta-cash-on-delivery',
      title: 'كيف تطلبين من سولته بالدفع عند الاستلام؟ | سولته',
      description: 'خطوات الطلب من سولته: اختاري القطعة، اكتبي بياناتك، وادفعي عند الاستلام أو بتحويل بنكي. التوصيل خلال 2 إلى 4 أيام عمل.',
      bodyHtml: `<article dir="rtl" class="max-w-3xl mx-auto px-4 py-12">
        <h1 class="text-3xl font-extrabold text-gray-900 mb-6">كيف تطلبين من سولته بالدفع عند الاستلام؟</h1>
        <p class="text-gray-700 mb-4">اختاري البيجامة، اكتبي الاسم ورقم الجوال والمدينة والعنوان، ثم اختاري الدفع عند الاستلام أو التحويل البنكي. التوصيل خلال 2 إلى 4 أيام عمل. الشحن 40 ر.س ومجاني للطلبات فوق 299 ر.س. استبدال واسترجاع خلال 14 يوم.</p>
        <p><a href="/shipping" class="text-[#A44C5C] font-bold">تفاصيل الشحن والتوصيل</a></p>
      </article>`
    },
    {
      path: 'blog/pajama-gift-for-her-guide',
      title: 'كيف تختارين بيجامة هدية لها؟ | سولته',
      description: 'نصائح بسيطة لاختيار بيجامة هدية من سولته: المقاس، اللون، وكيف تطلبينها وتوصل لعنوان المستلمة.',
      bodyHtml: `<article dir="rtl" class="max-w-3xl mx-auto px-4 py-12">
        <h1 class="text-3xl font-extrabold text-gray-900 mb-6">كيف تختارين بيجامة هدية لها؟</h1>
        <p class="text-gray-700 mb-4">بيجامات سولته بمقاس واحد يناسب من 45 إلى 80 كيلو. في الطلب اكتبي اسم وعنوان ورقم المستلمة. التوصيل خلال 2 إلى 4 أيام عمل، والشحن 40 ر.س ومجاني فوق 299 ر.س. الدفع عند الاستلام أو بالتحويل البنكي، والاستبدال والاسترجاع خلال 14 يوم.</p>
        <p><a href="/gift" class="text-[#A44C5C] font-bold">صفحة الهدايا</a></p>
      </article>`
    },
    { path: 'contact', title: 'اتصلي بنا | متجر سولته', description: 'تواصلي مع خدمة عملاء متجر سولته للبيجامات النسائية عبر الواتساب أو الهاتف في السعودية.', bodyHtml: `<main dir="rtl" class="max-w-3xl mx-auto px-4 py-12"><h1 class="text-3xl font-extrabold text-gray-900 mb-4">اتصلي بنا</h1><p class="text-gray-700">لأي سؤال عن طلبك أو المقاس راسلينا على واتساب <a href="https://wa.me/966552823677" class="text-[#A44C5C] font-bold">0552823677</a>.</p></main>` },
    { path: 'account', title: 'حسابي وطلباتي | متجر سولته', description: 'الملف الشخصي وإدارة وتتبع الطلبات في متجر سولته.', noindex: true, bodyHtml: '' },
    { path: 'track-order', title: 'تتبع الطلب | سولته', description: 'تتبعي حالة طلبك وشحنتك في سولته.', noindex: true, bodyHtml: '' },
    { path: 'dashboard', title: 'لوحة الإدارة | سولته', description: 'لوحة التحكم والإدارة لمتجر سولته.', noindex: true, bodyHtml: '' }
  ];

  // Category / keyword landing pages (served as real static pages so crawlers get HTTP 200, not the SPA 404)
  const categoryLandingPages = [
  {
    "path": "بيجامات-نسائية",
    "keyword": "بيجامات نسائية",
    "title": "أفضل بيجامات نسائية في السعودية | متجر سولته",
    "description": "استكشفي تشكيلتنا الواسعة من البيجامات النسائية. تصاميم عصرية، أقمشة ناعمة، ومقاسات مريحة. شحن مجاني للطلبات فوق 299 ريال."
  },
  {
    "path": "بيجامات-قطن",
    "keyword": "بيجامات قطن",
    "title": "بيجامات قطن نسائية ناعمة — راحة وأناقة | سولته",
    "description": "بيجامات قطن نسائية من سولته: قطن كوريشة ناعم، مقاس وان سايز من 45 إلى 80 كيلو، وتوصيل لجميع مدن المملكة."
  },
  {
    "path": "ملابس-نوم",
    "keyword": "ملابس نوم",
    "title": "ملابس نوم نسائية — كوليكشن الموسم | متجر سولته",
    "description": "ملابس نوم نسائية من سولته: قطن كوريشة وقطن ناعم، مقاس واحد يناسب 45-80 كيلو، وتوصيل لكل مدن المملكة خلال 2-4 أيام عمل."
  },
  {
    "path": "بيجامات-عروس",
    "keyword": "بيجامات عروس",
    "title": "بيجامات نسائية بألوان هادئة وأنثوية | سولته",
    "description": "بيجامات سولته بألوان هادئة: أبيض عاجي ووردي، بفيونكات وورد ونقاط. قطن كوريشة ناعم ومقاس وان سايز 45-80 كيلو."
  },
  {
    "path": "ملابس-استرخاء",
    "keyword": "ملابس استرخاء",
    "title": "ملابس استرخاء منزلية للنساء — راحة تامة | سولته",
    "description": "ملابس استرخاء منزلية نسائية من سولته: قصّة واسعة ومريحة، مقاس واحد 45-80 كيلو، وشحن 40 ريال ومجاني للطلبات فوق 299 ريال."
  },
  {
    "path": "تخفيضات-سولته",
    "keyword": "تخفيضات",
    "title": "تخفيضات وعروض بيجامات وملابس نوم نسائية | سولته",
    "description": "كل قطع سولته بـ99 ريال، وشحن مجاني للطلبات فوق 299 ريال، وتوصيل لكل مدن المملكة خلال 2-4 أيام عمل."
  }
];
  for (const ip of INFO_PAGES) {
    const sections = ip.sections.map(sec => `<section><h2>${sec.h2}</h2>${(sec.paras || []).map(t => `<p>${t}</p>`).join('')}${sec.list ? `<ul>${sec.list.map(t => `<li>${t}</li>`).join('')}</ul>` : ''}</section>`).join('');
    const faqHtml = ip.faqs.map(f => `<details><summary>${f.q}</summary><p>${f.a}</p></details>`).join('');
    const infoFaqJsonLd = (ip.faqs && ip.faqs.length > 0) ? {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": ip.faqs.map(f => ({
        "@type": "Question",
        "name": f.q,
        "acceptedAnswer": { "@type": "Answer", "text": f.a }
      }))
    } : null;
    staticRoutes.push({
      path: ip.path,
      title: ip.title,
      description: ip.description,
      jsonLd: infoFaqJsonLd ? [infoFaqJsonLd] : [],
      bodyHtml: `<main dir="rtl"><h1>${ip.h1}</h1><p>${ip.intro}</p>${sections}<h2>أسئلة شائعة</h2>${faqHtml}<p><a href="/store">تسوقي الآن</a> | <a href="/size-guide">دليل المقاسات</a> | <a href="/shipping">الشحن والتوصيل</a> | <a href="/returns">الاستبدال والاسترجاع</a></p></main>`
    } as any);
  }

  for (const c of categoryLandingPages) {
    const productLinks = rawProducts.map((p: any) => {
      const linkSlug = getProductSlug({ id: p.id, nameEn: p.name_en || p.nameEn, nameAr: p.name_ar || p.nameAr, slug: p.slug });
      return `${BASE_URL}/product/${linkSlug}`;
    });
    const grid = rawProducts.map((p: any) => {
      const slug = getProductSlug({ id: p.id, nameEn: p.name_en || p.nameEn, nameAr: p.name_ar || p.nameAr, slug: p.slug });
      const nameAr = p.name_ar || p.nameAr || p.name;
      const price = SITE_PRICE_SA;
      const imgUrl = cleanImgUrl(Array.isArray(p.images) ? p.images[0] : p.image_url);
      return `<article><a href="/product/${slug}"><img src="${imgUrl}" alt="${nameAr} - متجر سولته" loading="lazy" width="600" height="800" /><h2>${nameAr}</h2></a><p>${price} ر.س</p></article>`;
    }).join('');
    staticRoutes.push({
      path: c.path,
      title: c.title,
      description: c.description,
      jsonLd: [{
        "@context": "https://schema.org",
        "@type": "ItemList",
        "name": c.title.split('|')[0].trim(),
        "numberOfItems": productLinks.length,
        "itemListElement": productLinks.map((url: string, idx: number) => ({
          "@type": "ListItem",
          "position": idx + 1,
          "url": url
        }))
      }],
      bodyHtml: `<main dir="rtl"><h1>${c.title.split('|')[0].trim()}</h1><p>${c.description}</p><div>${grid}</div></main>`
    } as any);
  }

  // Articles carry a BlogPosting schema in the server HTML so answer engines read it
  // without running JavaScript. Publication dates follow the first sitemap release.
  (staticRoutes as any[]).forEach((p: any) => {
    if (typeof p.path === 'string' && p.path.indexOf('blog/') === 0) {
      const arr: any[] = Array.isArray(p.jsonLd) ? p.jsonLd : (p.jsonLd = []);
      if (!arr.some((x: any) => x && x['@type'] === 'BlogPosting')) {
        arr.push({
          "@context": "https://schema.org",
          "@type": "BlogPosting",
          "headline": String(p.title || '').split('|')[0].trim(),
          "description": p.description,
          "inLanguage": "ar",
          "datePublished": p.path === 'blog/cotton-pajama-saudi-heat-guide' ? '2026-12-19' : '2026-12-15',
          "dateModified": "2026-12-19",
          "author": { "@type": "Organization", "name": "فريق سولته", "url": BASE_URL },
          "publisher": {
            "@type": "Organization",
            "name": "سولته",
            "url": BASE_URL,
            "logo": { "@type": "ImageObject", "url": BASE_URL + "/img/sulta_hero_banner_real.webp" }
          },
          "mainEntityOfPage": { "@type": "WebPage", "@id": BASE_URL + "/" + p.path }
        });
      }
    }
  });

  for (const page of staticRoutes) {
    let pageJsonLd: any[] = (page as any).jsonLd && (page as any).jsonLd.length > 0 ? (page as any).jsonLd : extractFaqJsonLd(page.bodyHtml);
    if (!page.noindex && page.path !== '' && !pageJsonLd.some((x: any) => x && x['@type'] === 'BreadcrumbList')) {
      const crumbName = String(page.title || '').split('|')[0].trim();
      pageJsonLd = [
        {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          "itemListElement": [
            { "@type": "ListItem", "position": 1, "name": "الرئيسية", "item": BASE_URL },
            { "@type": "ListItem", "position": 2, "name": crumbName, "item": `${BASE_URL}/${page.path}` }
          ]
        },
        ...pageJsonLd
      ];
    }

    const pageHtml = buildPageHtml(template, page.path, {
      title: page.title,
      description: page.description,
      noindex: page.noindex,
      lang: (page as any).lang,
      dir: (page as any).dir,
      locale: (page as any).locale,
      jsonLd: pageJsonLd,
      bodyHtml: page.bodyHtml
    });

    // Routes React owns get the same treatment as the homepage and product pages:
    // rendered with the real app, marked, hydrated. The static template stays as fallback.
    let routeHtml = pageHtml;
    const REACT_ROUTES = new Set(['store', 'best-sellers', 'new-arrivals', 'offers']);
    if (ssrMod && basePayload && REACT_ROUTES.has(page.path)) {
      try {
        const ssrHtml = await ssrMod.renderRoute(basePayload, `/${page.path}`);
        if (ssrHtml && ssrHtml.length > 5000) {
          routeHtml = buildPageHtml(template, page.path, {
            title: page.title,
            description: page.description,
            image: (page as any).image,
            lang: (page as any).lang,
            dir: (page as any).dir,
            locale: (page as any).locale,
            jsonLd: pageJsonLd,
            bodyHtml: ssrHtml
          });
          routeHtml = routeHtml.replace('<div id="root">', '<div id="root" data-prerendered="route">');
          routeHtml = routeHtml.replace('</body>', `  <script>window.__PRERENDER__=${JSON.stringify(basePayload).replace(/</g, '\\u003c')};</script>\n</body>`);
        }
      } catch (err: any) {
        console.warn('[Prerender] route SSR skipped for', page.path, err?.message || err);
      }
    }

    if (page.path === '') {
      let homeHtml = pageHtml;
      if (homeSsrHtml) {
        homeHtml = buildPageHtml(template, '', {
          title: page.title,
          description: page.description,
          image: (page as any).image,
          jsonLd: pageJsonLd,
          bodyHtml: homeSsrHtml
        });
        homeHtml = homeHtml.replace('<div id="root">', '<div id="root" data-prerendered="home">');
        if (homePayloadJson) {
          homeHtml = homeHtml.replace('</body>', `  <script>window.__PRERENDER__=${homePayloadJson};</script>\n</body>`);
        }
      }
      fs.writeFileSync(path.join(distDir, 'index.html'), homeHtml, 'utf-8');
    } else {
      const pageDir = path.join(distDir, page.path);
      if (!fs.existsSync(pageDir)) fs.mkdirSync(pageDir, { recursive: true });
      fs.writeFileSync(path.join(pageDir, 'index.html'), routeHtml, 'utf-8');
      fs.writeFileSync(path.join(distDir, `${page.path}.html`), routeHtml, 'utf-8');
    }
  }

  // Generate dedicated, luxury branded 404.html page for Vercel and Express
  const html404 = buildPageHtml(template, '404', {
    title: 'الصفحة غير موجودة (404) | سولته',
    description: 'عذراً، الصفحة التي تبحثين عنها غير موجودة أو تم نقلها في متجر سولته للأزياء النسائية.',
    noindex: true,
    bodyHtml: `<main dir="rtl" class="min-h-[75vh] flex flex-col items-center justify-center text-center px-4 py-16 bg-[#FAF5F0] font-sans">
      <div class="max-w-md w-full bg-white p-8 sm:p-12 rounded-3xl border border-[#DF8A9D]/15 shadow-sm space-y-6">
        <span class="text-7xl font-serif font-black text-[#A44C5C]/25 block tracking-widest">404</span>
        <h1 class="text-2xl sm:text-3xl font-serif font-bold text-gray-900">الغرفة غير موجودة</h1>
        <p class="text-xs sm:text-sm text-gray-600 leading-relaxed">
          عذراً، الصفحة التي تبحثين عنها لم تعد متوفرة أو تم نقلها. تشكيلات سولته الملكية تتجدد باستمرار لتناسب ذوقكِ الرفيع.
        </p>
        <div class="flex flex-col sm:flex-row gap-3 pt-2">
          <a href="/" class="flex-1 bg-[#A44C5C] text-white py-3.5 px-6 rounded-2xl font-bold text-xs hover:bg-[#8e3f4d] transition-all shadow-sm">
            العودة للرئيسية
          </a>
          <a href="/store" class="flex-1 bg-gray-100 text-gray-900 py-3.5 px-6 rounded-2xl font-bold text-xs hover:bg-gray-200 transition-all border border-gray-200">
            تصفحي المتجر
          </a>
        </div>
        <div class="pt-6 border-t border-gray-100 flex items-center justify-center gap-4 text-xs font-semibold text-gray-500">
          <a href="/best-sellers" class="hover:text-[#A44C5C] transition-colors">الأكثر طلباً</a>
          <span>•</span>
          <a href="/new-arrivals" class="hover:text-[#A44C5C] transition-colors">وصل حديثاً</a>
          <span>•</span>
          <a href="/faq" class="hover:text-[#A44C5C] transition-colors">الأسئلة الشائعة</a>
          <span>•</span>
          <a href="/returns" class="hover:text-[#A44C5C] transition-colors">الاستبدال</a>
        </div>
      </div>
    </main>`
  });
  fs.writeFileSync(path.join(distDir, '404.html'), html404, 'utf-8');
  const publicDir = path.resolve(process.cwd(), 'public');
  fs.writeFileSync(path.join(publicDir, '404.html'), html404, 'utf-8');

  // Pre-render Active Product Pages
  let countProductPages = 0;
  for (const p of rawProducts) {
    try {
      const slug = getProductSlug({ id: p.id, nameEn: p.name_en || p.nameEn, nameAr: p.name_ar || p.nameAr, slug: p.slug });
      const nameAr = p.name_ar || p.nameAr || p.name;
      const h1Text = p.h1 || `${nameAr} — قطن وان سايز`;
      let seoTitleText = p.seo_title || p.seoTitle || `${nameAr} | سولته`;
      // Ensure the brand suffix matches 'سولته' (with هـ)
      if (seoTitleText.includes('سولتة')) {
        seoTitleText = seoTitleText.replace(/سولتة/g, 'سولته');
      } else if (!seoTitleText.includes('سولته')) {
        seoTitleText = `${seoTitleText} | سولته`;
      }
      const rawDesc = p.description_ar || p.descriptionAr || p.description || '';
      const material = p.material || p.fabricAr || p.fabric_ar || 'قطن ناعم ومريح';
      let shortDesc = truncateWordBoundary(p.short_description || p.shortDescription || rawDesc || `${nameAr} من خامة ${material}. مقاس وان سايز يناسب من 45 إلى 80 كيلو من متجر سولته.`);
      if (shortDesc.includes('سولتة')) {
        shortDesc = shortDesc.replace(/سولتة/g, 'سولته');
      }
      const price = SITE_PRICE_SA;
      const stock = Number(p.stock ?? 0);
      const careInstructions = p.care_instructions || p.washInstructionsAr || p.wash_instructions_ar || 'تُغسل بمويه باردة، ويفضّل بدون كلور، وتجنّبي الحرارة العالية.';

      const productUrlPath = `product/${slug}`;
      const fullProductUrl = `${BASE_URL}/${productUrlPath}`;

      const primaryImg = cleanImgUrl(Array.isArray(p.images) ? p.images[0] : p.image_url);
      const absImage = primaryImg.startsWith('http') ? primaryImg : `${BASE_URL}${primaryImg.startsWith('/') ? '' : '/'}${primaryImg}`;

      const fabricTag = material ? ` من ${material}` : '';
      const imageAlt = `${nameAr}${fabricTag} — متجر سولته`;

      // Schema.org Product (STRICT: Real data only, NO fake reviews, NO fake ratings)
      const productJsonLd: any = {
        "@context": "https://schema.org/",
        "@type": "Product",
        "name": nameAr,
        "image": [absImage],
        "description": shortDesc,
        "sku": p.sku || p.id,
        "brand": {
          "@type": "Brand",
          "name": "سولته"
        },
        "audience": {
          "@type": "PeopleAudience",
          "suggestedGender": "female"
        },
        "offers": {
          "@type": "Offer",
          "url": fullProductUrl,
          "priceCurrency": "SAR",
          "price": price,
          "availability": stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
          "itemCondition": "https://schema.org/NewCondition",
          "shippingDetails": [{
            "@type": "OfferShippingDetails",
            "shippingRate": { "@type": "MonetaryAmount", "value": 40, "currency": "SAR" },
            "shippingDestination": { "@type": "DefinedRegion", "addressCountry": "SA" },
            "deliveryTime": {
              "@type": "ShippingDeliveryTime",
              "handlingTime": { "@type": "QuantitativeValue", "minValue": 1, "maxValue": 3, "unitCode": "DAY" },
              "transitTime": { "@type": "QuantitativeValue", "minValue": 2, "maxValue": 4, "unitCode": "DAY" }
            }
          }],
          "hasMerchantReturnPolicy": {
            "@type": "MerchantReturnPolicy",
            "applicableCountry": "SA",
            "returnPolicyCategory": "https://schema.org/MerchantReturnFiniteReturnWindow",
            "merchantReturnDays": 14
          }
        }
      };

      if (material && typeof material === 'string' && material.trim() !== '') {
        productJsonLd.material = material.trim();
      }

      const sizeStr = p.size_info || (p.sizes && Array.isArray(p.sizes) && p.sizes.length > 0 ? p.sizes.join(', ') : 'One Size (45-80 kg)');
      if (sizeStr && typeof sizeStr === 'string' && sizeStr.trim() !== '') {
        productJsonLd.size = sizeStr.trim();
      }

      if (p.colors && Array.isArray(p.colors) && p.colors[0]?.name && typeof p.colors[0].name === 'string' && p.colors[0].name.trim() !== '') {
        productJsonLd.color = p.colors[0].name.trim();
      }

      if (p.sale_ends_at && p.compare_at_price && p.compare_at_price > price) {
        productJsonLd.offers.priceValidUntil = p.sale_ends_at;
      }

      // BreadcrumbList Schema
      const breadcrumbJsonLd = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
          {
            "@type": "ListItem",
            "position": 1,
            "name": "الرئيسية",
            "item": BASE_URL
          },
          {
            "@type": "ListItem",
            "position": 2,
            "name": "المتجر",
            "item": `${BASE_URL}/store`
          },
          {
            "@type": "ListItem",
            "position": 3,
            "name": nameAr,
            "item": fullProductUrl
          }
        ]
      };

      // FAQPage Schema
      const faqJsonLd = {
        "@context": "https://schema.org/",
        "@type": "FAQPage",
        "mainEntity": [
          {
            "@type": "Question",
            "name": "ما المقاس؟",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "وان سايز يناسب من 45 إلى 80 كيلو."
            }
          },
          {
            "@type": "Question",
            "name": "من أي خامة؟",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": material.includes('كوريشة') ? 'قطن كوريشة ناعم ومريح.' : 'قطن ناعم ومريح.'
            }
          },
          {
            "@type": "Question",
            "name": "كيف أغسلها؟",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "بمويه باردة، ويفضّل بدون كلور، مع تجنّب الحرارة العالية."
            }
          },
          {
            "@type": "Question",
            "name": "هل الكمية متوفرة؟",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": stock > 0 ? `الكمية متوفرة (${stock} قطع متبقية).` : 'نفدت الكمية حالياً.'
            }
          }
        ]
      };

      const whatsappText = encodeURIComponent(`مرحباً سولته، أود الاستفسار والطلب لمنتج: ${nameAr}\nالرابط: ${fullProductUrl}`);
      const whatsappUrl = `https://wa.me/966552823677?text=${whatsappText}`;

      const bodyHtml = `<main dir="rtl" class="max-w-6xl mx-auto px-4 py-8">
        <div class="mb-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-bold px-4 py-2.5 rounded-2xl flex items-center justify-between">
          <span>شحن مجاني لكافة مدن المملكة للطلبات فوق 299 ر.س 🇸🇦</span>
          <span class="text-emerald-600 text-xs">سولته</span>
        </div>

        <nav class="text-sm text-gray-500 mb-6" aria-label="Breadcrumb">
          <a href="/" class="hover:underline">الرئيسية</a> &gt; 
          <a href="/store" class="hover:underline">المتجر</a> &gt; 
          <span class="text-gray-900 font-medium">${nameAr}</span>
        </nav>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12">
          <div>
            <img src="${primaryImg}" alt="${imageAlt}" class="w-full aspect-[3/4] object-cover rounded-3xl shadow-sm border border-gray-100" fetchpriority="high" width="800" height="1066" />
          </div>
          
          <div class="space-y-6 text-right">
            <div>
              ${stock <= 10 && stock > 0 ? `<span class="inline-block bg-rose-50 text-rose-700 text-xs font-bold px-3 py-1 rounded-full mb-2">متبقي ${stock} قطع فقط</span>` : ''}
              ${stock === 0 ? `<span class="inline-block bg-gray-100 text-gray-600 text-xs font-bold px-3 py-1 rounded-full mb-2">نفدت الكمية</span>` : ''}
              <h1 class="text-2xl sm:text-3xl font-black text-gray-950">${h1Text}</h1>
              <div class="mt-2 flex items-center gap-3">
                <span class="text-2xl font-black text-[#A44C5C]">${price} ر.س</span>
                ${p.compare_at_price && p.compare_at_price > price && (!p.sale_ends_at || new Date(p.sale_ends_at) > new Date()) ? `<span class="text-sm text-gray-400 line-through">${p.compare_at_price} ر.س</span>` : ''}
              </div>
            </div>

            <div class="bg-gray-50 border border-gray-200 rounded-2xl p-4 space-y-2 text-sm text-gray-800">
              <p><strong>الخامة:</strong> ${material}</p>
              <p><strong>المقاس:</strong> وان سايز يناسب من 45 إلى 80 كيلو</p>
              <p><strong>طريقة الغسيل:</strong> ${careInstructions}</p>
            </div>

            <p class="text-gray-700 text-base leading-relaxed whitespace-pre-line">${rawDesc}</p>

            <div class="pt-2 text-xs text-gray-500">
              <span>تصفحي المزيد من </span>
              <a href="/store" class="text-[#A44C5C] font-bold hover:underline">تشكيلة البيجامات النسائية القطنية</a>
              <span> في متجر سولته.</span>
            </div>

            <div class="pt-2">
              <a href="${whatsappUrl}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center justify-center gap-2 w-full bg-[#25D366] hover:bg-[#20BD5A] text-white font-bold py-3.5 px-6 rounded-2xl shadow-sm transition-colors text-center text-base">
                طلب مباشر عبر واتساب
              </a>
            </div>

            <!-- Visible FAQ Accordion -->
            <div class="mt-8 pt-6 border-t border-gray-200">
              <h2 class="text-xl font-bold text-gray-900 mb-4">الأسئلة الشائعة حول هذا المنتج</h2>
              <div class="space-y-3">
                <details class="bg-white border border-gray-200 rounded-xl p-3.5" open>
                  <summary class="font-bold cursor-pointer text-gray-900">س: ما المقاس؟</summary>
                  <p class="mt-2 text-sm text-gray-700 leading-relaxed">ج: وان سايز يناسب من 45 إلى 80 كيلو.</p>
                </details>
                <details class="bg-white border border-gray-200 rounded-xl p-3.5">
                  <summary class="font-bold cursor-pointer text-gray-900">س: من أي خامة؟</summary>
                  <p class="mt-2 text-sm text-gray-700 leading-relaxed">ج: ${material.includes('كوريشة') ? 'قطن كوريشة ناعم ومريح.' : 'قطن ناعم ومريح.'}</p>
                </details>
                <details class="bg-white border border-gray-200 rounded-xl p-3.5">
                  <summary class="font-bold cursor-pointer text-gray-900">س: كيف أغسلها؟</summary>
                  <p class="mt-2 text-sm text-gray-700 leading-relaxed">ج: بمويه باردة، ويفضّل بدون كلور، مع تجنّب الحرارة العالية.</p>
                </details>
                <details class="bg-white border border-gray-200 rounded-xl p-3.5">
                  <summary class="font-bold cursor-pointer text-gray-900">س: هل الكمية متوفرة؟</summary>
                  <p class="mt-2 text-sm text-gray-700 leading-relaxed">ج: ${stock > 0 ? `الكمية متوفرة (${stock} قطع متبقية).` : 'نفدت الكمية حالياً.'}</p>
                </details>
              </div>
            </div>

            <!-- Similar products section with real links -->
            <div class="mt-8 pt-6 border-t border-gray-200">
              <h2 class="text-lg font-bold text-gray-900 mb-3">منتجات مشابهة</h2>
              <div class="grid grid-cols-2 gap-3">
                ${rawProducts.filter((sim: any) => sim.id !== p.id).slice(0, 2).map((sim: any) => {
                  const simSlug = getProductSlug({ id: sim.id, nameEn: sim.name_en || sim.nameEn, nameAr: sim.name_ar || sim.nameAr, slug: sim.slug });
                  const simName = sim.name_ar || sim.nameAr || sim.name;
                  const simMaterial = sim.material || sim.fabricAr || sim.fabric_ar || 'قطن مريح';
                  return `
                  <a href="/product/${simSlug}" class="block p-2 border border-gray-200 rounded-xl bg-gray-50 hover:bg-gray-100 transition-colors">
                    <img src="${cleanImgUrl(sim.images?.[0])}" alt="${simName} من ${simMaterial}" class="w-full aspect-[3/4] object-cover rounded-lg mb-2" loading="lazy" />
                    <span class="text-xs font-bold text-gray-900 line-clamp-1 block">${simName}</span>
                    <span class="text-xs font-bold text-[#A44C5C] mt-1 block">${SITE_PRICE_SA} ر.س</span>
                  </a>`;
                }).join('')}
              </div>
            </div>

          </div>
        </div>
      </main>`;

      const pageHtml = buildPageHtml(template, productUrlPath, {
        title: seoTitleText,
        description: shortDesc,
        image: primaryImg,
        type: 'product',
        jsonLd: [productJsonLd, breadcrumbJsonLd, faqJsonLd],
        bodyHtml
      });

      // Render this route with the real app so the shipped markup is the same tree React
      // builds on mount, then hydrate it. The static template above stays as the fallback
      // if the render throws.
      let productHtml = pageHtml;
      if (ssrMod && basePayload) {
        try {
          const seeded = (basePayload.products || []).find((pp: any) => pp.id === p.id) || null;
          if (seeded) {
            const productPayload = { ...basePayload, product: seeded };
            const ssrHtml = await ssrMod.renderProduct(productPayload, slug);
            if (ssrHtml) {
              productHtml = buildPageHtml(template, productUrlPath, {
                title: seoTitleText,
                description: shortDesc,
                image: primaryImg,
                type: 'product',
                jsonLd: [productJsonLd, breadcrumbJsonLd, faqJsonLd],
                bodyHtml: ssrHtml
              });
              // Font preloads stay for all four weights: trimming 500/600 was measured and
              // it brought the footer shift back (CLS 0.14), because those weights are set
              // above the fold on this page.
              productHtml = productHtml.replace('<div id="root">', '<div id="root" data-prerendered="product">');
              productHtml = productHtml.replace('</body>', `  <script>window.__PRERENDER__=${JSON.stringify(productPayload).replace(/</g, '\\u003c')};</script>\n</body>`);
            }
          }
        } catch (err: any) {
          console.warn('[Prerender] product SSR skipped for', slug, err?.message || err);
        }
      }

      // 1. Output to dist/product/{slug}/index.html and dist/product/{slug}.html
      const prodDirSlug = path.join(distDir, 'product', slug);
      if (!fs.existsSync(prodDirSlug)) fs.mkdirSync(prodDirSlug, { recursive: true });
      fs.writeFileSync(path.join(prodDirSlug, 'index.html'), productHtml, 'utf-8');
      fs.writeFileSync(path.join(distDir, 'product', `${slug}.html`), productHtml, 'utf-8');

      // 2. Output to dist/product/{id}/index.html for UUID direct navigation
      if (p.id) {
        const prodDirId = path.join(distDir, 'product', p.id);
        if (!fs.existsSync(prodDirId)) fs.mkdirSync(prodDirId, { recursive: true });
        fs.writeFileSync(path.join(prodDirId, 'index.html'), productHtml, 'utf-8');
        fs.writeFileSync(path.join(distDir, 'product', `${p.id}.html`), productHtml, 'utf-8');
      }

      countProductPages++;
    } catch (err) {
      console.error(`[Prerender] ERROR rendering product ID ${p.id}:`, err);
      process.exit(1);
    }
  }

  if (countProductPages === 0) {
    console.error('[Prerender] ERROR: 0 product pages generated! Failing build.');
    process.exit(1);
  }

  // Keep the product links in llms.txt in sync with the live catalogue (GEO)
  try {
    const distLlmsPath = path.join(distDir, 'llms.txt');
    const publicLlmsPath = path.join(publicDir, 'llms.txt');
    const baseLlms = fs.existsSync(distLlmsPath)
      ? fs.readFileSync(distLlmsPath, 'utf-8')
      : fs.readFileSync(publicLlmsPath, 'utf-8');
    if (!baseLlms.includes('## المنتجات')) {
      const productLines = rawProducts.map((p: any) => {
        const llmsSlug = getProductSlug({ id: p.id, nameEn: p.name_en || p.nameEn, nameAr: p.name_ar || p.nameAr, slug: p.slug });
        const llmsName = p.name_ar || p.nameAr || p.name;
        const llmsStock = Number(p.stock ?? 0);
        return `- [${llmsName}](${BASE_URL}/product/${llmsSlug}): ${SITE_PRICE_SA} ر.س، وان سايز 45-80 كجم، ${llmsStock > 0 ? 'متوفر' : 'غير متوفر حالياً'}.`;
      }).join('\n');
      fs.writeFileSync(distLlmsPath, `${baseLlms.trimEnd()}\n\n## المنتجات\n\n${productLines}\n`, 'utf-8');
      console.log(`[Prerender] llms.txt updated with ${rawProducts.length} product links.`);
    }
  } catch (err) {
    console.warn('[Prerender] llms.txt product list warning:', err);
  }

  console.log(`[Prerender] Successfully generated ${countProductPages} product pages in dist/product!`);
}

runPrerender().catch(err => {
  console.error('[Prerender] Fatal build error:', err);
  process.exit(1);
});
