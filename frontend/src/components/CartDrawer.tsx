import React, { useEffect } from 'react';
import {
  X,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Store,
  ArrowRight,
  RotateCcw,
  Heart,
} from 'lucide-react';
import { CartItem, Product } from '../types/mall';
import {
  calculateCartPricing,
  formatKurusTRY,
  getCartItemLineTotalKurus,
  getCartItemUnitPriceKurus,
  getMaxAllowedCartQuantity,
} from '../utils/commerce';
import { MediaFrame } from './MediaFrame';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  discountCode: string;
  favoriteIds?: string[];
  onUpdateQuantity: (cartItemId: string, delta: number) => void;
  onRemoveItem: (cartItemId: string) => void;
  onMoveToFavorites?: (cartItemId: string) => void;
  onOpenCartPage: () => void;
  onProceedToCheckout: () => void;
  onOpenStore: (storeId: string) => void;
  onOpenProduct: (product: Product) => void;
  onResetThreeVendorDemoCart: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  items,
  discountCode,
  favoriteIds = [],
  onUpdateQuantity,
  onRemoveItem,
  onMoveToFavorites,
  onOpenCartPage,
  onProceedToCheckout,
  onOpenStore,
  onOpenProduct,
  onResetThreeVendorDemoCart,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const pricing = calculateCartPricing(items, discountCode);
  const { standardItems, bulkQuoteItems, vendorGroups } = pricing;
  const totalCount = items.reduce((acc, i) => acc + i.quantity, 0);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Alışveriş Sepeti"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[var(--theme-background)] h-full border-l border-[var(--theme-border)] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-[var(--theme-border)] flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--theme-accent)] font-semibold">
              {vendorGroups.length > 0
                ? `${vendorGroups.length} Usta Mağazası · Çok Satıcılı Sepet`
                : 'Atölyeden Doğrudan Gönderim'}
            </p>
            <h2 className="font-editorial text-2xl font-semibold text-[var(--theme-text)]">
              Sepetim ({totalCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Sepeti kapat"
            className="w-10 h-10 rounded-[8px] flex items-center justify-center text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface-muted)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="w-8 h-8 text-[var(--theme-accent)] mb-3" strokeWidth={1.4} />
              <h3 className="font-editorial text-2xl text-[var(--theme-text)] mb-2">
                Sepetiniz şu an boş
              </h3>
              <p className="text-sm text-[var(--theme-text-muted)] max-w-xs leading-relaxed">
                Birden fazla ustanın ürününü tek sepette birleştirebilir, her atölyenin gönderimini ayrı takip edebilirsiniz.
              </p>
              <button
                type="button"
                onClick={onResetThreeVendorDemoCart}
                className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-[8px] border border-[var(--theme-accent)] text-xs font-semibold text-[var(--theme-accent)] hover:bg-[var(--theme-primary)] hover:border-[var(--theme-primary)] hover:text-[var(--theme-on-primary)] transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                3 Üreticili Demo Sepeti Yükle
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {vendorGroups.map((group) => (
                <div
                  key={group.storeId}
                  className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden"
                >
                  <div className="px-3.5 py-2.5 border-b border-[var(--theme-border)] bg-[var(--theme-surface-muted)] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenStore(group.storeId);
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] truncate"
                    >
                      <Store className="w-3.5 h-3.5 text-[var(--theme-accent)] shrink-0" />
                      <span className="truncate">{group.storeName}</span>
                    </button>
                    <span className="tabular-nums text-[11px] text-[var(--theme-text-muted)] shrink-0">
                      Kargo:{' '}
                      {group.shippingFeeKurus === 0
                        ? 'Ücretsiz'
                        : formatKurusTRY(group.shippingFeeKurus)}
                    </span>
                  </div>

                  <div className="divide-y divide-[var(--theme-border)]">
                    {group.items.map((item) => {
                      const unitPriceKurus = getCartItemUnitPriceKurus(item);
                      const lineTotalKurus = getCartItemLineTotalKurus(item);
                      const maxAllowed = getMaxAllowedCartQuantity(item.product);
                      const isAtStockCap =
                        maxAllowed !== null && item.quantity >= maxAllowed;
                      const selectedColor =
                        item.orderDetails?.selectedColor ||
                        item.product.availableColors?.[0];
                      const selectedSize =
                        item.orderDetails?.selectedSize ||
                        item.product.sizeOptions?.[0];
                      const isAlreadyFavorite = favoriteIds.includes(item.product.id);

                      return (
                        <div key={item.id} className="p-3.5 flex gap-3.5">
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenProduct(item.product);
                            }}
                            className="w-18 h-18 rounded-[8px] overflow-hidden border border-[var(--theme-border)] shrink-0"
                          >
                            <MediaFrame
                              src={item.product.image}
                              alt={item.product.title}
                              className="w-18 h-18"
                            />
                          </button>
                          <div className="flex-1 min-w-0">
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenProduct(item.product);
                              }}
                              className="font-editorial text-base font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] text-left leading-snug block truncate w-full"
                            >
                              {item.product.title}
                            </button>
                            <p className="text-[11px] text-[var(--theme-text-muted)] mt-0.5 truncate">
                              {item.product.artisanName} · Hazırlık: {item.product.craftPrepTime}
                            </p>
                            {(selectedColor || selectedSize) && (
                              <p className="text-[11px] text-[var(--theme-text-muted)] mt-0.5 truncate">
                                {[
                                  selectedColor ? `Renk: ${selectedColor}` : null,
                                  selectedSize ? `Ölçü: ${selectedSize}` : null,
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                            )}
                            {item.customNote && (
                              <p className="text-[11px] text-[var(--theme-text-muted)] bg-[var(--theme-surface-muted)] rounded-[6px] px-2 py-1 mt-1.5 line-clamp-2">
                                {item.customNote}
                              </p>
                            )}

                            <div className="flex items-center justify-between mt-2.5 gap-2">
                              <div>
                                <div className="inline-flex items-center border border-[var(--theme-border)] rounded-[6px] bg-[var(--theme-background)]">
                                  <button
                                    type="button"
                                    onClick={() => onUpdateQuantity(item.id, -1)}
                                    aria-label="Adedi azalt"
                                    className="w-9 h-9 flex items-center justify-center text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)]"
                                  >
                                    <Minus className="w-3.5 h-3.5" />
                                  </button>
                                  <span className="tabular-nums px-2 text-xs font-semibold text-[var(--theme-text)]">
                                    {item.quantity}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={isAtStockCap}
                                    onClick={() => onUpdateQuantity(item.id, 1)}
                                    aria-label="Adedi artır"
                                    className="w-9 h-9 flex items-center justify-center text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)] disabled:opacity-40 disabled:cursor-not-allowed"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                                {maxAllowed !== null && (
                                  <p className="text-[10px] text-[var(--theme-text-muted)] mt-0.5 tabular-nums">
                                    Stok sınırı: {maxAllowed} adet
                                  </p>
                                )}
                              </div>

                              <div className="text-right">
                                <span className="tabular-nums text-xs font-semibold text-[var(--theme-text)] block">
                                  {formatKurusTRY(lineTotalKurus)}
                                </span>
                                <span className="tabular-nums text-[10px] text-[var(--theme-text-muted)] block">
                                  Birim: {formatKurusTRY(unitPriceKurus)}
                                </span>
                              </div>
                            </div>

                            <div className="mt-2 pt-2 border-t border-[var(--theme-border)] flex items-center justify-between gap-2">
                              {onMoveToFavorites ? (
                                <button
                                  type="button"
                                  onClick={() => onMoveToFavorites(item.id)}
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--theme-accent)] hover:text-[var(--theme-text)] transition-colors"
                                >
                                  <Heart className="w-3 h-3" />
                                  <span>
                                    {isAlreadyFavorite ? 'Favorilerde (Sepetten Al)' : 'Favorilere Taşı'}
                                  </span>
                                </button>
                              ) : (
                                <span />
                              )}
                              <button
                                type="button"
                                onClick={() => onRemoveItem(item.id)}
                                aria-label="Ürünü sepetten kaldır"
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--theme-text-muted)] hover:text-[var(--theme-danger)] transition-colors"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Kaldır</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Per-vendor subtotal row */}
                  <div className="px-3.5 py-2 border-t border-[var(--theme-border)] bg-[var(--theme-surface-muted)] flex items-center justify-between text-[11px]">
                    <span className="text-[var(--theme-text-muted)]">
                      Mağaza Ara Toplamı ({group.totalItemCount} ürün)
                    </span>
                    <span className="tabular-nums font-semibold text-[var(--theme-text)]">
                      {formatKurusTRY(group.subtotalKurus)}
                    </span>
                  </div>
                </div>
              ))}

              {bulkQuoteItems.length > 0 && (
                <div className="p-3.5 rounded-[8px] border border-[var(--theme-accent)] bg-[var(--theme-accent-soft)] text-xs text-[var(--theme-text-muted)]">
                  <p className="font-semibold text-[var(--theme-text)]">
                    +{bulkQuoteItems.length} Toplu Sipariş Teklif Kalemi
                  </p>
                  <p className="mt-1 leading-relaxed">
                    Toplu siparişler standart ödeme sepetinden ayrı tutulur. Detaylı sepet sayfasından üreticiye teklif talebi gönderebilirsiniz.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="p-5 border-t border-[var(--theme-border)] bg-[var(--theme-surface-muted)] space-y-3">
            <div className="space-y-1.5 text-xs text-[var(--theme-text-muted)]">
              <div className="flex items-center justify-between">
                <span>Ürün Ara Toplamı ({pricing.standardItemCount} ürün)</span>
                <span className="tabular-nums font-medium text-[var(--theme-text)]">
                  {formatKurusTRY(pricing.subtotalKurus)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Üretici Bazlı Kargo ({vendorGroups.length} gönderi)</span>
                <span className="tabular-nums font-medium text-[var(--theme-text)]">
                  {pricing.shippingTotalKurus === 0
                    ? 'Ücretsiz'
                    : formatKurusTRY(pricing.shippingTotalKurus)}
                </span>
              </div>
              {pricing.discountTotalKurus > 0 && (
                <div className="flex items-center justify-between text-[var(--theme-success)]">
                  <span className="pr-2 truncate">{pricing.discountLabel}</span>
                  <span className="tabular-nums font-semibold shrink-0">
                    -{formatKurusTRY(pricing.discountTotalKurus)}
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-baseline justify-between pt-2.5 border-t border-[var(--theme-border)]">
              <span className="text-sm font-semibold text-[var(--theme-text)]">Genel Toplam</span>
              <span className="tabular-nums font-editorial text-2xl font-semibold text-[var(--theme-text)]">
                {formatKurusTRY(pricing.grandTotalKurus)}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCartPage();
                }}
                className="w-full py-2.5 px-4 rounded-[8px] border border-[var(--theme-accent)] text-[var(--theme-accent)] text-xs font-semibold hover:bg-[var(--theme-primary)] hover:border-[var(--theme-primary)] hover:text-[var(--theme-on-primary)] transition-colors"
              >
                Sepeti Görüntüle ve Düzenle
              </button>
              {standardItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onProceedToCheckout();
                  }}
                  className="w-full py-3 px-4 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors inline-flex items-center justify-center gap-2"
                >
                  Ödemeye Geç
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
