import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Heart,
  MapPin,
  Minus,
  Package,
  Plus,
  RefreshCcw,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  Truck,
  UserCheck,
  UserPlus,
  X,
  Zap,
  ZoomIn,
} from 'lucide-react';
import { ARTISAN_STORES, FEATURED_COLLECTIONS, PRODUCTS } from '../data/mallData';
import { USE_BACKEND_CATALOG } from '../services/catalogApi';
import {
  ArtisanStore,
  BulkQuoteRequest,
  CategorySlug,
  Collection,
  CustomOrderDetails,
  Product,
  ProductGalleryItem,
  ProductReview,
} from '../types/mall';
import { createBulkQuoteFromProduct } from '../utils/commerce';
import { COLOR_SWATCH_MAP, isProductOutOfStock } from '../utils/catalogFilter';
import { MediaFrame } from './MediaFrame';
import { ProductCard } from './ProductCard';
import { StoreTab } from './StorefrontPage';

interface ProductDetailPageProps {
  product: Product;
  allProducts?: Product[];
  allStores?: ArtisanStore[];
  collections?: Collection[];
  favoriteIds: string[];
  isFollowingStore?: boolean;
  onToggleFavorite: (product: Product) => void;
  onToggleFollowStore?: (storeId: string) => void;
  onAddToCart: (
    product: Product,
    customNote?: string,
    quantity?: number,
    orderDetails?: CustomOrderDetails
  ) => void;
  onBuyNow?: (
    product: Product,
    customNote?: string,
    quantity?: number,
    orderDetails?: CustomOrderDetails
  ) => void;
  onSelectProduct: (product: Product) => void;
  onSelectCategory: (slug: CategorySlug | 'all') => void;
  onOpenStore: (storeId: string, tab?: StoreTab) => void;
  onCreateBulkQuote?: (quote: BulkQuoteRequest) => void;
  onOpenOrders?: (tab?: 'orders' | 'quotes') => void;
  onBackToCatalog: () => void;
  onBackHome: () => void;
}

type RelatedTab = 'similar' | 'same-maker' | 'complementary';

interface CollapsibleMobileSectionProps {
  id?: string;
  title: string;
  subtitle?: string;
  defaultOpenMobile?: boolean;
  children: React.ReactNode;
}

/**
 * Always open on desktop (`lg:`), clean collapsible accordion on mobile (`< lg`)
 * so long product specs don't overwhelm mobile screens.
 */
