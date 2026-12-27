import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Edit3,
  Gift,
  Heart,
  Minus,
  Package,
  Plus,
  RotateCcw,
  ShoppingBag,
  Store,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import {
  BulkQuoteRequest,
  CartItem,
  CustomOrderDetails,
  Product,
} from '../types/mall';
import {
  buildCustomNoteSummary,
  calculateCartPricing,
  createBulkQuoteFromProduct,
  evaluateDiscountCode,
  formatKurusTRY,
  getCartItemLineTotalKurus,
  getCartItemUnitPriceKurus,
  getMaxAllowedCartQuantity,
  toKurus,
} from '../utils/commerce';
import { MediaFrame } from './MediaFrame';

interface CartPageProps {
  items: CartItem[];
  discountCode: string;
  favoriteIds?: string[];
  onDiscountCodeChange: (code: string) => void;
  onUpdateQuantity: (cartItemId: string, delta: number) => void;
  onUpdateItem: (cartItemId: string, updates: Partial<CartItem>) => void;
  onRemoveItem: (cartItemId: string) => void;
  onMoveToFavorites?: (cartItemId: string) => void;
  onClearCart: () => void;
  onResetThreeVendorDemoCart: () => void;
  onOpenProduct: (product: Product) => void;
  onOpenStore: (storeId: string) => void;
  onProceedToCheckout: () => void;
  onContinueShopping: () => void;
  onSubmitBulkQuoteFromCart: (cartItemId: string, quote: BulkQuoteRequest) => void;
  onOpenOrders: (initialTab?: 'orders' | 'quotes') => void;
}

const BULK_PACK_OPTIONS = [25, 50, 100, 150, 250];

