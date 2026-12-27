import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Heart,
  ShoppingBag,
  Sparkles,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import { ArtisanStore, CategorySlug, Collection, Product } from '../types/mall';
import { isProductOutOfStock, isProductReadyInStock } from '../utils/catalogFilter';
import { FavoritesTab } from '../utils/router';
import { MediaFrame } from './MediaFrame';

interface FavoritesDrawerProps {
  open: boolean;
  favoriteProducts: Product[];
  unavailableProductCount?: number;
  followedStores: ArtisanStore[];
  favoriteCollections: Collection[];
  onClose: () => void;
  onRemoveFavoriteProduct: (product: Product) => void;
  onUnfollowStore: (storeId: string) => void;
  onRemoveFavoriteCollection: (collectionId: string) => void;
  onMoveToCart: (product: Product) => void;
  onSelectProduct: (product: Product) => void;
  onOpenStore: (storeId: string) => void;
  onSelectCollectionCategory: (slug: CategorySlug) => void;
  onOpenFavoritesPage?: (tab?: FavoritesTab) => void;
  onOpenAccountFavorites: () => void;
}

type FavTab = 'products' | 'stores' | 'collections';

const DRAWER_TO_PAGE_TAB: Record<FavTab, FavoritesTab> = {
  products: 'urunler',
  stores: 'ureticiler',
  collections: 'koleksiyonlar',
};

