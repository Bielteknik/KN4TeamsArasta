import React from 'react';
import { AlertCircle, ArrowRight, ArrowUpRight, RefreshCw } from 'lucide-react';
import { CATEGORIES } from '../data/mallData';
import { USE_BACKEND_CATALOG } from '../services/catalogApi';
import { CategoryItem, CategorySlug, Product } from '../types/mall';
import { MediaFrame } from './MediaFrame';
import { ProductCard, ProductCardSkeleton } from './ProductCard';

interface CategoriesAndBazaarSectionProps {
  categories?: CategoryItem[];
  products: Product[];
  selectedCategory: CategorySlug | 'all';
  onOpenCategoryListing: (slug: CategorySlug | 'all') => void;
  favoriteIds: string[];
  onToggleFavorite: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onSelectProduct: (product: Product) => void;
  onOpenStore: (storeId: string) => void;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

const CATEGORY_IMAGE_POSITION: Record<CategorySlug, string> = {
  'kadin-emegi-ve-el-isleri': 'object-center',
  'dugun-nisan-ve-ozel-gunler': 'object-[50%_55%]',
  'bebek-ve-cocuk': 'object-[50%_45%]',
  'ev-ve-yasam': 'object-[50%_62%]',
  'moda-ve-aksesuar': 'object-center',
  'ahsap-seramik-ve-cam': 'object-[50%_55%]',
  'geleneksel-ve-yoresel-urunler': 'object-center',
  'ozel-tasarim-ve-hediyeler': 'object-center',
};

export const CategoriesAndBazaarSection: React.FC<CategoriesAndBazaarSectionProps> = ({
  categories,
  products,
  selectedCategory,
  onOpenCategoryListing,
  favoriteIds,
  onToggleFavorite,
  onAddToCart,
  onSelectProduct,
  onOpenStore,
  isLoading = false,
  error = null,
  onRetry,
}) => {
  const activeCategories = categories ?? (USE_BACKEND_CATALOG ? [] : CATEGORIES);

  // Curated 6 flagship products representing diverse craft categories & workshops
  const featuredShowcaseIds = [
    'prod-kadin-1',
    'prod-bebek-1',
    'prod-dugun-3',
    'prod-ahsap-3',
    'prod-moda-1',
    'prod-seramik-1',
  ];

  const curatedProducts = featuredShowcaseIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p));

  const showcasedProducts =
    curatedProducts.length > 0 ? curatedProducts : products.slice(0, 6);

  return (
    <>
      {/* 2. KATEGORİ VE ÇARŞI KEŞFİ */}
      <section
        id="carsi"
        className="py-8 lg:py-11 border-b border-[var(--theme-border)]"
      >
        <div className="w-full max-w-[1800px] mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6 pb-4 border-b border-[var(--theme-border)]">
            <div>
              <p className="text-[11px] sm:text-xs uppercase tracking-[0.16em] text-[var(--theme-accent)] font-semibold">
                Çarşı Keşfi · {activeCategories.length} Ana Zanaat Kategorisi
              </p>
              <h2 className="text-2xl sm:text-3xl lg:text-[34px] font-bold text-[var(--theme-text)] mt-1 leading-tight">
                Kategorilere Göre Alışveriş
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onOpenCategoryListing('all')}
              className="group inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] transition-colors self-start sm:self-auto whitespace-nowrap"
            >
              <span>Tüm Çarşıyı Gör ({products.length} Ürün)</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5" />
            </button>
          </div>

          {error ? (
            <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-[var(--theme-accent)] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-[var(--theme-text)]">
                    Kategoriler yüklenemedi
                  </p>
                  <p className="text-xs text-[var(--theme-text-muted)] mt-1">{error}</p>
                </div>
              </div>
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors shrink-0 self-start sm:self-auto"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Tekrar Dene</span>
                </button>
              )}
            </div>
          ) : isLoading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="rounded-[8px] overflow-hidden border border-[var(--theme-border)] bg-[var(--theme-surface)] animate-pulse"
                >
                  <div className="aspect-[4/3] w-full bg-[var(--theme-surface-muted)]" />
                  <div className="p-4 space-y-2.5">
                    <div className="h-4 w-2/3 rounded bg-[var(--theme-surface-muted)]" />
                    <div className="h-3 w-1/2 rounded bg-[var(--theme-surface-muted)]" />
                  </div>
                </div>
              ))}
            </div>
          ) : activeCategories.length === 0 ? (
            <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-8 text-center">
              <p className="text-sm font-semibold text-[var(--theme-text)]">
                Henüz aktif kategori bulunmuyor
              </p>
              <p className="text-xs text-[var(--theme-text-muted)] mt-1">
                Katalogda yayınlanmış kategori eklendiğinde burada listelenecektir.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {activeCategories.map((cat) => {
              const isSelected = selectedCategory === cat.slug;
              const liveCount =
                products.filter((p) => p.categorySlug === cat.slug).length || cat.count;
              const focalPosition = CATEGORY_IMAGE_POSITION[cat.slug] ?? 'object-center';

              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onOpenCategoryListing(cat.slug)}
                  className={`group rounded-[8px] overflow-hidden border bg-[var(--theme-surface)] text-left flex flex-col transition-colors duration-200 hover:border-[var(--theme-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)] ${
                    isSelected
                      ? 'border-[var(--theme-primary)] ring-1 ring-[var(--theme-primary)]'
                      : 'border-[var(--theme-border)]'
                  }`}
                >
                  {/* Equal-height 4:3 craft photo across all 8 category cards */}
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[var(--theme-surface-muted)] shrink-0">
                    <MediaFrame
                      src={cat.image}
                      alt={cat.name}
                      className="w-full h-full"
                      imgClassName={`w-full h-full object-cover ${focalPosition} transition-transform duration-500 group-hover:scale-[1.03]`}
                    />
                  </div>

                  {/* Consistent aligned content + anchored bottom link */}
                  <div className="p-3.5 sm:p-4 flex-1 w-full flex flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm sm:text-[16px] font-bold leading-snug text-[var(--theme-text)] group-hover:text-[var(--theme-accent)] transition-colors line-clamp-2 min-h-[2.5rem] sm:min-h-[2.75rem]">
                        {cat.name}
                      </h3>
                      <span className="tabular-nums text-[11px] sm:text-xs font-semibold text-[var(--theme-accent)] shrink-0 pt-0.5">
                        {liveCount} ürün
                      </span>
                    </div>

                    <p className="text-[11px] sm:text-xs text-[var(--theme-text-muted)] mt-1 line-clamp-1">
                      {cat.featuredCrafts.slice(0, 3).join(' · ')}
                    </p>

                    <div className="mt-auto pt-3">
                      <span className="pt-2.5 border-t border-[var(--theme-border)] w-full inline-flex items-center justify-between text-[11px] sm:text-xs font-semibold text-[var(--theme-text)] group-hover:text-[var(--theme-accent)] transition-colors">
                        <span>Kategoriyi Aç</span>
                        <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
            </div>
          )}
        </div>
      </section>

      {/* 3. ÖNE ÇIKAN ÜRÜNLER */}
      <section
        id="one-cikanlar"
        className="py-10 lg:py-12 bg-[var(--theme-surface-muted)] border-b border-[var(--theme-border)]"
      >
        <div className="w-full max-w-[1800px] mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 pb-4 border-b border-[var(--theme-border)]">
            <div>
              <p className="text-[11px] sm:text-xs uppercase tracking-[0.16em] text-[var(--theme-accent)] font-semibold">
                Doğrudan Atölyeden · Seçkin El Emeği
              </p>
              <h2 className="text-2xl sm:text-3xl lg:text-[34px] font-bold text-[var(--theme-text)] mt-1 leading-tight">
                Öne Çıkan Ürünler
              </h2>
              <p className="text-sm text-[var(--theme-text-muted)] mt-1.5 max-w-xl">
                Farklı şehirlerdeki usta tezgâhlarından seçilen, tek sepette farklı üreticilerden güvenle sipariş verebileceğiniz el yapımı parçalar.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenCategoryListing('all')}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs sm:text-sm font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors whitespace-nowrap shrink-0 self-start md:self-auto"
            >
              <span>Tüm Ürünleri Gör ({products.length})</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {error ? (
            <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-[var(--theme-accent)] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-[var(--theme-text)]">
                    Ürünler yüklenemedi
                  </p>
                  <p className="text-xs text-[var(--theme-text-muted)] mt-1">{error}</p>
                </div>
              </div>
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors shrink-0 self-start sm:self-auto"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Tekrar Dene</span>
                </button>
              )}
            </div>
          ) : isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 3 }).map((_, idx) => (
                <ProductCardSkeleton key={idx} />
              ))}
            </div>
          ) : showcasedProducts.length === 0 ? (
            <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-8 text-center">
              <p className="text-sm font-semibold text-[var(--theme-text)]">
                Henüz yayınlanmış ürün bulunmuyor
              </p>
              <p className="text-xs text-[var(--theme-text-muted)] mt-1">
                Onaylanıp yayınlanan zanaat ürünleri burada görüntülenecektir.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {showcasedProducts.map((product) => (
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
          )}
        </div>
      </section>
    </>
  );
};