const CollapsibleMobileSection: React.FC<CollapsibleMobileSectionProps> = ({
  id,
  title,
  subtitle,
  defaultOpenMobile = false,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(defaultOpenMobile);

  return (
    <section
      id={id}
      className="border-t border-[var(--theme-border)] py-6 lg:py-10"
    >
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[var(--theme-text)]">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] mt-1">
              {subtitle}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          className="lg:hidden w-9 h-9 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] flex items-center justify-center text-[var(--theme-text)] shrink-0"
          aria-label={mobileOpen ? `${title} bölümünü daralt` : `${title} bölümünü aç`}
        >
          {mobileOpen ? (
            <ChevronUp className="w-4 h-4" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
        </button>
      </div>

      <div className={`${mobileOpen ? 'block' : 'hidden'} lg:block mt-5 lg:mt-6`}>
        {children}
      </div>
    </section>
  );
};

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({
  product,
  allProducts = PRODUCTS,
  allStores = ARTISAN_STORES,
  collections,
  favoriteIds,
  isFollowingStore = false,
  onToggleFavorite,
  onToggleFollowStore,
  onAddToCart,
  onBuyNow,
  onSelectProduct,
  onSelectCategory,
  onOpenStore,
  onCreateBulkQuote,
  onOpenOrders,
  onBackToCatalog,
  onBackHome,
}) => {
  const store = useMemo(
    () => allStores.find((s) => s.id === product.storeId) || allStores[0] || ARTISAN_STORES[0],
    [allStores, product.storeId]
  );

  // Build truthful gallery using ONLY distinct real images attached to this product.
  // Never fabricate cropped duplicates or borrow unrelated photos.
  const galleryItems: ProductGalleryItem[] = useMemo(() => {
    const items: ProductGalleryItem[] = [];
    const seenSrc = new Set<string>();

    const pushUnique = (item: ProductGalleryItem) => {
      if (!item.src || seenSrc.has(item.src)) return;
      seenSrc.add(item.src);
      items.push({
        ...item,
        framing: 'full',
      });
    };

    if (product.gallery && product.gallery.length > 0) {
      // Ensure primary product image appears first if present in gallery or separately
      const primaryFromGallery = product.gallery.find((g) => g.src === product.image);
      if (primaryFromGallery) {
        pushUnique(primaryFromGallery);
      } else {
        pushUnique({
          src: product.image,
          caption: product.title,
          type: 'Ana Görünüm',
          framing: 'full',
        });
      }
      product.gallery.forEach(pushUnique);
    } else {
      pushUnique({
        src: product.image,
        caption: product.title,
        type: 'Ana Görünüm',
        framing: 'full',
      });
    }

    return items;
  }, [product]);

  // Real product reviews ONLY (never invent fake reviews for products without data)
  const initialRealReviews: ProductReview[] = useMemo(
    () => (product.reviews ? [...product.reviews] : []),
    [product]
  );

  const hasColorOptions = Boolean(product.availableColors && product.availableColors.length > 0);
  const hasSizeOptions = Boolean(product.sizeOptions && product.sizeOptions.length > 0);
  const outOfStock = isProductOutOfStock(product);

  // Gallery, swipe & lightbox state
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const touchStartXRef = useRef<number | null>(null);

  // Order configuration state
  const [selectedColor, setSelectedColor] = useState<string | undefined>(
    product.availableColors?.[0]
  );
  const [selectedSize, setSelectedSize] = useState<string | undefined>(
    product.sizeOptions?.[0]
  );
  const [quantity, setQuantity] = useState(1);
  const [bulkPackQty, setBulkPackQty] = useState(50);
  const [customName, setCustomName] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [requestedDeliveryDate, setRequestedDeliveryDate] = useState('');
  const [specialNote, setSpecialNote] = useState('');
  const [madeToOrderApproved, setMadeToOrderApproved] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [addedFeedback, setAddedFeedback] = useState(false);

  // Related tab
  const [activeRelatedTab, setActiveRelatedTab] = useState<RelatedTab>('similar');

  // Quote Modal state
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [quoteName, setQuoteName] = useState('');
  const [quoteContact, setQuoteContact] = useState('');
  const [quoteQtyOrSize, setQuoteQtyOrSize] = useState('');
  const [quoteMessage, setQuoteMessage] = useState('');
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoteSent, setQuoteSent] = useState(false);

  // Interactive User Review Form
  const [userReviews, setUserReviews] = useState<ProductReview[]>(initialRealReviews);
  const [reviewAuthor, setReviewAuthor] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewSubmitted, setReviewSubmitted] = useState(false);

  // Reset per-product state whenever product changes
  useEffect(() => {
    setActiveImageIdx(0);
    setLightboxOpen(false);
    setSelectedColor(product.availableColors?.[0]);
    setSelectedSize(product.sizeOptions?.[0]);
    setQuantity(1);
    setBulkPackQty(50);
    setCustomName('');
    setEventDate('');
    setRequestedDeliveryDate('');
    setSpecialNote('');
    setMadeToOrderApproved(false);
    setValidationError(null);
    setAddedFeedback(false);
    setActiveRelatedTab('similar');
    setUserReviews(initialRealReviews);
    setReviewSubmitted(false);
    setQuoteModalOpen(false);
    setQuoteSent(false);
    setQuoteError(null);
  }, [product, initialRealReviews]);

  // Keyboard navigation in lightbox & Escape dismissal for quote modal
  useEffect(() => {
    if (!lightboxOpen && !quoteModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxOpen) setLightboxOpen(false);
        if (quoteModalOpen) setQuoteModalOpen(false);
      }
      if (lightboxOpen && galleryItems.length > 1 && e.key === 'ArrowRight') {
        setActiveImageIdx((i) => (i + 1) % galleryItems.length);
      }
      if (lightboxOpen && galleryItems.length > 1 && e.key === 'ArrowLeft') {
        setActiveImageIdx((i) => (i - 1 + galleryItems.length) % galleryItems.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen, quoteModalOpen, galleryItems.length]);

  const isFavorite = favoriteIds.includes(product.id);

  // Order Model classification
  const orderModel: 'ready' | 'custom' | 'bulk' | 'made-to-order' = useMemo(() => {
    if (product.productionType === 'Toplu sipariş' || product.supportsBulkOrder) return 'bulk';
    if (product.productionType === 'Kişiye özel üretim') return 'custom';
    if (product.productionType === 'Sipariş üzerine üretim') return 'made-to-order';
    return 'ready';
  }, [product.productionType, product.supportsBulkOrder]);

  // Real dynamic unit & total pricing (supports bulk pack scaling cleanly)
  const bulkMultiplier = orderModel === 'bulk' ? Math.max(1, bulkPackQty / 25) : 1;
  const computedUnitPrice =
    orderModel === 'bulk' ? Math.round(product.price * bulkMultiplier) : product.price;
  const displayTotalPrice = computedUnitPrice * quantity;

  // Max stock cap if product specifies numeric stock
  const maxSelectableQty =
    typeof product.stock === 'number' && product.stock > 0 ? product.stock : 99;

  // Touch swipe handlers for mobile gallery
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null || galleryItems.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const delta = touchStartXRef.current - endX;
    touchStartXRef.current = null;
    if (Math.abs(delta) < 36) return;
    if (delta > 0) {
      setActiveImageIdx((i) => (i + 1) % galleryItems.length);
    } else {
      setActiveImageIdx((i) => (i - 1 + galleryItems.length) % galleryItems.length);
    }
  };

  // Shared validation & cart payload builder for both "Sepete Ekle" and "Hemen Satın Al"
  const buildValidatedPurchasePayload = (): {
    summaryNote?: string;
    orderDetails: CustomOrderDetails;
  } | null => {
    setValidationError(null);

    if (outOfStock) {
      setValidationError('Bu ürün şu anda stokta bulunmamaktadır.');
      return null;
    }

    if (orderModel === 'custom' && product.isCustomizable && !customName.trim()) {
      setValidationError(
        'Kişiye özel üretim için lütfen ürün üzerine işlenecek isim veya yazı bilgisini girin.'
      );
      return null;
    }

    if (orderModel === 'bulk' && !eventDate.trim() && !requestedDeliveryDate) {
      setValidationError(
        'Toplu sipariş planlaması için lütfen etkinlik tarihi veya istenen teslim tarihini belirtin.'
      );
      return null;
    }

    if (orderModel === 'made-to-order' && !madeToOrderApproved) {
      setValidationError(
        `Lütfen sipariş üzerine ${product.craftPrepTime} tahmini üretim süresini onaylayın.`
      );
      return null;
    }

    const summaryParts: string[] = [];
    if (orderModel === 'bulk') summaryParts.push(`${bulkPackQty} Adet Toplu Set`);
    if (selectedColor) summaryParts.push(`Renk: ${selectedColor}`);
    if (selectedSize) summaryParts.push(`Ölçü: ${selectedSize}`);
    if (product.isCustomizable && customName.trim()) {
      summaryParts.push(`Yazı/İsim: ${customName.trim()}`);
    }
    if (eventDate.trim()) summaryParts.push(`Tarih: ${eventDate.trim()}`);
    if (requestedDeliveryDate) summaryParts.push(`Teslim: ${requestedDeliveryDate}`);
    if (specialNote.trim()) summaryParts.push(specialNote.trim());

    const orderDetails: CustomOrderDetails = {
      selectedColor,
      selectedSize: selectedSize || product.dimensions,
      customName: product.isCustomizable ? customName.trim() || undefined : undefined,
      eventDate: eventDate.trim() || undefined,
      requestedDeliveryDate: requestedDeliveryDate || undefined,
      bulkPackQty: orderModel === 'bulk' ? bulkPackQty : undefined,
      computedUnitPrice,
      specialNote: specialNote.trim() || undefined,
    };

    return {
      summaryNote: summaryParts.length > 0 ? summaryParts.join(' · ') : undefined,
      orderDetails,
    };
  };

  const handleAddToCartClick = () => {
    const payload = buildValidatedPurchasePayload();
    if (!payload) return;
    onAddToCart(product, payload.summaryNote, quantity, payload.orderDetails);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1800);
  };

  const handleBuyNowClick = () => {
    const payload = buildValidatedPurchasePayload();
    if (!payload) return;
    if (onBuyNow) {
      onBuyNow(product, payload.summaryNote, quantity, payload.orderDetails);
    } else {
      onAddToCart(product, payload.summaryNote, quantity, payload.orderDetails);
    }
  };

  const handleQuoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteName.trim() || !quoteContact.trim()) {
      setQuoteError('Lütfen adınızı ve iletişim bilginizi girin.');
      return;
    }
    setQuoteError(null);
    if (onCreateBulkQuote) {
      const parsedQtyMatch = quoteQtyOrSize.match(/\d+/);
      const packQty =
        orderModel === 'bulk'
          ? parsedQtyMatch
            ? Math.max(10, Number(parsedQtyMatch[0]))
            : bulkPackQty
          : Math.max(1, quantity);
      const quote = createBulkQuoteFromProduct({
        product,
        packQty,
        selectedColor: selectedColor || '',
        selectedSize: selectedSize || product.dimensions,
        customName: product.isCustomizable ? customName.trim() || undefined : undefined,
        eventDate: eventDate.trim() || undefined,
        requestedDeliveryDate: requestedDeliveryDate || undefined,
        specialNote: [quoteQtyOrSize.trim(), quoteMessage.trim()]
          .filter(Boolean)
          .join(' · '),
        customerName: quoteName.trim(),
        customerContact: quoteContact.trim(),
      });
      onCreateBulkQuote(quote);
    }
    setQuoteSent(true);
  };

  const handleAddReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewAuthor.trim() || !reviewComment.trim()) return;
    const todayFormatted = new Intl.DateTimeFormat('tr-TR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date());

    const variantParts = [selectedColor, selectedSize].filter(Boolean);
    const newRev: ProductReview = {
      id: `rev-user-${Date.now()}`,
      author: reviewAuthor.trim(),
      city: 'Türkiye',
      date: todayFormatted,
      rating: reviewRating,
      comment: reviewComment.trim(),
      verifiedPurchase: false,
      variantNote: variantParts.length > 0 ? variantParts.join(' · ') : undefined,
    };
    setUserReviews((prev) => [newRev, ...prev]);
    setReviewAuthor('');
    setReviewComment('');
    setReviewRating(5);
    setReviewSubmitted(true);
  };

  // Real rating stats (only when reviews exist)
  const reviewStats = useMemo(() => {
    const count = userReviews.length;
    if (count === 0) {
      return {
        count: 0,
        average: null as string | null,
        distribution: [5, 4, 3, 2, 1].map((star) => ({ star, count: 0, percent: 0 })),
      };
    }
    const sum = userReviews.reduce((acc, r) => acc + r.rating, 0);
    const distribution = [5, 4, 3, 2, 1].map((star) => {
      const c = userReviews.filter((r) => Math.round(r.rating) === star).length;
      return { star, count: c, percent: Math.round((c / count) * 100) };
    });
    return {
      count,
      average: (sum / count).toFixed(1),
      distribution,
    };
  }, [userReviews]);

  // Store reviews summary (real data only)
  const storeReviewStats = useMemo(() => {
    const list = store.storeReviews || [];
    if (list.length === 0) return { count: 0, average: null as string | null, latest: null as ProductReview | null };
    const sum = list.reduce((acc, r) => acc + r.rating, 0);
    return {
      count: list.length,
      average: (sum / list.length).toFixed(1),
      latest: list[0],
    };
  }, [store]);

  // Related Products & Collections (Section 9)
  const publishedProducts = useMemo(
    () => allProducts.filter((p) => p.listingStatus !== 'Taslak'),
    [allProducts]
  );

  const similarProducts = useMemo(() => {
    const matches = publishedProducts.filter(
      (p) =>
        p.id !== product.id &&
        (p.categorySlug === product.categorySlug ||
          p.craftTags.some((t) => product.craftTags.includes(t)))
    );
    return matches.slice(0, 4);
  }, [publishedProducts, product]);

  const sameMakerProducts = useMemo(
    () =>
      publishedProducts
        .filter((p) => p.storeId === product.storeId && p.id !== product.id)
        .slice(0, 4),
    [publishedProducts, product]
  );

  // Only show "Bu ürünle birlikte tercih edilenler" when explicit real complementaryIds match
  const complementaryProducts = useMemo(() => {
    if (!product.complementaryIds || product.complementaryIds.length === 0) return [];
    return product.complementaryIds
      .map((id) => publishedProducts.find((p) => p.id === id))
      .filter((p): p is Product => Boolean(p));
  }, [publishedProducts, product]);

  const relatedCollections = useMemo(() => {
    const pool = collections ?? (USE_BACKEND_CATALOG ? [] : FEATURED_COLLECTIONS);
    const direct = pool.filter(
      (c) => c.categorySlug === product.categorySlug || c.storeId === product.storeId
    );
    return direct.length > 0 ? direct : pool.slice(0, 2);
  }, [collections, product]);

  const activeRelatedList = useMemo(() => {
    if (activeRelatedTab === 'same-maker') return sameMakerProducts;
    if (activeRelatedTab === 'complementary') return complementaryProducts;
    return similarProducts;
  }, [activeRelatedTab, similarProducts, sameMakerProducts, complementaryProducts]);

  const currentGalleryItem: ProductGalleryItem = galleryItems[activeImageIdx] ||
    galleryItems[0] || {
      src: product.image || '',
      caption: product.title,
      type: 'Ana Görünüm',
      framing: 'full',
    };

  // Stock Status label from real fields
  const stockStatusLabel = outOfStock
    ? 'Stokta Yok'
    : product.isReadyToShip
      ? typeof product.stock === 'number'
        ? `Stokta (${product.stock} adet) · Hemen Gönderim`
        : 'Stokta · Hemen Gönderim'
      : product.productionType;

  return (
    <div className="bg-[var(--theme-background)] pb-14 lg:pb-20">
      {/* BREADCRUMB NAVIGATION */}
      <div className="border-b border-[var(--theme-border)] bg-[var(--theme-surface)]">
        <div className="w-full max-w-[1800px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--theme-text-muted)]">
          <nav aria-label="Sayfa konumu" className="flex flex-wrap items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={onBackHome}
              className="hover:text-[var(--theme-text)] transition-colors"
            >
              Ana Sayfa
            </button>
            <span aria-hidden="true">/</span>
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className="hover:text-[var(--theme-text)] transition-colors"
            >
              ARASTA Çarşı
            </button>
            <span aria-hidden="true">/</span>
            <button
              type="button"
              onClick={() => onSelectCategory(product.categorySlug)}
              className="hover:text-[var(--theme-text)] transition-colors"
            >
              {product.categoryLabel}
            </button>
            <span aria-hidden="true">/</span>
            <span className="text-[var(--theme-text)] font-semibold truncate max-w-[260px] sm:max-w-md">
              {product.title}
            </span>
          </nav>

          <button
            type="button"
            onClick={onBackToCatalog}
            className="inline-flex items-center gap-1.5 font-semibold text-[var(--theme-text)] hover:text-[var(--theme-primary)] transition-colors shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kategoriye Dön</span>
          </button>
        </div>
      </div>

      {/* MAIN PRODUCT TOP AREA: WIDE GALLERY LEFT + PURCHASE PANEL RIGHT */}
      <div className="w-full max-w-[1800px] mx-auto px-4 sm:px-6 pt-6 lg:pt-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 xl:gap-12 items-start">
          {/* LEFT: PRODUCT PHOTO GALLERY (7 COLS ON DESKTOP) */}
          <div className="lg:col-span-7 space-y-3">
            {/* Main Gallery Viewport with Touch Swipe + Lightbox Trigger */}
            <div
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="relative aspect-[4/3] w-full rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                className="w-full h-full block text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--theme-primary)]"
                aria-label={`${currentGalleryItem.caption} fotoğrafını büyüt`}
              >
                <MediaFrame
                  src={currentGalleryItem.src}
                  alt={currentGalleryItem.caption}
                  className="w-full h-full"
                  imgClassName="w-full h-full object-contain bg-[var(--theme-surface-muted)]"
                />
              </button>

              {/* Prev / Next Gallery Controls (only when multiple real photos exist) */}
              {galleryItems.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveImageIdx(
                        (i) => (i - 1 + galleryItems.length) % galleryItems.length
                      )
                    }
                    aria-label="Önceki ürün fotoğrafı"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-[8px] bg-[var(--theme-surface)]/95 border border-[var(--theme-border)] text-[var(--theme-text)] flex items-center justify-center hover:border-[var(--theme-primary)] transition-colors"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveImageIdx((i) => (i + 1) % galleryItems.length)
                    }
                    aria-label="Sonraki ürün fotoğrafı"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-[8px] bg-[var(--theme-surface)]/95 border border-[var(--theme-border)] text-[var(--theme-text)] flex items-center justify-center hover:border-[var(--theme-primary)] transition-colors"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}

              {/* Subtle Fullscreen Zoom Button */}
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                aria-label="Görseli tam ekran büyüt"
                className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[var(--theme-surface)]/95 border border-[var(--theme-border)] text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-primary)] transition-colors"
              >
                <ZoomIn className="w-3.5 h-3.5" />
                <span>Büyüt</span>
              </button>
            </div>

            {/* Caption & Image Counter */}
            <div className="flex items-center justify-between gap-3 text-xs text-[var(--theme-text-muted)]">
              <p className="truncate">
                <span className="font-semibold text-[var(--theme-text)]">
                  {currentGalleryItem.type}:
                </span>{' '}
                {currentGalleryItem.caption}
              </p>
              {galleryItems.length > 1 && (
                <span className="tabular-nums shrink-0 font-medium">
                  {activeImageIdx + 1} / {galleryItems.length}
                </span>
              )}
            </div>

            {/* Real Thumbnails Strip (only rendered when > 1 genuine image exists) */}
            {galleryItems.length > 1 && (
              <div
                className="grid grid-cols-4 sm:grid-cols-5 gap-2.5"
                role="tablist"
                aria-label="Ürün fotoğraf önizlemeleri"
              >
                {galleryItems.map((item, idx) => {
                  const isActive = idx === activeImageIdx;
                  return (
                    <button
                      key={`${item.src}-${idx}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveImageIdx(idx)}
                      className={`relative aspect-[4/3] rounded-[8px] overflow-hidden border bg-[var(--theme-surface-muted)] transition-colors ${
                        isActive
                          ? 'border-[var(--theme-primary)] ring-2 ring-[var(--theme-primary)]/30'
                          : 'border-[var(--theme-border)] opacity-80 hover:opacity-100 hover:border-[var(--theme-primary)]'
                      }`}
                      aria-label={`${item.type}: ${item.caption}`}
                    >
                      <MediaFrame
                        src={item.src}
                        alt={item.caption}
                        className="w-full h-full"
                        imgClassName="w-full h-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* RIGHT: PRODUCT INFO & PURCHASE PANEL (5 COLS ON DESKTOP, GENTLY STICKY) */}
          <div className="lg:col-span-5 lg:sticky lg:top-[84px] space-y-5">
            {/* Title, Maker, Rating & Price Block */}
            <div className="pb-5 border-b border-[var(--theme-border)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[var(--theme-accent)]">
                  {product.categoryLabel} · {product.subCraft}
                </span>
                <span
                  className={`font-semibold ${
                    outOfStock
                      ? 'text-[var(--theme-text-muted)]'
                      : product.isReadyToShip
                        ? 'text-[var(--theme-primary)]'
                        : 'text-[var(--theme-accent)]'
                  }`}
                >
                  {stockStatusLabel}
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold text-[var(--theme-text)] leading-tight">
                {product.title}
              </h1>

              {/* Store & Artisan Identity + Real Rating */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
                <button
                  type="button"
                  onClick={() => onOpenStore(store.id, 'home')}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--theme-text)] hover:text-[var(--theme-primary)] transition-colors"
                >
                  <Store className="w-4 h-4 text-[var(--theme-accent)] shrink-0" />
                  <span className="underline underline-offset-4">
                    {store.storeName}
                  </span>
                  <span className="text-[var(--theme-text-muted)] font-normal">
                    · {product.artisanName} ({product.artisanCity.split(',')[0]})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    document
                      .getElementById('degerlendirmeler')
                      ?.scrollIntoView({ behavior: 'smooth' })
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-text)] hover:text-[var(--theme-primary)] transition-colors"
                >
                  {reviewStats.average ? (
                    <>
                      <Star className="w-3.5 h-3.5 fill-[var(--theme-accent)] text-[var(--theme-accent)]" />
                      <span className="tabular-nums">{reviewStats.average}</span>
                      <span className="text-[var(--theme-text-muted)] font-normal tabular-nums">
                        ({reviewStats.count} değerlendirme)
                      </span>
                    </>
                  ) : (
                    <span className="text-[var(--theme-text-muted)] font-medium underline underline-offset-4">
                      Değerlendirme yaz
                    </span>
                  )}
                </button>
              </div>

              {/* Price & Delivery Summary */}
              <div className="pt-2 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <span className="tabular-nums text-3xl sm:text-[34px] font-bold text-[var(--theme-text)] leading-none block">
                    {displayTotalPrice.toLocaleString('tr-TR')} ₺
                  </span>
                  {orderModel === 'bulk' ? (
                    <span className="block text-xs text-[var(--theme-text-muted)] mt-1 tabular-nums">
                      {bulkPackQty} adetlik set ({Math.round(computedUnitPrice / bulkPackQty).toLocaleString('tr-TR')} ₺ / adet)
                    </span>
                  ) : quantity > 1 ? (
                    <span className="block text-xs text-[var(--theme-text-muted)] mt-1 tabular-nums">
                      Birim fiyat: {product.price.toLocaleString('tr-TR')} ₺ × {quantity} adet
                    </span>
                  ) : (
                    <span className="block text-xs text-[var(--theme-text-muted)] mt-1">
                      Üreticiden doğrudan satış fiyatı
                    </span>
                  )}
                </div>

                <div className="text-left sm:text-right text-xs text-[var(--theme-text-muted)]">
                  <span className="block font-semibold text-[var(--theme-text)]">
                    Hazırlık: {product.craftPrepTime}
                  </span>
                  <span className="block tabular-nums">Kargo: {product.shippingTime}</span>
                </div>
              </div>
            </div>

            {/* DYNAMIC PRODUCT OPTIONS (ONLY OPTIONS SUPPORTED BY THIS PRODUCT) */}
            <div className="space-y-4">
              {/* Color Selector — only if availableColors exists */}
              {hasColorOptions && product.availableColors && (
                <div>
                  <span className="block text-xs font-semibold text-[var(--theme-text-muted)] mb-2">
                    Renk: <strong className="text-[var(--theme-text)]">{selectedColor}</strong>
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {product.availableColors.map((color) => {
                      const active = selectedColor === color;
                      return (
                        <button
                          key={color}
                          type="button"
                          onClick={() => setSelectedColor(color)}
                          className={`inline-flex items-center gap-2 px-3 py-2 rounded-[8px] text-xs font-medium border transition-colors ${
                            active
                              ? 'bg-[var(--theme-primary)] border-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                              : 'bg-[var(--theme-surface)] border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-primary)]'
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                            style={{ backgroundColor: COLOR_SWATCH_MAP[color] || '#D5C6AE' }}
                            aria-hidden="true"
                          />
                          <span>{color}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Size / Measure Selector — only if sizeOptions exists; otherwise read-only dimensions */}
              {hasSizeOptions && product.sizeOptions ? (
                <div>
                  <span className="block text-xs font-semibold text-[var(--theme-text-muted)] mb-2">
                    Ölçü / Boyut:{' '}
                    <strong className="text-[var(--theme-text)]">{selectedSize}</strong>
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {product.sizeOptions.map((size) => {
                      const active = selectedSize === size;
                      return (
                        <button
                          key={size}
                          type="button"
                          onClick={() => setSelectedSize(size)}
                          className={`px-3 py-2 rounded-[8px] text-xs font-medium border transition-colors ${
                            active
                              ? 'bg-[var(--theme-primary)] border-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                              : 'bg-[var(--theme-surface)] border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-primary)]'
                          }`}
                        >
                          {size}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs py-2.5 px-3.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)]">
                  <span className="text-[var(--theme-text-muted)]">Standart Ölçü</span>
                  <span className="font-semibold text-[var(--theme-text)] tabular-nums">
                    {product.dimensions}
                  </span>
                </div>
              )}

              {/* Bulk Pack Quantity — only for bulk-supported products */}
              {orderModel === 'bulk' && (
                <div>
                  <span className="block text-xs font-semibold text-[var(--theme-text-muted)] mb-2">
                    Toplu Sipariş Adedi:{' '}
                    <strong className="text-[var(--theme-text)] tabular-nums">
                      {bulkPackQty} Adet
                    </strong>
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[25, 50, 100, 150, 250].map((qty) => (
                      <button
                        key={qty}
                        type="button"
                        onClick={() => setBulkPackQty(qty)}
                        className={`tabular-nums px-3 py-2 rounded-[8px] text-xs font-semibold border transition-colors ${
                          bulkPackQty === qty
                            ? 'bg-[var(--theme-primary)] border-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                            : 'bg-[var(--theme-surface)] border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-primary)]'
                        }`}
                      >
                        {qty} Adet
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* PERSONALIZATION PANEL — ONLY WHEN product.isCustomizable IS TRUE */}
              {product.isCustomizable && (
                <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-[var(--theme-text)]">
                        Kişiye Özel Üretim Seçenekleri
                      </p>
                      {product.personalizationInfo && (
                        <p className="text-xs text-[var(--theme-text-muted)] mt-0.5 leading-relaxed">
                          {product.personalizationInfo}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--theme-text-muted)] pb-2 border-b border-[var(--theme-border)]">
                    <span>
                      Kişiselleştirme ücreti:{' '}
                      <strong className="text-[var(--theme-text)]">Ürün fiyatına dâhil</strong>
                    </span>
                    <span>
                      Tahmini hazırlık:{' '}
                      <strong className="text-[var(--theme-text)]">{product.craftPrepTime}</strong>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className={orderModel === 'bulk' || orderModel === 'custom' ? '' : 'sm:col-span-2'}>
                      <label
                        htmlFor="pdp-custom-name"
                        className="block text-[11px] font-semibold text-[var(--theme-text-muted)] mb-1"
                      >
                        İsim / Baş Harf / Yazı{' '}
                        {orderModel === 'custom' ? (
                          <span className="text-[var(--theme-accent)]">*</span>
                        ) : (
                          <span className="font-normal">(İsteğe bağlı)</span>
                        )}
                      </label>
                      <input
                        id="pdp-custom-name"
                        type="text"
                        value={customName}
                        onChange={(e) => {
                          setCustomName(e.target.value);
                          setValidationError(null);
                        }}
                        placeholder="Örn: Baş harf, isim veya kısa tarih"
                        className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
                      />
                    </div>

                    {(orderModel === 'custom' || orderModel === 'bulk') && (
                      <div>
                        <label
                          htmlFor="pdp-event-date"
                          className="block text-[11px] font-semibold text-[var(--theme-text-muted)] mb-1"
                        >
                          Etkinlik / Özel Gün Tarihi{' '}
                          {orderModel === 'bulk' && (
                            <span className="text-[var(--theme-accent)]">*</span>
                          )}
                        </label>
                        <input
                          id="pdp-event-date"
                          type="text"
                          value={eventDate}
                          onChange={(e) => {
                            setEventDate(e.target.value);
                            setValidationError(null);
                          }}
                          placeholder="Örn: 24.06.2027"
                          className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
                        />
                      </div>
                    )}

                    {orderModel === 'bulk' && (
                      <div className="sm:col-span-2">
                        <label
                          htmlFor="pdp-delivery-date"
                          className="block text-[11px] font-semibold text-[var(--theme-text-muted)] mb-1"
                        >
                          İstenen Teslim Tarihi
                        </label>
                        <input
                          id="pdp-delivery-date"
                          type="date"
                          value={requestedDeliveryDate}
                          onChange={(e) => {
                            setRequestedDeliveryDate(e.target.value);
                            setValidationError(null);
                          }}
                          className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
                        />
                      </div>
                    )}

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="pdp-special-note"
                        className="block text-[11px] font-semibold text-[var(--theme-text-muted)] mb-1"
                      >
                        Üreticiye Özel Not <span className="font-normal">(Renk, ölçü veya hediye notu)</span>
                      </label>
                      <textarea
                        id="pdp-special-note"
                        rows={2}
                        value={specialNote}
                        onChange={(e) => setSpecialNote(e.target.value)}
                        placeholder="İplik tonu, özel ölçü tercihi veya hediye paketi notunuzu paylaşabilirsiniz..."
                        className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Made-to-Order Confirmation Checkbox (only for Sipariş üzerine üretim) */}
              {orderModel === 'made-to-order' && (
                <label className="flex items-start gap-2.5 p-3.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] cursor-pointer text-xs text-[var(--theme-text)]">
                  <input
                    type="checkbox"
                    checked={madeToOrderApproved}
                    onChange={(e) => {
                      setMadeToOrderApproved(e.target.checked);
                      setValidationError(null);
                    }}
                    className="w-4 h-4 mt-0.5 accent-[var(--theme-primary)] rounded shrink-0"
                  />
                  <span className="leading-relaxed">
                    Bu ürünün siparişim üzerine atölyede elde hazırlanacağını ve tahmini{' '}
                    <strong>{product.craftPrepTime}</strong> hazırlık süresini onaylıyorum.
                  </span>
                </label>
              )}
            </div>

            {validationError && (
              <div
                role="alert"
                className="rounded-[8px] border border-[var(--theme-accent)] bg-[var(--theme-accent-soft)] px-4 py-3 text-xs font-medium text-[var(--theme-text)]"
              >
                {validationError}
              </div>
            )}

            {/* QUANTITY + PURCHASE ACTIONS: SEPETE EKLE + HEMEN SATIN AL + FAVORİ */}
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center gap-2.5">
                {/* Quantity Stepper */}
                <div className="inline-flex items-center border border-[var(--theme-border)] rounded-[8px] bg-[var(--theme-surface)] shrink-0">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={quantity <= 1 || outOfStock}
                    aria-label="Adedi azalt"
                    className="w-10 h-11 flex items-center justify-center text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)] disabled:opacity-40"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span
                    aria-label="Seçili ürün miktarı"
                    className="tabular-nums w-9 text-center text-sm font-semibold text-[var(--theme-text)]"
                  >
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(maxSelectableQty, q + 1))}
                    disabled={quantity >= maxSelectableQty || outOfStock}
                    aria-label="Adedi artır"
                    className="w-10 h-11 flex items-center justify-center text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)] disabled:opacity-40"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                {/* Primary CTA: Sepete Ekle */}
                <button
                  type="button"
                  onClick={handleAddToCartClick}
                  disabled={outOfStock}
                  className={`flex-1 h-11 inline-flex items-center justify-center gap-2 px-5 rounded-[8px] text-sm font-semibold transition-colors ${
                    outOfStock
                      ? 'bg-[var(--theme-surface-muted)] text-[var(--theme-text-muted)] cursor-not-allowed'
                      : 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)] hover:bg-[var(--theme-primary-hover)]'
                  }`}
                >
                  {addedFeedback ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Sepete Eklendi</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="w-4 h-4" />
                      <span>{outOfStock ? 'Stokta Yok' : 'Sepete Ekle'}</span>
                    </>
                  )}
                </button>

                {/* Favorite Button */}
                <button
                  type="button"
                  onClick={() => onToggleFavorite(product)}
                  aria-label={isFavorite ? 'Favorilerden çıkar' : 'Favorilere ekle'}
                  aria-pressed={isFavorite}
                  className={`w-11 h-11 rounded-[8px] border flex items-center justify-center transition-colors shrink-0 ${
                    isFavorite
                      ? 'bg-[var(--theme-primary)] border-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                      : 'bg-[var(--theme-surface)] border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-primary)]'
                  }`}
                >
                  <Heart className="w-4 h-4" fill={isFavorite ? 'currentColor' : 'none'} />
                </button>
              </div>

              {/* Secondary Direct Checkout CTA: Hemen Satın Al */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleBuyNowClick}
                  disabled={outOfStock}
                  className={`h-11 inline-flex items-center justify-center gap-2 px-4 rounded-[8px] border text-sm font-semibold transition-colors ${
                    outOfStock
                      ? 'border-[var(--theme-border)] text-[var(--theme-text-muted)] cursor-not-allowed'
                      : 'border-[var(--theme-primary)] bg-[var(--theme-surface)] text-[var(--theme-primary)] hover:bg-[var(--theme-surface-muted)]'
                  }`}
                >
                  <Zap className="w-4 h-4" />
                  <span>Hemen Satın Al</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setQuoteQtyOrSize(
                      orderModel === 'bulk'
                        ? `${bulkPackQty} Adet`
                        : selectedSize || product.dimensions
                    );
                    setQuoteSent(false);
                    setQuoteModalOpen(true);
                  }}
                  className="h-11 inline-flex items-center justify-center px-4 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs sm:text-sm font-semibold text-[var(--theme-text)] hover:border-[var(--theme-primary)] transition-colors"
                >
                  {orderModel === 'bulk' ? 'Toplu Teklif İste' : 'Üreticiye Özel Talep'}
                </button>
              </div>
            </div>

            {/* Compact Trust & Delivery Facts */}
            <div className="pt-4 border-t border-[var(--theme-border)] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[var(--theme-text-muted)]">
              <div className="flex items-start gap-2.5">
                <Truck className="w-4 h-4 text-[var(--theme-accent)] shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-[var(--theme-text)] block">
                    {store.storeName} Gönderimi
                  </span>
                  <span>
                    {product.artisanCity} · {product.shippingTime}
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[var(--theme-accent)] shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-[var(--theme-text)] block">
                    Doğrudan Üreticiden El Emeği
                  </span>
                  <span>{product.edition}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 5: PRODUCT STORY, DESCRIPTION & SPECIFICATIONS */}
        <div className="mt-10 lg:mt-14">
          <CollapsibleMobileSection
            id="urun-aciklamasi"
            title="Ürün Hikâyesi ve Özellikleri"
            subtitle="Malzeme, el işçiliği tekniği, ölçüler, üretim süreci ve bakım bilgileri"
            defaultOpenMobile
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Narrative Column */}
              <div className="lg:col-span-7 space-y-6">
                {product.makerStory && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--theme-accent)]">
                      Ürün Hikâyesi
                    </h3>
                    <p className="text-sm sm:text-base text-[var(--theme-text)] leading-relaxed">
                      {product.makerStory}
                    </p>
                  </div>
                )}

                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--theme-accent)]">
                    Ürün Açıklaması
                  </h3>
                  <p className="text-sm sm:text-base text-[var(--theme-text-muted)] leading-relaxed">
                    {product.description}
                  </p>
                </div>

                {(product.technique || product.productionNote) && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--theme-accent)]">
                      Üretim Süreci ve Tekniği
                    </h3>
                    {product.technique && (
                      <p className="text-sm text-[var(--theme-text)] leading-relaxed">
                        {product.technique}
                      </p>
                    )}
                    {product.productionNote && (
                      <p className="text-sm text-[var(--theme-text-muted)] leading-relaxed">
                        {product.productionNote}
                      </p>
                    )}
                  </div>
                )}

                {product.careInfo && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--theme-accent)]">
                      Bakım ve Kullanım Önerileri
                    </h3>
                    <p className="text-sm text-[var(--theme-text-muted)] leading-relaxed">
                      {product.careInfo}
                    </p>
                  </div>
                )}
              </div>

              {/* Right Structured Specification Table (Real Fields Only) */}
              <div className="lg:col-span-5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 sm:p-6">
                <h3 className="text-sm font-bold text-[var(--theme-text)] pb-3 border-b border-[var(--theme-border)]">
                  Ürüne Özel Teknik Bilgiler
                </h3>
                <dl className="divide-y divide-[var(--theme-border)] text-xs sm:text-sm">
                  <div className="py-3 flex justify-between gap-4">
                    <dt className="text-[var(--theme-text-muted)] shrink-0">Zanaat Dalı</dt>
                    <dd className="font-semibold text-[var(--theme-text)] text-right">
                      {product.subCraft}
                    </dd>
                  </div>
                  <div className="py-3 flex justify-between gap-4">
                    <dt className="text-[var(--theme-text-muted)] shrink-0">Malzeme</dt>
                    <dd className="font-semibold text-[var(--theme-text)] text-right">
                      {product.material}
                    </dd>
                  </div>
                  <div className="py-3 flex justify-between gap-4">
                    <dt className="text-[var(--theme-text-muted)] shrink-0">Ölçüler</dt>
                    <dd className="font-semibold text-[var(--theme-text)] text-right tabular-nums">
                      {product.dimensions}
                    </dd>
                  </div>
                  <div className="py-3 flex justify-between gap-4">
                    <dt className="text-[var(--theme-text-muted)] shrink-0">Üretim Biçimi</dt>
                    <dd className="font-semibold text-[var(--theme-text)] text-right">
                      {product.productionType}
                    </dd>
                  </div>
                  <div className="py-3 flex justify-between gap-4">
                    <dt className="text-[var(--theme-text-muted)] shrink-0">Üretim Süresi</dt>
                    <dd className="font-semibold text-[var(--theme-text)] text-right tabular-nums">
                      {product.craftPrepTime}
                    </dd>
                  </div>
                  {product.edition && (
                    <div className="py-3 flex justify-between gap-4">
                      <dt className="text-[var(--theme-text-muted)] shrink-0">Seri / Edisyon</dt>
                      <dd className="font-semibold text-[var(--theme-text)] text-right">
                        {product.edition}
                      </dd>
                    </div>
                  )}
                  {product.collectionName && (
                    <div className="py-3 flex justify-between gap-4">
                      <dt className="text-[var(--theme-text-muted)] shrink-0">Koleksiyon</dt>
                      <dd className="font-semibold text-[var(--theme-text)] text-right">
                        {product.collectionName}
                      </dd>
                    </div>
                  )}
                  {product.personalizationInfo && (
                    <div className="py-3 flex justify-between gap-4">
                      <dt className="text-[var(--theme-text-muted)] shrink-0">Kişiselleştirme</dt>
                      <dd className="font-medium text-[var(--theme-text)] text-right">
                        {product.personalizationInfo}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>
            </div>
          </CollapsibleMobileSection>

          {/* SECTION 6: MEET THE MAKER & WORKSHOP */}
          <CollapsibleMobileSection
            id="usta-ve-magaza"
            title="Üreticiyi ve Atölyeyi Tanı"
            subtitle="Bu ürün doğrudan üretici atölyesinden hazırlanır ve gönderilir"
            defaultOpenMobile
          >
            <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
              <div className="lg:col-span-7 space-y-4">
                <div className="flex flex-wrap sm:flex-nowrap items-start gap-4">
                  <MediaFrame
                    src={store.profileImage}
                    alt={`${store.artisanName} — ${store.storeName}`}
                    className="w-20 h-20 rounded-[8px] border border-[var(--theme-border)] shrink-0"
                    imgClassName="w-full h-full object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="text-xl sm:text-2xl font-bold text-[var(--theme-text)]">
                      {store.storeName}
                    </h3>
                    <p className="text-sm font-medium text-[var(--theme-accent)] mt-0.5">
                      {store.artisanName} · {store.title}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--theme-text-muted)]">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                        <span>{store.city}</span>
                      </span>
                      <span className="tabular-nums">{store.yearsOfCraft} yıllık zanaat deneyimi</span>
                      {storeReviewStats.average && (
                        <span className="inline-flex items-center gap-1 font-semibold text-[var(--theme-text)] tabular-nums">
                          <Star className="w-3.5 h-3.5 text-[var(--theme-accent)] fill-current" />
                          <span>{storeReviewStats.average}</span>
                          <span className="text-[var(--theme-text-muted)] font-normal">
                            ({storeReviewStats.count} mağaza değerlendirmesi)
                          </span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {store.shortDescription && (
                  <p className="text-sm text-[var(--theme-text-muted)] leading-relaxed">
                    {store.shortDescription}
                  </p>
                )}

                {/* Expertise Areas */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--theme-text-muted)] block">
                    Uzmanlık Alanları
                  </span>
                  <p className="text-xs sm:text-sm text-[var(--theme-text)] font-medium">
                    {store.specialty}
                  </p>
                  {store.expertiseAreas && store.expertiseAreas.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {store.expertiseAreas.map((area) => (
                        <span
                          key={area}
                          className="px-2.5 py-1 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs font-medium text-[var(--theme-text-muted)]"
                        >
                          {area}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Store Actions: Follow & Visit */}
                <div className="flex flex-wrap items-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => onOpenStore(store.id, 'home')}
                    className="h-10 inline-flex items-center gap-2 px-5 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs sm:text-sm font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors"
                  >
                    <span>Mağazayı Ziyaret Et</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>

                  {onToggleFollowStore && (
                    <button
                      type="button"
                      onClick={() => onToggleFollowStore(store.id)}
                      aria-pressed={isFollowingStore}
                      className={`h-10 inline-flex items-center gap-2 px-4 rounded-[8px] border text-xs sm:text-sm font-semibold transition-colors ${
                        isFollowingStore
                          ? 'bg-[var(--theme-surface-muted)] border-[var(--theme-primary)] text-[var(--theme-primary)]'
                          : 'bg-[var(--theme-background)] border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-primary)]'
                      }`}
                    >
                      {isFollowingStore ? (
                        <>
                          <UserCheck className="w-4 h-4" />
                          <span>Atölye Takip Ediliyor</span>
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-4 h-4" />
                          <span>Atölyeyi Takip Et</span>
                        </>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onOpenStore(store.id, 'products')}
                    className="h-10 inline-flex items-center gap-1.5 px-4 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs sm:text-sm font-semibold text-[var(--theme-text-muted)] hover:border-[var(--theme-primary)] hover:text-[var(--theme-text)] transition-colors"
                  >
                    <span>Tüm Ürünleri Gör</span>
                  </button>
                </div>
              </div>

              {/* Right Workshop Gallery & Store Review Quote */}
              <div className="lg:col-span-5 space-y-4">
                {store.workshopImages.length > 0 && (
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--theme-text-muted)] block mb-2.5">
                      Atölyeden Fotoğraflar
                    </span>
                    <div className="grid grid-cols-3 gap-2.5">
                      {store.workshopImages.slice(0, 3).map((img, i) => (
                        <MediaFrame
                          key={`${img}-${i}`}
                          src={img}
                          alt={`${store.storeName} atölye görünümü ${i + 1}`}
                          className="aspect-[4/3] rounded-[8px] border border-[var(--theme-border)]"
                          imgClassName="w-full h-full object-cover"
                        />
                      ))}
                    </div>
                  </div>
                )}

                <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] p-4 text-xs space-y-1.5">
                  <div className="flex items-center justify-between text-[var(--theme-text-muted)]">
                    <span>Tamamlanan Sipariş</span>
                    <strong className="text-[var(--theme-text)] tabular-nums">
                      {store.completedOrders}
                    </strong>
                  </div>
                  {storeReviewStats.latest ? (
                    <p className="pt-2 border-t border-[var(--theme-border)] text-[var(--theme-text-muted)] leading-relaxed">
                      “{storeReviewStats.latest.comment}” —{' '}
                      <span className="font-semibold text-[var(--theme-text)]">
                        {storeReviewStats.latest.author}
                      </span>{' '}
                      <span className="opacity-75">(örnek mağaza değerlendirmesi)</span>
                    </p>
                  ) : (
                    <p className="pt-2 border-t border-[var(--theme-border)] text-[var(--theme-text-muted)]">
                      Bu mağaza için kayıtlı değerlendirme henüz bulunmuyor.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </CollapsibleMobileSection>

          {/* SECTION 7: SHIPPING, RETURNS & PURCHASE TRUST */}
          <CollapsibleMobileSection
            id="teslimat-ve-iade"
            title="Teslimat, İade ve Alışveriş Güvencesi"
            subtitle="Sipariş öncesi hazırlık, kargo, iade ve ödeme bilgileri"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 space-y-2">
                <div className="inline-flex items-center gap-2 text-xs font-bold text-[var(--theme-text)]">
                  <Package className="w-4 h-4 text-[var(--theme-primary)]" />
                  <span>Tahmini Hazırlık Süresi</span>
                </div>
                <p className="text-base font-bold text-[var(--theme-text)] tabular-nums">
                  {product.craftPrepTime}
                </p>
                <p className="text-xs text-[var(--theme-text-muted)] leading-relaxed">
                  {product.productionType}. {product.productionNote}
                </p>
              </div>

              <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 space-y-2">
                <div className="inline-flex items-center gap-2 text-xs font-bold text-[var(--theme-text)]">
                  <Truck className="w-4 h-4 text-[var(--theme-primary)]" />
                  <span>Üreticiden Kargo & Teslimat</span>
                </div>
                <p className="text-base font-bold text-[var(--theme-text)] tabular-nums">
                  {product.shippingTime}
                </p>
                <p className="text-xs text-[var(--theme-text-muted)] leading-relaxed">
                  {product.shippingInfo ||
                    `Ürün doğrudan ${store.storeName} (${product.artisanCity}) tarafından hazırlanıp gönderilir.`}
                </p>
              </div>

              <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 space-y-2">
                <div className="inline-flex items-center gap-2 text-xs font-bold text-[var(--theme-text)]">
                  <RefreshCcw className="w-4 h-4 text-[var(--theme-primary)]" />
                  <span>İade ve Değişim Koşulları</span>
                </div>
                <p className="text-xs text-[var(--theme-text-muted)] leading-relaxed">
                  {product.returnPolicy ||
                    'Standart ürünlerde yasal cayma süresi kapsamında iade koşulları geçerlidir. Kişiye özel veya siparişe göre özelleştirilen el emeği ürünlerde iade/değişim koşulları üretim durumuna göre üretici mağaza politikasına tabidir.'}
                </p>
              </div>

              <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 space-y-2">
                <div className="inline-flex items-center gap-2 text-xs font-bold text-[var(--theme-text)]">
                  <ShieldCheck className="w-4 h-4 text-[var(--theme-primary)]" />
                  <span>Güvenli Çok Satıcılı Sepet</span>
                </div>
                <p className="text-xs text-[var(--theme-text-muted)] leading-relaxed">
                  Siparişiniz ARASTA çok satıcılı sepet altyapısı üzerinden ilgili üreticiye ({store.storeName}) ayrı paket olarak yönlendirilir ve sipariş takip ekranından izlenebilir.
                </p>
              </div>
            </div>
          </CollapsibleMobileSection>

          {/* SECTION 8: REVIEWS & RATINGS (TRUTHFUL, ZERO FAKE VERIFIED CLAIMS) */}
          <CollapsibleMobileSection
            id="degerlendirmeler"
            title={`Değerlendirmeler ve Yorumlar${reviewStats.count > 0 ? ` (${reviewStats.count})` : ''}`}
            subtitle="Ürünle ilgili kayıtlı değerlendirmeler ve yorum ekleme alanı"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left: Rating Breakdown & Review List */}
              <div className="lg:col-span-7 space-y-5">
                {reviewStats.count > 0 ? (
                  <>
                    {/* Average & Star Distribution */}
                    <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
                      <div className="sm:col-span-4 sm:border-r sm:border-[var(--theme-border)] sm:pr-5">
                        <span className="text-4xl font-bold text-[var(--theme-text)] tabular-nums block leading-none">
                          {reviewStats.average}
                        </span>
                        <div className="flex items-center gap-0.5 mt-2" aria-label={`Ortalama ${reviewStats.average} yıldız`}>
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star
                              key={i}
                              className={`w-4 h-4 ${
                                i < Math.round(Number(reviewStats.average))
                                  ? 'fill-[var(--theme-accent)] text-[var(--theme-accent)]'
                                  : 'text-[var(--theme-border)]'
                              }`}
                            />
                          ))}
                        </div>
                        <p className="text-xs text-[var(--theme-text-muted)] mt-1.5 tabular-nums">
                          {reviewStats.count} değerlendirme
                        </p>
                      </div>

                      <div className="sm:col-span-8 space-y-1.5">
                        {reviewStats.distribution.map((row) => (
                          <div
                            key={row.star}
                            className="flex items-center gap-2.5 text-xs text-[var(--theme-text-muted)]"
                          >
                            <span className="w-12 shrink-0 tabular-nums font-medium text-[var(--theme-text)]">
                              {row.star} yıldız
                            </span>
                            <div className="flex-1 h-2 rounded-[4px] bg-[var(--theme-surface-muted)] overflow-hidden">
                              <div
                                className="h-full bg-[var(--theme-primary)]"
                                style={{ width: `${row.percent}%` }}
                              />
                            </div>
                            <span className="w-8 text-right tabular-nums">{row.count}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Review Cards */}
                    <div className="space-y-3">
                      {userReviews.map((rev) => {
                        const isSessionAdded = rev.id.startsWith('rev-user-');
                        return (
                          <article
                            key={rev.id}
                            className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="font-bold text-sm text-[var(--theme-text)]">
                                  {rev.author}
                                </span>
                                <span className="text-[var(--theme-text-muted)]">· {rev.city}</span>
                                <span className="px-2 py-0.5 rounded-[6px] bg-[var(--theme-surface-muted)] border border-[var(--theme-border)] text-[11px] font-medium text-[var(--theme-text-muted)]">
                                  {isSessionAdded ? 'Bu oturumda eklendi' : 'Örnek değerlendirme'}
                                </span>
                              </div>
                              <time className="tabular-nums text-xs text-[var(--theme-text-muted)]">
                                {rev.date}
                              </time>
                            </div>

                            <div className="flex flex-wrap items-center gap-1 mt-2" aria-label={`${rev.rating} yıldız`}>
                              {Array.from({ length: 5 }).map((_, i) => (
                                <Star
                                  key={i}
                                  className={`w-3.5 h-3.5 ${
                                    i < rev.rating
                                      ? 'fill-[var(--theme-accent)] text-[var(--theme-accent)]'
                                      : 'text-[var(--theme-border)]'
                                  }`}
                                />
                              ))}
                              {rev.variantNote && (
                                <span className="ml-2 text-xs text-[var(--theme-text-muted)]">
                                  Seçenek: {rev.variantNote}
                                </span>
                              )}
                            </div>

                            <p className="text-sm text-[var(--theme-text)] mt-2.5 leading-relaxed">
                              {rev.comment}
                            </p>
                          </article>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-8 text-center">
                    <p className="text-base font-bold text-[var(--theme-text)]">
                      Bu ürün için henüz değerlendirme bulunmuyor
                    </p>
                    <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] mt-1.5 max-w-md mx-auto leading-relaxed">
                      Ürünü inceledikten veya satın aldıktan sonra sağdaki formdan ilk değerlendirmeyi paylaşabilirsiniz.
                    </p>
                  </div>
                )}
              </div>

              {/* Right: Add Review Form */}
              <form
                onSubmit={handleAddReview}
                className="lg:col-span-5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 sm:p-6 space-y-4"
              >
                <div>
                  <h3 className="text-base font-bold text-[var(--theme-text)]">
                    Değerlendirme Yaz
                  </h3>
                  <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">
                    El işçiliği, malzeme veya paketleme deneyiminizi paylaşın.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="review-author-input"
                    className="block text-xs font-semibold text-[var(--theme-text-muted)] mb-1"
                  >
                    Adınız
                  </label>
                  <input
                    id="review-author-input"
                    type="text"
                    value={reviewAuthor}
                    onChange={(e) => setReviewAuthor(e.target.value)}
                    placeholder="Örn: Leyla A."
                    required
                    className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs sm:text-sm text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
                  />
                </div>

                <div>
                  <span className="block text-xs font-semibold text-[var(--theme-text-muted)] mb-1">
                    Puanınız
                  </span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setReviewRating(num)}
                        className="p-1"
                        aria-label={`${num} yıldız`}
                      >
                        <Star
                          className={`w-5 h-5 ${
                            num <= reviewRating
                              ? 'fill-[var(--theme-accent)] text-[var(--theme-accent)]'
                              : 'text-[var(--theme-border)]'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="review-comment-input"
                    className="block text-xs font-semibold text-[var(--theme-text-muted)] mb-1"
                  >
                    Yorumunuz
                  </label>
                  <textarea
                    id="review-comment-input"
                    rows={3}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Ürün kalitesi, doku ve teslimat hakkında görüşlerinizi yazın..."
                    required
                    className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs sm:text-sm text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full h-10 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs sm:text-sm font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors"
                >
                  {reviewSubmitted ? 'Değerlendirmeniz Eklendi' : 'Değerlendirmeyi Gönder'}
                </button>
              </form>
            </div>
          </CollapsibleMobileSection>

          {/* SECTION 9: RELATED PRODUCTS & COLLECTIONS */}
          <section
            id="benzer-urunler"
            className="border-t border-[var(--theme-border)] pt-8 lg:pt-12 space-y-8"
          >
            <div className="space-y-5">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <h2 className="text-xl sm:text-2xl font-bold text-[var(--theme-text)]">
                    İlgili Ürünler
                  </h2>
                  <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] mt-1">
                    Benzer zanaat ürünleri ve {store.storeName} atölyesinin diğer eserleri
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveRelatedTab('similar')}
                    className={`px-3.5 py-2 rounded-[8px] text-xs font-semibold border transition-colors ${
                      activeRelatedTab === 'similar'
                        ? 'bg-[var(--theme-primary)] border-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                        : 'bg-[var(--theme-surface)] border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-primary)]'
                    }`}
                  >
                    Benzer Ürünler ({similarProducts.length})
                  </button>
                  {sameMakerProducts.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveRelatedTab('same-maker')}
                      className={`px-3.5 py-2 rounded-[8px] text-xs font-semibold border transition-colors ${
                        activeRelatedTab === 'same-maker'
                          ? 'bg-[var(--theme-primary)] border-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                          : 'bg-[var(--theme-surface)] border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-primary)]'
                      }`}
                    >
                      Aynı Üreticinin Ürünleri ({sameMakerProducts.length})
                    </button>
                  )}
                  {complementaryProducts.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveRelatedTab('complementary')}
                      className={`px-3.5 py-2 rounded-[8px] text-xs font-semibold border transition-colors ${
                        activeRelatedTab === 'complementary'
                          ? 'bg-[var(--theme-primary)] border-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                          : 'bg-[var(--theme-surface)] border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-primary)]'
                      }`}
                    >
                      Birlikte Tercih Edilenler ({complementaryProducts.length})
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {activeRelatedList.map((relProduct) => (
                  <ProductCard
                    key={relProduct.id}
                    product={relProduct}
                    isFavorite={favoriteIds.includes(relProduct.id)}
                    onToggleFavorite={onToggleFavorite}
                    onAddToCart={(p) => onAddToCart(p)}
                    onSelectProduct={onSelectProduct}
                    onOpenStore={onOpenStore}
                  />
                ))}
              </div>
            </div>

            {/* Related Collections Strip */}
            {relatedCollections.length > 0 && (
              <div className="pt-6 border-t border-[var(--theme-border)] space-y-4">
                <h3 className="text-lg font-bold text-[var(--theme-text)]">
                  İlgili Koleksiyonlar
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {relatedCollections.map((col) => (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => onSelectCategory(col.categorySlug)}
                      className="group flex items-center gap-4 p-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-primary)] transition-colors text-left"
                    >
                      <div className="w-24 h-20 rounded-[8px] overflow-hidden shrink-0 bg-[var(--theme-surface-muted)]">
                        <MediaFrame
                          src={col.image}
                          alt={col.title}
                          className="w-full h-full"
                          imgClassName="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold text-[var(--theme-accent)] truncate">
                          {col.season}
                        </p>
                        <p className="text-sm font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-primary)] line-clamp-2 mt-0.5">
                          {col.title}
                        </p>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--theme-text-muted)] mt-1">
                          <span>Koleksiyonu İncele</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* FULLSCREEN LIGHTBOX ZOOM MODAL */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/92 flex flex-col justify-between p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label="Ürün Fotoğrafı Yakınlaştırma"
          onClick={() => setLightboxOpen(false)}
        >
          <div
            className="flex items-center justify-between text-white gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-xs sm:text-sm truncate">
              {currentGalleryItem.type} · {currentGalleryItem.caption}
              {galleryItems.length > 1 && ` (${activeImageIdx + 1}/${galleryItems.length})`}
            </p>
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="Yakınlaştırmayı kapat"
              className="w-10 h-10 rounded-[8px] border border-white/30 flex items-center justify-center hover:bg-white/15 shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            className="relative flex-1 flex items-center justify-center my-4 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            {galleryItems.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setActiveImageIdx(
                    (i) => (i - 1 + galleryItems.length) % galleryItems.length
                  )
                }
                aria-label="Önceki fotoğraf"
                className="absolute left-2 sm:left-4 w-10 h-10 rounded-[8px] bg-white/95 text-[var(--theme-text)] flex items-center justify-center hover:bg-white"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            <img
              src={currentGalleryItem.src}
              alt={currentGalleryItem.caption}
              referrerPolicy="no-referrer"
              className="max-h-[78vh] max-w-full rounded-[8px] object-contain"
            />

            {galleryItems.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setActiveImageIdx((i) => (i + 1) % galleryItems.length)
                }
                aria-label="Sonraki fotoğraf"
                className="absolute right-2 sm:right-4 w-10 h-10 rounded-[8px] bg-white/95 text-[var(--theme-text)] flex items-center justify-center hover:bg-white"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>

          {galleryItems.length > 1 && (
            <div
              className="flex justify-center gap-2 overflow-x-auto"
              onClick={(e) => e.stopPropagation()}
            >
              {galleryItems.map((item, idx) => (
                <button
                  key={`${item.src}-lb-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`w-16 aspect-[4/3] rounded-[6px] overflow-hidden border shrink-0 ${
                    idx === activeImageIdx
                      ? 'border-white ring-2 ring-white/50'
                      : 'border-transparent opacity-60 hover:opacity-100'
                  }`}
                >
                  <img
                    src={item.src}
                    alt={item.caption}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* CUSTOM ORDER / BULK QUOTE REQUEST MODAL */}
      {quoteModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Özel Sipariş ve Fiyat Teklifi Formu"
          onClick={() => setQuoteModalOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-[8px] p-6 sm:p-7"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--theme-border)]">
              <div>
                <p className="text-[11px] uppercase tracking-[0.12em] text-[var(--theme-accent)] font-semibold">
                  {store.storeName}
                </p>
                <h3 className="text-xl font-bold text-[var(--theme-text)] mt-0.5">
                  {orderModel === 'bulk'
                    ? 'Toplu Sipariş Fiyat Teklifi Talebi'
                    : 'Üreticiye Özel Sipariş / Ölçü Talebi'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setQuoteModalOpen(false)}
                aria-label="Formu kapat"
                className="w-9 h-9 rounded-[8px] flex items-center justify-center text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface-muted)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {quoteSent ? (
              <div className="py-7 text-center space-y-3">
                <Check className="w-9 h-9 text-[var(--theme-primary)] mx-auto" />
                <h4 className="text-xl font-bold text-[var(--theme-text)]">
                  Talebiniz Kaydedildi
                </h4>
                <p className="text-sm text-[var(--theme-text-muted)] leading-relaxed">
                  {store.artisanName} için oluşturduğunuz {quoteQtyOrSize || product.dimensions}{' '}
                  talebiniz siparişlerim alanındaki teklif listenize eklendi.
                </p>
                <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
                  {onOpenOrders && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuoteModalOpen(false);
                        onOpenOrders('quotes');
                      }}
                      className="px-4 py-2.5 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)]"
                    >
                      Teklif Taleplerimi Gör
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setQuoteModalOpen(false)}
                    className="px-4 py-2.5 rounded-[8px] border border-[var(--theme-border)] text-[var(--theme-text)] text-xs font-semibold hover:border-[var(--theme-primary)]"
                  >
                    Ürün Sayfasına Dön
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleQuoteSubmit} className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[var(--theme-text-muted)] mb-1">
                    Adınız Soyadınız <span className="text-[var(--theme-accent)]">*</span>
                  </label>
                  <input
                    type="text"
                    value={quoteName}
                    onChange={(e) => setQuoteName(e.target.value)}
                    placeholder="Örn: Deniz Yılmaz"
                    className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs sm:text-sm text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--theme-text-muted)] mb-1">
                      E-posta veya Telefon <span className="text-[var(--theme-accent)]">*</span>
                    </label>
                    <input
                      type="text"
                      value={quoteContact}
                      onChange={(e) => setQuoteContact(e.target.value)}
                      placeholder="05XX XXX XX XX"
                      className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs sm:text-sm text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--theme-text-muted)] mb-1">
                      İstediğiniz Adet / Ölçü
                    </label>
                    <input
                      type="text"
                      value={quoteQtyOrSize}
                      onChange={(e) => setQuoteQtyOrSize(e.target.value)}
                      placeholder="Örn: 150 Adet / 45 × 220 cm"
                      className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs sm:text-sm text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--theme-text-muted)] mb-1">
                    Detaylı Talep Notu
                  </label>
                  <textarea
                    rows={3}
                    value={quoteMessage}
                    onChange={(e) => setQuoteMessage(e.target.value)}
                    placeholder="İstediğiniz renk, nakış detayı veya teslimat beklentisini yazabilirsiniz..."
                    className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs sm:text-sm text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
                  />
                </div>
                {quoteError && (
                  <p className="text-xs font-medium text-[var(--theme-accent)]">{quoteError}</p>
                )}
                <button
                  type="submit"
                  className="w-full h-11 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs sm:text-sm font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors"
                >
                  Üreticiye Talebi Gönder
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
