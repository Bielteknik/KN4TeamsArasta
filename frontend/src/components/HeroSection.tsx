import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Layers,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CATEGORIES, IMAGES } from '../data/mallData';
import { USE_BACKEND_CATALOG } from '../services/catalogApi';
import { USE_BACKEND_CMS } from '../services/cmsApi';
import { CategoryItem, CategorySlug, Product } from '../types/mall';

export type HeroSlideKind = 'photo' | 'video' | 'collection' | 'workshop';

export interface HeroSlideItem {
  id: string;
  kind: HeroSlideKind;
  badge: string;
  title: string;
  description: string;
  image: string;
  alt: string;
  objectPosition?: string;
  /** Real video URL when available; if omitted or fails to load, image fallback is rendered cleanly */
  videoSrc?: string;
  posterImage?: string;
  featuredCategorySlug?: CategorySlug;
  featuredStoreId?: string;
  featuredStoreLabel?: string;
  featuredProductId?: string;
}

export const DEFAULT_HERO_SLIDES: HeroSlideItem[] = [
  {
    id: 'slide-craft-atelier',
    kind: 'photo',
    badge: 'EL EMEĞİ & GÖZ NURU · DİJİTAL ZANAAT ÇARŞISI',
    title: 'Ustasının Tezgâhından Doğrudan Evinize',
    description:
      'Türkiye’nin dört bir yanındaki kadın kooperatifleri, bağımsız atölyeler ve yerel ustalardan el yapımı ürünleri aracısız keşfedin.',
    image: IMAGES.heroAtelier,
    alt: 'Geleneksel el sanatları atölyesinde usta zanaatkârın tezgâh başındaki el işçiliği',
    objectPosition: 'object-[50%_38%]',
    featuredCategorySlug: 'kadin-emegi-ve-el-isleri',
    featuredProductId: 'prod-kadin-1',
  },
  {
    id: 'slide-video-process',
    kind: 'video',
    badge: 'ATÖLYE SÜRECİ · NALLIHAN İPEK İĞNE OYASI',
    title: 'Her İlmekte Bir Emek, Her Üründe Bir Hikâye',
    description:
      'Sabah ışığında ipek iplikle çekilen her düğüm, haftalar süren göz nuru ve kuşaktan kuşağa aktarılan zarafeti bugünün sofralarına taşır.',
    image: IMAGES.detailIgneOyasi,
    posterImage: IMAGES.detailIgneOyasi,
    alt: 'Doğal ipek iplikle işlenmiş geleneksel Nallıhan iğne oyası motifi yakın görünümü',
    objectPosition: 'object-center',
    featuredCategorySlug: 'kadin-emegi-ve-el-isleri',
    featuredStoreId: 'store-nallihan',
    featuredStoreLabel: "Nigar'ın El İşleri",
  },
  {
    id: 'slide-living-collection',
    kind: 'collection',
    badge: 'EV VE YAŞAM SEÇKİSİ · DOĞAL DOKU & AHŞAP',
    title: 'Yaşayan Gelenekler, Zamansız Tasarımlar',
    description:
      'Ham keten masa örtüleri, masif ceviz sunumlar ve günlük yaşama sıcaklık katan el yapımı seramiklerle sofranızı sadeleştirin.',
    image: IMAGES.evYasam,
    alt: 'El dokuması keten masa örtüsü, hasır sepet, seramik tabaklar ve doğal ahşap detaylar',
    objectPosition: 'object-[50%_54%]',
    featuredCategorySlug: 'ev-ve-yasam',
    featuredProductId: 'prod-ahsap-3',
  },
  {
    id: 'slide-artisan-makers',
    kind: 'workshop',
    badge: 'ÜRETİCİLER & ATÖLYELER · ANADOLU ZANAAT HAFIZASI',
    title: 'Anadolu’nun Usta Ellerinden',
    description:
      'Milas’tan Avanos’a, Bozcaada’dan Alaçatı’ya bağımsız üreticilerin atölye hikâyelerini tanıyın ve doğrudan sipariş verin.',
    image: IMAGES.ceramicGlass,
    alt: 'Tornadan çıkmış el yapımı toprak seramik kaplar ve sıcak atölye ışığı',
    objectPosition: 'object-[50%_46%]',
    featuredCategorySlug: 'ahsap-seramik-ve-cam',
    featuredStoreId: 'store-avanos',
    featuredStoreLabel: 'Avanos Toprak Evi',
  },
];

