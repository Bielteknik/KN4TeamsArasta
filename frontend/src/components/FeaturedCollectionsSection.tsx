import React from 'react';
import { AlertCircle, ArrowUpRight, Heart, RefreshCw } from 'lucide-react';
import { FEATURED_COLLECTIONS } from '../data/mallData';
import { USE_BACKEND_CATALOG } from '../services/catalogApi';
import { CategorySlug, Collection, Product } from '../types/mall';
import { MediaFrame } from './MediaFrame';

interface FeaturedCollectionsSectionProps {
  collections?: Collection[];
  products?: Product[];
  favoriteCollectionIds?: string[];
  onToggleFavoriteCollection?: (collectionId: string) => void;
  onSelectCollectionCategory: (slug: CategorySlug) => void;
  onSelectProduct?: (product: Product) => void;
  onOpenStore: (storeId: string) => void;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export const FeaturedCollectionsSection: React.FC<FeaturedCollectionsSectionProps> = ({
  collections,
  products = [],
  favoriteCollectionIds = [],
  onToggleFavoriteCollection,
  onSelectCollectionCategory,
  onSelectProduct,
  onOpenStore,
  isLoading = false,
  error = null,
  onRetry,
}) => {
  const activeCollections =
    collections ?? (USE_BACKEND_CATALOG ? [] : FEATURED_COLLECTIONS);
  const [leadCollection, ...secondaryCollections] = activeCollections;
  const isLeadFav = leadCollection
    ? favoriteCollectionIds.includes(leadCollection.id)
    : false;

  const leadProducts = leadCollection
    ? products
        .filter((p) => p.categorySlug === leadCollection.categorySlug)
        .slice(0, 3)
    : [];
  const leadLiveCount = leadCollection
    ? products.filter((p) => p.categorySlug === leadCollection.categorySlug).length ||
      leadCollection.itemCount
    : 0;

  return (
    <section
      id="koleksiyonlar"
      className="py-10 lg:py-14 border-b border-[var(--theme-border)]"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 pb-5 border-b border-[var(--theme-border)]">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-[var(--theme-accent)] font-semibold">
              Küratörlü Alışveriş Seçkileri · Doğrudan Atölyelerden
            </p>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[var(--theme-text)] mt-1.5">
              Özel Koleksiyonlar
            </h2>
          </div>
          <p className="text-sm text-[var(--theme-text-muted)] max-w-md leading-relaxed">
            Çeyiz ve masa tekstillerinden düğün hatıralarına, organik bebek odalarından el emeği hediyelere mevsimin öne çıkan koleksiyonları.
          </p>
        </div>

        {error ? (
          <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-[var(--theme-accent)] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-[var(--theme-text)]">
                  Koleksiyonlar yüklenemedi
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
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 animate-pulse">
            <div className="lg:col-span-7 h-80 rounded-[8px] bg-[var(--theme-surface-muted)] border border-[var(--theme-border)]" />
            <div className="lg:col-span-5 flex flex-col gap-6">
              <div className="h-36 rounded-[8px] bg-[var(--theme-surface-muted)] border border-[var(--theme-border)]" />
              <div className="h-36 rounded-[8px] bg-[var(--theme-surface-muted)] border border-[var(--theme-border)]" />
            </div>
          </div>
        ) : !leadCollection ? (
          <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-8 text-center">
            <p className="text-sm font-semibold text-[var(--theme-text)]">
              Henüz yayınlanmış koleksiyon bulunmuyor
            </p>
            <p className="text-xs text-[var(--theme-text-muted)] mt-1">
              Küratörlü koleksiyonlar yayınlandığında burada görüntülenecektir.
            </p>
          </div>
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
          {/* Lead Editorial Collection Composition */}
          <article className="lg:col-span-7 flex flex-col justify-between rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden group">
            <div>
              <div className="relative aspect-[16/10] overflow-hidden bg-[var(--theme-surface-muted)]">
                <button
                  type="button"
                  onClick={() => onSelectCollectionCategory(leadCollection.categorySlug)}
                  className="block w-full h-full text-left"
                  aria-label={`${leadCollection.title} koleksiyonunu aç`}
                >
                  <MediaFrame
                    src={leadCollection.image}
                    alt={leadCollection.title}
                    className="w-full h-full"
                    imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                  />
                </button>
                {onToggleFavoriteCollection && (
                  <button
                    type="button"
                    onClick={() => onToggleFavoriteCollection(leadCollection.id)}
                    aria-label={
                      isLeadFav
                        ? `${leadCollection.title} koleksiyonunu favorilerden çıkar`
                        : `${leadCollection.title} koleksiyonunu favorilere ekle`
                    }
                    className={`absolute top-4 right-4 w-10 h-10 rounded-[8px] border flex items-center justify-center transition-colors ${
                      isLeadFav
                        ? 'bg-[var(--theme-primary)] border-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                        : 'bg-[var(--theme-surface)]/95 border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-accent)]'
                    }`}
                  >
                    <Heart
                      className="w-4 h-4"
                      fill={isLeadFav ? 'currentColor' : 'none'}
                    />
                  </button>
                )}
              </div>

              <div className="p-6 sm:p-7">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--theme-accent)] font-semibold">
                  <span>{leadCollection.curatorNote}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{leadLiveCount} Ürün</span>
                  <span aria-hidden="true">·</span>
                  <span>{leadCollection.season}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectCollectionCategory(leadCollection.categorySlug)}
                  className="text-left block mt-2"
                >
                  <h3 className="text-xl sm:text-2xl font-bold text-[var(--theme-text)] hover:text-[var(--theme-accent)] transition-colors">
                    {leadCollection.title}
                  </h3>
                </button>
                <p className="text-sm sm:text-base text-[var(--theme-text-muted)] mt-2 leading-relaxed">
                  {leadCollection.subtitle}
                </p>

                {/* Live Real Product Thumbnails from this Collection */}
                {leadProducts.length > 0 && onSelectProduct && (
                  <div className="mt-5 pt-4 border-t border-[var(--theme-border)]">
                    <p className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[var(--theme-text-muted)] mb-2.5">
                      Koleksiyondan Seçili Parçalar
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {leadProducts.map((prod) => (
                        <button
                          key={prod.id}
                          type="button"
                          onClick={() => onSelectProduct(prod)}
                          className="group/item flex items-center gap-2.5 p-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] hover:border-[var(--theme-accent)] transition-colors text-left"
                        >
                          <MediaFrame
                            src={prod.image}
                            alt={prod.title}
                            className="w-12 h-12 rounded-[6px] shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[var(--theme-text)] group-hover/item:text-[var(--theme-accent)] line-clamp-1 transition-colors">
                              {prod.title}
                            </p>
                            <p className="tabular-nums text-xs font-bold text-[var(--theme-text-muted)] mt-0.5">
                              {prod.price.toLocaleString('tr-TR')} ₺
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="px-6 sm:px-7 pb-6 pt-4 border-t border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => onSelectCollectionCategory(leadCollection.categorySlug)}
                className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-sm font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors"
              >
                <span>Koleksiyonu İncele</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onOpenStore(leadCollection.storeId)}
                className="text-sm font-semibold text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] underline underline-offset-4"
              >
                Atölye Mağazasına Git
              </button>
            </div>
          </article>

          {/* Secondary Collections Stack */}
          <div className="lg:col-span-5 flex flex-col gap-7">
            {secondaryCollections.map((col) => {
              const isFav = favoriteCollectionIds.includes(col.id);
              const liveCount =
                products.filter((p) => p.categorySlug === col.categorySlug).length ||
                col.itemCount;
              const sampleProd = products.find((p) => p.categorySlug === col.categorySlug);

              return (
                <article
                  key={col.id}
                  className="flex-1 flex flex-col rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden group"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-12 flex-1">
                    <div className="sm:col-span-5 aspect-[4/3] sm:aspect-auto relative bg-[var(--theme-surface-muted)]">
                      <button
                        type="button"
                        onClick={() => onSelectCollectionCategory(col.categorySlug)}
                        className="w-full h-full block text-left"
                        aria-label={`${col.title} koleksiyonunu aç`}
                      >
                        <MediaFrame
                          src={col.image}
                          alt={col.title}
                          className="w-full h-full sm:absolute sm:inset-0"
                          imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                      </button>
                      {onToggleFavoriteCollection && (
                        <button
                          type="button"
                          onClick={() => onToggleFavoriteCollection(col.id)}
                          aria-label={
                            isFav
                              ? `${col.title} koleksiyonunu favorilerden çıkar`
                              : `${col.title} koleksiyonunu favorilere ekle`
                          }
                          className={`absolute top-3 right-3 w-9 h-9 rounded-[8px] border flex items-center justify-center transition-colors ${
                            isFav
                              ? 'bg-[var(--theme-primary)] border-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                              : 'bg-[var(--theme-surface)]/95 border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-accent)]'
                          }`}
                        >
                          <Heart
                            className="w-4 h-4"
                            fill={isFav ? 'currentColor' : 'none'}
                          />
                        </button>
                      )}
                    </div>

                    <div className="sm:col-span-7 p-5 sm:p-6 flex flex-col justify-between">
                      <div>
                        <p className="text-xs text-[var(--theme-accent)] font-semibold">
                          {col.curatorNote} · {col.season}
                        </p>
                        <button
                          type="button"
                          onClick={() => onSelectCollectionCategory(col.categorySlug)}
                          className="text-left block mt-1.5"
                        >
                          <h3 className="text-lg sm:text-xl font-bold text-[var(--theme-text)] hover:text-[var(--theme-accent)] transition-colors leading-snug">
                            {col.title}
                          </h3>
                        </button>
                        <p className="text-sm text-[var(--theme-text-muted)] mt-2 leading-relaxed line-clamp-2">
                          {col.subtitle}
                        </p>

                        {sampleProd && onSelectProduct && (
                          <button
                            type="button"
                            onClick={() => onSelectProduct(sampleProd)}
                            className="mt-3 text-xs text-[var(--theme-text-muted)] hover:text-[var(--theme-accent)] transition-colors text-left block"
                          >
                            <span className="font-semibold text-[var(--theme-text)]">
                              Öne Çıkan:
                            </span>{' '}
                            {sampleProd.title} ({sampleProd.price.toLocaleString('tr-TR')} ₺)
                          </button>
                        )}
                      </div>

                      <div className="mt-4 pt-3.5 border-t border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-2">
                        <span className="tabular-nums text-xs font-medium text-[var(--theme-text-muted)]">
                          {liveCount} El Emeği Ürün
                        </span>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => onOpenStore(col.storeId)}
                            className="text-xs font-medium text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] underline underline-offset-4"
                          >
                            Atölye
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectCollectionCategory(col.categorySlug)}
                            className="inline-flex items-center gap-1 text-xs font-bold text-[var(--theme-text)] hover:text-[var(--theme-accent)] whitespace-nowrap min-h-[36px]"
                          >
                            <span>Ürünleri Gör</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
        )}
      </div>
    </section>
  );
};