export const CartPage: React.FC<CartPageProps> = ({
  items,
  discountCode,
  favoriteIds = [],
  onDiscountCodeChange,
  onUpdateQuantity,
  onUpdateItem,
  onRemoveItem,
  onMoveToFavorites,
  onClearCart,
  onResetThreeVendorDemoCart,
  onOpenProduct,
  onOpenStore,
  onProceedToCheckout,
  onContinueShopping,
  onSubmitBulkQuoteFromCart,
  onOpenOrders,
}) => {
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    selectedColor: string;
    selectedSize: string;
    customName: string;
    eventDate: string;
    specialNote: string;
  }>({
    selectedColor: '',
    selectedSize: '',
    customName: '',
    eventDate: '',
    specialNote: '',
  });

  const [promoInput, setPromoInput] = useState(discountCode);
  const [promoFeedback, setPromoFeedback] = useState<string | null>(null);

  // Bulk quote local contact & confirmation state
  const [bulkCustomerName, setBulkCustomerName] = useState('Selin Karahan');
  const [bulkCustomerContact, setBulkCustomerContact] = useState('0532 418 72 90');
  const [submittedQuoteNumber, setSubmittedQuoteNumber] = useState<string | null>(null);

  const pricing = calculateCartPricing(items, discountCode);
  const { standardItems, bulkQuoteItems, vendorGroups } = pricing;

  const totalItemUnits = items.reduce((sum, i) => sum + i.quantity, 0);
  const uniqueVendorCount = new Set(items.map((i) => i.product.storeId)).size;

  const startEditingItem = (item: CartItem) => {
    setEditingItemId(item.id);
    setEditDraft({
      selectedColor:
        item.orderDetails?.selectedColor || item.product.availableColors?.[0] || '',
      selectedSize:
        item.orderDetails?.selectedSize ||
        item.product.sizeOptions?.[0] ||
        item.product.dimensions,
      customName: item.orderDetails?.customName || '',
      eventDate: item.orderDetails?.eventDate || '',
      specialNote: item.orderDetails?.specialNote || '',
    });
  };

  const saveEditingItem = (item: CartItem) => {
    const nextDetails: CustomOrderDetails = {
      ...item.orderDetails,
      selectedColor: editDraft.selectedColor || undefined,
      selectedSize: editDraft.selectedSize || undefined,
      customName: editDraft.customName.trim() || undefined,
      eventDate: editDraft.eventDate.trim() || undefined,
      specialNote: editDraft.specialNote.trim() || undefined,
    };
    const nextSummary = buildCustomNoteSummary(nextDetails);
    onUpdateItem(item.id, {
      orderDetails: nextDetails,
      customNote: nextSummary,
    });
    setEditingItemId(null);
  };

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = promoInput.trim().toUpperCase();
    if (!trimmed) {
      onDiscountCodeChange('');
      setPromoFeedback(null);
      return;
    }
    const evaluation = evaluateDiscountCode(
      trimmed,
      pricing.subtotalKurus,
      vendorGroups.length
    );
    if (evaluation.valid) {
      onDiscountCodeChange(trimmed);
      setPromoFeedback(`${evaluation.label} uygulandı.`);
    } else {
      setPromoFeedback(evaluation.message || 'Kod geçerli değil.');
    }
  };

  const handleBulkSubmit = (item: CartItem) => {
    const packQty = item.orderDetails?.bulkPackQty || 50;
    const quote = createBulkQuoteFromProduct({
      product: item.product,
      packQty,
      selectedColor: item.orderDetails?.selectedColor,
      selectedSize: item.orderDetails?.selectedSize,
      customName: item.orderDetails?.customName,
      eventDate: item.orderDetails?.eventDate,
      requestedDeliveryDate: item.orderDetails?.requestedDeliveryDate,
      specialNote: item.orderDetails?.specialNote,
      customerName: bulkCustomerName || 'Demo Müşteri',
      customerContact: bulkCustomerContact || 'demo@arasta.example',
    });
    onSubmitBulkQuoteFromCart(item.id, quote);
    setSubmittedQuoteNumber(quote.requestNumber);
  };

  return (
    <div className="min-h-screen bg-[var(--theme-background)] pb-20">
      {/* Top Breadcrumb & Header */}
      <div className="border-b border-[var(--theme-border)] bg-[var(--theme-surface)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <nav
                aria-label="Sayfa yolu"
                className="flex items-center gap-2 text-xs text-[var(--theme-text-muted)] mb-2"
              >
                <button
                  type="button"
                  onClick={onContinueShopping}
                  className="hover:text-[var(--theme-text)] transition-colors"
                >
                  Ana Sayfa
                </button>
                <span>/</span>
                <span className="text-[var(--theme-text)] font-medium">Çok Satıcılı Sepet</span>
              </nav>
              <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[var(--theme-text)] tracking-tight">
                Sepetim
              </h1>
              <p className="text-sm text-[var(--theme-text-muted)] mt-1">
                {items.length > 0
                  ? `${uniqueVendorCount} farklı usta mağazasından ${totalItemUnits} ürün · Her atölye kendi özel ambalajıyla gönderim yapar`
                  : 'Farklı şehirlerdeki usta atölyelerinden seçtiğiniz el emeği ürünler burada üreticilere göre gruplanır.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onContinueShopping}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[8px] border border-[var(--theme-border)] text-xs font-medium text-[var(--theme-text)] hover:border-[var(--theme-accent)] transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Alışverişe Devam Et
              </button>
              {uniqueVendorCount < 3 && (
                <button
                  type="button"
                  onClick={onResetThreeVendorDemoCart}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[8px] border border-[var(--theme-accent)] bg-[var(--theme-surface-muted)] text-xs font-medium text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)] transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                  3 Üreticili Demo Sepet Yükle
                </button>
              )}
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={onClearCart}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Sepeti Temizle
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        {submittedQuoteNumber && (
          <div className="mb-6 p-4 rounded-[8px] border border-[var(--theme-accent)] bg-[var(--theme-surface)] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Check className="w-5 h-5 text-[var(--theme-accent)] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-[var(--theme-text)]">
                  Toplu Sipariş Teklif Talebi Oluşturuldu ({submittedQuoteNumber})
                </p>
                <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">
                  Talebiniz ilgili atölyeye önizleme kaydı olarak iletildi. Standart sepet ödemenizden ayrı takip edebilirsiniz.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenOrders('quotes')}
              className="px-4 py-2 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-medium hover:bg-[var(--theme-primary-hover)]"
            >
              Toplu Teklif Taleplerimi Gör
            </button>
          </div>
        )}

        {/* EMPTY CART STATE */}
        {items.length === 0 ? (
          <div className="max-w-2xl mx-auto py-16 px-6 text-center border border-[var(--theme-border)] rounded-[12px] bg-[var(--theme-surface)]">
            <div className="w-14 h-14 mx-auto rounded-[10px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] flex items-center justify-center mb-5">
              <ShoppingBag className="w-7 h-7 text-[var(--theme-accent)]" strokeWidth={1.5} />
            </div>
            <h2 className="font-editorial text-3xl font-semibold text-[var(--theme-text)]">
              Sepetiniz şu an boş
            </h2>
            <p className="text-sm text-[var(--theme-text-muted)] mt-3 max-w-md mx-auto leading-relaxed">
              ARASTA’da birden fazla ustanın ürününü tek sepette toplayabilir, kişiselleştirme bilgilerinizi düzenleyebilir ve her atölyenin teslimat sürecini ayrı ayrı takip edebilirsiniz.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onContinueShopping}
                className="px-6 py-3 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-sm font-medium hover:bg-[var(--theme-primary-hover)] transition-colors"
              >
                Çarşıyı Keşfet
              </button>
              <button
                type="button"
                onClick={onResetThreeVendorDemoCart}
                className="px-6 py-3 rounded-[8px] border border-[var(--theme-primary)] text-[var(--theme-text)] text-sm font-medium hover:bg-[var(--theme-primary)] hover:text-[var(--theme-on-primary)] transition-colors"
              >
                3 Üreticili Demo Sepeti Yükle
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* LEFT COLUMN: VENDOR GROUPS + BULK QUOTE SECTION */}
            <div className="lg:col-span-8 space-y-6">
              {vendorGroups.map((group, groupIndex) => (
                <section
                  key={group.storeId}
                  className="rounded-[12px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden"
                >
                  {/* Vendor Group Header */}
                  <div className="px-5 py-4 border-b border-[var(--theme-border)] bg-[var(--theme-surface-muted)] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={group.artisanPortrait}
                        alt={group.artisanName}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        decoding="async"
                        className="w-10 h-10 rounded-[8px] object-cover border border-[var(--theme-border)] shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="text-[11px] uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
                            Gönderi {groupIndex + 1} / {vendorGroups.length}
                          </span>
                          <span className="text-[var(--theme-border)]">·</span>
                          <span className="text-xs text-[var(--theme-text-muted)]">
                            {group.artisanCity}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenStore(group.storeId)}
                          className="inline-flex items-center gap-1.5 font-editorial text-xl font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] transition-colors text-left"
                        >
                          <Store className="w-4 h-4 text-[var(--theme-accent)] shrink-0" />
                          <span className="truncate">{group.storeName}</span>
                        </button>
                      </div>
                    </div>

                    <div className="text-right">
                      <p className="text-xs text-[var(--theme-text-muted)]">Atölye Kargo Ücreti</p>
                      <p className="tabular-nums text-sm font-semibold text-[var(--theme-text)]">
                        {group.shippingFeeKurus === 0
                          ? 'Ücretsiz Kargo'
                          : formatKurusTRY(group.shippingFeeKurus)}
                      </p>
                    </div>
                  </div>

                  {/* Vendor Shipping & Timeline Info Strip */}
                  <div className="px-5 py-3 border-b border-[var(--theme-border)] bg-[var(--theme-surface)] flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-[var(--theme-text-muted)]">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span className="inline-flex items-center gap-1.5">
                        <Package className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                        <span>
                          <strong className="font-semibold text-[var(--theme-text)]">Üretim:</strong>{' '}
                          {group.craftPrepLabel}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Truck className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                        <span>
                          <strong className="font-semibold text-[var(--theme-text)]">Kargo:</strong>{' '}
                          {group.shippingTimeLabel} ({group.estimatedDeliveryRange})
                        </span>
                      </span>
                    </div>

                    <div className="text-xs">
                      {group.isConsolidatedShipment ? (
                        <span className="text-[var(--theme-text)] font-medium">
                          Birleşik Gönderi · {group.totalItemCount} ürün tek pakette gönderilir
                        </span>
                      ) : group.remainingForFreeShipping > 0 ? (
                        <span className="text-[var(--theme-text-muted)]">
                          Bu atölyede{' '}
                          <strong className="tabular-nums text-[var(--theme-text)]">
                            {formatKurusTRY(toKurus(group.remainingForFreeShipping))}
                          </strong>{' '}
                          daha ekleyin, kargo ücretsiz olsun
                        </span>
                      ) : (
                        <span className="text-[var(--theme-success)] font-medium">
                          {formatKurusTRY(toKurus(group.freeShippingThreshold))} üzeri ücretsiz atölye kargosu
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Vendor Items */}
                  <div className="divide-y divide-[var(--theme-border)]">
                    {group.items.map((item) => {
                      const unitPriceKurus = getCartItemUnitPriceKurus(item);
                      const lineTotalKurus = getCartItemLineTotalKurus(item);
                      const maxAllowed = getMaxAllowedCartQuantity(item.product);
                      const isAtStockCap =
                        maxAllowed !== null && item.quantity >= maxAllowed;
                      const isAlreadyFavorite = favoriteIds.includes(item.product.id);
                      const isEditing = editingItemId === item.id;
                      const selectedColor =
                        item.orderDetails?.selectedColor ||
                        item.product.availableColors?.[0];
                      const selectedSize =
                        item.orderDetails?.selectedSize || item.product.dimensions;

                      return (
                        <div key={item.id} className="p-5">
                          <div className="flex flex-col sm:flex-row gap-4">
                            <button
                              type="button"
                              onClick={() => onOpenProduct(item.product)}
                              className="w-full sm:w-28 h-36 sm:h-28 shrink-0 text-left overflow-hidden rounded-[8px] border border-[var(--theme-border)]"
                            >
                              <MediaFrame
                                src={item.product.image}
                                alt={item.product.title}
                                className="w-full h-full"
                              />
                            </button>

                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-[11px] uppercase tracking-[0.12em] text-[var(--theme-accent)] font-semibold">
                                    {item.product.productionType} · {item.product.subCraft}
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => onOpenProduct(item.product)}
                                    className="font-editorial text-xl font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] transition-colors text-left leading-snug mt-0.5"
                                  >
                                    {item.product.title}
                                  </button>
                                  <p className="text-xs text-[var(--theme-text-muted)] mt-1">
                                    Üretici:{' '}
                                    <button
                                      type="button"
                                      onClick={() => onOpenStore(item.product.storeId)}
                                      className="underline decoration-[var(--theme-border)] hover:text-[var(--theme-text)]"
                                    >
                                      {item.product.artisanName} ({item.product.storeName})
                                    </button>
                                  </p>
                                </div>

                                <div className="text-right shrink-0">
                                  <p className="tabular-nums text-lg font-semibold text-[var(--theme-text)]">
                                    {formatKurusTRY(lineTotalKurus)}
                                  </p>
                                  <p className="tabular-nums text-xs text-[var(--theme-text-muted)]">
                                    Birim: {formatKurusTRY(unitPriceKurus)}
                                  </p>
                                </div>
                              </div>

                              {/* Attributes & Production/Shipping Split */}
                              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--theme-text-muted)]">
                                {selectedColor && (
                                  <span>
                                    <span className="text-[var(--theme-text-muted)]">Renk:</span>{' '}
                                    <strong className="font-medium text-[var(--theme-text)]">
                                      {selectedColor}
                                    </strong>
                                  </span>
                                )}
                                {selectedSize && (
                                  <span>
                                    <span className="text-[var(--theme-text-muted)]">Ölçü:</span>{' '}
                                    <strong className="font-medium text-[var(--theme-text)]">
                                      {selectedSize}
                                    </strong>
                                  </span>
                                )}
                                <span>
                                  <span className="text-[var(--theme-text-muted)]">Üretim süresi:</span>{' '}
                                  {item.product.craftPrepTime}
                                </span>
                                <span>
                                  <span className="text-[var(--theme-text-muted)]">Kargo süresi:</span>{' '}
                                  {item.product.shippingTime}
                                </span>
                              </div>

                              {/* Personalization Display */}
                              {(item.orderDetails?.customName ||
                                item.orderDetails?.eventDate ||
                                item.orderDetails?.specialNote ||
                                item.customNote) && (
                                <div className="mt-3 p-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] text-xs text-[var(--theme-text-muted)] space-y-1">
                                  <p className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[var(--theme-accent)]">
                                    Kişiselleştirme ve Sipariş Notu
                                  </p>
                                  {item.orderDetails?.customName && (
                                    <p>
                                      <strong className="text-[var(--theme-text)]">İsim / Monogram:</strong>{' '}
                                      {item.orderDetails.customName}
                                    </p>
                                  )}
                                  {item.orderDetails?.eventDate && (
                                    <p>
                                      <strong className="text-[var(--theme-text)]">Özel Tarih:</strong>{' '}
                                      {item.orderDetails.eventDate}
                                    </p>
                                  )}
                                  {item.orderDetails?.specialNote && (
                                    <p>
                                      <strong className="text-[var(--theme-text)]">Üreticiye Not:</strong>{' '}
                                      {item.orderDetails.specialNote}
                                    </p>
                                  )}
                                  {!item.orderDetails?.customName &&
                                    !item.orderDetails?.eventDate &&
                                    !item.orderDetails?.specialNote &&
                                    item.customNote && <p>{item.customNote}</p>}
                                </div>
                              )}

                              {/* Inline Edit Form */}
                              {isEditing && (
                                <div className="mt-4 p-4 rounded-[8px] border border-[var(--theme-accent)] bg-[var(--theme-surface)] space-y-3">
                                  <div className="flex items-center justify-between">
                                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--theme-text)]">
                                      Ürün Seçeneklerini ve Kişiselleştirmeyi Düzenle
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() => setEditingItemId(null)}
                                      className="p-1 text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]"
                                      aria-label="Düzenlemeyi kapat"
                                    >
                                      <X className="w-4 h-4" />
                                    </button>
                                  </div>

                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {item.product.availableColors &&
                                      item.product.availableColors.length > 0 && (
                                        <label className="block text-xs">
                                          <span className="text-[var(--theme-text-muted)] font-medium block mb-1">
                                            Renk Seçeneği
                                          </span>
                                          <select
                                            value={editDraft.selectedColor}
                                            onChange={(e) =>
                                              setEditDraft((prev) => ({
                                                ...prev,
                                                selectedColor: e.target.value,
                                              }))
                                            }
                                            className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs text-[var(--theme-text)]"
                                          >
                                            {item.product.availableColors.map((color) => (
                                              <option key={color} value={color}>
                                                {color}
                                              </option>
                                            ))}
                                          </select>
                                        </label>
                                      )}

                                    <label className="block text-xs">
                                      <span className="text-[var(--theme-text-muted)] font-medium block mb-1">
                                        Ölçü / Boyut
                                      </span>
                                      {item.product.sizeOptions &&
                                      item.product.sizeOptions.length > 0 ? (
                                        <select
                                          value={editDraft.selectedSize}
                                          onChange={(e) =>
                                            setEditDraft((prev) => ({
                                              ...prev,
                                              selectedSize: e.target.value,
                                            }))
                                          }
                                          className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs text-[var(--theme-text)]"
                                        >
                                          {item.product.sizeOptions.map((size) => (
                                            <option key={size} value={size}>
                                              {size}
                                            </option>
                                          ))}
                                        </select>
                                      ) : (
                                        <input
                                          type="text"
                                          value={editDraft.selectedSize}
                                          onChange={(e) =>
                                            setEditDraft((prev) => ({
                                              ...prev,
                                              selectedSize: e.target.value,
                                            }))
                                          }
                                          className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs text-[var(--theme-text)]"
                                        />
                                      )}
                                    </label>

                                    <label className="block text-xs">
                                      <span className="text-[var(--theme-text-muted)] font-medium block mb-1">
                                        İsim / Monogram (Opsiyonel)
                                      </span>
                                      <input
                                        type="text"
                                        value={editDraft.customName}
                                        onChange={(e) =>
                                          setEditDraft((prev) => ({
                                            ...prev,
                                            customName: e.target.value,
                                          }))
                                        }
                                        placeholder="Örn. E & M veya Defne"
                                        className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs text-[var(--theme-text)]"
                                      />
                                    </label>

                                    <label className="block text-xs">
                                      <span className="text-[var(--theme-text-muted)] font-medium block mb-1">
                                        Tarih / Etkinlik Günü (Opsiyonel)
                                      </span>
                                      <input
                                        type="text"
                                        value={editDraft.eventDate}
                                        onChange={(e) =>
                                          setEditDraft((prev) => ({
                                            ...prev,
                                            eventDate: e.target.value,
                                          }))
                                        }
                                        placeholder="Örn. 14 Şubat 2027"
                                        className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs text-[var(--theme-text)]"
                                      />
                                    </label>
                                  </div>

                                  <label className="block text-xs">
                                    <span className="text-[var(--theme-text-muted)] font-medium block mb-1">
                                      Atölyeye Özel Not
                                    </span>
                                    <textarea
                                      rows={2}
                                      value={editDraft.specialNote}
                                      onChange={(e) =>
                                        setEditDraft((prev) => ({
                                          ...prev,
                                          specialNote: e.target.value,
                                        }))
                                      }
                                      placeholder="Hediye paketi, renk tonu veya nakış detayları..."
                                      className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs text-[var(--theme-text)]"
                                    />
                                  </label>

                                  <div className="flex items-center justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setEditingItemId(null)}
                                      className="px-3.5 py-2 rounded-[8px] border border-[var(--theme-border)] text-xs font-medium text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]"
                                    >
                                      Vazgeç
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => saveEditingItem(item)}
                                      className="px-4 py-2 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-medium hover:bg-[var(--theme-primary-hover)]"
                                    >
                                      Değişiklikleri Kaydet
                                    </button>
                                  </div>
                                </div>
                              )}

                              {/* Controls Row */}
                              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                                <div className="flex flex-wrap items-center gap-2.5">
                                  <div className="inline-flex items-center border border-[var(--theme-border)] rounded-[8px]">
                                    <button
                                      type="button"
                                      onClick={() => onUpdateQuantity(item.id, -1)}
                                      aria-label="Adedi azalt"
                                      className="w-9 h-9 flex items-center justify-center text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)] transition-colors"
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>
                                    <span className="tabular-nums px-3.5 text-sm font-semibold text-[var(--theme-text)]">
                                      {item.quantity}
                                    </span>
                                    <button
                                      type="button"
                                      disabled={isAtStockCap}
                                      onClick={() => onUpdateQuantity(item.id, 1)}
                                      aria-label="Adedi artır"
                                      className="w-9 h-9 flex items-center justify-center text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                  {maxAllowed !== null && (
                                    <span className="text-[11px] text-[var(--theme-text-muted)] tabular-nums">
                                      {isAtStockCap
                                        ? `Maksimum stok (${maxAllowed} adet)`
                                        : `Stok: ${maxAllowed} adet`}
                                    </span>
                                  )}
                                </div>

                                <div className="flex flex-wrap items-center gap-3">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      isEditing
                                        ? setEditingItemId(null)
                                        : startEditingItem(item)
                                    }
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] border border-[var(--theme-border)] text-xs font-medium text-[var(--theme-text)] hover:border-[var(--theme-accent)] transition-colors"
                                  >
                                    <Edit3 className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                                    {isEditing ? 'Düzenlemeyi Kapat' : 'Seçenek / Kişiselleştirme Düzenle'}
                                  </button>
                                  {onMoveToFavorites && (
                                    <button
                                      type="button"
                                      onClick={() => onMoveToFavorites(item.id)}
                                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--theme-accent)] hover:text-[var(--theme-text)] transition-colors"
                                    >
                                      <Heart className="w-3.5 h-3.5" />
                                      <span>
                                        {isAlreadyFavorite ? 'Favorilerde (Taşı)' : 'Favorilere Taşı'}
                                      </span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => onRemoveItem(item.id)}
                                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--theme-text-muted)] hover:text-[var(--theme-danger)] transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Kaldır
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Vendor Group Subtotal Footer */}
                  <div className="px-5 py-3.5 border-t border-[var(--theme-border)] bg-[var(--theme-surface-muted)] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-[var(--theme-text-muted)]">
                      {group.storeName} Ürün Ara Toplamı ({group.totalItemCount} ürün):{' '}
                      <strong className="tabular-nums text-[var(--theme-text)]">
                        {formatKurusTRY(group.subtotalKurus)}
                      </strong>
                      {group.discountShareKurus > 0 && (
                        <span className="text-[var(--theme-success)] font-medium ml-2">
                          · İndirim Payı: -{formatKurusTRY(group.discountShareKurus)}
                        </span>
                      )}
                    </span>
                    <span className="tabular-nums font-semibold text-sm text-[var(--theme-text)]">
                      Mağaza Toplamı: {formatKurusTRY(group.payableTotalKurus)}
                      {group.shippingFeeKurus > 0 && (
                        <span className="text-xs font-normal text-[var(--theme-text-muted)] ml-1.5">
                          ({formatKurusTRY(group.shippingFeeKurus)} kargo dahil)
                        </span>
                      )}
                    </span>
                  </div>
                </section>
              ))}

              {/* SEPARATE BULK ORDER QUOTE SECTION */}
              {bulkQuoteItems.length > 0 && (
                <section className="rounded-[12px] border border-[var(--theme-accent)] bg-[var(--theme-surface)] overflow-hidden">
                  <div className="px-5 py-4 border-b border-[var(--theme-border)] bg-[var(--theme-accent-soft)] flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
                        Ayrı Teklif Akışı · Standart Ödemeye Dahil Değildir
                      </p>
                      <h2 className="font-editorial text-2xl font-semibold text-[var(--theme-text)] mt-0.5">
                        Toplu Sipariş ve Etkinlik Teklif Listesi ({bulkQuoteItems.length})
                      </h2>
                      <p className="text-xs text-[var(--theme-text-muted)] mt-1 max-w-2xl leading-relaxed">
                        Toplu siparişler ve davet hediyelikleri doğrudan standart kart ödemesine alınmaz; adet, etkinlik tarihi ve özel fiyat planlaması için ilgili atölyeye ayrı teklif talebi olarak iletilir.
                      </p>
                    </div>
                  </div>

                  <div className="px-5 py-3.5 border-b border-[var(--theme-border)] bg-[var(--theme-surface-muted)] grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block text-xs">
                      <span className="text-[var(--theme-text-muted)] font-medium block mb-1">
                        Teklif İçin Ad Soyad
                      </span>
                      <input
                        type="text"
                        value={bulkCustomerName}
                        onChange={(e) => setBulkCustomerName(e.target.value)}
                        className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs text-[var(--theme-text)]"
                      />
                    </label>
                    <label className="block text-xs">
                      <span className="text-[var(--theme-text-muted)] font-medium block mb-1">
                        İletişim (Telefon veya E-posta)
                      </span>
                      <input
                        type="text"
                        value={bulkCustomerContact}
                        onChange={(e) => setBulkCustomerContact(e.target.value)}
                        className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs text-[var(--theme-text)]"
                      />
                    </label>
                  </div>

                  <div className="divide-y divide-[var(--theme-border)]">
                    {bulkQuoteItems.map((item) => {
                      const packQty = item.orderDetails?.bulkPackQty || 50;
                      const estTotal = Math.round(
                        item.product.price * Math.max(1, packQty / 25)
                      );

                      return (
                        <div key={item.id} className="p-5 space-y-4">
                          <div className="flex flex-col sm:flex-row gap-4">
                            <MediaFrame
                              src={item.product.image}
                              alt={item.product.title}
                              className="w-24 h-24 rounded-[8px] border border-[var(--theme-border)] shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <p className="text-[11px] uppercase tracking-[0.12em] text-[var(--theme-accent)] font-semibold">
                                Toplu Sipariş · {item.product.storeName}
                              </p>
                              <h3 className="font-editorial text-xl font-semibold text-[var(--theme-text)]">
                                {item.product.title}
                              </h3>
                              <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">
                                Üretim süresi: {item.product.craftPrepTime} · Kargo:{' '}
                                {item.product.shippingTime}
                              </p>

                              <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <label className="block text-xs">
                                  <span className="text-[var(--theme-text-muted)] font-medium block mb-1">
                                    Toplu Adet
                                  </span>
                                  <select
                                    value={packQty}
                                    onChange={(e) =>
                                      onUpdateItem(item.id, {
                                        orderDetails: {
                                          ...item.orderDetails,
                                          bulkPackQty: Number(e.target.value),
                                        },
                                      })
                                    }
                                    className="w-full px-2.5 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs text-[var(--theme-text)]"
                                  >
                                    {BULK_PACK_OPTIONS.map((qty) => (
                                      <option key={qty} value={qty}>
                                        {qty} Adet
                                      </option>
                                    ))}
                                  </select>
                                </label>

                                <label className="block text-xs">
                                  <span className="text-[var(--theme-text-muted)] font-medium block mb-1">
                                    Etkinlik Tarihi
                                  </span>
                                  <input
                                    type="text"
                                    value={item.orderDetails?.eventDate || ''}
                                    onChange={(e) =>
                                      onUpdateItem(item.id, {
                                        orderDetails: {
                                          ...item.orderDetails,
                                          eventDate: e.target.value,
                                        },
                                      })
                                    }
                                    placeholder="Örn. 14 Haziran 2027"
                                    className="w-full px-2.5 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs text-[var(--theme-text)]"
                                  />
                                </label>

                                <label className="block text-xs">
                                  <span className="text-[var(--theme-text-muted)] font-medium block mb-1">
                                    İsim / Etiket Baskısı
                                  </span>
                                  <input
                                    type="text"
                                    value={item.orderDetails?.customName || ''}
                                    onChange={(e) =>
                                      onUpdateItem(item.id, {
                                        orderDetails: {
                                          ...item.orderDetails,
                                          customName: e.target.value,
                                        },
                                      })
                                    }
                                    placeholder="Örn. Elif & Mert"
                                    className="w-full px-2.5 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs text-[var(--theme-text)]"
                                  />
                                </label>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--theme-border)]">
                            <div>
                              <p className="text-xs text-[var(--theme-text-muted)]">
                                Tahmini Toplu Set Tutarı ({packQty} adet)
                              </p>
                              <p className="tabular-nums text-base font-semibold text-[var(--theme-text)]">
                                ~ {estTotal.toLocaleString('tr-TR')} ₺{' '}
                                <span className="text-xs font-normal text-[var(--theme-text-muted)]">
                                  (Kesin fiyat üretici teklifi ile belirlenir)
                                </span>
                              </p>
                            </div>

                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => onRemoveItem(item.id)}
                                className="text-xs text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]"
                              >
                                Listeden Kaldır
                              </button>
                              <button
                                type="button"
                                onClick={() => handleBulkSubmit(item)}
                                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-medium hover:bg-[var(--theme-primary-hover)] transition-colors"
                              >
                                <Gift className="w-3.5 h-3.5 text-[var(--theme-border)]" />
                                Teklif Talebi Oluştur
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>

            {/* RIGHT COLUMN: STICKY ORDER SUMMARY */}
            <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
              <div className="rounded-[12px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6">
                <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--theme-accent)] font-semibold">
                  Standart Sipariş Özeti
                </p>
                <h2 className="font-editorial text-2xl font-semibold text-[var(--theme-text)] mt-1">
                  Toplam Tutar
                </h2>

                {/* Promo Code Box */}
                <form onSubmit={handleApplyPromo} className="mt-5">
                  <label className="text-xs font-medium text-[var(--theme-text-muted)] block mb-1.5">
                    İndirim Kodu
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Tag className="w-3.5 h-3.5 text-[var(--theme-accent)] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={promoInput}
                        onChange={(e) => setPromoInput(e.target.value)}
                        placeholder="ARASTA10 veya ATOLYE250"
                        className="w-full pl-8 pr-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs text-[var(--theme-text)] uppercase"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-[8px] border border-[var(--theme-primary)] text-xs font-semibold text-[var(--theme-text)] hover:bg-[var(--theme-primary)] hover:text-[var(--theme-on-primary)] transition-colors"
                    >
                      Uygula
                    </button>
                  </div>
                  {promoFeedback && (
                    <p className="text-[11px] text-[var(--theme-text-muted)] mt-1.5">{promoFeedback}</p>
                  )}
                  {!discountCode && pricing.isAutoMultiVendorDiscount && (
                    <p className="text-[11px] text-[var(--theme-success)] mt-1.5 font-medium">
                      3+ farklı üretici sepetinize otomatik 250,00 ₺ Çoklu Atölye Avantajı tanımlandı.
                    </p>
                  )}
                </form>

                {/* Price Breakdown */}
                <div className="mt-5 pt-4 border-t border-[var(--theme-border)] space-y-2.5 text-sm">
                  <div className="flex items-center justify-between text-[var(--theme-text-muted)]">
                    <span>
                      Ürün Toplamı ({pricing.standardItemCount} ürün)
                    </span>
                    <span className="tabular-nums font-medium text-[var(--theme-text)]">
                      {formatKurusTRY(pricing.subtotalKurus)}
                    </span>
                  </div>

                  {/* Per-vendor Shipping Breakdown */}
                  <div className="pt-1">
                    <div className="flex items-center justify-between text-[var(--theme-text-muted)]">
                      <span>Üretici Bazlı Kargo ({vendorGroups.length} gönderi)</span>
                      <span className="tabular-nums font-medium text-[var(--theme-text)]">
                        {pricing.shippingTotalKurus === 0
                          ? 'Ücretsiz'
                          : formatKurusTRY(pricing.shippingTotalKurus)}
                      </span>
                    </div>
                    {vendorGroups.length > 0 && (
                      <div className="mt-1.5 pl-3 border-l border-[var(--theme-border)] space-y-1">
                        {vendorGroups.map((g) => (
                          <div
                            key={g.storeId}
                            className="flex items-center justify-between text-[11px] text-[var(--theme-text-muted)]"
                          >
                            <span className="truncate pr-2">{g.storeName}</span>
                            <span className="tabular-nums shrink-0">
                              {g.shippingFeeKurus === 0
                                ? 'Ücretsiz'
                                : formatKurusTRY(g.shippingFeeKurus)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {pricing.discountTotalKurus > 0 && (
                    <div className="flex items-center justify-between text-[var(--theme-success)]">
                      <span className="text-xs pr-2">{pricing.discountLabel}</span>
                      <span className="tabular-nums font-semibold shrink-0">
                        -{formatKurusTRY(pricing.discountTotalKurus)}
                      </span>
                    </div>
                  )}

                  <div className="pt-3 border-t border-[var(--theme-border)] flex items-baseline justify-between">
                    <span className="text-sm font-semibold text-[var(--theme-text)]">
                      Genel Toplam
                    </span>
                    <span className="tabular-nums font-editorial text-3xl font-semibold text-[var(--theme-text)]">
                      {formatKurusTRY(pricing.grandTotalKurus)}
                    </span>
                  </div>
                </div>

                {/* Checkout Button */}
                <button
                  type="button"
                  disabled={standardItems.length === 0}
                  onClick={onProceedToCheckout}
                  className="mt-6 w-full py-3.5 px-5 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-sm font-semibold hover:bg-[var(--theme-primary-hover)] disabled:opacity-45 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-2"
                >
                  Teslimat ve Ödemeye Geç
                  <ArrowRight className="w-4 h-4" />
                </button>

                {standardItems.length === 0 && bulkQuoteItems.length > 0 && (
                  <p className="text-xs text-[var(--theme-text-muted)] mt-2.5 leading-relaxed">
                    Sepetinizde yalnızca toplu sipariş ürünleri bulunuyor. Lütfen sol alandaki “Teklif Talebi Oluştur” adımıyla ilerleyin.
                  </p>
                )}

                <div className="mt-5 pt-4 border-t border-[var(--theme-border)] space-y-1.5 text-[11px] text-[var(--theme-text-muted)] leading-relaxed">
                  <p>• Tek sepette birden fazla üretici yer aldığında her atölye için ayrı alt sipariş oluşturulur.</p>
                  <p>• Her ustanın üretim süresi ve kargo teslimat süreci Siparişlerim ekranından bağımsız izlenir.</p>
                </div>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
};
