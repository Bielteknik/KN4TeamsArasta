import React, { useState } from 'react';
import { AlertCircle, MapPin, ArrowUpRight, RefreshCw, UserCheck, UserPlus } from 'lucide-react';
import { ArtisanStore, Product } from '../types/mall';
import { MediaFrame } from './MediaFrame';

interface FeaturedStoresSectionProps {
  stores: ArtisanStore[];
  products?: Product[];
  followedStoreIds: string[];
  onToggleFollow: (storeId: string) => void;
  onOpenStore: (storeId: string) => void;
  onSelectProduct?: (product: Product) => void;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export const FeaturedStoresSection: React.FC<FeaturedStoresSectionProps> = ({
  stores,
  products = [],
  followedStoreIds,
  onToggleFollow,
  onOpenStore,
  onSelectProduct,
  isLoading = false,
  error = null,
  onRetry,
}) => {
  const [viewMode, setViewMode] = useState<'flagship' | 'all'>('flagship');

  const flagshipStores = stores.filter((s) => s.isDemoFlagship);
  const effectiveFlagships = flagshipStores.length > 0 ? flagshipStores : stores.slice(0, 4);
  const visibleStores = viewMode === 'flagship' ? effectiveFlagships : stores;

  return (
    <section
      id="magazalar"
      className="py-10 lg:py-14 border-b border-[var(--theme-border)]"
    >
      {/* Anchor compatibility for legacy #ustalar navigation */}
      <span id="ustalar" className="sr-only" aria-hidden="true" />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-8 pb-5 border-b border-[var(--theme-border)]">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-[var(--theme-accent)] font-semibold">
              Üreticiler ve Atölyeler · Aracısız Usta Mağazaları
            </p>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[var(--theme-text)] mt-1.5">
              Ustalarımız ve Mağazaları
            </h2>
            <p className="text-sm text-[var(--theme-text-muted)] max-w-2xl leading-relaxed mt-2">
              ARASTA&apos;da her usta kendi dijital mağazasının sahibidir. Üreticinin atölyesini, uzmanlık alanını ve öne çıkan el emeği ürününü doğrudan kendi vitrininden inceleyin.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('flagship')}
              className={`px-3.5 py-2 min-h-[40px] rounded-[8px] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'flagship'
                  ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                  : 'border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text-muted)] hover:border-[var(--theme-primary)]'
              }`}
            >
              Öne Çıkan {effectiveFlagships.length} Mağaza
            </button>
            <button
              type="button"
              onClick={() => setViewMode('all')}
              className={`px-3.5 py-2 min-h-[40px] rounded-[8px] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'all'
                  ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                  : 'border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text-muted)] hover:border-[var(--theme-primary)]'
              }`}
            >
              Tüm Mağazalar ({stores.length})
            </button>
          </div>
        </div>

        {error ? (
          <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-[var(--theme-accent)] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-[var(--theme-text)]">
                  Mağazalar yüklenemedi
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
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden animate-pulse"
              >
                <div className="aspect-[16/10] bg-[var(--theme-surface-muted)]" />
                <div className="p-5 space-y-3">
                  <div className="h-4 w-2/3 rounded bg-[var(--theme-surface-muted)]" />
                  <div className="h-3 w-full rounded bg-[var(--theme-surface-muted)]" />
                  <div className="h-9 w-full rounded bg-[var(--theme-surface-muted)]" />
                </div>
              </div>
            ))}
          </div>
        ) : visibleStores.length === 0 ? (
          <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-8 text-center">
            <p className="text-sm font-semibold text-[var(--theme-text)]">
              Henüz yayınlanmış mağaza bulunmuyor
            </p>
            <p className="text-xs text-[var(--theme-text-muted)] mt-1">
              Onaylı ve açık üretici mağazaları burada listelenecektir.
            </p>
          </div>
        ) : (
        <div
          className={
            viewMode === 'flagship'
              ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6'
              : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6'
          }
        >
          {visibleStores.map((store) => {
            const isFollowing = followedStoreIds.includes(store.id);
            const storeProducts = products.filter((p) => p.storeId === store.id);
            const featuredProduct = storeProducts[0];
            const productCount = storeProducts.length;
            const collectionCount =
              store.storeCollections?.length || store.collections.length;

            return (
              <article
                key={store.id}
                className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div>
                  {/* Workshop Cover Banner */}
                  <button
                    type="button"
                    onClick={() => onOpenStore(store.id)}
                    className="relative h-40 w-full block text-left group overflow-hidden bg-[var(--theme-surface-muted)]"
                  >
                    <MediaFrame
                      src={store.coverImage}
                      alt={`${store.storeName} atölye vitrini`}
                      className="w-full h-full transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                    <div className="absolute bottom-2.5 right-2.5 bg-[var(--theme-surface)]/95 text-[var(--theme-text)] px-2.5 py-1 rounded-[8px] text-[11px] font-semibold border border-[var(--theme-border)] tabular-nums">
                      {store.yearsOfCraft} Yıl Ustalık
                    </div>
                  </button>

                  <div className="px-5 pt-4 pb-4">
                    {/* Artisan Portrait + Name + Production Region */}
                    <div className="flex items-end gap-3 -mt-11 relative z-10 mb-3">
                      <MediaFrame
                        src={store.profileImage}
                        alt={store.artisanName}
                        className="w-16 h-16 rounded-[8px] border-2 border-[var(--theme-surface)] shrink-0 shadow-sm bg-[var(--theme-surface)]"
                      />
                      <div className="pt-6 min-w-0">
                        <p className="text-xs text-[var(--theme-accent)] font-bold truncate">
                          {store.artisanName}
                        </p>
                        <p className="text-xs text-[var(--theme-text-muted)] inline-flex items-center gap-1 truncate mt-0.5">
                          <MapPin className="w-3 h-3 shrink-0 text-[var(--theme-accent)]" />
                          <span className="truncate">{store.city}</span>
                        </p>
                      </div>
                    </div>

                    {/* Store Name & Specialty */}
                    <button
                      type="button"
                      onClick={() => onOpenStore(store.id)}
                      className="text-left group block"
                    >
                      <h3 className="text-lg sm:text-xl font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-accent)] transition-colors leading-snug">
                        {store.storeName}
                      </h3>
                    </button>

                    <p className="text-xs font-semibold text-[var(--theme-text-muted)] mt-1 line-clamp-1">
                      {store.title}
                    </p>
                    <p className="text-xs text-[var(--theme-text-muted)] mt-2 leading-relaxed line-clamp-2">
                      {store.shortDescription}
                    </p>

                    {/* Clickable Featured Real Product from this Artisan */}
                    {featuredProduct && (
                      <div className="mt-4 pt-3.5 border-t border-[var(--theme-border)]">
                        <p className="text-[10px] uppercase tracking-[0.14em] font-semibold text-[var(--theme-accent)] mb-2">
                          Öne Çıkan Ürün
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            onSelectProduct
                              ? onSelectProduct(featuredProduct)
                              : onOpenStore(store.id)
                          }
                          className="group/prod w-full flex items-center gap-3 p-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] hover:border-[var(--theme-accent)] transition-colors text-left"
                        >
                          <MediaFrame
                            src={featuredProduct.image}
                            alt={featuredProduct.title}
                            className="w-12 h-12 rounded-[6px] shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-[var(--theme-text)] group-hover/prod:text-[var(--theme-accent)] line-clamp-1 transition-colors">
                              {featuredProduct.title}
                            </p>
                            <p className="tabular-nums text-xs font-bold text-[var(--theme-text)] mt-0.5">
                              {featuredProduct.price.toLocaleString('tr-TR')} ₺
                            </p>
                          </div>
                          <ArrowUpRight className="w-3.5 h-3.5 text-[var(--theme-text-muted)] group-hover/prod:text-[var(--theme-accent)] shrink-0" />
                        </button>
                      </div>
                    )}

                    {/* Store Live Counts */}
                    <div className="mt-3.5 flex items-center justify-between gap-2 text-[11px] text-[var(--theme-text-muted)] tabular-nums">
                      <span>{productCount} El Emeği Ürün</span>
                      <span>{collectionCount} Koleksiyon</span>
                    </div>
                  </div>
                </div>

                {/* Store Actions */}
                <div className="px-5 pb-5 pt-1 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenStore(store.id)}
                    className="flex-1 min-h-[42px] py-2.5 px-3 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs sm:text-sm font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <span>Mağazayı Ziyaret Et</span>
                    <ArrowUpRight className="w-4 h-4 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleFollow(store.id)}
                    aria-label={
                      isFollowing
                        ? `${store.storeName} takibini bırak`
                        : `${store.storeName} mağazasını takip et`
                    }
                    className={`w-10 h-[42px] rounded-[8px] border flex items-center justify-center shrink-0 transition-colors ${
                      isFollowing
                        ? 'bg-[var(--theme-secondary)] border-[var(--theme-secondary)] text-[var(--theme-on-secondary)]'
                        : 'border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-primary)]'
                    }`}
                  >
                    {isFollowing ? (
                      <UserCheck className="w-4 h-4" />
                    ) : (
                      <UserPlus className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
        )}
      </div>
    </section>
  );
};
