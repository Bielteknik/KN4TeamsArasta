import React, { useState } from 'react';
import { Heart, ShoppingBag, Star, Check, Store } from 'lucide-react';
import { Product } from '../types/mall';
import { getProductRatingSummary, isProductOutOfStock } from '../utils/catalogFilter';
import { MediaFrame } from './MediaFrame';

interface ProductCardProps {
  product: Product;
  isFavorite: boolean;
  onToggleFavorite: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onSelectProduct: (product: Product) => void;
  onOpenStore: (storeId: string) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  isFavorite,
  onToggleFavorite,
  onAddToCart,
  onSelectProduct,
  onOpenStore,
}) => {
  const [justAdded, setJustAdded] = useState(false);
  const ratingInfo = getProductRatingSummary(product);
  const outOfStock = isProductOutOfStock(product);

  const handleAddClick = () => {
    if (outOfStock) return;
    onAddToCart(product);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <article className="group rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden flex flex-col justify-between transition-colors duration-200 hover:border-[var(--theme-primary)]">
      <div>
        {/* Product Photograph — Unobstructed, Consistent 4:3 Ratio */}
        <div className="relative aspect-[4/3] overflow-hidden bg-[var(--theme-surface-muted)]">
          <button
            type="button"
            onClick={() => onSelectProduct(product)}
            className="w-full h-full block text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--theme-primary)]"
            aria-label={`${product.title} detayını gör`}
          >
            <MediaFrame
              src={product.image}
              alt={product.title}
              className="w-full h-full"
              imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          </button>

          <button
            type="button"
            onClick={() => onToggleFavorite(product)}
            aria-label={isFavorite ? 'Favorilerden çıkar' : 'Favorilere ekle'}
            aria-pressed={isFavorite}
            className={`absolute top-2.5 right-2.5 w-9 h-9 rounded-[8px] flex items-center justify-center border transition-colors ${
              isFavorite
                ? 'bg-[var(--theme-primary)] border-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                : 'bg-[var(--theme-surface)]/95 border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-primary)]'
            }`}
          >
            <Heart className="w-4 h-4" fill={isFavorite ? 'currentColor' : 'none'} />
          </button>
        </div>

        {/* Card Content — Crisp Hierarchy & Aligned Baselines */}
        <div className="p-4 flex flex-col">
          {/* Row 1: Stock / Production Status & Rating */}
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span
              className={`font-semibold truncate ${
                outOfStock
                  ? 'text-[var(--theme-text-muted)]'
                  : product.isReadyToShip
                    ? 'text-[var(--theme-primary)]'
                    : 'text-[var(--theme-accent)]'
              }`}
            >
              {outOfStock
                ? 'Stokta Yok'
                : product.isReadyToShip
                  ? 'Stokta · Hemen Gönderim'
                  : product.productionType}
            </span>

            <span
              title={
                ratingInfo.reviewCount > 0
                  ? `${ratingInfo.rating.toFixed(1)} (${ratingInfo.reviewCount} değerlendirme)`
                  : `Ürün puanı: ${ratingInfo.rating.toFixed(1)}`
              }
              className="inline-flex items-center gap-1 font-semibold text-[var(--theme-text)] shrink-0 tabular-nums"
            >
              <Star className="w-3 h-3 text-[var(--theme-accent)] fill-current" />
              <span>{ratingInfo.rating.toFixed(1)}</span>
              {ratingInfo.reviewCount > 0 && (
                <span className="text-[var(--theme-text-muted)] font-normal">
                  ({ratingInfo.reviewCount})
                </span>
              )}
            </span>
          </div>

          {/* Row 2: Product Title (Consistent 2-Line Height) */}
          <button
            type="button"
            onClick={() => onSelectProduct(product)}
            className="text-left block w-full mt-1.5"
          >
            <h3 className="text-[15px] sm:text-base font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-primary)] transition-colors leading-snug line-clamp-2 min-h-[2.75rem]">
              {product.title}
            </h3>
          </button>

          {/* Row 3: Visible Producer & Store Identity */}
          <button
            type="button"
            onClick={() => onOpenStore(product.storeId)}
            className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] transition-colors text-left max-w-full"
            title={`${product.storeName} (${product.artisanName} · ${product.artisanCity})`}
          >
            <Store className="w-3.5 h-3.5 text-[var(--theme-accent)] shrink-0" />
            <span className="font-medium underline underline-offset-4 truncate">
              {product.storeName}
            </span>
            <span className="shrink-0 opacity-75">· {product.artisanCity.split(',')[0]}</span>
          </button>

          {/* Row 4: Concise Craft Metadata */}
          <div className="mt-3 pt-2.5 border-t border-[var(--theme-border)] flex items-center justify-between gap-2 text-[11px] text-[var(--theme-text-muted)]">
            <span className="truncate" title={product.material}>
              {product.materialTag || product.material}
            </span>
            <span className="shrink-0 tabular-nums font-medium text-[var(--theme-text)]">
              {product.isReadyToShip ? product.shippingTime : product.craftPrepTime}
            </span>
          </div>
        </div>
      </div>

      {/* Footer: Aligned Price & Shopping Actions */}
      <div className="px-4 pb-4 pt-3 border-t border-[var(--theme-border)] bg-[var(--theme-surface)] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="tabular-nums text-lg sm:text-xl font-bold text-[var(--theme-text)] block leading-none">
            {product.price.toLocaleString('tr-TR')} ₺
          </span>
          <span className="text-[11px] text-[var(--theme-text-muted)] block mt-1 truncate">
            {product.supportsBulkOrder
              ? 'Toplu siparişe uygun'
              : product.isCustomizable
                ? 'Kişiselleştirilebilir'
                : product.subCraft}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onSelectProduct(product)}
            aria-label={`${product.title} detayını incele`}
            className="h-9 px-2.5 rounded-[8px] border border-[var(--theme-border)] inline-flex items-center justify-center text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-primary)] hover:bg-[var(--theme-surface-muted)] transition-colors whitespace-nowrap"
          >
            İncele
          </button>
          <button
            type="button"
            onClick={handleAddClick}
            disabled={outOfStock}
            className={`h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-[8px] text-xs font-semibold transition-colors whitespace-nowrap ${
              outOfStock
                ? 'bg-[var(--theme-surface-muted)] text-[var(--theme-text-muted)] cursor-not-allowed'
                : 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)] hover:bg-[var(--theme-primary-hover)]'
            }`}
          >
            {justAdded ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Eklendi</span>
              </>
            ) : (
              <>
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Sepete Ekle</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
};