export const FavoritesDrawer: React.FC<FavoritesDrawerProps> = ({
  open,
  favoriteProducts,
  unavailableProductCount = 0,
  followedStores,
  favoriteCollections,
  onClose,
  onRemoveFavoriteProduct,
  onUnfollowStore,
  onRemoveFavoriteCollection,
  onMoveToCart,
  onSelectProduct,
  onOpenStore,
  onSelectCollectionCategory,
  onOpenFavoritesPage,
  onOpenAccountFavorites,
}) => {
  const [activeTab, setActiveTab] = useState<FavTab>('products');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const productsTabCount = favoriteProducts.length + unavailableProductCount;
  const totalCount =
    productsTabCount + followedStores.length + favoriteCollections.length;

  const handleOpenFullPage = (tab: FavoritesTab = DRAWER_TO_PAGE_TAB[activeTab]) => {
    onClose();
    if (onOpenFavoritesPage) {
      onOpenFavoritesPage(tab);
    } else {
      onOpenAccountFavorites();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Favorilerim"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[var(--theme-background)] h-full border-l border-[var(--theme-border)] shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-[var(--theme-border)] flex items-center justify-between bg-[var(--theme-surface)]">
          <div>
            <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--theme-accent)] font-semibold">
              Seçtiklerim
            </p>
            <h2 className="text-2xl font-bold text-[var(--theme-text)] tabular-nums">
              Favoriler ({totalCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Favorileri kapat"
            className="w-10 h-10 rounded-[8px] flex items-center justify-center text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface-muted)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3 Favorite Category Tabs */}
        <div className="px-4 py-3 border-b border-[var(--theme-border)] bg-[var(--theme-surface)] grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('products')}
            className={`px-2.5 py-2 min-h-[40px] rounded-[8px] text-xs font-semibold transition-colors tabular-nums ${
              activeTab === 'products'
                ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                : 'bg-[var(--theme-background)] text-[var(--theme-text-muted)] border border-[var(--theme-border)]'
            }`}
          >
            Ürünler ({productsTabCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('stores')}
            className={`px-2.5 py-2 min-h-[40px] rounded-[8px] text-xs font-semibold transition-colors tabular-nums ${
              activeTab === 'stores'
                ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                : 'bg-[var(--theme-background)] text-[var(--theme-text-muted)] border border-[var(--theme-border)]'
            }`}
          >
            Üreticiler ({followedStores.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('collections')}
            className={`px-2.5 py-2 min-h-[40px] rounded-[8px] text-xs font-semibold transition-colors tabular-nums ${
              activeTab === 'collections'
                ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                : 'bg-[var(--theme-background)] text-[var(--theme-text-muted)] border border-[var(--theme-border)]'
            }`}
          >
            Koleksiyon ({favoriteCollections.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* TAB 1: PRODUCTS */}
          {activeTab === 'products' &&
            (favoriteProducts.length === 0 && unavailableProductCount === 0 ? (
              <div className="text-center py-14 px-4">
                <Heart className="w-9 h-9 text-[var(--theme-border)] mx-auto mb-3" />
                <p className="text-lg font-bold text-[var(--theme-text)]">
                  Favori ürününüz henüz yok
                </p>
                <p className="text-xs text-[var(--theme-text-muted)] mt-2 leading-relaxed">
                  Beğendiğiniz el emeği ürünleri kalp simgesine dokunarak kaydedin; dilediğiniz zaman karşılaştırıp sepete ekleyin.
                </p>
              </div>
            ) : (
              <>
                {favoriteProducts.map((item) => {
                  const outOfStock = isProductOutOfStock(item);
                  const readyInStock = isProductReadyInStock(item);
                  return (
                    <div
                      key={item.id}
                      className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-3.5 flex gap-3.5"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectProduct(item);
                          onClose();
                        }}
                        className="w-20 h-20 rounded-[8px] overflow-hidden shrink-0"
                      >
                        <MediaFrame src={item.image} alt={item.title} className="w-full h-full" />
                      </button>
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <p className="text-[11px] font-semibold text-[var(--theme-accent)] truncate">
                            {item.storeName}
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              onSelectProduct(item);
                              onClose();
                            }}
                            className="text-left text-sm font-bold text-[var(--theme-text)] hover:text-[var(--theme-accent)] line-clamp-1"
                          >
                            {item.title}
                          </button>
                          <div className="flex items-center justify-between gap-2 mt-1">
                            <p className="tabular-nums text-xs font-bold text-[var(--theme-text)]">
                              {item.price.toLocaleString('tr-TR')} ₺
                            </p>
                            <span
                              className={`text-[11px] font-semibold ${
                                outOfStock
                                  ? 'text-[var(--theme-danger)]'
                                  : readyInStock
                                    ? 'text-[var(--theme-primary)]'
                                    : 'text-[var(--theme-text-muted)]'
                              }`}
                            >
                              {outOfStock
                                ? 'Stokta Yok'
                                : readyInStock
                                  ? 'Stokta'
                                  : item.productionType}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-[var(--theme-border)]">
                          <button
                            type="button"
                            disabled={outOfStock}
                            onClick={() => {
                              if (!outOfStock) onMoveToCart(item);
                            }}
                            className={`inline-flex items-center gap-1.5 text-xs font-semibold min-h-[36px] ${
                              outOfStock
                                ? 'text-[var(--theme-text-muted)] opacity-60 cursor-not-allowed'
                                : 'text-[var(--theme-text)] hover:text-[var(--theme-accent)]'
                            }`}
                          >
                            <ShoppingBag className="w-3.5 h-3.5" />
                            <span>{outOfStock ? 'Stokta Yok' : 'Sepete Ekle'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveFavoriteProduct(item)}
                            aria-label={`${item.title} ürününü favorilerden çıkar`}
                            className="w-9 h-9 rounded-[8px] flex items-center justify-center text-[var(--theme-text-muted)] hover:text-[var(--theme-danger)] hover:bg-[var(--theme-surface-muted)]"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {unavailableProductCount > 0 && (
                  <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] p-3.5 flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-[var(--theme-accent)] shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[var(--theme-text)]">
                        {unavailableProductCount} kayıtlı ürün şu anda satışta değil
                      </p>
                      <button
                        type="button"
                        onClick={() => handleOpenFullPage('urunler')}
                        className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[var(--theme-primary)] hover:underline"
                      >
                        <span>Favorilerim sayfasında incele</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </>
            ))}

          {/* TAB 2: FOLLOWED STORES */}
          {activeTab === 'stores' &&
            (followedStores.length === 0 ? (
              <div className="text-center py-14 px-4">
                <Store className="w-9 h-9 text-[var(--theme-border)] mx-auto mb-3" />
                <p className="text-lg font-bold text-[var(--theme-text)]">
                  Takip edilen üretici bulunmuyor
                </p>
                <p className="text-xs text-[var(--theme-text-muted)] mt-2 leading-relaxed">
                  Ustaların yeni tezgâh çıkışlarını ve sezonluk koleksiyonlarını kaçırmamak için mağazalarını takip edebilirsiniz.
                </p>
              </div>
            ) : (
              followedStores.map((store) => (
                <div
                  key={store.id}
                  className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-3.5 flex gap-3.5"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onOpenStore(store.id);
                      onClose();
                    }}
                    className="w-20 h-20 rounded-[8px] overflow-hidden shrink-0"
                  >
                    <MediaFrame
                      src={store.coverImage}
                      alt={store.storeName}
                      className="w-full h-full"
                    />
                  </button>
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <p className="text-[11px] font-semibold text-[var(--theme-accent)]">
                        {store.city}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          onOpenStore(store.id);
                          onClose();
                        }}
                        className="text-left text-sm font-bold text-[var(--theme-text)] hover:text-[var(--theme-accent)] line-clamp-1"
                      >
                        {store.storeName}
                      </button>
                      <p className="text-xs text-[var(--theme-text-muted)] truncate">
                        {store.artisanName}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-[var(--theme-border)]">
                      <button
                        type="button"
                        onClick={() => {
                          onOpenStore(store.id);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] min-h-[36px]"
                      >
                        <span>Mağazaya Git</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onUnfollowStore(store.id)}
                        className="text-xs text-[var(--theme-text-muted)] hover:text-[var(--theme-danger)] min-h-[36px]"
                      >
                        Takibi Bırak
                      </button>
                    </div>
                  </div>
                </div>
              ))
            ))}

          {/* TAB 3: FAVORITE COLLECTIONS */}
          {activeTab === 'collections' &&
            (favoriteCollections.length === 0 ? (
              <div className="text-center py-14 px-4">
                <Sparkles className="w-9 h-9 text-[var(--theme-border)] mx-auto mb-3" />
                <p className="text-lg font-bold text-[var(--theme-text)]">
                  Favori koleksiyonunuz henüz yok
                </p>
                <p className="text-xs text-[var(--theme-text-muted)] mt-2 leading-relaxed">
                  Öne Çıkan Koleksiyonlar bölümündeki seçkileri favorilerinize ekleyerek burada hızlıca ulaşabilirsiniz.
                </p>
              </div>
            ) : (
              favoriteCollections.map((col) => (
                <div
                  key={col.id}
                  className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-3.5 flex gap-3.5"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCollectionCategory(col.categorySlug);
                      onClose();
                    }}
                    className="w-20 h-20 rounded-[8px] overflow-hidden shrink-0"
                  >
                    <MediaFrame src={col.image} alt={col.title} className="w-full h-full" />
                  </button>
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <p className="text-[11px] font-semibold text-[var(--theme-accent)] truncate">
                        {col.curatorNote}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectCollectionCategory(col.categorySlug);
                          onClose();
                        }}
                        className="text-left text-sm font-bold text-[var(--theme-text)] hover:text-[var(--theme-accent)] line-clamp-1"
                      >
                        {col.title}
                      </button>
                      <p className="text-xs text-[var(--theme-text-muted)] mt-0.5 tabular-nums">
                        {col.itemCount} Ürün · {col.season}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-[var(--theme-border)]">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectCollectionCategory(col.categorySlug);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] min-h-[36px]"
                      >
                        <span>Koleksiyonu İncele</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveFavoriteCollection(col.id)}
                        aria-label={`${col.title} koleksiyonunu favorilerden çıkar`}
                        className="w-9 h-9 rounded-[8px] flex items-center justify-center text-[var(--theme-text-muted)] hover:text-[var(--theme-danger)] hover:bg-[var(--theme-surface-muted)]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            ))}
        </div>

        <div className="p-4 border-t border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-2">
          <button
            type="button"
            onClick={() => handleOpenFullPage(DRAWER_TO_PAGE_TAB[activeTab])}
            className="w-full py-3 min-h-[44px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors inline-flex items-center justify-center gap-1.5"
          >
            <span>Favorilerim Sayfasını Aç</span>
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

