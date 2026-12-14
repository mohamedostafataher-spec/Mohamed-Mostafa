import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  Truck, ArrowRight, ChevronRight, ChevronLeft, Sparkles, Minus, Plus, 
  ShoppingBag, Heart, MessageCircle, ShieldCheck, RefreshCw, HelpCircle, Package,
  Share2, Check, Search
} from 'lucide-react';
import { Product } from '../types';
import { getIdFromSlug, getProductSlug } from '../utils/slugify';
import ReelSlide from './ReelSlide';
import StockAlertForm from './StockAlertForm';
import { findReelForSlug, REELS_MUSIC_CREDIT } from '../data/reels';
import { dbService, cleanImgUrl } from '../services/db';
import { trackViewContent } from '../utils/analytics';
import { trackTikTokViewContent } from '../utils/tiktokPixel';
import SEO from './SEO';
import ProductReviews from './ProductReviews';
import { ProductPrice } from './ProductPrice';
import SultaImage from './SultaImage';
import { formatStockBadge } from '../utils/discountUtils';

interface ProductPageProps {
  onAddToCart: (product: Product, color: any, size: string, qty: number) => void;
  toggleFavorite: (id: string) => void;
  favorites: string[];
  settings?: any;
}

const ProductPage: React.FC<ProductPageProps> = ({ onAddToCart, toggleFavorite, favorites, settings }) => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  // The product page ships prerendered, so the first client render has to start from the
  // same product the server rendered. Without this the page mounts as a loading skeleton
  // and then swaps in the product, which is what held CLS at 0.249 on every product page.
  const seed = (typeof window !== 'undefined' ? (window as any).__PRERENDER__ : null);
  const seededProduct: Product | null = seed && seed.product ? seed.product : null;
  const seededCatalogue: Product[] = seed && Array.isArray(seed.products) ? seed.products : [];
  const [product, setProduct] = useState<Product | null>(seededProduct);
  const [allProducts, setAllProducts] = useState<Product[]>(seededCatalogue);
  const [loading, setLoading] = useState<boolean>(!seededProduct);
  const [selectedColor, setSelectedColor] = useState<any>(null);
  const [selectedSize, setSelectedSize] = useState<string>('One Size');
  const [quantity, setQuantity] = useState<number>(1);

  // Gallery & Media Interactive States
  const [activeImageIdx, setActiveImageIdx] = useState<number>(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  // Countdown timer state
  const [countdownText, setCountdownText] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  // Touch Swipe Handling for Mobile
  const touchStartX = useRef<number | null>(null);
  const touchEndX = useRef<number | null>(null);

  useEffect(() => {
    if (!slug) return;
    const id = getIdFromSlug(slug);
    
    const fetchProduct = async () => {
      if (!seededProduct) setLoading(true);
      try {
        const p = await dbService.getProductById(id);
        if (p) {
          setProduct(p);
          setSelectedColor(p.colors?.[0] || null);
          setSelectedSize('One Size');
          setActiveImageIdx(0);
          
          // Analytics
          trackViewContent(p, 'SAR');
          trackTikTokViewContent(p, 'SAR');

          // Ensure clean slug in URL
          const correctSlug = getProductSlug({ id: p.id, nameEn: p.nameEn, nameAr: p.nameAr, slug: p.slug });
          if (slug !== correctSlug && slug !== `${p.id}-${correctSlug}`) {
            navigate(`/product/${correctSlug}`, { replace: true });
          }
        } else {
          navigate('/404');
        }
      } catch (err) {
        console.error(err);
        navigate('/404');
      } finally {
        setLoading(false);
      }
    };

    fetchProduct();

    // Fetch similar products
    const unsub = dbService.subscribeProducts((prods) => {
      setAllProducts(prods.filter(item => item.status !== 'archived'));
    }, () => {});

    return () => unsub();
  }, [slug, navigate]);

  // Countdown timer effect
  useEffect(() => {
    if (!product) return;
    const discountInfo = dbService.getProductActualPrice(product, 'SA', settings);
    if (!discountInfo.hasDiscount || !discountInfo.endsAt) {
      setCountdownText('');
      return;
    }

    const updateTimer = () => {
      const target = new Date(discountInfo.endsAt!).getTime();
      const now = Date.now();
      const diff = target - now;

      if (diff <= 0) {
        setCountdownText('');
        return;
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const mins = Math.floor((diff / (1000 * 60)) % 60);
      const secs = Math.floor((diff / 1000) % 60);

      let str = '';
      if (days > 0) str += `${days} يوم و `;
      str += `${hours} ساعة و ${mins} دقيقة و ${secs} ثانية`;
      setCountdownText(str);
    };

    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [product, settings]);

  const galleryReel = product ? findReelForSlug(getProductSlug({ id: product.id, nameEn: product.nameEn, nameAr: product.nameAr, slug: product.slug })) : undefined;
  const galleryImgCount = Array.isArray(product?.images) ? product!.images.filter(i => i && typeof i === 'string' && i.trim() !== '').length : 0;
  const slideCount = galleryImgCount + (galleryReel ? 1 : 0);
  const [galleryPausedUntil, setGalleryPausedUntil] = useState(0);
  const pauseGallery = () => setGalleryPausedUntil(Date.now() + 8000);
  const onVideoSlide = !!galleryReel && activeImageIdx === galleryImgCount;

  // Auto-advance through photos and the reel; pauses 8s after any touch/click
  useEffect(() => {
    if (slideCount < 2 || onVideoSlide) return;
    const t = setTimeout(() => {
      setActiveImageIdx(i => (i + 1) % slideCount);
    }, Math.max(4000, galleryPausedUntil - Date.now() + 1000));
    return () => clearTimeout(t);
  }, [activeImageIdx, slideCount, onVideoSlide, galleryPausedUntil]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-gray-200 border-t-[#A44C5C] rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!product) return null;

  const isFav = favorites.includes(product.id);

  // Build clean images array strictly from real product images
  const validRawImages = Array.isArray(product.images) 
    ? product.images.filter(img => img && typeof img === 'string' && img.trim() !== '')
    : [];
  
  const displayImages = validRawImages.map(img => cleanImgUrl(img, product.category)).filter(Boolean);

  if (displayImages.length === 0) {
    console.warn(`[Sulta Images] No images found for product: ${product.nameAr} (${product.id})`);
  }

  const currentMainImage = displayImages[activeImageIdx] || displayImages[0] || '';
  const colorName = selectedColor?.name || product.colors?.[0]?.name || 'لون كلاسيكي';
  const fabricName = product.fabricAr || product.material || 'قطن';
  const descriptiveAlt = `${product.nameAr || 'منتج سولته'} - ${colorName} - ${fabricName}`;

  const handleNextImage = () => {
    setActiveImageIdx(prev => (prev + 1) % Math.max(slideCount, 1));
  };

  const handlePrevImage = () => {
    setActiveImageIdx(prev => (prev - 1 + Math.max(slideCount, 1)) % Math.max(slideCount, 1));
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    pauseGallery();
    touchStartX.current = e.targetTouches[0].clientX;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndX.current = e.targetTouches[0].clientX;
  };

  const handleTouchEnd = () => {
    if (!touchStartX.current || !touchEndX.current) return;
    const distance = touchStartX.current - touchEndX.current;
    const isSwipe = Math.abs(distance) > 40;

    if (isSwipe) {
      if (distance > 0) {
        handleNextImage();
      } else {
        handlePrevImage();
      }
    }

    touchStartX.current = null;
    touchEndX.current = null;
  };

  const shortDesc = product.shortDescription || (product.descriptionAr || '').slice(0, 150);
  const formattedTitle = product.seoTitle || `${product.nameAr} | سولته`;
  // Always resolve through getProductSlug: product.slug is the raw id on some rows, and
  // using it directly made the client-side canonical disagree with the prerendered one
  // (Lighthouse: "Document does not have a valid rel=canonical", two conflicting URLs).
  const productSlug = getProductSlug({ id: product.id, nameEn: product.nameEn, nameAr: product.nameAr, slug: product.slug });
  const canonicalUrl = `https://sulta.vercel.app/product/${productSlug}`;

  // Effective discount info
  const discountInfo = dbService.getProductActualPrice(product, 'SA', settings);
  const stockBadgeInfo = formatStockBadge(product.stock);
  const isOutOfStock = product.stock === 0;

  // WhatsApp inquiry link
  const whatsappText = encodeURIComponent(`مرحباً سولته، أود الاستفسار والطلب لمنتج: ${product.nameAr}\nالسعر الحالي: ${discountInfo.unitPrice} ر.س\nالرابط: ${canonicalUrl}`);
  const whatsappUrl = `https://wa.me/966552823677?text=${whatsappText}`;

  const absImages = displayImages.map(img => img.startsWith('http') ? img : `https://sulta.vercel.app${img.startsWith('/') ? '' : '/'}${img}`);

  const rawMaterial = product.material || product.fabricAr;
  const rawColor = selectedColor?.name || product.colors?.[0]?.name;
  const rawSize = product.sizeInfo || (product.sizes && product.sizes.length > 0 ? product.sizes.join(', ') : 'One Size (45-80 kg)');

  // JSON-LD for Product (STRICT: Real data only, NO fake reviews, NO fake ratings, NO invented fields)
  const productJsonLd: any = {
    "@context": "https://schema.org/",
    "@type": "Product",
    "name": product.nameAr,
    "image": absImages,
    "description": shortDesc,
    "sku": product.sku || product.id,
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
      "url": canonicalUrl,
      "priceCurrency": "SAR",
      "price": discountInfo.unitPrice,
      "availability": product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      "itemCondition": "https://schema.org/NewCondition"
    }
  };

  // Real, verified store policies only (KSA shipping 40 SAR, free over 299, 2-4 business days, 14-day returns)
  productJsonLd.offers.shippingDetails = {
    "@type": "OfferShippingDetails",
    "shippingRate": { "@type": "MonetaryAmount", "value": 40, "currency": "SAR" },
    "shippingDestination": { "@type": "DefinedRegion", "addressCountry": "SA" },
    "deliveryTime": {
      "@type": "ShippingDeliveryTime",
      "handlingTime": { "@type": "QuantitativeValue", "minValue": 0, "maxValue": 1, "unitCode": "DAY" },
      "transitTime": { "@type": "QuantitativeValue", "minValue": 2, "maxValue": 4, "unitCode": "DAY" }
    }
  };
  productJsonLd.offers.hasMerchantReturnPolicy = {
    "@type": "MerchantReturnPolicy",
    "applicableCountry": "SA",
    "returnPolicyCategory": "https://schema.org/MerchantReturnFiniteReturnWindow",
    "merchantReturnDays": 14,
    "returnMethod": "https://schema.org/ReturnByMail"
  };
  {
    const rl = findReelForSlug(productSlug);
    if (rl) {
      productJsonLd.video = {
        "@type": "VideoObject",
        "name": rl.title,
        "description": rl.title + ' - سولته',
        "thumbnailUrl": `https://sulta.vercel.app/reels/${rl.file}-poster.jpg`,
        "contentUrl": `https://sulta.vercel.app/reels/${rl.file}.mp4`,
        "uploadDate": "2026-11-25"
      };
    }
  }

  // Only attach optional fields if genuine data exists
  if (rawMaterial && typeof rawMaterial === 'string' && rawMaterial.trim() !== '') {
    productJsonLd.material = rawMaterial.trim();
  }

  if (rawColor && typeof rawColor === 'string' && rawColor.trim() !== '') {
    productJsonLd.color = rawColor.trim();
  }

  if (rawSize && typeof rawSize === 'string' && rawSize.trim() !== '') {
    productJsonLd.size = rawSize.trim();
  }

  if (discountInfo.hasDiscount && discountInfo.endsAt) {
    productJsonLd.offers.priceValidUntil = discountInfo.endsAt;
  }

  // BreadcrumbList JSON-LD
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": "الرئيسية",
        "item": "https://sulta.vercel.app"
      },
      {
        "@type": "ListItem",
        "position": 2,
        "name": "المتجر",
        "item": "https://sulta.vercel.app/store"
      },
      {
        "@type": "ListItem",
        "position": 3,
        "name": product.nameAr,
        "item": canonicalUrl
      }
    ]
  };

  const isCrinkle = (product.material || product.fabricAr).includes('كوريشة');

  // FAQ Page Schema strictly matching visible FAQ text
  const faqJsonLd = {
    "@context": "https://schema.org/",
    "@type": "FAQPage",
    "mainEntity": [
      {
        "@type": "Question",
        "name": "ما المقاس؟",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "مقاس واحد (45-80 كجم) مريح وانسيابي."
        }
      },
      {
        "@type": "Question",
        "name": "من أي خامة؟",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": isCrinkle ? "قطن كوريشة ناعم ومريح." : "قطن ناعم ومريح."
        }
      },
      {
        "@type": "Question",
        "name": "كيف أغسلها؟",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "يُغسل بماء بارد، ويفضّل بدون كلور، مع تجنّب الحرارة العالية."
        }
      },
      {
        "@type": "Question",
        "name": "هل الكمية متوفرة؟",
        "acceptedAnswer": {
          "@type": "Answer",
          "text": "الكمية محدودة."
        }
      }
    ]
  };

  const similarProducts = allProducts.filter(p => p.id !== product.id).slice(0, 3);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-10" dir="rtl">
      <SEO 
        title={formattedTitle}
        description={shortDesc}
        path={`/product/${productSlug}`}
        image={currentMainImage}
        type="product"
        jsonLd={[productJsonLd, breadcrumbJsonLd, faqJsonLd]}
      />

      {/* Free Shipping Banner */}
      <div className="mb-6 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-bold px-4 py-2.5 rounded-2xl flex items-center justify-between shadow-2xs">
        <span className="flex items-center gap-1.5">
          <Truck size={16} className="text-emerald-700" />
          <span>شحن مجاني لكافة مدن المملكة للطلبات فوق 299 ر.س 🇸🇦</span>
        </span>
        <span className="text-emerald-700 font-sans text-xs">سولته Sulta</span>
      </div>

      {/* Back to store shortcut */}
      <div className="mb-6 flex items-center justify-between">
        <button
          onClick={() => navigate('/store')}
          className="inline-flex items-center gap-2 text-xs md:text-sm font-bold text-gray-600 hover:text-[#A44C5C] transition-colors cursor-pointer group"
        >
          <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
          <span>العودة لجميع تشكيلات المتجر</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-14">
        {/* Product Media & Gallery */}
        <div className="space-y-4">
          <div 
            className="relative aspect-[3/4] w-full rounded-3xl overflow-hidden bg-neutral-900 border border-gray-200 shadow-sm select-none"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            {!onVideoSlide && currentMainImage && (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); pauseGallery(); setZoomed(false); setZoomOpen(true); }}
                aria-label="تكبير الصورة"
                className="absolute top-3 right-3 z-20 w-10 h-10 rounded-full bg-white/85 text-gray-900 shadow-md flex items-center justify-center cursor-pointer backdrop-blur-sm"
              >
                <Search size={18} />
              </button>
            )}
            {galleryReel && (
              <ReelSlide reel={galleryReel} active={onVideoSlide} onEnded={() => setActiveImageIdx(0)} />
            )}
            {onVideoSlide ? null : currentMainImage ? (
              <SultaImage 
                src={currentMainImage} 
                alt={descriptiveAlt} 
                className="w-full h-full"
                contain={false}
                width="xl"
                imgClassName="w-full h-full object-cover object-center"
                priority={true}
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-[#FAF5F0]/60 text-gray-500 p-6 text-center select-none aspect-[3/4] border border-[#A44C5C]/10 rounded-3xl">
                <Package size={48} className="text-gray-300 mb-3" />
                <span className="font-bold text-gray-800 text-lg">{product.nameAr}</span>
                <span className="text-xs text-gray-500 mt-1 font-medium">الصورة غير متوفرة</span>
              </div>
            )}

            {slideCount > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handlePrevImage();
                  }}
                  aria-label="الصورة السابقة"
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/80 hover:bg-white text-gray-900 shadow-md flex items-center justify-center transition-transform hover:scale-110 active:scale-95 cursor-pointer backdrop-blur-sm"
                >
                  <ChevronRight size={22} />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleNextImage();
                  }}
                  aria-label="الصورة التالية"
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/80 hover:bg-white text-gray-900 shadow-md flex items-center justify-center transition-transform hover:scale-110 active:scale-95 cursor-pointer backdrop-blur-sm"
                >
                  <ChevronLeft size={22} />
                </button>
              </>
            )}
          </div>

          {/* Interactive Thumbnails */}
          {slideCount > 1 && (
            <div className="flex items-center gap-3 overflow-x-auto pb-2 scrollbar-none pt-1">
              {displayImages.map((img, idx) => {
                const isSelected = activeImageIdx === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    className={`relative flex-shrink-0 w-20 h-24 rounded-2xl overflow-hidden bg-gray-100 border-2 transition-all duration-200 cursor-pointer ${
                      isSelected 
                        ? 'border-[#A44C5C] ring-2 ring-[#A44C5C]/30 shadow-md' 
                        : 'border-gray-200 opacity-70 hover:opacity-100'
                    }`}
                    aria-label={`عرض الصورة ${idx + 1}`}
                  >
                    <SultaImage 
                      src={img} 
                      alt={`${product.h1 || product.nameAr} - صورة ${idx + 1}`} 
                      className="w-full h-full"
                      contain={true}
                      width="xs"
                      imgClassName="object-contain"
                    />
                  </button>
                );
              })}
              {galleryReel && (
                <button
                  type="button"
                  onClick={() => { pauseGallery(); setActiveImageIdx(galleryImgCount); }}
                  className={`relative flex-shrink-0 w-20 h-24 rounded-2xl overflow-hidden bg-black border-2 cursor-pointer ${onVideoSlide ? 'border-[#A44C5C] ring-2 ring-[#A44C5C]/30 shadow-md' : 'border-gray-200 opacity-70'}`}
                  aria-label="عرض الفيديو"
                >
                  <img src={`/reels/${galleryReel.file}-poster.jpg`} alt="" className="w-full h-full object-cover" loading="lazy" />
                  <span className="absolute inset-0 flex items-center justify-center text-white text-xl bg-black/25">▶</span>
                </button>
              )}
            </div>
          )}
          {galleryReel && (
            <p className="text-[10px] text-gray-400 text-center" dir="ltr">{REELS_MUSIC_CREDIT}</p>
          )}
        </div>

        {zoomOpen && currentMainImage && (
          <div className="fixed inset-0 z-[200] bg-black/90 flex items-center justify-center" role="dialog" aria-label="تكبير الصورة" onClick={() => setZoomOpen(false)}>
            <button type="button" aria-label="إغلاق" onClick={() => setZoomOpen(false)} className="absolute top-4 left-4 z-10 w-10 h-10 rounded-full bg-white/90 text-gray-900 text-xl flex items-center justify-center">×</button>
            <div className="w-full h-full overflow-auto flex items-center justify-center" style={{ touchAction: 'pan-x pan-y pinch-zoom' }}>
              <img
                src={currentMainImage}
                alt={descriptiveAlt}
                onClick={(e) => { e.stopPropagation(); setZoomed(z => !z); }}
                className={zoomed ? 'max-w-none w-[220%] cursor-zoom-out' : 'max-h-full max-w-full object-contain cursor-zoom-in'}
              />
            </div>
            <p className="absolute bottom-4 inset-x-0 text-center text-xs text-white/70 pointer-events-none">اضغطي على الصورة للتكبير أو التصغير</p>
          </div>
        )}

        {/* Product Details & Actions */}
        <div className="space-y-6 md:space-y-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              {stockBadgeInfo && (
                <span className={`inline-block text-xs font-bold px-3 py-1 rounded-full ${stockBadgeInfo.isOutOfStock ? 'bg-gray-100 text-gray-600' : 'bg-rose-50 text-rose-700'}`}>
                  {stockBadgeInfo.text}
                </span>
              )}
              <span className="inline-block bg-gray-100 text-gray-700 text-xs font-medium px-3 py-1 rounded-full">
                وان سايز (45 - 80 كيلو)
              </span>
            </div>

            {/* H1 Heading */}
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-gray-950 tracking-tight">
              {product.h1 || `${product.nameAr} — قطن وان سايز`}
            </h1>

            {/* Product Price & Percentage Discount */}
            <div className="pt-1">
              <ProductPrice product={product} country="SA" settings={settings} size="lg" showBadge={true} />
            </div>

            {/* Clear Shipping & VAT Details Badge Bar */}
            <div className="bg-amber-50/70 border border-amber-200/90 rounded-2xl p-3 my-2 space-y-1.5 text-xs" dir="rtl">
              <div className="flex items-center gap-2 text-amber-950 font-bold">
                <Truck size={16} className="text-amber-700 shrink-0" />
                <span>الشحن: <strong>40 ر.س</strong> (شحن مجاني للطلبات بأكثر من <strong>299 ر.س</strong> 🇸🇦)</span>
              </div>
              <div className="flex items-center gap-2 text-amber-950 font-bold">
                <Package size={16} className="text-amber-700 shrink-0" />
                <span>التوصيل خلال <strong>2 إلى 4 أيام عمل</strong> • الدفع عند الاستلام أو تحويل بنكي • استبدال واسترجاع خلال <strong>14 يوم</strong></span>
              </div>
            </div>

            {/* Countdown timer banner if active discount has endsAt */}
            {countdownText && (
              <div className="bg-gradient-to-r from-rose-50 to-amber-50 border border-rose-200 text-rose-900 text-xs font-bold px-4 py-2.5 rounded-2xl flex items-center justify-between shadow-2xs my-2">
                <span className="flex items-center gap-1.5">
                  <Sparkles size={16} className="text-rose-600" />
                  <span>ينتهي العرض خلال: <strong className="font-mono text-rose-700">{countdownText}</strong></span>
                </span>
              </div>
            )}

            {/* Structured specs box */}
            <div className="bg-gray-50 border border-gray-200/80 rounded-2xl p-4 space-y-2.5 text-sm text-gray-800 my-4">
              <div className="flex items-start gap-2">
                <span className="font-bold text-gray-900 w-24 flex-shrink-0">الخامة:</span>
                <span className="text-gray-700">{product.material || product.fabricAr}</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="font-bold text-gray-900 w-24 flex-shrink-0">المقاس:</span>
                <span className="text-gray-700">{product.sizeInfo || 'وان سايز يناسب من 45 إلى 80 كيلو'}</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="font-bold text-gray-900 w-24 flex-shrink-0">تعليمات الغسيل:</span>
                <span className="text-gray-700">{product.careInstructions || product.washInstructionsAr}</span>
              </div>
            </div>

            <p className="text-gray-700 leading-relaxed text-sm sm:text-base pt-2 whitespace-pre-line">
              {product.descriptionAr}
            </p>

            <div className="pt-2 text-xs text-gray-500">
              <span>تصفحي المزيد من </span>
              <a 
                href="/store" 
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/store');
                }}
                className="text-[#A44C5C] font-bold hover:underline"
              >
                تشكيلة البيجامات النسائية القطنية
              </a>
              <span> في متجر سولته.</span>
            </div>
          </div>

          {/* Color Selector */}
          {product.colors && product.colors.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-gray-100">
              <label className="text-xs sm:text-sm font-bold text-gray-900 block">
                اللون: <span className="text-[#A44C5C] font-black">{selectedColor?.name || 'الافتراضي'}</span>
              </label>
              <div className="flex flex-wrap gap-3">
                {product.colors.map((c, idx) => {
                  const isSelected = selectedColor?.name === c.name;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedColor(c)}
                      className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full border-2 transition-all cursor-pointer ${
                        isSelected 
                          ? 'border-[#A44C5C] bg-[#FAF4F5] text-[#A44C5C] font-bold shadow-xs' 
                          : 'border-gray-200 text-gray-700 hover:border-gray-300'
                      }`}
                    >
                      <span 
                        className="w-5 h-5 rounded-full border border-black/10 shadow-xs" 
                        style={{ backgroundColor: c.hex }} 
                      />
                      <span className="text-xs">{c.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Size Info */}
          <div className="space-y-2 pt-2 border-t border-gray-100">
            <label className="text-xs sm:text-sm font-bold text-gray-900 block">
              المقاس: <span className="text-[#A44C5C] font-black">One Size (مقاس واحد)</span>
            </label>
            <div className="inline-block bg-gray-50 border-2 border-gray-300 text-gray-900 px-4 py-2 rounded-xl font-bold text-sm">
              مقاس واحد مريح (يناسب 45 إلى 80 كجم)
            </div>
          </div>

          {/* Quantity and Actions */}
          <div className="space-y-3 pt-4 border-t border-gray-100">
            <div className="flex items-center gap-3">
              {/* Quantity Controller */}
              <div className="flex items-center border-2 border-gray-200 rounded-2xl bg-white px-2 py-1 select-none">
                <button
                  type="button"
                  disabled={isOutOfStock}
                  onClick={() => setQuantity(q => Math.max(1, q - 1))}
                  aria-label="تقليل الكمية"
                  className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-gray-100 text-gray-700 transition-colors cursor-pointer disabled:opacity-40"
                >
                  <Minus size={16} />
                </button>
                <span className="w-10 text-center font-black text-sm">{quantity}</span>
                <button
                  type="button"
                  disabled={isOutOfStock}
                  onClick={() => setQuantity(q => Math.min(product.stock, q + 1))}
                  aria-label="زيادة الكمية"
                  className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-gray-100 text-gray-700 transition-colors cursor-pointer disabled:opacity-40"
                >
                  <Plus size={16} />
                </button>
              </div>

              {/* Add to Cart Button */}
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={() => onAddToCart(product, selectedColor, 'One Size', quantity)}
                className="flex-1 bg-[#A44C5C] hover:bg-[#8e3e4d] text-white py-4 rounded-2xl font-black text-base flex items-center justify-center gap-3 transition-all active:scale-98 shadow-md cursor-pointer disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                <ShoppingBag size={20} />
                <span>{isOutOfStock ? 'نفدت الكمية' : `إضافة إلى الحقيبة (${quantity})`}</span>
              </button>

              {/* Wishlist Button */}
              <button
                type="button"
                onClick={() => toggleFavorite(product.id)}
                aria-label={isFav ? "إزالة من المفضلة" : "إضافة للمفضلة"}
                className={`p-4 rounded-2xl border-2 transition-all cursor-pointer ${
                  isFav 
                    ? 'bg-rose-50 border-rose-200 text-rose-500 shadow-xs' 
                    : 'bg-white border-gray-200 text-gray-400 hover:border-gray-300'
                }`}
              >
                <Heart size={22} className={isFav ? "fill-current" : ""} />
              </button>
            </div>

            {isOutOfStock && <StockAlertForm product={product} />}

            {/* Direct WhatsApp Ordering & Copy Link */}
            <div className="flex flex-col sm:flex-row items-stretch gap-2.5">
              <a 
                href={whatsappUrl} 
                target="_blank" 
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#20BD5A] text-white font-bold py-3.5 px-4 rounded-2xl transition-colors shadow-sm text-center text-sm sm:text-base cursor-pointer"
              >
                <MessageCircle size={19} />
                <span>طلب مباشر واستفسار عبر واتساب</span>
              </a>

              <button
                type="button"
                onClick={() => {
                  if (typeof window !== 'undefined') {
                    const cleanUrl = `${window.location.origin}/product/${productSlug}`;
                    if (navigator.clipboard) {
                      navigator.clipboard.writeText(cleanUrl).then(() => {
                        setCopiedLink(true);
                        setTimeout(() => setCopiedLink(false), 2500);
                      });
                    }
                  }
                }}
                className={`sm:w-auto inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-2xl border transition-all text-xs sm:text-sm font-bold cursor-pointer ${
                  copiedLink
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                    : 'bg-white hover:bg-gray-50 border-gray-200 text-gray-700 shadow-2xs'
                }`}
                title="نسخ رابط المنتج المباشر"
              >
                {copiedLink ? <Check size={17} className="text-emerald-600 animate-bounce" /> : <Share2 size={17} className="text-gray-500" />}
                <span>{copiedLink ? 'تم نسخ الرابط ✓' : 'مشاركة الرابط'}</span>
              </button>
            </div>
          </div>

          {/* Guarantees */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-gray-100">
            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-gray-50/80 border border-gray-100">
              <div className="w-8 h-8 bg-emerald-100/70 rounded-full flex items-center justify-center text-emerald-700 flex-shrink-0">
                <ShieldCheck size={18} />
              </div>
              <span className="text-xs font-bold text-gray-800">قطن مريح عالي الجودة</span>
            </div>
            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-gray-50/80 border border-gray-100">
              <div className="w-8 h-8 bg-blue-100/70 rounded-full flex items-center justify-center text-blue-700 flex-shrink-0">
                <Truck size={18} />
              </div>
              <span className="text-xs font-bold text-gray-800">توصيل لكافة مدن المملكة</span>
            </div>
            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-gray-50/80 border border-gray-100">
              <div className="w-8 h-8 bg-amber-100/70 rounded-full flex items-center justify-center text-amber-700 flex-shrink-0">
                <RefreshCw size={18} />
              </div>
              <span className="text-xs font-bold text-gray-800">استبدال سهل وسلس</span>
            </div>
          </div>

          {/* Visible FAQ Accordion */}
          <div className="pt-6 border-t border-gray-200">
            <h2 className="text-lg sm:text-xl font-bold text-gray-950 mb-3 flex items-center gap-2">
              <HelpCircle size={20} className="text-[#A44C5C]" />
              <span>الأسئلة الشائعة حول هذا المنتج</span>
            </h2>
            <div className="space-y-2.5">
              <details className="bg-white border border-gray-200 rounded-xl p-3.5 transition-all open:bg-gray-50/50" open>
                <summary className="font-bold cursor-pointer text-gray-900 text-sm">س: ما المقاس؟</summary>
                <p className="mt-2 text-sm text-gray-700 leading-relaxed">
                  ج: مقاس واحد (45-80 كجم) مريح وانسيابي.
                </p>
              </details>
              <details className="bg-white border border-gray-200 rounded-xl p-3.5 transition-all open:bg-gray-50/50">
                <summary className="font-bold cursor-pointer text-gray-900 text-sm">س: من أي خامة؟</summary>
                <p className="mt-2 text-sm text-gray-700 leading-relaxed">
                  ج: {isCrinkle ? 'قطن كوريشة ناعم ومريح.' : 'قطن ناعم ومريح.'}
                </p>
              </details>
              <details className="bg-white border border-gray-200 rounded-xl p-3.5 transition-all open:bg-gray-50/50">
                <summary className="font-bold cursor-pointer text-gray-900 text-sm">س: كيف أغسلها؟</summary>
                <p className="mt-2 text-sm text-gray-700 leading-relaxed">
                  ج: يُغسل بماء بارد، ويفضّل بدون كلور، مع تجنّب الحرارة العالية.
                </p>
              </details>
              <details className="bg-white border border-gray-200 rounded-xl p-3.5 transition-all open:bg-gray-50/50">
                <summary className="font-bold cursor-pointer text-gray-900 text-sm">س: هل الكمية متوفرة؟</summary>
                <p className="mt-2 text-sm text-gray-700 leading-relaxed">
                  ج: الكمية محدودة.
                </p>
              </details>
            </div>
          </div>

          <ProductReviews productId={product.id} productName={product.nameAr} />

          {/* Complete the set: pairs this piece with another one (no sales claims) */}
          {!isOutOfStock && (() => {
            const partner = allProducts.find(p => p.id !== product.id && (p.stock ?? 1) > 0);
            if (!partner) return null;
            const pSlug = partner.slug || getProductSlug({ id: partner.id, nameEn: partner.nameEn, nameAr: partner.nameAr });
            const p1 = dbService.getProductActualPrice(product, 'SA', settings).unitPrice;
            const p2 = dbService.getProductActualPrice(partner, 'SA', settings).unitPrice;
            return (
              <div className="pt-6 border-t border-gray-200" dir="rtl">
                <h2 className="text-lg font-bold text-gray-950 mb-3">أكملي طلبك بقطعة ثانية</h2>
                <div className="flex items-center gap-3 bg-white border border-gray-200 rounded-2xl p-3">
                  <div className="w-16 h-20 shrink-0 rounded-xl overflow-hidden bg-gray-50">
                    <SultaImage src={product.images?.[0]} alt={product.nameAr} className="w-full h-full" contain={true} width={200} imgClassName="w-full h-full object-contain" loading="lazy" />
                  </div>
                  <span className="text-xl font-black text-gray-400">+</span>
                  <a href={`/product/${pSlug}`} onClick={(e) => { e.preventDefault(); navigate(`/product/${pSlug}`); }} className="w-16 h-20 shrink-0 rounded-xl overflow-hidden bg-gray-50 block">
                    <SultaImage src={partner.images?.[0]} alt={partner.nameAr} className="w-full h-full" contain={true} width={200} imgClassName="w-full h-full object-contain" loading="lazy" />
                  </a>
                  <div className="flex-1 min-w-0 text-right">
                    <p className="text-xs font-bold text-gray-900 line-clamp-1">{partner.nameAr}</p>
                    <p className="text-sm font-black text-[#A44C5C] mt-1">المجموع {p1 + p2} ر.س</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onAddToCart(product, selectedColor || product.colors?.[0], 'One Size', 1);
                    onAddToCart(partner, partner.colors?.[0], 'One Size', 1);
                  }}
                  className="mt-3 w-full bg-[#111827] text-white py-3.5 rounded-2xl font-bold text-sm"
                >
                  أضيفي القطعتين للسلة
                </button>
              </div>
            );
          })()}

          {/* Similar Products */}
          {similarProducts.length > 0 && (
            <div className="pt-6 border-t border-gray-200">
              <h2 className="text-lg font-bold text-gray-950 mb-3">منتجات مشابهة</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {similarProducts.map(sim => {
                  const simSlug = sim.slug || getProductSlug({ id: sim.id, nameEn: sim.nameEn, nameAr: sim.nameAr });
                  return (
                    <a
                      key={sim.id}
                      href={`/product/${simSlug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(`/product/${simSlug}`);
                      }}
                      className="group block bg-white border border-gray-200 rounded-2xl overflow-hidden hover:shadow-md transition-shadow"
                    >
                      <div className="aspect-[3/4] bg-white overflow-hidden">
                        <SultaImage 
                          src={sim.images?.[0]} 
                          alt={sim.nameAr} 
                          className="w-full h-full"
                          contain={true}
                          width={400}
                          imgClassName="w-full h-full object-contain group-hover:scale-105 transition-transform" 
                          loading="lazy" 
                        />
                      </div>
                      <div className="p-2.5 text-right">
                        <span className="text-xs font-bold text-gray-900 line-clamp-1 group-hover:text-[#A44C5C]">{sim.nameAr}</span>
                        <span className="text-xs font-black text-[#A44C5C] mt-1 block">
                          {dbService.getProductActualPrice(sim, 'SA', settings).unitPrice} ر.س
                        </span>
                      </div>
                    </a>
                  );
                })}
              </div>
            </div>
          )}

        </div>
      </div>

      {/* Sticky Bottom Action Bar for Mobile Devices */}
      <div className="md:hidden fixed bottom-[64px] left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-gray-200 px-4 py-2.5 shadow-lg flex items-center justify-between gap-3" dir="rtl">
        <div className="text-right">
          <span className="text-[11px] text-gray-500 block">السعر</span>
          <span className="text-base font-black text-[#A44C5C]">{discountInfo.unitPrice} ر.س</span>
        </div>
        <div className="flex items-center gap-2 flex-1 max-w-[240px]">
          <button
            type="button"
            disabled={isOutOfStock}
            onClick={() => onAddToCart(product, selectedColor, 'One Size', quantity)}
            className="flex-1 bg-[#A44C5C] hover:bg-[#8e3e4d] text-white py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs disabled:bg-gray-300 cursor-pointer"
          >
            <ShoppingBag size={15} />
            <span>{isOutOfStock ? 'نفدت الكمية' : 'أضيفي للسلة'}</span>
          </button>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-[#25D366] text-white p-2.5 rounded-xl flex items-center justify-center shrink-0 cursor-pointer shadow-xs"
            aria-label="طلب عبر واتساب"
          >
            <MessageCircle size={17} />
          </a>
        </div>
      </div>
    </div>
  );
};

export default ProductPage;
