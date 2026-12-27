import React, { useMemo, useState } from 'react';
import { ArrowRight, ArrowUpRight, Heart, ShoppingBag, Star } from 'lucide-react';
import { CategorySlug, Product } from '../types/mall';
import { getProductRatingSummary } from '../utils/catalogFilter';
import { MediaFrame } from './MediaFrame';
import { ProductCard } from './ProductCard';

interface NewArrivalsSectionProps {
  products: Product[];
  favoriteIds: string[];
  onToggleFavorite: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onSelectProduct: (product: Product) => void;
  onSelectCategory: (slug: CategorySlug | 'all') => void;
  onOpenStore: (storeId: string) => void;
}

const NEW_ARRIVAL_FILTERS: { key: 'all' | CategorySlug; label: string }[] = [
  { key: 'all', label: 'Tümü' },
  { key: 'kadin-emegi-ve-el-isleri', label: 'El Emeği & Göz Nuru' },
  { key: 'bebek-ve-cocuk', label: 'Bebek & Çocuk' },
  { key: 'dugun-nisan-ve-ozel-gunler', label: 'Düğün & Özel Günler' },
  { key: 'ahsap-seramik-ve-cam', label: 'Ahşap & Seramik' },
];

export const NewArrivalsSection: React.FC<NewArrivalsSectionProps> = ({
  products,
  favoriteIds,
  onToggleFavorite,
  onAddToCart,
  onSelectProduct,
  onSelectCategory,
  onOpenStore,
}) => {
  const [activeFilter, setActiveFilter] = useState<'all' | CategorySlug>('all');

  const curatedNewProducts = useMemo(() => {
    const freshPool = products.filter((p) => p.isNew);
    if (activeFilter !== 'all') {
      return freshPool.filter((p) => p.categorySlug === activeFilter).slice(0, 6);
    }
    // Curated balanced selection across stores & categories (avoiding 23-card wall)
    const balancedIds = [
      'prod-kadin-8',
      'prod-bebek-5',
      'prod-dugun-5',
      'prod-ahsap-6',
      'prod-ev-1',
      'prod-hediye-1',
    ];
    const picked = balancedIds
      .map((id) => freshPool.find((p) => p.id === id))
      .filter((p): p is Product => Boolean(p));
    if (picked.length >= 6) return picked.slice(0, 6);
    const remaining = freshPool.filter((p) => !picked.some((x) => x.id === p.id));
    return [...picked, ...remaining].slice(0, 6);
  }, [products, activeFilter]);

  return (
    <section
      id="yeniler"
      className="py-10 lg:py-14 bg-[var(--theme-surface-muted)] border-b border-[var(--theme-border)]"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-7 pb-5 border-b border-[var(--theme-border)]">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-[var(--theme-accent)] font-semibold">
              Tezgâhtan Yeni Çıkanlar · Güncel Üretimler
            </p>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[var(--theme-text)] mt-1">
              Yeni Gelenler
            </h2>
            <p className="text-sm text-[var(--theme-text-muted)] mt-1.5 max-w-xl">
              Atölyelerin bu hafta tezgâhtan çıkardığı yeni el işleri, bebek örgüleri, davet tasarımları ve masif ahşap parçalar.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {NEW_ARRIVAL_FILTERS.map((tab) => {
              const active = activeFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveFilter(tab.key)}
                  className={`px-3.5 py-2 min-h-[40px] rounded-[8px] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                      : 'bg-[var(--theme-surface)] text-[var(--theme-text-muted)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)] hover:text-[var(--theme-text)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {curatedNewProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isFavorite={favoriteIds.includes(product.id)}
              onToggleFavorite={onToggleFavorite}
              onAddToCart={onAddToCart}
              onSelectProduct={onSelectProduct}
              onOpenStore={onOpenStore}
            />
          ))}
        </div>

        <div className="mt-7 flex justify-end">
          <button
            type="button"
            onClick={() => onSelectCategory(activeFilter)}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] transition-colors"
          >
            <span>
              {activeFilter === 'all'
                ? 'Çarşıdaki Tüm Yeni Ürünleri İncele'
                : 'Bu Kategorideki Tüm Ürünleri Gör'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
};

interface SpecialShowcasesSectionProps {
  products: Product[];
  favoriteIds: string[];
  onToggleFavorite: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onSelectProduct: (product: Product) => void;
  onSelectCategory: (slug: CategorySlug | 'all') => void;
  onOpenStore: (storeId: string) => void;
}

type ShowcaseTabKey = 'bestsellers' | 'masters-choice' | 'month-craft' | 'limited-custom';

export const SpecialShowcasesSection: React.FC<SpecialShowcasesSectionProps> = ({
  products,
  favoriteIds,
  onToggleFavorite,
  onAddToCart,
  onSelectProduct,
  onSelectCategory,
  onOpenStore,
}) => {
  const [activeTab, setActiveTab] = useState<ShowcaseTabKey>('bestsellers');

  const tabs: {
    key: ShowcaseTabKey;
    label: string;
    kicker: string;
    subtitle: string;
    categorySlug: CategorySlug | 'all';
    ctaLabel: string;
    productIds: string[];
  }[] = [
    {
      key: 'bestsellers',
      label: 'Çok Satanlar',
      kicker: 'Alıcıların En Çok Tercih Ettikleri',
      subtitle:
        'Yüksek beğeni alan, defalarca tekrar sipariş edilen ve evlere en çok misafir olan el emeği parçalar.',
      categorySlug: 'all',
      ctaLabel: 'Tüm Çarşıyı Keşfet',
      productIds: ['prod-kadin-1', 'prod-bebek-1', 'prod-dugun-3', 'prod-ahsap-3'],
    },
    {
      key: 'masters-choice',
      label: 'Ustaların Seçimi',
      kicker: 'Atölye Sahiplerinin İmza Parçaları',
      subtitle:
        'Her ustanın kendi tekniğini ve malzeme bilgisini en saf hâliyle yansıttığı gözde üretimler.',
      categorySlug: 'ahsap-seramik-ve-cam',
      ctaLabel: 'Usta Tasarımlarını Gör',
      productIds: ['prod-ahsap-4', 'prod-kadin-4', 'prod-bebek-9', 'prod-seramik-1'],
    },
    {
      key: 'month-craft',
      label: 'Bu Ayın El Emeği',
      kicker: 'Sezon Sofraları, Çeyiz ve Hediyeler',
      subtitle:
        'Kış akşamlarına sıcaklık katan el örgüsü bebek tekstilleri, kanaviçe kırlentler ve doğal keten sofralar.',
      categorySlug: 'kadin-emegi-ve-el-isleri',
      ctaLabel: 'El Emeği & Göz Nuru Seçkisi',
      productIds: ['prod-kadin-2', 'prod-kadin-6', 'prod-bebek-3', 'prod-ev-2'],
    },
    {
      key: 'limited-custom',
      label: 'Özel ve Sınırlı Üretimler',
      kicker: 'Kişiye Özel Ölçü, İsim Nakışı ve Davet Setleri',
      subtitle:
        'Nikâh, nişan, bebek mevlidi ve isme özel armağanlar için adetli veya tekil olarak sipariş üzerine hazırlanan eserler.',
      categorySlug: 'dugun-nisan-ve-ozel-gunler',
      ctaLabel: 'Özel Gün & Sipariş Ürünleri',
      productIds: ['prod-dugun-1', 'prod-dugun-7', 'prod-dugun-4', 'prod-hediye-1'],
    },
  ];

  const currentTab = tabs.find((t) => t.key === activeTab) || tabs[0];

  const tabProducts = useMemo(() => {
    const resolved = currentTab.productIds
      .map((id) => products.find((p) => p.id === id))
      .filter((p): p is Product => Boolean(p));
    if (resolved.length >= 4) return resolved.slice(0, 4);
    const fallback = products.filter((p) => !resolved.some((x) => x.id === p.id));
    return [...resolved, ...fallback].slice(0, 4);
  }, [currentTab, products]);

  const [spotlightProduct, ...gridProducts] = tabProducts;
  const spotlightFavorite = spotlightProduct ? favoriteIds.includes(spotlightProduct.id) : false;
  const spotlightRating = spotlightProduct ? getProductRatingSummary(spotlightProduct) : null;

  return (
    <section
      id="vitrinler"
      className="py-10 lg:py-14 bg-[var(--theme-surface-muted)] border-b border-[var(--theme-border)]"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
        {/* Header + Curated Showcase Switcher */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-7 pb-5 border-b border-[var(--theme-border)]">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-[var(--theme-accent)] font-semibold">
              Özel Vitrinler · {currentTab.kicker}
            </p>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[var(--theme-text)] mt-1">
              {currentTab.label}
            </h2>
            <p className="text-sm text-[var(--theme-text-muted)] mt-1.5 max-w-2xl leading-relaxed">
              {currentTab.subtitle}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Özel ürün vitrinleri"
            className="flex flex-wrap items-center gap-2 shrink-0"
          >
            {tabs.map((tab) => {
              const isSelected = tab.key === activeTab;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-3.5 py-2 min-h-[40px] rounded-[8px] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                      : 'bg-[var(--theme-surface)] text-[var(--theme-text-muted)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)] hover:text-[var(--theme-text)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Highlighted Lead Spotlight Card (Distinct Composition) */}
        {spotlightProduct && (
          <article className="mb-6 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-5 relative aspect-[4/3] lg:aspect-auto lg:min-h-[300px] bg-[var(--theme-surface-muted)]">
              <button
                type="button"
                onClick={() => onSelectProduct(spotlightProduct)}
                className="block w-full h-full text-left group"
                aria-label={`${spotlightProduct.title} detayını gör`}
              >
                <MediaFrame
                  src={spotlightProduct.image}
                  alt={spotlightProduct.title}
                  className="w-full h-full lg:absolute lg:inset-0"
                  imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
              </button>
              <button
                type="button"
                onClick={() => onToggleFavorite(spotlightProduct)}
                aria-label={spotlightFavorite ? 'Favorilerden çıkar' : 'Favorilere ekle'}
                className={`absolute top-4 right-4 w-10 h-10 rounded-[8px] border flex items-center justify-center transition-colors ${
                  spotlightFavorite
                    ? 'bg-[var(--theme-primary)] border-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                    : 'bg-[var(--theme-surface)]/95 border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-accent)]'
                }`}
              >
                <Heart
                  className="w-4 h-4"
                  fill={spotlightFavorite ? 'currentColor' : 'none'}
                />
              </button>
            </div>

            <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[var(--theme-accent)]">
                  <span>
                    {spotlightProduct.productionType} · {spotlightProduct.subCraft}
                  </span>
                  {spotlightRating && (
                    <span className="inline-flex items-center gap-1 text-[var(--theme-text)] tabular-nums">
                      <Star className="w-3.5 h-3.5 text-[var(--theme-accent)] fill-current" />
                      <span>{spotlightRating.rating.toFixed(1)}</span>
                      {spotlightRating.reviewCount > 0 && (
                        <span className="text-[var(--theme-text-muted)]">
                          ({spotlightRating.reviewCount})
                        </span>
                      )}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onSelectProduct(spotlightProduct)}
                  className="text-left block mt-2"
                >
                  <h3 className="text-2xl sm:text-[26px] font-bold text-[var(--theme-text)] hover:text-[var(--theme-accent)] transition-colors leading-snug">
                    {spotlightProduct.title}
                  </h3>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenStore(spotlightProduct.storeId)}
                  className="mt-1.5 text-xs sm:text-sm font-medium text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] underline underline-offset-4"
                >
                  {spotlightProduct.storeName} · {spotlightProduct.artisanName} ({spotlightProduct.artisanCity})
                </button>

                <p className="mt-3 text-sm sm:text-base text-[var(--theme-text-muted)] leading-relaxed">
                  {spotlightProduct.description}
                </p>

                <div className="mt-4 pt-4 border-t border-[var(--theme-border)] grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                  <div>
                    <span className="text-[var(--theme-text-muted)] block">Malzeme</span>
                    <span className="font-semibold text-[var(--theme-text)] line-clamp-1">
                      {spotlightProduct.material}
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--theme-text-muted)] block">Hazırlık</span>
                    <span className="font-semibold text-[var(--theme-text)] tabular-nums">
                      {spotlightProduct.craftPrepTime}
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--theme-text-muted)] block">Kargo</span>
                    <span className="font-semibold text-[var(--theme-text)] tabular-nums">
                      {spotlightProduct.shippingTime}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-5 border-t border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="tabular-nums text-2xl sm:text-3xl font-bold text-[var(--theme-text)]">
                    {spotlightProduct.price.toLocaleString('tr-TR')} ₺
                  </span>
                  {(spotlightProduct.isCustomizable || spotlightProduct.supportsBulkOrder) && (
                    <span className="block text-xs font-medium text-[var(--theme-accent)] mt-0.5">
                      {spotlightProduct.supportsBulkOrder
                        ? 'Toplu & Kişiye Özel Sipariş Uygun'
                        : 'Kişiselleştirilebilir Üretim'}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onSelectProduct(spotlightProduct)}
                    className="min-h-[44px] px-4 py-2.5 rounded-[8px] border border-[var(--theme-border)] text-xs sm:text-sm font-semibold text-[var(--theme-text)] hover:border-[var(--theme-primary)] transition-colors"
                  >
                    Ürünü İncele
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddToCart(spotlightProduct)}
                    className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs sm:text-sm font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>Sepete Ekle</span>
                  </button>
                </div>
              </div>
            </div>
          </article>
        )}

        {/* 3 Aligned Supporting Product Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {gridProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isFavorite={favoriteIds.includes(product.id)}
              onToggleFavorite={onToggleFavorite}
              onAddToCart={onAddToCart}
              onSelectProduct={onSelectProduct}
              onOpenStore={onOpenStore}
            />
          ))}
        </div>

        <div className="mt-7 flex justify-end">
          <button
            type="button"
            onClick={() => onSelectCategory(currentTab.categorySlug)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] transition-colors"
          >
            <span>{currentTab.ctaLabel}</span>
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
};