export const ProductCardSkeleton: React.FC = () => (
  <div
    aria-hidden="true"
    className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden flex flex-col justify-between animate-pulse"
  >
    <div>
      <div className="aspect-[4/3] bg-[var(--theme-surface-muted)]" />
      <div className="p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="h-3 w-28 rounded bg-[var(--theme-surface-muted)]" />
          <div className="h-3 w-12 rounded bg-[var(--theme-surface-muted)]" />
        </div>
        <div className="h-4 w-11/12 rounded bg-[var(--theme-surface-muted)]" />
        <div className="h-4 w-7/12 rounded bg-[var(--theme-surface-muted)]" />
        <div className="h-3 w-36 rounded bg-[var(--theme-surface-muted)]" />
        <div className="pt-2.5 border-t border-[var(--theme-border)] flex justify-between">
          <div className="h-3 w-24 rounded bg-[var(--theme-surface-muted)]" />
          <div className="h-3 w-16 rounded bg-[var(--theme-surface-muted)]" />
        </div>
      </div>
    </div>
    <div className="px-4 pb-4 pt-3 border-t border-[var(--theme-border)] flex items-center justify-between gap-2">
      <div className="space-y-1.5">
        <div className="h-5 w-20 rounded bg-[var(--theme-surface-muted)]" />
        <div className="h-3 w-24 rounded bg-[var(--theme-surface-muted)]" />
      </div>
      <div className="flex gap-1.5">
        <div className="h-9 w-14 rounded-[8px] bg-[var(--theme-surface-muted)]" />
        <div className="h-9 w-24 rounded-[8px] bg-[var(--theme-surface-muted)]" />
      </div>
    </div>
  </div>
);