interface HeroSectionProps {
  productCount: number;
  storeCount: number;
  categories?: CategoryItem[];
  spotlightProduct?: Product;
  slides?: HeroSlideItem[];
  autoPlayIntervalMs?: number;
  onExploreProducts: () => void;
  onExploreCollections: () => void;
  onSelectCategory?: (slug: CategorySlug) => void;
  onSelectProduct?: (product: Product) => void;
  onOpenStore?: (storeId: string) => void;
  allProducts?: Product[];
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  productCount,
  storeCount,
  categories,
  spotlightProduct,
  slides: slidesProp,
  autoPlayIntervalMs = 6500,
  onExploreProducts,
  onExploreCollections,
  onSelectCategory,
  onSelectProduct,
  onOpenStore,
  allProducts = [],
  isLoading = false,
  error = null,
  onRetry,
}) => {
  const slides = slidesProp ?? (USE_BACKEND_CMS ? [] : DEFAULT_HERO_SLIDES);
  const [activeIndex, setActiveIndex] = useState(0);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [isAutoPaused, setIsAutoPaused] = useState(false);
  const [isHoverPaused, setIsHoverPaused] = useState(false);
  const [progressKey, setProgressKey] = useState(0);

  // Per-slide video & image fallback states
  const [videoFailedIds, setVideoFailedIds] = useState<Record<string, boolean>>({});
  const [imageFailedIds, setImageFailedIds] = useState<Record<string, boolean>>({});
  const [productThumbFailedIds, setProductThumbFailedIds] = useState<Record<string, boolean>>({});
  const [isVideoMuted, setIsVideoMuted] = useState(true);
  const [isVideoPaused, setIsVideoPaused] = useState(false);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncPreference = () => {
      setPrefersReducedMotion(media.matches);
      if (media.matches) {
        setIsAutoPaused(true);
      }
    };
    syncPreference();
    media.addEventListener('change', syncPreference);
    return () => media.removeEventListener('change', syncPreference);
  }, []);

  const totalSlides = slides.length;
  const safeIndex = totalSlides > 0 ? activeIndex % totalSlides : 0;
  const activeSlide = slides[safeIndex] ?? DEFAULT_HERO_SLIDES[0];

  const effectiveAutoPaused =
    isAutoPaused || isHoverPaused || prefersReducedMotion || totalSlides <= 1;

  useEffect(() => {
    if (effectiveAutoPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % totalSlides);
      setProgressKey((k) => k + 1);
    }, autoPlayIntervalMs);
    return () => window.clearInterval(timer);
  }, [effectiveAutoPaused, autoPlayIntervalMs, totalSlides]);

  // Synchronize real <video> element playback & mute when slide changes
  useEffect(() => {
    slides.forEach((slide, idx) => {
      const el = videoRefs.current[slide.id];
      if (!el) return;
      el.muted = isVideoMuted;
      if (idx === safeIndex && !isVideoPaused && !prefersReducedMotion) {
        el.play().catch(() => {
          // Autoplay blocked -> keep poster / pause state gracefully
        });
      } else {
        el.pause();
      }
    });
  }, [slides, safeIndex, isVideoMuted, isVideoPaused, prefersReducedMotion]);

  const goToSlide = useCallback(
    (nextIndex: number, pauseAutoOnInteraction = true) => {
      if (totalSlides === 0) return;
      const wrapped = ((nextIndex % totalSlides) + totalSlides) % totalSlides;
      setActiveIndex(wrapped);
      setProgressKey((k) => k + 1);
      if (pauseAutoOnInteraction) {
        setIsAutoPaused(true);
      }
    },
    [totalSlides]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goToSlide(safeIndex - 1, true);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      goToSlide(safeIndex + 1, true);
    }
  };

  const activeLinkedProduct = useMemo(() => {
    if (activeSlide.featuredProductId && allProducts.length > 0) {
      return allProducts.find((p) => p.id === activeSlide.featuredProductId);
    }
    return safeIndex === 0 ? spotlightProduct : undefined;
  }, [activeSlide.featuredProductId, allProducts, safeIndex, spotlightProduct]);

  const hasLiveVideoElement =
    activeSlide.kind === 'video' &&
    Boolean(activeSlide.videoSrc) &&
    !videoFailedIds[activeSlide.id];

  const handleTogglePlayControl = () => {
    if (hasLiveVideoElement) {
      setIsVideoPaused((prev) => !prev);
    }
    setIsAutoPaused((prev) => !prev);
  };

  if (slides.length === 0) {
    return (
      <section
        id="hero"
        className="bg-[#1C2E25] text-white border-b border-[var(--theme-border)] py-14 px-4 sm:px-6 lg:px-10"
      >
        <div className="max-w-5xl mx-auto rounded-[8px] border border-white/15 bg-[#131C16] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#CBD5E1]">
              ARASTA · DİJİTAL ZANAAT ÇARŞISI
            </p>
            <h1 className="text-xl sm:text-2xl font-bold">
              {isLoading
                ? 'Vitrin içerikleri yükleniyor...'
                : error
                  ? 'Vitrin içerikleri yüklenemedi'
                  : 'Henüz yayınlanmış ana sayfa vitrin içeriği bulunmuyor'}
            </h1>
            <p className="text-xs sm:text-sm text-[#CBD5E1]">
              {error
                ? error
                : 'Yönetim merkezinden yayınlanan ana sayfa CMS içerikleri burada otomatik olarak görüntülenir.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {error && onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="px-4 py-2 rounded-[8px] bg-white text-[#131C16] text-xs font-bold"
              >
                Tekrar Dene
              </button>
            )}
            <button
              type="button"
              onClick={onExploreProducts}
              className="px-4 py-2 rounded-[8px] border border-white/30 text-white text-xs font-semibold"
            >
              Ürünleri Keşfet
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      id="hero"
      aria-roledescription="slayt gösterisi"
      aria-label="ARASTA ana vitrin slaytları"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setIsHoverPaused(true)}
      onMouseLeave={() => setIsHoverPaused(false)}
      className="relative bg-[#131C16] text-white overflow-hidden border-b border-[var(--theme-border)] focus:outline-none"
    >
      {/* Full-Screen Viewport Stage: 78-85svh mobile, ~86-90vh visible below fixed header on desktop */}
      <div className="relative w-full h-[80svh] min-h-[540px] max-h-[780px] lg:h-[94vh] lg:min-h-[640px] lg:max-h-[900px]">
        {/* Stacked Fade Media Slides */}
        {slides.map((slide, idx) => {
          const isCurrent = idx === safeIndex;
          const canRenderVideo =
            slide.kind === 'video' &&
            Boolean(slide.videoSrc) &&
            !videoFailedIds[slide.id];

          return (
            <div
              key={slide.id}
              aria-hidden={!isCurrent}
              className={`absolute inset-0 transition-opacity duration-700 ease-out ${
                isCurrent ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
              }`}
            >
              {canRenderVideo ? (
                <video
                  ref={(node) => {
                    videoRefs.current[slide.id] = node;
                  }}
                  src={slide.videoSrc}
                  poster={slide.posterImage || slide.image}
                  autoPlay={!prefersReducedMotion}
                  muted={isVideoMuted}
                  loop
                  playsInline
                  preload="metadata"
                  onError={() =>
                    setVideoFailedIds((prev) => ({ ...prev, [slide.id]: true }))
                  }
                  className={`w-full h-full object-cover ${
                    slide.objectPosition ?? 'object-center'
                  }`}
                />
              ) : imageFailedIds[slide.id] ? (
                <div
                  role="img"
                  aria-label={slide.alt}
                  className="w-full h-full bg-[#1C2E25] flex items-center justify-center"
                />
              ) : (
                <img
                  src={slide.posterImage || slide.image}
                  alt={slide.alt}
                  referrerPolicy="no-referrer"
                  loading={idx === 0 ? 'eager' : 'lazy'}
                  decoding="async"
                  fetchPriority={idx === 0 ? 'high' : 'auto'}
                  onError={() =>
                    setImageFailedIds((prev) => ({ ...prev, [slide.id]: true }))
                  }
                  className={`w-full h-full object-cover ${
                    slide.objectPosition ?? 'object-center'
                  }`}
                />
              )}
            </div>
          );
        })}

        {/* Controlled Light-Preserving Scrim (No Gradients — Keeps Craft Photography Vibrant) */}
        <div
          aria-hidden="true"
          className="absolute inset-0 z-20 bg-[#101813]/42 pointer-events-none"
        />

        {/* Foreground Content Safe Area (Top Padding Accommodates Transparent Header) */}
        <div className="relative z-30 h-full w-full max-w-[1800px] mx-auto px-4 sm:px-6 pt-20 pb-24 sm:pt-24 sm:pb-28 lg:pt-24 lg:pb-24 flex flex-col justify-center">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-6">
            {/* Editorial Headline & Dual CTAs */}
            <div className="lg:col-span-8 xl:col-span-7 space-y-4 sm:space-y-5 max-w-2xl">
              <p className="text-[11px] sm:text-xs uppercase tracking-[0.18em] text-[#F0E3BF] font-bold drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
                {activeSlide.badge}
              </p>

              <h1 className="text-[30px] sm:text-[42px] lg:text-[50px] xl:text-[56px] font-bold leading-[1.1] tracking-[-0.015em] text-white text-balance drop-shadow-[0_2px_10px_rgba(0,0,0,0.5)]">
                {activeSlide.title}
              </h1>

              <p className="text-sm sm:text-base lg:text-[17px] leading-[1.6] text-white/92 max-w-[52ch] drop-shadow-[0_1px_4px_rgba(0,0,0,0.55)]">
                {activeSlide.description}
              </p>

              <div className="pt-1 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onExploreProducts}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-[8px] bg-[var(--theme-surface)] text-[var(--theme-text)] text-xs sm:text-sm font-bold hover:bg-[var(--theme-surface-muted)] transition-colors duration-150 whitespace-nowrap shadow-md"
                >
                  <span>Ürünleri Keşfet</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={onExploreCollections}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-[8px] border border-white/55 bg-black/30 backdrop-blur-[2px] text-white text-xs sm:text-sm font-semibold hover:bg-black/45 hover:border-white transition-colors duration-150 whitespace-nowrap"
                >
                  <Layers className="w-4 h-4 shrink-0 text-[#F0E3BF]" />
                  <span>Koleksiyonları Keşfet</span>
                </button>
              </div>
            </div>

            {/* Right Desktop-Only Unobtrusive Contextual Link Card (Does Not Cover Craft Focal Area) */}
            {(activeLinkedProduct || activeSlide.featuredStoreId) && (
              <div className="hidden lg:flex lg:col-span-4 xl:col-span-5 justify-end self-end">
                {activeLinkedProduct && onSelectProduct ? (
                  <button
                    type="button"
                    onClick={() => onSelectProduct(activeLinkedProduct)}
                    className="group max-w-xs w-full rounded-[8px] border border-white/25 bg-[#121C16]/82 backdrop-blur-md p-3.5 text-left hover:border-white/55 transition-colors flex items-center gap-3.5 shadow-lg"
                  >
                    {productThumbFailedIds[activeLinkedProduct.id] ? (
                      <div
                        role="img"
                        aria-label={activeLinkedProduct.title}
                        className="w-14 h-14 rounded-[6px] bg-[#1F352A] border border-white/20 shrink-0 flex items-center justify-center text-[10px] font-bold text-[#F0E3BF]"
                      >
                        ARASTA
                      </div>
                    ) : (
                      <img
                        src={activeLinkedProduct.image}
                        alt={activeLinkedProduct.title}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        decoding="async"
                        onError={() =>
                          setProductThumbFailedIds((prev) => ({
                            ...prev,
                            [activeLinkedProduct.id]: true,
                          }))
                        }
                        className="w-14 h-14 rounded-[6px] object-cover border border-white/20 shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] uppercase tracking-[0.14em] text-[#F0E3BF] font-bold truncate">
                        {activeLinkedProduct.storeName}
                      </p>
                      <p className="text-sm font-bold text-white line-clamp-1 mt-0.5">
                        {activeLinkedProduct.title}
                      </p>
                      <div className="flex items-center justify-between gap-2 mt-1">
                        <span className="tabular-nums text-xs font-bold text-white/90">
                          {activeLinkedProduct.price.toLocaleString('tr-TR')} ₺
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#F0E3BF] group-hover:underline">
                          <span>İncele</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </span>
                      </div>
                    </div>
                  </button>
                ) : activeSlide.featuredStoreId && onOpenStore ? (
                  <button
                    type="button"
                    onClick={() => onOpenStore(activeSlide.featuredStoreId!)}
                    className="group rounded-[8px] border border-white/25 bg-[#121C16]/82 backdrop-blur-md px-4 py-3 text-left hover:border-white/55 transition-colors inline-flex items-center gap-3 shadow-lg"
                  >
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.14em] text-[#F0E3BF] font-bold">
                        Öne Çıkan Atölye
                      </p>
                      <p className="text-sm font-bold text-white mt-0.5">
                        {activeSlide.featuredStoreLabel ?? 'Atölyeyi Ziyaret Et'}
                      </p>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-[#F0E3BF] shrink-0" />
                  </button>
                ) : activeSlide.featuredCategorySlug && onSelectCategory ? (
                  <button
                    type="button"
                    onClick={() => onSelectCategory(activeSlide.featuredCategorySlug!)}
                    className="group rounded-[8px] border border-white/25 bg-[#121C16]/82 backdrop-blur-md px-4 py-3 text-left hover:border-white/55 transition-colors inline-flex items-center gap-3 shadow-lg"
                  >
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.14em] text-[#F0E3BF] font-bold">
                        Kategoriyi Keşfet
                      </p>
                      <p className="text-sm font-bold text-white mt-0.5">
                        {(categories ?? (USE_BACKEND_CATALOG ? [] : CATEGORIES)).find((c) => c.slug === activeSlide.featuredCategorySlug)?.name ?? 'Zanaat Seçkisi'}
                      </p>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-[#F0E3BF] shrink-0" />
                  </button>
                ) : null}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Slider Controls & Subtle Progress Bar */}
        <div className="absolute inset-x-0 bottom-0 z-30 w-full max-w-[1800px] mx-auto px-4 sm:px-6 pb-4 sm:pb-5 flex items-center justify-between gap-4">
          {/* Progress Dots / Bars */}
          <div className="flex items-center gap-2 sm:gap-2.5" role="tablist" aria-label="Hero slayt seçimi">
            {slides.map((slide, idx) => {
              const isSelected = idx === safeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-label={`${idx + 1}. slayt: ${slide.title}`}
                  onClick={() => goToSlide(idx, true)}
                  className="py-2 flex items-center group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-[4px]"
                >
                  <span
                    className={`block h-1 rounded-full transition-all duration-300 ${
                      isSelected
                        ? 'w-10 sm:w-14 bg-white'
                        : 'w-4 sm:w-6 bg-white/45 group-hover:bg-white/75'
                    }`}
                  />
                </button>
              );
            })}
            <span className="ml-1.5 text-xs font-semibold tabular-nums text-white/85">
              {String(safeIndex + 1).padStart(2, '0')} / {String(totalSlides).padStart(2, '0')}
            </span>
          </div>

          {/* Interactive Controls: Pause/Play, Video Audio (when real video active), Prev / Next */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {hasLiveVideoElement && (
              <button
                type="button"
                onClick={() => setIsVideoMuted((m) => !m)}
                aria-label={isVideoMuted ? 'Video sesini aç' : 'Video sesini kapat'}
                className="w-10 h-10 rounded-[8px] border border-white/30 bg-black/35 backdrop-blur-[2px] flex items-center justify-center text-white hover:bg-black/55 transition-colors"
              >
                {isVideoMuted ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={handleTogglePlayControl}
              aria-label={
                isAutoPaused && (!hasLiveVideoElement || isVideoPaused)
                  ? 'Slayt geçişini başlat'
                  : 'Slayt geçişini duraklat'
              }
              className="w-10 h-10 rounded-[8px] border border-white/30 bg-black/35 backdrop-blur-[2px] flex items-center justify-center text-white hover:bg-black/55 transition-colors"
            >
              {isAutoPaused && (!hasLiveVideoElement || isVideoPaused) ? (
                <Play className="w-4 h-4" />
              ) : (
                <Pause className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => goToSlide(safeIndex - 1, true)}
              aria-label="Önceki slayt"
              className="w-10 h-10 rounded-[8px] border border-white/30 bg-black/35 backdrop-blur-[2px] flex items-center justify-center text-white hover:bg-black/55 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => goToSlide(safeIndex + 1, true)}
              aria-label="Sonraki slayt"
              className="w-10 h-10 rounded-[8px] border border-white/30 bg-black/35 backdrop-blur-[2px] flex items-center justify-center text-white hover:bg-black/55 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Hairline Auto-Advance Progress Line */}
        {!effectiveAutoPaused && (
          <div
            key={progressKey}
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 z-30 h-[2px] bg-white/15 overflow-hidden"
          >
            <div
              className="w-full h-full bg-[#F0E3BF] origin-left"
              style={{
                animation: `arastaHeroProgress ${autoPlayIntervalMs}ms linear forwards`,
              }}
            />
          </div>
        )}
      </div>

      {/* Slim Grounded Marketplace Summary Strip Bridging Hero & Categories */}
      <div className="bg-[var(--theme-surface)] text-[var(--theme-text-muted)]">
        <div className="w-full max-w-[1800px] mx-auto px-4 sm:px-6 py-3 grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-2 text-xs">
          <div className="flex items-baseline gap-2.5">
            <span className="tabular-nums text-base font-bold text-[var(--theme-text)] leading-none">
              {productCount}
            </span>
            <span className="truncate">Doğrulanmış El Emeği Ürün</span>
          </div>
          <div className="flex items-baseline gap-2.5 lg:border-l lg:border-[var(--theme-border)] lg:pl-6">
            <span className="tabular-nums text-base font-bold text-[var(--theme-text)] leading-none">
              {storeCount}
            </span>
            <span className="truncate">Bağımsız Usta Mağazası</span>
          </div>
          <div className="flex items-baseline gap-2.5 lg:border-l lg:border-[var(--theme-border)] lg:pl-6">
            <span className="tabular-nums text-base font-bold text-[var(--theme-text)] leading-none">
              {(categories ?? (USE_BACKEND_CATALOG ? [] : CATEGORIES)).length}
            </span>
            <span className="truncate">Zanaat &amp; Çarşı Kategorisi</span>
          </div>
          <div className="flex items-baseline gap-2.5 lg:border-l lg:border-[var(--theme-border)] lg:pl-6">
            <span className="text-xs sm:text-[13px] font-bold text-[var(--theme-accent)] whitespace-nowrap">
              Doğrudan Kargo
            </span>
            <span className="truncate">Tek Sepette Çok Satıcı</span>
          </div>
        </div>
      </div>
    </section>
  );
};
