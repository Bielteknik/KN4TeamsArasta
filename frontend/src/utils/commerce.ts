import {
  AccountNotificationItem,
  AfterSalesAttachment,
  AfterSalesItemSelection,
  AfterSalesRequest,
  ArtisanStore,
  BulkQuoteRequest,
  CartItem,
  CartPricingSummary,
  CustomerAccountPreferences,
  CustomerAddress,
  CustomerMessageThread,
  CustomerProfile,
  CustomOrderDetails,
  InvoiceInfo,
  MasterOrder,
  MasterOrderFinancials,
  MasterOrderStatusLabel,
  OrderActorRole,
  OrderFilterTab,
  OrderItem,
  OrderNotificationItem,
  OrderStatus,
  PaymentGatewaySlot,
  PaymentMethod,
  Product,
  ProductionStatus,
  ShippingStatus,
  SubOrder,
  VendorFinancialSummary,
  VendorShipmentGroup,
} from '../types/mall';

export const FREE_SHIPPING_THRESHOLD = 3500;
export const STANDARD_VENDOR_SHIPPING = 145;
export const HEAVY_FURNITURE_SHIPPING = 290;
export const PLATFORM_COMMISSION_RATE = 0.12;

export interface RuntimeCampaignDiscountRule {
  id: string;
  code: string;
  title: string;
  isActive: boolean;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  discountType: 'percentage' | 'fixed_kurus';
  discountValue: number;
  minCartKurus: number;
  maxDiscountKurus?: number;
  usageLimit: number;
  usedCount: number;
  perUserLimit: number;
  scopeType: 'all' | 'category' | 'store' | 'product';
  scopeIds: string[];
}

let runtimeCommissionRate = PLATFORM_COMMISSION_RATE;
let runtimeCampaignRules: RuntimeCampaignDiscountRule[] | null = null;

export function setRuntimeCommissionRate(rateDecimal: number): void {
  if (Number.isFinite(rateDecimal) && rateDecimal >= 0.01 && rateDecimal <= 0.35) {
    runtimeCommissionRate = Number(rateDecimal.toFixed(4));
  }
}

export function getRuntimeCommissionRate(): number {
  return runtimeCommissionRate;
}

export function setRuntimeCampaignRules(
  rules: RuntimeCampaignDiscountRule[] | null
): void {
  runtimeCampaignRules = rules;
}

export function getRuntimeCampaignRules(): RuntimeCampaignDiscountRule[] | null {
  return runtimeCampaignRules;
}

export const ALL_ORDER_STATUSES: OrderStatus[] = [
  'Ödeme bekleniyor',
  'Ödeme doğrulandı',
  'Sipariş alındı',
  'Üretici onayı bekleniyor',
  'Sipariş onaylandı',
  'Üretim bekliyor',
  'Üretimde',
  'Hazırlandı',
  'Kargoya verildi',
  'Dağıtımda',
  'Teslim edildi',
  'İptal talebi oluşturuldu',
  'İptal edildi',
  'İade talebi oluşturuldu',
  'İade sürecinde',
  'İade tamamlandı',
];

export const ACTIVE_PROGRESSION_STEPS: OrderStatus[] = [
  'Sipariş alındı',
  'Sipariş onaylandı',
  'Üretim bekliyor',
  'Üretimde',
  'Hazırlandı',
  'Kargoya verildi',
  'Teslim edildi',
];

export const ALLOWED_SUBORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  'Ödeme bekleniyor': ['Ödeme doğrulandı', 'Sipariş alındı', 'İptal talebi oluşturuldu', 'İptal edildi'],
  'Ödeme doğrulandı': ['Sipariş alındı', 'Üretici onayı bekleniyor', 'Sipariş onaylandı', 'İptal talebi oluşturuldu', 'İptal edildi'],
  'Sipariş alındı': ['Üretici onayı bekleniyor', 'Sipariş onaylandı', 'Üretim bekliyor', 'Üretimde', 'İptal talebi oluşturuldu', 'İptal edildi'],
  'Üretici onayı bekleniyor': ['Sipariş onaylandı', 'Üretim bekliyor', 'Üretimde', 'İptal talebi oluşturuldu', 'İptal edildi'],
  'Sipariş onaylandı': ['Üretim bekliyor', 'Üretimde', 'Hazırlandı', 'Kargoya verildi', 'İptal talebi oluşturuldu', 'İptal edildi'],
  'Üretim bekliyor': ['Üretimde', 'Hazırlandı', 'Kargoya verildi', 'İptal talebi oluşturuldu', 'İptal edildi'],
  'Üretimde': ['Hazırlandı', 'Kargoya verildi', 'İptal talebi oluşturuldu'],
  'Hazırlandı': ['Kargoya verildi', 'Dağıtımda', 'İptal talebi oluşturuldu'],
  'Kargoya verildi': ['Dağıtımda', 'Teslim edildi'],
  'Dağıtımda': ['Teslim edildi'],
  'Teslim edildi': ['İade talebi oluşturuldu'],
  'İptal talebi oluşturuldu': ['İptal edildi', 'Üretimde', 'Hazırlandı'],
  'İptal edildi': [],
  'İade talebi oluşturuldu': ['İade sürecinde', 'İade tamamlandı'],
  'İade sürecinde': ['İade tamamlandı'],
  'İade tamamlandı': [],
};

export function canTransitionSubOrderStatus(
  fromStatus: OrderStatus,
  toStatus: OrderStatus
): boolean {
  if (fromStatus === toStatus) return true;
  return ALLOWED_SUBORDER_TRANSITIONS[fromStatus]?.includes(toStatus) ?? false;
}

const VENDOR_CARRIERS: Record<string, string> = {
  'store-nallihan': 'Yurtiçi Kargo (Sigortalı Tekstil Paketi)',
  'store-bozcaada': 'MNG Kargo (Organik Bez Kese Gönderi)',
  'store-alacati': 'Aras Kargo (Özel Davet & Kutu Taşıma)',
  'store-milas-ahsap': 'Horoz / Yurtiçi Ahşap Korumalı Kargo',
  'store-mugla-yasam': 'Yurtiçi Kargo (Doğal Keten Paketi)',
  'store-avanos': 'UPS Kırılabilir Seramik & Cam Kargo',
  'store-kapalicarsi': 'Sigortalı Özel Değerli Kurye',
};

const TURKISH_MONTHS = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

// ============================================================
// KURUŞ-EXACT MONETARY UTILITIES
// ============================================================

export function toKurus(tlAmount: number): number {
  return Math.round(tlAmount * 100);
}

export function fromKurus(kurus: number): number {
  return kurus / 100;
}

export function formatKurusTRY(kurus: number): string {
  return `${(kurus / 100).toLocaleString('tr-TR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ₺`;
}

export function formatTRY(tlAmount: number): string {
  return formatKurusTRY(toKurus(tlAmount));
}

/**
 * Largest-remainder (Hamilton) integer kuruş distributor.
 * Guarantees sum(result) === totalKurus with zero rounding drift.
 */
export function allocateProportionalKurus(
  totalKurus: number,
  weights: number[]
): number[] {
  if (weights.length === 0) return [];
  const safeTotal = Math.max(0, Math.round(totalKurus));
  const weightSum = weights.reduce((acc, w) => acc + Math.max(0, w), 0);
  if (safeTotal === 0 || weightSum === 0) {
    return weights.map(() => 0);
  }

  const rawShares = weights.map((w) => (safeTotal * Math.max(0, w)) / weightSum);
  const floors = rawShares.map((s) => Math.floor(s));
  let remainder = safeTotal - floors.reduce((a, b) => a + b, 0);

  const rankedIndices = rawShares
    .map((raw, idx) => ({ idx, frac: raw - floors[idx], weight: weights[idx] }))
    .sort((a, b) => b.frac - a.frac || b.weight - a.weight || a.idx - b.idx);

  for (let i = 0; i < rankedIndices.length && remainder > 0; i++) {
    floors[rankedIndices[i].idx] += 1;
    remainder -= 1;
  }

  return floors;
}

export function formatTurkishDate(date: Date): string {
  return `${date.getDate()} ${TURKISH_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatTurkishDateTime(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${formatTurkishDate(date)} · ${hh}:${mm}`;
}

export function formatDeliveryRangeFromBase(
  minDays: number,
  maxDays: number,
  referenceDate: Date = new Date()
): string {
  const base = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const start = new Date(base);
  start.setDate(base.getDate() + Math.max(1, minDays));
  const end = new Date(base);
  end.setDate(base.getDate() + Math.max(minDays + 1, maxDays));

  if (start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()) {
    return `${start.getDate()}–${end.getDate()} ${TURKISH_MONTHS[end.getMonth()]} ${end.getFullYear()}`;
  }
  return `${start.getDate()} ${TURKISH_MONTHS[start.getMonth()]} – ${end.getDate()} ${TURKISH_MONTHS[end.getMonth()]} ${end.getFullYear()}`;
}

export function getMaxAllowedCartQuantity(product: Product): number | null {
  if (product.listingStatus === 'Tükendi') return 0;
  if (typeof product.stock === 'number' && Number.isFinite(product.stock)) {
    return Math.max(0, Math.floor(product.stock));
  }
  return null;
}

export function clampCartQuantity(
  product: Product,
  requestedQty: number
): {
  quantity: number;
  cappedByStock: boolean;
  outOfStock: boolean;
  maxAllowed: number | null;
} {
  const safeRequested = Math.max(0, Math.floor(requestedQty));
  const maxAllowed = getMaxAllowedCartQuantity(product);
  if (maxAllowed === 0) {
    return {
      quantity: 0,
      cappedByStock: true,
      outOfStock: true,
      maxAllowed: 0,
    };
  }
  if (maxAllowed !== null && safeRequested > maxAllowed) {
    return {
      quantity: maxAllowed,
      cappedByStock: true,
      outOfStock: false,
      maxAllowed,
    };
  }
  return {
    quantity: safeRequested,
    cappedByStock: false,
    outOfStock: false,
    maxAllowed,
  };
}

export interface AddressValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof CustomerAddress, string>>;
  summaryMessage?: string;
}

export function validateCustomerAddressDraft(
  draft: Omit<CustomerAddress, 'id'>
): AddressValidationResult {
  const errors: Partial<Record<keyof CustomerAddress, string>> = {};
  const title = draft.title.trim();
  const fullName = draft.fullName.trim();
  const phoneDigits = draft.phone.replace(/\D/g, '');
  const city = draft.city.trim();
  const district = draft.district.trim();
  const addressLine = draft.addressLine.trim();
  const postalCode = draft.postalCode.trim();

  if (title.length < 2) {
    errors.title = 'Adres başlığı en az 2 karakter olmalıdır (örn. Ev, Atölye).';
  }
  if (fullName.length < 3 || !/\s+/.test(fullName)) {
    errors.fullName = 'Teslim alacak kişinin ad ve soyadını eksiksiz girin.';
  }
  if (phoneDigits.length < 10 || phoneDigits.length > 12) {
    errors.phone = 'Geçerli bir telefon numarası girin (örn. 0532 418 72 90).';
  }
  if (city.length < 2) {
    errors.city = 'Şehir bilgisini girin.';
  }
  if (district.length < 2) {
    errors.district = 'İlçe bilgisini girin.';
  }
  if (postalCode && !/^\d{5}$/.test(postalCode)) {
    errors.postalCode = 'Posta kodu 5 haneli rakam olmalıdır (örn. 34710).';
  }
  if (addressLine.length < 10) {
    errors.addressLine =
      'Açık adres mahalle, sokak ve kapı/daire bilgisiyle en az 10 karakter olmalıdır.';
  }

  if (draft.addressType === 'corporate') {
    const companyName = (draft.companyName ?? '').trim();
    const taxOrId = (draft.taxOrIdNumber ?? '').trim();
    const taxOffice = (draft.taxOffice ?? '').trim();
    if (companyName.length < 2) {
      errors.companyName = 'Kurumsal adres için firma ünvanını girin.';
    }
    if (!validateCorporateTaxNumber(taxOrId)) {
      errors.taxOrIdNumber =
        'Geçerli 10 haneli Vergi Numarası veya 11 haneli TCKN girin.';
    }
    if (taxOffice.length < 2) {
      errors.taxOffice = 'Vergi dairesi bilgisini girin.';
    }
  }

  const errorValues = Object.values(errors);
  return {
    valid: errorValues.length === 0,
    errors,
    summaryMessage: errorValues[0],
  };
}

export function validateCorporateTaxNumber(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  return digits.length === 10 || digits.length === 11;
}

export function isValidTurkishPhone(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 12;
}

export function isValidEmailAddress(raw: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw.trim());
}

export function isSafeImageSource(src?: string): boolean {
  if (!src) return false;
  const trimmed = src.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  if (/^https:\/\//i.test(trimmed)) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=]+$/i.test(trimmed)) {
    return true;
  }
  return false;
}

export function isBulkQuoteItem(item: CartItem): boolean {
  return (
    item.product.productionType === 'Toplu sipariş' ||
    Boolean(item.orderDetails?.bulkPackQty)
  );
}

export function getCartItemUnitPrice(item: CartItem): number {
  return item.orderDetails?.computedUnitPrice ?? item.product.price;
}

export function getCartItemUnitPriceKurus(item: CartItem): number {
  return toKurus(getCartItemUnitPrice(item));
}

export function getCartItemLineTotal(item: CartItem): number {
  return fromKurus(getCartItemLineTotalKurus(item));
}

export function getCartItemLineTotalKurus(item: CartItem): number {
  return getCartItemUnitPriceKurus(item) * item.quantity;
}

export function buildCustomNoteSummary(
  details?: CustomOrderDetails,
  fallback?: string
): string | undefined {
  if (!details) return fallback;
  const parts: string[] = [];
  if (details.bulkPackQty) parts.push(`${details.bulkPackQty} Adet Toplu Set`);
  if (details.selectedColor) parts.push(`Renk: ${details.selectedColor}`);
  if (details.selectedSize) parts.push(`Ölçü: ${details.selectedSize}`);
  if (details.customName?.trim()) parts.push(`İsim: ${details.customName.trim()}`);
  if (details.eventDate?.trim()) parts.push(`Tarih: ${details.eventDate.trim()}`);
  if (details.requestedDeliveryDate) parts.push(`Teslim: ${details.requestedDeliveryDate}`);
  if (details.specialNote?.trim()) parts.push(details.specialNote.trim());
  return parts.length > 0 ? parts.join(' · ') : fallback;
}

export function splitCartByCheckoutEligibility(items: CartItem[]): {
  standardItems: CartItem[];
  bulkQuoteItems: CartItem[];
} {
  const standardItems: CartItem[] = [];
  const bulkQuoteItems: CartItem[] = [];
  for (const item of items) {
    if (isBulkQuoteItem(item)) {
      bulkQuoteItems.push(item);
    } else {
      standardItems.push(item);
    }
  }
  return { standardItems, bulkQuoteItems };
}

export interface DiscountEvaluation {
  valid: boolean;
  code: string;
  amount: number;
  amountKurus: number;
  label: string;
  isAutoMultiVendor: boolean;
  message?: string;
}

export interface DiscountEvaluationOptions {
  items?: CartItem[];
  campaigns?: RuntimeCampaignDiscountRule[];
  userUsedCountByCode?: Record<string, number>;
  referenceDate?: Date;
}

export function evaluateDiscountCode(
  rawCode: string,
  subtotalKurus: number,
  vendorCount: number,
  options?: DiscountEvaluationOptions
): DiscountEvaluation {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    if (vendorCount >= 3 && subtotalKurus >= toKurus(3000)) {
      const amountKurus = toKurus(250);
      return {
        valid: true,
        code: 'CARSI3',
        amount: fromKurus(amountKurus),
        amountKurus,
        label: 'Çoklu Atölye Sepeti Avantajı (3+ Üretici)',
        isAutoMultiVendor: true,
      };
    }
    return {
      valid: false,
      code: '',
      amount: 0,
      amountKurus: 0,
      label: '',
      isAutoMultiVendor: false,
    };
  }

  const activeCampaignList = options?.campaigns ?? runtimeCampaignRules;
  if (activeCampaignList && activeCampaignList.length > 0) {
    const matched = activeCampaignList.find(
      (c) => c.code.trim().toUpperCase() === code
    );
    if (matched) {
      if (!matched.isActive) {
        return {
          valid: false,
          code,
          amount: 0,
          amountKurus: 0,
          label: '',
          isAutoMultiVendor: false,
          message: `${code} kampanyası şu anda pasif durumdadır.`,
        };
      }

      const now = options?.referenceDate ?? new Date();
      const todayIso = now.toISOString().slice(0, 10);
      if (matched.startDate && todayIso < matched.startDate) {
        return {
          valid: false,
          code,
          amount: 0,
          amountKurus: 0,
          label: '',
          isAutoMultiVendor: false,
          message: `${code} kampanyası ${matched.startDate} tarihinde başlayacaktır.`,
        };
      }
      if (matched.endDate && todayIso > matched.endDate) {
        return {
          valid: false,
          code,
          amount: 0,
          amountKurus: 0,
          label: '',
          isAutoMultiVendor: false,
          message: `${code} kampanyasının süresi (${matched.endDate}) sona ermiştir.`,
        };
      }

      if (matched.usageLimit > 0 && matched.usedCount >= matched.usageLimit) {
        return {
          valid: false,
          code,
          amount: 0,
          amountKurus: 0,
          label: '',
          isAutoMultiVendor: false,
          message: `${code} kuponunun toplam kullanım limiti (${matched.usageLimit}) dolmuştur.`,
        };
      }

      const userUsed = options?.userUsedCountByCode?.[code] ?? 0;
      if (matched.perUserLimit > 0 && userUsed >= matched.perUserLimit) {
        return {
          valid: false,
          code,
          amount: 0,
          amountKurus: 0,
          label: '',
          isAutoMultiVendor: false,
          message: `${code} kuponu için kullanıcı başına kullanım limitine (${matched.perUserLimit}) ulaştınız.`,
        };
      }

      let eligibleSubtotalKurus = subtotalKurus;
      if (
        matched.scopeType !== 'all' &&
        matched.scopeIds.length > 0 &&
        options?.items
      ) {
        const eligibleItems = options.items.filter((item) => {
          if (matched.scopeType === 'category') {
            return matched.scopeIds.includes(item.product.categorySlug);
          }
          if (matched.scopeType === 'store') {
            return matched.scopeIds.includes(item.product.storeId);
          }
          if (matched.scopeType === 'product') {
            return matched.scopeIds.includes(item.product.id);
          }
          return true;
        });
        eligibleSubtotalKurus = eligibleItems.reduce(
          (sum, i) => sum + getCartItemLineTotalKurus(i),
          0
        );
        if (eligibleSubtotalKurus <= 0) {
          return {
            valid: false,
            code,
            amount: 0,
            amountKurus: 0,
            label: '',
            isAutoMultiVendor: false,
            message: `${code} kuponu sepetinizdeki ürün/kategori/mağaza kapsamına uygun değildir.`,
          };
        }
      }

      if (matched.minCartKurus > 0 && eligibleSubtotalKurus < matched.minCartKurus) {
        return {
          valid: false,
          code,
          amount: 0,
          amountKurus: 0,
          label: '',
          isAutoMultiVendor: false,
          message: `${code} kodu ${formatKurusTRY(matched.minCartKurus)} ve üzeri uygun sepetlerde geçerlidir.`,
        };
      }

      let amountKurus =
        matched.discountType === 'percentage'
          ? Math.round((eligibleSubtotalKurus * matched.discountValue) / 100)
          : Math.round(matched.discountValue);

      if (
        typeof matched.maxDiscountKurus === 'number' &&
        matched.maxDiscountKurus > 0
      ) {
        amountKurus = Math.min(amountKurus, matched.maxDiscountKurus);
      }
      amountKurus = Math.min(eligibleSubtotalKurus, Math.max(0, amountKurus));

      return {
        valid: true,
        code,
        amount: fromKurus(amountKurus),
        amountKurus,
        label: `${code} (${matched.title})`,
        isAutoMultiVendor: false,
      };
    }
  }

  if (code === 'ARASTA10') {
    const amountKurus = Math.round(subtotalKurus * 0.1);
    return {
      valid: true,
      code,
      amount: fromKurus(amountKurus),
      amountKurus,
      label: 'ARASTA10 (%10 Hoş Geldin İndirimi)',
      isAutoMultiVendor: false,
    };
  }

  if (code === 'ATOLYE250') {
    if (subtotalKurus < toKurus(1500)) {
      return {
        valid: false,
        code,
        amount: 0,
        amountKurus: 0,
        label: '',
        isAutoMultiVendor: false,
        message: 'ATOLYE250 kodu 1.500,00 ₺ ve üzeri sepetlerde geçerlidir.',
      };
    }
    const amountKurus = toKurus(250);
    return {
      valid: true,
      code,
      amount: fromKurus(amountKurus),
      amountKurus,
      label: 'ATOLYE250 (250,00 ₺ El Emeği İndirimi)',
      isAutoMultiVendor: false,
    };
  }

  return {
    valid: false,
    code,
    amount: 0,
    amountKurus: 0,
    label: '',
    isAutoMultiVendor: false,
    message:
      'Geçersiz kod. Demo için ARASTA10 veya ATOLYE250 kodlarını deneyebilirsiniz.',
  };
}

/**
 * SINGLE SOURCE OF TRUTH for Cart, Mini Cart (CartDrawer), Checkout, and Order creation.
 * Every screen calls this exact function so product subtotal, shipping, discount allocation,
 * platform commission, vendor net payout, and grand total never diverge by even 1 kuruş.
 */
export function calculateCartPricing(
  items: CartItem[],
  discountCode: string
): CartPricingSummary {
  const { standardItems, bulkQuoteItems } = splitCartByCheckoutEligibility(items);

  const vendorMap = new Map<string, CartItem[]>();
  for (const item of standardItems) {
    const existing = vendorMap.get(item.product.storeId) || [];
    existing.push(item);
    vendorMap.set(item.product.storeId, existing);
  }

  const rawGroups = Array.from(vendorMap.entries()).map(([storeId, vendorItems]) => {
    const first = vendorItems[0].product;
    const subtotalKurus = vendorItems.reduce(
      (sum, i) => sum + getCartItemLineTotalKurus(i),
      0
    );
    const totalItemCount = vendorItems.reduce((sum, i) => sum + i.quantity, 0);
    const hasHeavyFurniture = vendorItems.some(
      (i) => i.product.id === 'prod-ahsap-2' || i.product.price >= 12000
    );

    const baseShippingKurus = toKurus(
      hasHeavyFurniture ? HEAVY_FURNITURE_SHIPPING : STANDARD_VENDOR_SHIPPING
    );
    const freeThresholdKurus = toKurus(FREE_SHIPPING_THRESHOLD);
    const shippingFeeKurus =
      subtotalKurus >= freeThresholdKurus ? 0 : baseShippingKurus;
    const remainingForFreeShippingKurus = Math.max(
      0,
      freeThresholdKurus - subtotalKurus
    );

    const slowestItem = vendorItems.reduce((slowest, current) =>
      current.product.deliveryDays > slowest.product.deliveryDays ? current : slowest
    );
    const maxDays = slowestItem.product.deliveryDays;
    const minDays = Math.max(1, maxDays - 1);

    return {
      storeId,
      first,
      vendorItems,
      totalItemCount,
      subtotalKurus,
      shippingFeeKurus,
      remainingForFreeShippingKurus,
      slowestItem,
      minDays,
      maxDays,
    };
  });

  const subtotalKurus = rawGroups.reduce((s, g) => s + g.subtotalKurus, 0);
  const shippingTotalKurus = rawGroups.reduce((s, g) => s + g.shippingFeeKurus, 0);

  const activeCommissionRate = getRuntimeCommissionRate();

  const discountEval = evaluateDiscountCode(
    discountCode,
    subtotalKurus,
    rawGroups.length,
    { items: standardItems }
  );
  const discountTotalKurus = Math.min(subtotalKurus, discountEval.amountKurus);

  // Penny-exact proportional discount distribution across vendors
  const vendorDiscountsKurus = allocateProportionalKurus(
    discountTotalKurus,
    rawGroups.map((g) => g.subtotalKurus)
  );

  const vendorGroups: VendorShipmentGroup[] = rawGroups.map((g, idx) => {
    const discountShareKurus = vendorDiscountsKurus[idx] || 0;
    const netProductRevenueKurus = Math.max(0, g.subtotalKurus - discountShareKurus);
    const platformCommissionKurus = Math.round(
      netProductRevenueKurus * activeCommissionRate
    );
    const vendorNetPayoutKurus = Math.max(
      0,
      netProductRevenueKurus - platformCommissionKurus
    );
    const payableTotalKurus = Math.max(
      0,
      netProductRevenueKurus + g.shippingFeeKurus
    );

    return {
      storeId: g.storeId,
      storeName: g.first.storeName,
      artisanName: g.first.artisanName,
      artisanCity: g.first.artisanCity,
      artisanPortrait: g.first.artisanPortrait,
      items: g.vendorItems,
      totalItemCount: g.totalItemCount,
      subtotal: fromKurus(g.subtotalKurus),
      subtotalKurus: g.subtotalKurus,
      shippingFee: fromKurus(g.shippingFeeKurus),
      shippingFeeKurus: g.shippingFeeKurus,
      discountShare: fromKurus(discountShareKurus),
      discountShareKurus,
      platformCommissionRate: activeCommissionRate,
      platformCommissionKurus,
      vendorNetPayoutKurus,
      payableTotalKurus,
      freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
      remainingForFreeShipping: fromKurus(g.remainingForFreeShippingKurus),
      isConsolidatedShipment: g.vendorItems.length > 1 || g.totalItemCount > 1,
      craftPrepLabel: g.slowestItem.product.craftPrepTime,
      shippingTimeLabel: g.slowestItem.product.shippingTime,
      estimatedDeliveryRange: formatDeliveryRangeFromBase(g.minDays, g.maxDays + 1),
      estimatedDeliveryDays: g.maxDays,
      carrierName: VENDOR_CARRIERS[g.storeId] || 'Yurtiçi Sigortalı Atölye Kargo',
    };
  });

  const platformCommissionTotalKurus = vendorGroups.reduce(
    (s, g) => s + g.platformCommissionKurus,
    0
  );
  const vendorNetPayoutTotalKurus = vendorGroups.reduce(
    (s, g) => s + g.vendorNetPayoutKurus,
    0
  );
  const grandTotalKurus = Math.max(
    0,
    subtotalKurus + shippingTotalKurus - discountTotalKurus
  );
  const standardItemCount = standardItems.reduce((s, i) => s + i.quantity, 0);

  return {
    standardItems,
    bulkQuoteItems,
    vendorGroups,
    standardItemCount,
    subtotalKurus,
    subtotal: fromKurus(subtotalKurus),
    shippingTotalKurus,
    shippingTotal: fromKurus(shippingTotalKurus),
    discountTotalKurus,
    discountTotal: fromKurus(discountTotalKurus),
    discountCode: discountEval.valid ? discountEval.code : '',
    discountLabel: discountEval.label,
    isAutoMultiVendorDiscount: discountEval.isAutoMultiVendor,
    discountMessage: discountEval.message,
    platformCommissionRate: activeCommissionRate,
    platformCommissionTotalKurus,
    vendorNetPayoutTotalKurus,
    grandTotalKurus,
    grandTotal: fromKurus(grandTotalKurus),
  };
}

export function groupItemsByVendor(
  items: CartItem[],
  discountCode = ''
): VendorShipmentGroup[] {
  return calculateCartPricing(items, discountCode).vendorGroups;
}

export function deriveProductionAndShippingStatus(status: OrderStatus): {
  productionStatus: ProductionStatus;
  shippingStatus: ShippingStatus;
} {
  switch (status) {
    case 'Ödeme bekleniyor':
    case 'Ödeme doğrulandı':
    case 'Sipariş alındı':
    case 'Üretici onayı bekleniyor':
    case 'Sipariş onaylandı':
    case 'Üretim bekliyor':
      return {
        productionStatus: 'Üretim bekliyor',
        shippingStatus: 'Kargo planlanıyor',
      };
    case 'Üretimde':
      return {
        productionStatus: 'Üretimde',
        shippingStatus: 'Kargo planlanıyor',
      };
    case 'Hazırlandı':
      return {
        productionStatus: 'Kalite kontrol ve paketleme',
        shippingStatus: 'Paketleme aşamasında',
      };
    case 'Kargoya verildi':
      return {
        productionStatus: 'Tamamlandı',
        shippingStatus: 'Kargoya verildi',
      };
    case 'Dağıtımda':
      return {
        productionStatus: 'Tamamlandı',
        shippingStatus: 'Dağıtımda',
      };
    case 'Teslim edildi':
      return {
        productionStatus: 'Tamamlandı',
        shippingStatus: 'Teslim edildi',
      };
    case 'İptal talebi oluşturuldu':
      return {
        productionStatus: 'Üretim bekliyor',
        shippingStatus: 'Kargo planlanıyor',
      };
    case 'İptal edildi':
      return {
        productionStatus: 'İptal edildi',
        shippingStatus: 'İptal edildi',
      };
    case 'İade talebi oluşturuldu':
    case 'İade sürecinde':
    case 'İade tamamlandı':
      return {
        productionStatus: 'Tamamlandı',
        shippingStatus: 'İade sürecinde',
      };
  }
}

export function getOrderItemQuantityBreakdown(item: OrderItem): {
  totalQty: number;
  activeQty: number;
  cancelledQty: number;
  returnedQty: number;
} {
  const totalQty = Math.max(1, Math.floor(item.quantity));
  if (item.itemStatus === 'İptal edildi') {
    return {
      totalQty,
      activeQty: 0,
      cancelledQty: totalQty,
      returnedQty: 0,
    };
  }
  if (
    item.itemStatus === 'İade talebi oluşturuldu' ||
    item.itemStatus === 'İade tamamlandı'
  ) {
    return {
      totalQty,
      activeQty: 0,
      cancelledQty: 0,
      returnedQty: totalQty,
    };
  }
  const returnedQty = Math.min(totalQty, Math.max(0, Math.floor(item.returnedQuantity ?? 0)));
  const cancelledQty = Math.min(
    totalQty - returnedQty,
    Math.max(0, Math.floor(item.cancelledQuantity ?? 0))
  );
  const activeQty = Math.max(0, totalQty - returnedQty - cancelledQty);
  return {
    totalQty,
    activeQty,
    cancelledQty,
    returnedQty,
  };
}

// ============================================================
// SUB-ORDER & MASTER ORDER FINANCIAL RECALCULATION (KURUŞ-EXACT)
// ============================================================

export function computeSubOrderFinancials(
  items: OrderItem[],
  originalShippingFeeKurus: number,
  commissionRate: number = PLATFORM_COMMISSION_RATE
): VendorFinancialSummary {
  const subtotalKurus = items.reduce((s, i) => s + i.lineTotalKurus, 0);
  const discountShareKurus = items.reduce((s, i) => s + i.discountShareKurus, 0);
  const netProductRevenueKurus = Math.max(0, subtotalKurus - discountShareKurus);
  const platformCommissionKurus = items.reduce(
    (s, i) => s + i.platformCommissionKurus,
    0
  );
  const vendorNetPayoutKurus = items.reduce(
    (s, i) => s + i.vendorNetPayoutKurus,
    0
  );
  const payableTotalKurus = netProductRevenueKurus + originalShippingFeeKurus;

  let adjustedSubtotalKurus = 0;
  let adjustedDiscountShareKurus = 0;
  let adjustedPlatformCommissionKurus = 0;
  let adjustedVendorNetPayoutKurus = 0;
  let cancelledItemsNet = 0;
  let returnedItemsNet = 0;
  let totalActiveUnits = 0;
  let totalUnits = 0;
  let totalCancelledUnits = 0;

  for (const item of items) {
    const qtyInfo = getOrderItemQuantityBreakdown(item);
    totalUnits += qtyInfo.totalQty;
    totalActiveUnits += qtyInfo.activeQty;
    totalCancelledUnits += qtyInfo.cancelledQty;

    const weights = [qtyInfo.activeQty, qtyInfo.cancelledQty, qtyInfo.returnedQty];
    const [activeLine, cancelledLine, returnedLine] = allocateProportionalKurus(
      item.lineTotalKurus,
      weights
    );
    const [activeDisc, cancelledDisc, returnedDisc] = allocateProportionalKurus(
      item.discountShareKurus,
      weights
    );
    const [activeComm] = allocateProportionalKurus(item.platformCommissionKurus, weights);
    const [activePayout] = allocateProportionalKurus(item.vendorNetPayoutKurus, weights);

    adjustedSubtotalKurus += activeLine;
    adjustedDiscountShareKurus += activeDisc;
    adjustedPlatformCommissionKurus += activeComm;
    adjustedVendorNetPayoutKurus += activePayout;
    cancelledItemsNet += Math.max(0, cancelledLine - cancelledDisc);
    returnedItemsNet += Math.max(0, returnedLine - returnedDisc);
  }

  const adjustedNetRevenueKurus = Math.max(
    0,
    adjustedSubtotalKurus - adjustedDiscountShareKurus
  );

  // If NO active units remain in this vendor's sub-order, this vendor's shipping is also refunded/cancelled.
  const allCancelled = totalUnits > 0 && totalCancelledUnits === totalUnits;
  const allClosed = totalActiveUnits === 0;
  const adjustedShippingFeeKurus = allClosed ? 0 : originalShippingFeeKurus;
  const adjustedPayableTotalKurus =
    adjustedNetRevenueKurus + adjustedShippingFeeKurus;

  const cancelledAmountKurus =
    cancelledItemsNet + (allCancelled ? originalShippingFeeKurus : 0);
  const refundedAmountKurus =
    returnedItemsNet + (!allCancelled && allClosed ? originalShippingFeeKurus : 0);

  return {
    subtotalKurus,
    discountShareKurus,
    netProductRevenueKurus,
    shippingFeeKurus: originalShippingFeeKurus,
    platformCommissionRate: commissionRate,
    platformCommissionKurus,
    vendorNetPayoutKurus,
    payableTotalKurus,
    cancelledAmountKurus,
    refundedAmountKurus,
    adjustedSubtotalKurus,
    adjustedDiscountShareKurus,
    adjustedShippingFeeKurus,
    adjustedPlatformCommissionKurus,
    adjustedVendorNetPayoutKurus,
    adjustedPayableTotalKurus,
  };
}

export function recalculateMasterOrderFinancials(order: MasterOrder): MasterOrder {
  const fallbackRate = order.financials?.platformCommissionRate ?? PLATFORM_COMMISSION_RATE;
  const recalculatedSubOrders = order.subOrders.map((sub) => {
    const lockedRate = sub.financials?.platformCommissionRate ?? fallbackRate;
    const fin = computeSubOrderFinancials(
      sub.items,
      sub.financials.shippingFeeKurus,
      lockedRate
    );
    return {
      ...sub,
      subtotal: fromKurus(fin.adjustedSubtotalKurus),
      shippingFee: fromKurus(fin.adjustedShippingFeeKurus),
      discountShare: fromKurus(fin.adjustedDiscountShareKurus),
      total: fromKurus(fin.adjustedPayableTotalKurus),
      financials: fin,
    };
  });

  const financials: MasterOrderFinancials = {
    originalSubtotalKurus: recalculatedSubOrders.reduce(
      (s, sub) => s + sub.financials.subtotalKurus,
      0
    ),
    originalShippingTotalKurus: recalculatedSubOrders.reduce(
      (s, sub) => s + sub.financials.shippingFeeKurus,
      0
    ),
    originalDiscountTotalKurus: recalculatedSubOrders.reduce(
      (s, sub) => s + sub.financials.discountShareKurus,
      0
    ),
    originalGrandTotalKurus: recalculatedSubOrders.reduce(
      (s, sub) => s + sub.financials.payableTotalKurus,
      0
    ),
    platformCommissionRate: fallbackRate,
    originalPlatformCommissionKurus: recalculatedSubOrders.reduce(
      (s, sub) => s + sub.financials.platformCommissionKurus,
      0
    ),
    originalVendorNetPayoutKurus: recalculatedSubOrders.reduce(
      (s, sub) => s + sub.financials.vendorNetPayoutKurus,
      0
    ),
    cancelledTotalKurus: recalculatedSubOrders.reduce(
      (s, sub) => s + sub.financials.cancelledAmountKurus,
      0
    ),
    refundedTotalKurus: recalculatedSubOrders.reduce(
      (s, sub) => s + sub.financials.refundedAmountKurus,
      0
    ),
    adjustedSubtotalKurus: recalculatedSubOrders.reduce(
      (s, sub) => s + sub.financials.adjustedSubtotalKurus,
      0
    ),
    adjustedShippingTotalKurus: recalculatedSubOrders.reduce(
      (s, sub) => s + sub.financials.adjustedShippingFeeKurus,
      0
    ),
    adjustedDiscountTotalKurus: recalculatedSubOrders.reduce(
      (s, sub) => s + sub.financials.adjustedDiscountShareKurus,
      0
    ),
    adjustedPlatformCommissionKurus: recalculatedSubOrders.reduce(
      (s, sub) => s + sub.financials.adjustedPlatformCommissionKurus,
      0
    ),
    adjustedVendorNetPayoutKurus: recalculatedSubOrders.reduce(
      (s, sub) => s + sub.financials.adjustedVendorNetPayoutKurus,
      0
    ),
    adjustedGrandTotalKurus: recalculatedSubOrders.reduce(
      (s, sub) => s + sub.financials.adjustedPayableTotalKurus,
      0
    ),
  };

  return {
    ...order,
    subtotal: fromKurus(financials.adjustedSubtotalKurus),
    shippingTotal: fromKurus(financials.adjustedShippingTotalKurus),
    discountTotal: fromKurus(financials.adjustedDiscountTotalKurus),
    grandTotal: fromKurus(financials.adjustedGrandTotalKurus),
    financials,
    subOrders: recalculatedSubOrders,
  };
}

export function generateUniqueOrderNumber(
  existingOrderNumbers: string[] = [],
  now: Date = new Date()
): string {
  const existingSet = new Set(existingOrderNumbers);
  const year = now.getFullYear();
  for (let attempt = 0; attempt < 25; attempt++) {
    const seq = Math.floor(1000 + Math.random() * 8999);
    const candidate = `ARS-${year}-${seq}`;
    if (!existingSet.has(candidate)) {
      return candidate;
    }
  }
  return `ARS-${year}-${String(now.getTime()).slice(-6)}`;
}

export function createMasterOrderFromCheckout(params: {
  pricing: CartPricingSummary;
  shippingAddress: CustomerAddress;
  invoiceInfo: InvoiceInfo;
  paymentMethod: PaymentMethod;
  paymentGateway: PaymentGatewaySlot;
  orderNote?: string;
  existingOrderNumbers?: string[];
  clientTimestamp?: Date;
}): MasterOrder {
  const {
    pricing,
    shippingAddress,
    invoiceInfo,
    paymentMethod,
    paymentGateway,
    orderNote,
    existingOrderNumbers = [],
    clientTimestamp = new Date(),
  } = params;

  const masterId = `ord-${clientTimestamp.getTime()}-${Math.floor(100 + Math.random() * 899)}`;
  const orderNumber = generateUniqueOrderNumber(
    existingOrderNumbers,
    clientTimestamp
  );
  const nowLabel = formatTurkishDateTime(clientTimestamp);

  const subOrders: SubOrder[] = pricing.vendorGroups.map((group, idx) => {
    const hasMadeToOrderOrCustom = group.items.some(
      (i) =>
        i.product.productionType === 'Sipariş üzerine üretim' ||
        i.product.productionType === 'Kişiye özel üretim'
    );

    const initialStatus: OrderStatus = hasMadeToOrderOrCustom
      ? 'Üretim bekliyor'
      : 'Sipariş onaylandı';

    const derived = deriveProductionAndShippingStatus(initialStatus);
    const productionStatus: ProductionStatus = hasMadeToOrderOrCustom
      ? 'Üretim bekliyor'
      : 'Stoktan hazır';

    // Distribute this vendor's discount share across its items with kuruş-exact largest remainder
    const itemLineTotalsKurus = group.items.map((ci) =>
      getCartItemLineTotalKurus(ci)
    );
    const itemDiscountsKurus = allocateProportionalKurus(
      group.discountShareKurus,
      itemLineTotalsKurus
    );

    const itemNetRevenuesKurus = itemLineTotalsKurus.map((lt, i) =>
      Math.max(0, lt - (itemDiscountsKurus[i] || 0))
    );
    const itemCommissionsKurus = allocateProportionalKurus(
      group.platformCommissionKurus,
      itemNetRevenuesKurus
    );

    const orderItems: OrderItem[] = group.items.map((ci, itemIdx) => {
      const unitPriceKurus = getCartItemUnitPriceKurus(ci);
      const lineTotalKurus = itemLineTotalsKurus[itemIdx];
      const discountShareKurus = itemDiscountsKurus[itemIdx] || 0;
      const netRevenueKurus = itemNetRevenuesKurus[itemIdx];
      const platformCommissionKurus = itemCommissionsKurus[itemIdx] || 0;
      const vendorNetPayoutKurus = Math.max(
        0,
        netRevenueKurus - platformCommissionKurus
      );

      return {
        id: `oi-${ci.id}-${Date.now()}-${itemIdx}`,
        productId: ci.product.id,
        productTitle: ci.product.title,
        productImage: ci.product.image,
        categoryLabel: ci.product.categoryLabel,
        subCraft: ci.product.subCraft,
        unitPrice: fromKurus(unitPriceKurus),
        unitPriceKurus,
        quantity: ci.quantity,
        lineTotal: fromKurus(lineTotalKurus),
        lineTotalKurus,
        discountShareKurus,
        netRevenueKurus,
        platformCommissionKurus,
        vendorNetPayoutKurus,
        itemStatus: 'Aktif',
        productionType: ci.product.productionType,
        craftPrepTime: ci.product.craftPrepTime,
        shippingTime: ci.product.shippingTime,
        deliveryDays: ci.product.deliveryDays,
        selectedColor: ci.orderDetails?.selectedColor || ci.product.availableColors?.[0],
        selectedSize: ci.orderDetails?.selectedSize || ci.product.dimensions,
        customNote: buildCustomNoteSummary(ci.orderDetails, ci.customNote),
        orderDetails: ci.orderDetails,
      };
    });

    const financials = computeSubOrderFinancials(
      orderItems,
      group.shippingFeeKurus,
      group.platformCommissionRate
    );

    const history = [
      {
        status: 'Sipariş alındı' as OrderStatus,
        timestamp: nowLabel,
        note: `Ana sipariş (${orderNumber}) altında ${group.storeName} alt siparişi oluşturuldu.`,
        actorLabel: 'ARASTA Sistem',
      },
      {
        status: initialStatus,
        timestamp: nowLabel,
        note: hasMadeToOrderOrCustom
          ? `${group.artisanName} atölyesinde üretim sırasına alındı (${group.craftPrepLabel}).`
          : `Stoktaki hazır ürünler paketleme sırasına alındı (${group.shippingTimeLabel}).`,
        actorLabel: group.storeName,
      },
    ];

    return {
      id: `sub-${masterId}-${idx + 1}`,
      subOrderNumber: `${orderNumber}-0${idx + 1}`,
      masterOrderId: masterId,
      storeId: group.storeId,
      storeName: group.storeName,
      artisanName: group.artisanName,
      artisanCity: group.artisanCity,
      artisanPortrait: group.artisanPortrait,
      items: orderItems,
      subtotal: fromKurus(financials.adjustedSubtotalKurus),
      shippingFee: fromKurus(financials.adjustedShippingFeeKurus),
      discountShare: fromKurus(financials.adjustedDiscountShareKurus),
      total: fromKurus(financials.adjustedPayableTotalKurus),
      financials,
      status: initialStatus,
      productionStatus,
      shippingStatus: derived.shippingStatus,
      isConsolidatedShipment: group.isConsolidatedShipment,
      craftPrepLabel: group.craftPrepLabel,
      shippingTimeLabel: group.shippingTimeLabel,
      estimatedDeliveryDate: group.estimatedDeliveryRange,
      carrierName: group.carrierName,
      statusHistory: history,
      afterSalesRequests: [],
    };
  });

  const draftOrder: MasterOrder = {
    id: masterId,
    orderNumber,
    createdAt: nowLabel,
    isDemoSample: false,
    demoSourceLabel: 'Bu oturumda oluşturulan demo sipariş',
    shippingAddress,
    invoiceInfo,
    paymentMethod,
    paymentGateway,
    subtotal: pricing.subtotal,
    shippingTotal: pricing.shippingTotal,
    discountTotal: pricing.discountTotal,
    discountCode: pricing.discountCode || undefined,
    discountLabel: pricing.discountLabel || undefined,
    grandTotal: pricing.grandTotal,
    financials: {
      originalSubtotalKurus: pricing.subtotalKurus,
      originalShippingTotalKurus: pricing.shippingTotalKurus,
      originalDiscountTotalKurus: pricing.discountTotalKurus,
      originalGrandTotalKurus: pricing.grandTotalKurus,
      platformCommissionRate: pricing.platformCommissionRate,
      originalPlatformCommissionKurus: pricing.platformCommissionTotalKurus,
      originalVendorNetPayoutKurus: pricing.vendorNetPayoutTotalKurus,
      cancelledTotalKurus: 0,
      refundedTotalKurus: 0,
      adjustedSubtotalKurus: pricing.subtotalKurus,
      adjustedShippingTotalKurus: pricing.shippingTotalKurus,
      adjustedDiscountTotalKurus: pricing.discountTotalKurus,
      adjustedPlatformCommissionKurus: pricing.platformCommissionTotalKurus,
      adjustedVendorNetPayoutKurus: pricing.vendorNetPayoutTotalKurus,
      adjustedGrandTotalKurus: pricing.grandTotalKurus,
    },
    subOrders,
    orderNote: orderNote?.trim() || undefined,
  };

  return recalculateMasterOrderFinancials(draftOrder);
}

// ============================================================
// ROLE-GUARDED STATUS UPDATES & AFTER-SALES (CANCEL / RETURN)
// ============================================================

export function applyAuthorizedSubOrderStatusChange(
  order: MasterOrder,
  subOrderId: string,
  nextStatus: OrderStatus,
  actorRole: OrderActorRole,
  customNote?: string
): MasterOrder {
  if (actorRole === 'customer') {
    throw new Error(
      'Yetkisiz işlem: Sipariş durumunu yalnızca ilgili üretici veya ARASTA yöneticisi güncelleyebilir.'
    );
  }

  if (order.paymentGateway.status === 'demo_failed') {
    throw new Error(
      'Başarısız ödeme kaydına sahip siparişlerde kargo veya teslimat durumu ilerletilemez.'
    );
  }

  if (
    order.paymentGateway.status === 'demo_pending' &&
    (nextStatus === 'Kargoya verildi' ||
      nextStatus === 'Dağıtımda' ||
      nextStatus === 'Teslim edildi')
  ) {
    throw new Error(
      'Ödeme onayı tamamlanmadan sipariş kargoya verilemez veya teslim edildi işaretlenemez.'
    );
  }

  const targetSub = order.subOrders.find((s) => s.id === subOrderId);
  if (targetSub && !canTransitionSubOrderStatus(targetSub.status, nextStatus)) {
    throw new Error(
      `Geçersiz durum geçişi: “${targetSub.status}” durumundan doğrudan “${nextStatus}” durumuna geçilemez.`
    );
  }

  const derived = deriveProductionAndShippingStatus(nextStatus);
  const actorLabel = actorRole === 'admin' ? 'ARASTA Yönetici' : 'Yetkili Üretici';
  const nowLabel = formatTurkishDateTime(new Date());

  const updated: MasterOrder = {
    ...order,
    subOrders: order.subOrders.map((sub) => {
      if (sub.id !== subOrderId) return sub;

      return {
        ...sub,
        status: nextStatus,
        productionStatus: derived.productionStatus,
        shippingStatus: derived.shippingStatus,
        // Never invent synthetic tracking codes if none were supplied by carrier/vendor.
        trackingCode: sub.trackingCode,
        statusHistory: [
          ...sub.statusHistory,
          {
            status: nextStatus,
            timestamp: nowLabel,
            note:
              customNote ||
              `${sub.storeName} alt siparişi ${actorLabel} tarafından “${nextStatus}” durumuna güncellendi.`,
            actorLabel,
          },
        ],
      };
    }),
  };

  return recalculateMasterOrderFinancials(updated);
}

export function applyItemCancelRequest(
  order: MasterOrder,
  subOrderId: string,
  orderItemId: string,
  reason: string,
  explanation: string
): MasterOrder {
  const nowLabel = formatTurkishDateTime(new Date());
  const reqSeq = Math.floor(1000 + Math.random() * 8900);

  const updated: MasterOrder = {
    ...order,
    subOrders: order.subOrders.map((sub) => {
      if (sub.id !== subOrderId) return sub;
      const targetItem = sub.items.find((i) => i.id === orderItemId);
      if (!targetItem || targetItem.itemStatus !== 'Aktif') return sub;

      const remainingActiveCount = sub.items.filter(
        (i) => i.id !== orderItemId && i.itemStatus === 'Aktif'
      ).length;

      const request: AfterSalesRequest = {
        id: `asr-${Date.now()}-${reqSeq}`,
        requestNumber: `IPT-2026-${reqSeq}`,
        type: 'cancel',
        scope: 'item',
        reason,
        explanation: explanation.trim() || reason,
        status: 'Onaylandı',
        requestedAt: nowLabel,
        affectedAmountKurus:
          targetItem.netRevenueKurus +
          (remainingActiveCount === 0 ? sub.financials.shippingFeeKurus : 0),
        history: [
          {
            timestamp: nowLabel,
            status: 'Talep alındı',
            note: `“${targetItem.productTitle}” için ürün bazlı iptal talebi oluşturuldu: ${reason}.`,
          },
          {
            timestamp: nowLabel,
            status: 'Onaylandı',
            note:
              remainingActiveCount === 0
                ? 'Alt siparişteki son aktif ürün iptal edildiği için kargo bedeli de tutardan düşüldü.'
                : 'Ürün tutarı, indirim payı ve komisyon hesabı güncellendi; diğer ürünler etkilenmedi.',
          },
        ],
      };

      const nextItems = sub.items.map((item) =>
        item.id === orderItemId
          ? {
              ...item,
              itemStatus: 'İptal edildi' as const,
              afterSalesRequest: request,
            }
          : item
      );

      const allCancelled = nextItems.every((i) => i.itemStatus === 'İptal edildi');
      const derived = allCancelled
        ? deriveProductionAndShippingStatus('İptal edildi')
        : null;

      return {
        ...sub,
        items: nextItems,
        status: allCancelled ? 'İptal edildi' : sub.status,
        productionStatus: derived ? derived.productionStatus : sub.productionStatus,
        shippingStatus: derived ? derived.shippingStatus : sub.shippingStatus,
        cancelReason: allCancelled ? reason : sub.cancelReason,
        afterSalesRequests: [request, ...(sub.afterSalesRequests || [])],
        statusHistory: [
          ...sub.statusHistory,
          {
            status: allCancelled ? 'İptal edildi' : sub.status,
            timestamp: nowLabel,
            note: `Ürün bazlı iptal (${request.requestNumber}) · “${targetItem.productTitle}” iptal edildi (${reason}).`,
            actorLabel: 'Müşteri Talebi',
          },
        ],
      };
    }),
  };

  return recalculateMasterOrderFinancials(updated);
}

export function applySubOrderCancelRequest(
  order: MasterOrder,
  subOrderId: string,
  reason: string,
  explanation: string
): MasterOrder {
  const nowLabel = formatTurkishDateTime(new Date());
  const reqSeq = Math.floor(1000 + Math.random() * 8900);
  const derived = deriveProductionAndShippingStatus('İptal edildi');

  const updated: MasterOrder = {
    ...order,
    subOrders: order.subOrders.map((sub) => {
      if (sub.id !== subOrderId) return sub;
      const activeItems = sub.items.filter((i) => i.itemStatus === 'Aktif');
      if (activeItems.length === 0) return sub;

      const affectedAmountKurus =
        activeItems.reduce((s, i) => s + i.netRevenueKurus, 0) +
        sub.financials.shippingFeeKurus;

      const request: AfterSalesRequest = {
        id: `asr-${Date.now()}-${reqSeq}`,
        requestNumber: `IPT-2026-${reqSeq}`,
        type: 'cancel',
        scope: 'suborder',
        reason,
        explanation: explanation.trim() || reason,
        status: 'Onaylandı',
        requestedAt: nowLabel,
        affectedAmountKurus,
        history: [
          {
            timestamp: nowLabel,
            status: 'Talep alındı',
            note: `${sub.storeName} alt siparişi için iptal talebi oluşturuldu: ${reason}.`,
          },
          {
            timestamp: nowLabel,
            status: 'Onaylandı',
            note:
              'Alt siparişteki ürünler ve kargo tutarı iptal edildi; diğer üreticilerin alt siparişleri etkilenmedi.',
          },
        ],
      };

      const nextItems = sub.items.map((item) =>
        item.itemStatus === 'Aktif'
          ? {
              ...item,
              itemStatus: 'İptal edildi' as const,
              afterSalesRequest: request,
            }
          : item
      );

      return {
        ...sub,
        items: nextItems,
        status: 'İptal edildi',
        productionStatus: derived.productionStatus,
        shippingStatus: derived.shippingStatus,
        cancelReason: `${reason}${explanation.trim() ? ` — ${explanation.trim()}` : ''}`,
        afterSalesRequests: [request, ...(sub.afterSalesRequests || [])],
        statusHistory: [
          ...sub.statusHistory,
          {
            status: 'İptal edildi',
            timestamp: nowLabel,
            note: `Alt sipariş iptali (${request.requestNumber}): ${reason}. Diğer üretici siparişleri etkilenmedi.`,
            actorLabel: 'Müşteri Talebi',
          },
        ],
      };
    }),
  };

  return recalculateMasterOrderFinancials(updated);
}

export function applyItemReturnRequest(
  order: MasterOrder,
  subOrderId: string,
  orderItemId: string,
  reason: string,
  explanation: string
): MasterOrder {
  const now = new Date();
  const nowLabel = formatTurkishDateTime(now);
  const shortDate = formatTurkishDate(now);
  const reqSeq = Math.floor(1000 + Math.random() * 8900);

  const updated: MasterOrder = {
    ...order,
    subOrders: order.subOrders.map((sub) => {
      if (sub.id !== subOrderId) return sub;
      const targetItem = sub.items.find((i) => i.id === orderItemId);
      if (!targetItem || targetItem.itemStatus !== 'Aktif') return sub;

      const remainingActiveCount = sub.items.filter(
        (i) => i.id !== orderItemId && i.itemStatus === 'Aktif'
      ).length;

      const request: AfterSalesRequest = {
        id: `asr-${Date.now()}-${reqSeq}`,
        requestNumber: `IAD-2026-${reqSeq}`,
        type: 'return',
        scope: 'item',
        reason,
        explanation: explanation.trim() || reason,
        status: 'Üretici inceliyor',
        requestedAt: nowLabel,
        affectedAmountKurus:
          targetItem.netRevenueKurus +
          (remainingActiveCount === 0 ? sub.financials.shippingFeeKurus : 0),
        history: [
          {
            timestamp: nowLabel,
            status: 'Talep alındı',
            note: `“${targetItem.productTitle}” için ürün bazlı iade talebi açıldı (${reason}).`,
          },
          {
            timestamp: nowLabel,
            status: 'Üretici inceliyor',
            note: `${sub.storeName} atölyesine iletildi. İade tutarı yalnızca bu alt siparişte düzeltildi.`,
          },
        ],
      };

      const nextItems = sub.items.map((item) =>
        item.id === orderItemId
          ? {
              ...item,
              itemStatus: 'İade talebi oluşturuldu' as const,
              afterSalesRequest: request,
            }
          : item
      );

      const derived = deriveProductionAndShippingStatus('İade talebi oluşturuldu');

      return {
        ...sub,
        items: nextItems,
        status: 'İade talebi oluşturuldu',
        productionStatus: derived.productionStatus,
        shippingStatus: derived.shippingStatus,
        returnReason: `${reason}${explanation.trim() ? ` — ${explanation.trim()}` : ''}`,
        returnRequestedAt: shortDate,
        afterSalesRequests: [request, ...(sub.afterSalesRequests || [])],
        statusHistory: [
          ...sub.statusHistory,
          {
            status: 'İade talebi oluşturuldu',
            timestamp: nowLabel,
            note: `Ürün bazlı iade talebi (${request.requestNumber}) · “${targetItem.productTitle}” (${reason}).`,
            actorLabel: 'Müşteri Talebi',
          },
        ],
      };
    }),
  };

  return recalculateMasterOrderFinancials(updated);
}

export function applySubOrderReturnRequest(
  order: MasterOrder,
  subOrderId: string,
  reason: string,
  explanation: string
): MasterOrder {
  const now = new Date();
  const nowLabel = formatTurkishDateTime(now);
  const shortDate = formatTurkishDate(now);
  const reqSeq = Math.floor(1000 + Math.random() * 8900);
  const derived = deriveProductionAndShippingStatus('İade talebi oluşturuldu');

  const updated: MasterOrder = {
    ...order,
    subOrders: order.subOrders.map((sub) => {
      if (sub.id !== subOrderId) return sub;
      const activeItems = sub.items.filter((i) => i.itemStatus === 'Aktif');
      if (activeItems.length === 0) return sub;

      const affectedAmountKurus =
        activeItems.reduce((s, i) => s + i.netRevenueKurus, 0) +
        sub.financials.shippingFeeKurus;

      const request: AfterSalesRequest = {
        id: `asr-${Date.now()}-${reqSeq}`,
        requestNumber: `IAD-2026-${reqSeq}`,
        type: 'return',
        scope: 'suborder',
        reason,
        explanation: explanation.trim() || reason,
        status: 'Üretici inceliyor',
        requestedAt: nowLabel,
        affectedAmountKurus,
        history: [
          {
            timestamp: nowLabel,
            status: 'Talep alındı',
            note: `${sub.storeName} alt siparişi için iade talebi oluşturuldu (${reason}).`,
          },
          {
            timestamp: nowLabel,
            status: 'Üretici inceliyor',
            note:
              'Talep yalnızca ilgili atölyeye iletildi; ana siparişteki diğer üreticiler etkilenmedi.',
          },
        ],
      };

      const nextItems = sub.items.map((item) =>
        item.itemStatus === 'Aktif'
          ? {
              ...item,
              itemStatus: 'İade talebi oluşturuldu' as const,
              afterSalesRequest: request,
            }
          : item
      );

      return {
        ...sub,
        items: nextItems,
        status: 'İade talebi oluşturuldu',
        productionStatus: derived.productionStatus,
        shippingStatus: derived.shippingStatus,
        returnReason: `${reason}${explanation.trim() ? ` — ${explanation.trim()}` : ''}`,
        returnRequestedAt: shortDate,
        afterSalesRequests: [request, ...(sub.afterSalesRequests || [])],
        statusHistory: [
          ...sub.statusHistory,
          {
            status: 'İade talebi oluşturuldu',
            timestamp: nowLabel,
            note: `Alt sipariş iade talebi (${request.requestNumber}): ${reason}.`,
            actorLabel: 'Müşteri Talebi',
          },
        ],
      };
    }),
  };

  return recalculateMasterOrderFinancials(updated);
}

export function createBulkQuoteFromProduct(params: {
  product: Product;
  packQty: number;
  selectedColor?: string;
  selectedSize?: string;
  customName?: string;
  eventDate?: string;
  requestedDeliveryDate?: string;
  specialNote?: string;
  customerName: string;
  customerContact: string;
}): BulkQuoteRequest {
  const multiplier = Math.max(1, params.packQty / 25);
  const estimatedTotal = Math.round(params.product.price * multiplier);
  const estimatedUnitPrice = Math.round(estimatedTotal / Math.max(1, params.packQty));
  const seq = Math.floor(200 + Math.random() * 780);

  return {
    id: `bq-${Date.now()}-${seq}`,
    requestNumber: `TKL-2026-${seq}`,
    createdAt: formatTurkishDateTime(new Date()),
    isDemoSample: false,
    productId: params.product.id,
    productTitle: params.product.title,
    productImage: params.product.image,
    storeId: params.product.storeId,
    storeName: params.product.storeName,
    artisanName: params.product.artisanName,
    artisanCity: params.product.artisanCity,
    packQty: params.packQty,
    estimatedUnitPrice,
    estimatedTotal,
    selectedColor: params.selectedColor || params.product.availableColors?.[0],
    selectedSize: params.selectedSize || params.product.dimensions,
    customName: params.customName?.trim() || undefined,
    eventDate: params.eventDate?.trim() || undefined,
    requestedDeliveryDate: params.requestedDeliveryDate || undefined,
    specialNote: params.specialNote?.trim() || undefined,
    customerName: params.customerName.trim(),
    customerContact: params.customerContact.trim(),
    status: 'Teklif talebi alındı',
  };
}

export function updateSubOrderShippingInfo(
  order: MasterOrder,
  subOrderId: string,
  carrierName: string,
  trackingCode: string,
  markAsShipped = false
): MasterOrder {
  const nowLabel = formatTurkishDateTime(new Date());
  const trimmedCode = trackingCode.trim();
  const nextStatus: OrderStatus | null = markAsShipped ? 'Kargoya verildi' : null;
  const derived = nextStatus ? deriveProductionAndShippingStatus(nextStatus) : null;

  const updated: MasterOrder = {
    ...order,
    subOrders: order.subOrders.map((sub) => {
      if (sub.id !== subOrderId) return sub;
      return {
        ...sub,
        carrierName: carrierName.trim() || sub.carrierName,
        trackingCode: trimmedCode || sub.trackingCode,
        status: nextStatus || sub.status,
        productionStatus: derived ? derived.productionStatus : sub.productionStatus,
        shippingStatus: derived ? derived.shippingStatus : sub.shippingStatus,
        statusHistory: [
          ...sub.statusHistory,
          {
            status: nextStatus || sub.status,
            timestamp: nowLabel,
            note: markAsShipped
              ? `${carrierName} ile kargoya teslim edildi. Takip kodu: ${trimmedCode || 'Oluşturuldu'}.`
              : `Kargo bilgileri güncellendi: ${carrierName}${trimmedCode ? ` · Takip: ${trimmedCode}` : ''}.`,
            actorLabel: 'Yetkili Üretici',
          },
        ],
      };
    }),
  };

  return recalculateMasterOrderFinancials(updated);
}

export function createMasterOrderFromAcceptedQuote(params: {
  quote: BulkQuoteRequest;
  artisanPortrait: string;
  categoryLabel: string;
  subCraft: string;
}): MasterOrder {
  const { quote, artisanPortrait, categoryLabel, subCraft } = params;
  const seq = Math.floor(6100 + Math.random() * 3500);
  const masterId = `ord-q-${Date.now()}`;
  const orderNumber = `ARS-2026-${seq}`;
  const nowLabel = formatTurkishDateTime(new Date());
  const activeCommissionRate = getRuntimeCommissionRate();

  const finalTotalTL = quote.quotedTotal ?? quote.estimatedTotal;
  const lineTotalKurus = toKurus(finalTotalTL);
  const unitPriceKurus = Math.round(lineTotalKurus / Math.max(1, quote.packQty));
  const platformCommissionKurus = Math.round(
    lineTotalKurus * activeCommissionRate
  );
  const vendorNetPayoutKurus = Math.max(0, lineTotalKurus - platformCommissionKurus);
  const shippingFeeKurus = lineTotalKurus >= toKurus(FREE_SHIPPING_THRESHOLD) ? 0 : toKurus(STANDARD_VENDOR_SHIPPING);

  const item: OrderItem = {
    id: `oi-quote-${Date.now()}`,
    productId: quote.productId,
    productTitle: `${quote.productTitle} (${quote.packQty} Adet Özel / Toplu Sipariş)`,
    productImage: quote.productImage,
    categoryLabel,
    subCraft,
    unitPrice: fromKurus(unitPriceKurus),
    unitPriceKurus,
    quantity: quote.packQty,
    lineTotal: fromKurus(lineTotalKurus),
    lineTotalKurus,
    discountShareKurus: 0,
    netRevenueKurus: lineTotalKurus,
    platformCommissionKurus,
    vendorNetPayoutKurus,
    itemStatus: 'Aktif',
    productionType: 'Toplu sipariş',
    craftPrepTime: `${quote.quotedPrepDays || 10} iş günü`,
    shippingTime: '1–3 iş günü özel kargo',
    deliveryDays: (quote.quotedPrepDays || 10) + 2,
    selectedColor: quote.selectedColor,
    selectedSize: quote.selectedSize,
    customNote: [
      quote.customName ? `İsim: ${quote.customName}` : '',
      quote.eventDate ? `Etkinlik: ${quote.eventDate}` : '',
      quote.specialNote || '',
    ]
      .filter(Boolean)
      .join(' · '),
  };

  const subFin = computeSubOrderFinancials([item], shippingFeeKurus, activeCommissionRate);

  const subOrder: SubOrder = {
    id: `sub-${masterId}-1`,
    subOrderNumber: `${orderNumber}-01`,
    masterOrderId: masterId,
    storeId: quote.storeId,
    storeName: quote.storeName,
    artisanName: quote.artisanName,
    artisanCity: quote.artisanCity,
    artisanPortrait,
    items: [item],
    subtotal: fromKurus(subFin.subtotalKurus),
    shippingFee: fromKurus(subFin.shippingFeeKurus),
    discountShare: 0,
    total: fromKurus(subFin.payableTotalKurus),
    financials: subFin,
    status: 'Üretim bekliyor',
    productionStatus: 'Üretim bekliyor',
    shippingStatus: 'Kargo planlanıyor',
    isConsolidatedShipment: true,
    craftPrepLabel: `${quote.quotedPrepDays || 10} iş günü`,
    shippingTimeLabel: '1–3 iş günü özel kargo',
    estimatedDeliveryDate: quote.requestedDeliveryDate || formatDeliveryRangeFromBase(10, 14),
    carrierName: VENDOR_CARRIERS[quote.storeId] || 'Yurtiçi Sigortalı Atölye Kargo',
    afterSalesRequests: [],
    statusHistory: [
      {
        status: 'Sipariş alındı',
        timestamp: nowLabel,
        note: `Özel teklif (${quote.requestNumber}) müşteri onayı ile siparişe dönüştürüldü.`,
        actorLabel: 'Yetkili Üretici',
      },
      {
        status: 'Üretim bekliyor',
        timestamp: nowLabel,
        note: `${quote.packQty} adetlik özel üretim takvime eklendi.`,
        actorLabel: quote.storeName,
      },
    ],
  };

  const draft: MasterOrder = {
    id: masterId,
    orderNumber,
    createdAt: nowLabel,
    isDemoSample: false,
    demoSourceLabel: `Özel Tekliften (${quote.requestNumber}) Oluşturulan Sipariş`,
    shippingAddress: {
      id: `addr-q-${Date.now()}`,
      title: 'Özel Sipariş Teslimat Adresi',
      fullName: quote.customerName,
      phone: quote.customerContact,
      city: 'İstanbul',
      district: 'Beşiktaş',
      addressLine: 'Özel etkinlik teslimat adresi (Teklif kaydından aktarıldı)',
      postalCode: '34353',
    },
    invoiceInfo: {
      sameAsShipping: true,
      invoiceType: 'individual',
      fullNameOrTitle: quote.customerName,
      taxOrIdNumber: '11111111110',
      city: 'İstanbul',
      district: 'Beşiktaş',
      addressLine: 'Özel etkinlik teslimat adresi',
    },
    paymentMethod: 'bank-transfer',
    paymentGateway: {
      adapterId: 'demo-adapter',
      provider: 'demo-placeholder',
      status: 'demo_simulated',
      scenario: 'success',
      methodLabel: 'Özel Teklif Onayı (Demo)',
      transactionRef: `DEMO-Q-${seq}`,
      currency: 'TRY',
      authorizedAmountKurus: subFin.payableTotalKurus,
      integrationNote: 'Özel teklif onayından oluşturulan demo sipariş kaydıdır.',
    },
    subtotal: fromKurus(subFin.subtotalKurus),
    shippingTotal: fromKurus(subFin.shippingFeeKurus),
    discountTotal: 0,
    grandTotal: fromKurus(subFin.payableTotalKurus),
    financials: {
      originalSubtotalKurus: 0,
      originalShippingTotalKurus: 0,
      originalDiscountTotalKurus: 0,
      originalGrandTotalKurus: 0,
      platformCommissionRate: activeCommissionRate,
      originalPlatformCommissionKurus: 0,
      originalVendorNetPayoutKurus: 0,
      cancelledTotalKurus: 0,
      refundedTotalKurus: 0,
      adjustedSubtotalKurus: 0,
      adjustedShippingTotalKurus: 0,
      adjustedDiscountTotalKurus: 0,
      adjustedPlatformCommissionKurus: 0,
      adjustedVendorNetPayoutKurus: 0,
      adjustedGrandTotalKurus: 0,
    },
    subOrders: [subOrder],
    orderNote: quote.vendorQuoteNote || quote.specialNote,
  };

  return recalculateMasterOrderFinancials(draft);
}

// ============================================================
// PHASE 07.11: DERIVED ORDER STATUS, TIMELINE, CANCELLATION,
// PARTIAL RETURNS & REAL EVENT-BASED NOTIFICATIONS
// ============================================================

export function getOrderPaymentStatusInfo(order: MasterOrder): {
  code: 'pending' | 'failed' | 'verified';
  label: string;
  shortLabel: string;
  description: string;
} {
  if (order.paymentGateway.status === 'demo_failed') {
    return {
      code: 'failed',
      label: 'Ödeme Başarısız (Test/Demo)',
      shortLabel: 'Ödeme Başarısız',
      description:
        'Ödeme sağlayıcısından onay alınamadı. Kart çekimi yapılmadı; üretici sevkiyatı başlatılmaz.',
    };
  }
  if (order.paymentGateway.status === 'demo_pending') {
    return {
      code: 'pending',
      label: 'Ödeme Bekleniyor (Test/Demo)',
      shortLabel: 'Ödeme Bekleniyor',
      description:
        'Havale/EFT veya 3D Secure doğrulaması bekleniyor. Ödeme doğrulanana kadar kargo çıkışı yapılmaz.',
    };
  }
  return {
    code: 'verified',
    label: 'Ödeme Doğrulandı (Test/Demo)',
    shortLabel: 'Ödeme Doğrulandı',
    description:
      'Test/Sandbox adaptörü üzerinden doğrulandı. Gerçek kart çekimi yapılmamıştır.',
  };
}

export function deriveMasterOrderStatus(
  order: MasterOrder
): MasterOrderStatusLabel {
  if (order.paymentGateway.status === 'demo_failed') {
    return 'Ödeme Başarısız';
  }
  if (order.paymentGateway.status === 'demo_pending') {
    return 'Ödeme Bekleniyor';
  }
  const subs = order.subOrders;
  if (subs.length === 0) return 'Hazırlanıyor';

  const hasReturnActive = subs.some(
    (s) =>
      s.status === 'İade talebi oluşturuldu' ||
      s.status === 'İade sürecinde' ||
      s.items.some((i) => (i.returnedQuantity ?? 0) > 0)
  );
  const allReturnedCompleted = subs.every(
    (s) => s.status === 'İade tamamlandı'
  );
  if (allReturnedCompleted) return 'İade Tamamlandı';
  if (hasReturnActive || subs.some((s) => s.status === 'İade tamamlandı')) {
    return 'İade İşlemleri';
  }

  const allCancelled = subs.every((s) => s.status === 'İptal edildi');
  if (allCancelled) return 'İptal Edildi';

  const hasCancelRequest = subs.some(
    (s) => s.status === 'İptal talebi oluşturuldu'
  );
  if (hasCancelRequest) return 'İptal Talebi';

  const nonCancelled = subs.filter((s) => s.status !== 'İptal edildi');
  if (nonCancelled.length === 0) return 'İptal Edildi';

  const deliveredCount = nonCancelled.filter(
    (s) => s.status === 'Teslim edildi'
  ).length;
  const shippedCount = nonCancelled.filter(
    (s) => s.status === 'Kargoya verildi' || s.status === 'Dağıtımda'
  ).length;

  if (deliveredCount === nonCancelled.length) return 'Teslim Edildi';
  if (deliveredCount > 0) return 'Kısmen Teslim Edildi';
  if (shippedCount === nonCancelled.length) return 'Kargoya Verildi';
  if (shippedCount > 0) return 'Kısmen Kargoya Verildi';

  return 'Hazırlanıyor';
}

export function matchesOrderFilterTab(
  order: MasterOrder,
  tab: OrderFilterTab
): boolean {
  if (tab === 'all') return true;
  const subs = order.subOrders;
  switch (tab) {
    case 'preparing':
      return (
        order.paymentGateway.status === 'demo_pending' ||
        subs.some((s) =>
          [
            'Ödeme bekleniyor',
            'Ödeme doğrulandı',
            'Sipariş alındı',
            'Üretici onayı bekleniyor',
            'Sipariş onaylandı',
            'Üretim bekliyor',
            'Üretimde',
            'Hazırlandı',
          ].includes(s.status)
        )
      );
    case 'shipped':
      return subs.some(
        (s) => s.status === 'Kargoya verildi' || s.status === 'Dağıtımda'
      );
    case 'delivered':
      return subs.some((s) => s.status === 'Teslim edildi');
    case 'cancelled':
      return subs.some(
        (s) =>
          s.status === 'İptal edildi' ||
          s.status === 'İptal talebi oluşturuldu' ||
          s.items.some(
            (i) =>
              i.itemStatus === 'İptal edildi' || (i.cancelledQuantity ?? 0) > 0
          )
      );
    case 'returns':
      return subs.some(
        (s) =>
          s.status === 'İade talebi oluşturuldu' ||
          s.status === 'İade sürecinde' ||
          s.status === 'İade tamamlandı' ||
          s.items.some(
            (i) =>
              i.itemStatus === 'İade talebi oluşturuldu' ||
              i.itemStatus === 'İade tamamlandı' ||
              (i.returnedQuantity ?? 0) > 0
          ) ||
          s.afterSalesRequests.some((r) => r.type === 'return')
      );
  }
}

export function countOrdersByFilterTab(
  orders: MasterOrder[]
): Record<OrderFilterTab, number> {
  return {
    all: orders.length,
    preparing: orders.filter((o) => matchesOrderFilterTab(o, 'preparing')).length,
    shipped: orders.filter((o) => matchesOrderFilterTab(o, 'shipped')).length,
    delivered: orders.filter((o) => matchesOrderFilterTab(o, 'delivered')).length,
    cancelled: orders.filter((o) => matchesOrderFilterTab(o, 'cancelled')).length,
    returns: orders.filter((o) => matchesOrderFilterTab(o, 'returns')).length,
  };
}

export interface TimelineStageItem {
  key:
    | 'received'
    | 'approved'
    | 'preparing'
    | 'shipped'
    | 'out_for_delivery'
    | 'delivered';
  label: string;
  state: 'completed' | 'current' | 'pending' | 'halted';
  timestamp?: string;
  detail?: string;
}

export function buildSubOrderTimeline(
  order: MasterOrder,
  sub: SubOrder
): TimelineStageItem[] {
  const findEventTime = (statuses: OrderStatus[]) => {
    const match = sub.statusHistory.find((ev) => statuses.includes(ev.status));
    return match?.timestamp;
  };

  const baseStages: Array<{
    key: TimelineStageItem['key'];
    label: string;
    statuses: OrderStatus[];
  }> = [
    {
      key: 'received',
      label: 'Sipariş alındı',
      statuses: ['Ödeme bekleniyor', 'Ödeme doğrulandı', 'Sipariş alındı'],
    },
    {
      key: 'approved',
      label: 'Üretici siparişi onayladı',
      statuses: ['Üretici onayı bekleniyor', 'Sipariş onaylandı'],
    },
    {
      key: 'preparing',
      label: 'Ürün hazırlanıyor',
      statuses: ['Üretim bekliyor', 'Üretimde', 'Hazırlandı'],
    },
    {
      key: 'shipped',
      label: 'Kargoya verildi',
      statuses: ['Kargoya verildi'],
    },
    {
      key: 'out_for_delivery',
      label: 'Dağıtımda',
      statuses: ['Dağıtımda'],
    },
    {
      key: 'delivered',
      label: 'Teslim edildi',
      statuses: ['Teslim edildi'],
    },
  ];

  if (order.paymentGateway.status === 'demo_failed') {
    return baseStages.map((st, idx) => ({
      key: st.key,
      label: st.label,
      state: idx === 0 ? 'halted' : 'pending',
      detail: idx === 0 ? 'Ödeme doğrulanamadığı için durduruldu.' : undefined,
    }));
  }

  if (
    order.paymentGateway.status === 'demo_pending' ||
    sub.status === 'Ödeme bekleniyor'
  ) {
    return baseStages.map((st, idx) => ({
      key: st.key,
      label: st.label,
      state: idx === 0 ? 'current' : 'pending',
      timestamp: idx === 0 ? order.createdAt : undefined,
      detail: idx === 0 ? 'Ödeme onayı bekleniyor.' : undefined,
    }));
  }

  const isCancelled =
    sub.status === 'İptal edildi' || sub.status === 'İptal talebi oluşturuldu';
  const isReturnState =
    sub.status === 'İade talebi oluşturuldu' ||
    sub.status === 'İade sürecinde' ||
    sub.status === 'İade tamamlandı';

  if (isCancelled) {
    // Only mark steps that genuinely happened in statusHistory as completed.
    const happenedStatuses = new Set(sub.statusHistory.map((e) => e.status));
    return baseStages.map((st, idx) => {
      const occurred = st.statuses.some((s) => happenedStatuses.has(s));
      const ts = findEventTime(st.statuses);
      if (occurred && idx <= 2) {
        return {
          key: st.key,
          label: st.label,
          state: 'completed',
          timestamp: ts,
        };
      }
      if (idx === 0 && !occurred) {
        return {
          key: st.key,
          label: st.label,
          state: 'completed',
          timestamp: order.createdAt,
        };
      }
      return {
        key: st.key,
        label: st.label,
        state: 'pending',
      };
    });
  }

  let currentStepIdx = 0;
  if (isReturnState || sub.status === 'Teslim edildi') {
    currentStepIdx = 5;
  } else if (sub.status === 'Dağıtımda' || sub.shippingStatus === 'Dağıtımda') {
    currentStepIdx = 4;
  } else if (
    sub.status === 'Kargoya verildi' ||
    sub.shippingStatus === 'Kargoya verildi'
  ) {
    currentStepIdx = 3;
  } else if (
    sub.status === 'Üretim bekliyor' ||
    sub.status === 'Üretimde' ||
    sub.status === 'Hazırlandı'
  ) {
    currentStepIdx = 2;
  } else if (
    sub.status === 'Sipariş onaylandı' ||
    sub.status === 'Üretici onayı bekleniyor'
  ) {
    currentStepIdx = 1;
  } else {
    currentStepIdx = 0;
  }

  return baseStages.map((st, idx) => {
    const ts =
      findEventTime(st.statuses) ||
      (idx === 0 ? order.createdAt : undefined);

    if (currentStepIdx === 5) {
      return {
        key: st.key,
        label: st.label,
        state: 'completed',
        timestamp: ts,
      };
    }

    if (idx < currentStepIdx) {
      return {
        key: st.key,
        label: st.label,
        state: 'completed',
        timestamp: ts,
      };
    }
    if (idx === currentStepIdx) {
      return {
        key: st.key,
        label: st.label,
        state: 'current',
        timestamp: ts,
      };
    }
    return {
      key: st.key,
      label: st.label,
      state: 'pending',
    };
  });
}

export function canCustomerCancelSubOrder(
  order: MasterOrder,
  sub: SubOrder
): {
  allowed: boolean;
  mode: 'immediate' | 'request';
  reasonIfBlocked?: string;
} {
  if (order.paymentGateway.status === 'demo_failed') {
    return {
      allowed: false,
      mode: 'request',
      reasonIfBlocked: 'Ödeme başarısız olduğu için işlem başlatılmadı.',
    };
  }
  const activeUnits = sub.items.reduce(
    (s, i) => s + getOrderItemQuantityBreakdown(i).activeQty,
    0
  );
  if (activeUnits === 0) {
    return {
      allowed: false,
      mode: 'request',
      reasonIfBlocked: 'Bu alt siparişte aktif ürün kalmadı.',
    };
  }
  if (
    sub.status === 'Kargoya verildi' ||
    sub.status === 'Dağıtımda' ||
    sub.shippingStatus === 'Kargoya verildi' ||
    sub.shippingStatus === 'Dağıtımda'
  ) {
    return {
      allowed: false,
      mode: 'request',
      reasonIfBlocked:
        'Ürün kargoya verildiği için doğrudan iptal edilemez; teslimat sonrası iade talebi açabilirsiniz.',
    };
  }
  if (
    sub.status === 'Teslim edildi' ||
    sub.status === 'İade talebi oluşturuldu' ||
    sub.status === 'İade sürecinde' ||
    sub.status === 'İade tamamlandı'
  ) {
    return {
      allowed: false,
      mode: 'request',
      reasonIfBlocked:
        'Teslim edilmiş ürünlerde iptal yerine İade Talebi akışı kullanılır.',
    };
  }
  if (sub.status === 'İptal edildi') {
    return {
      allowed: false,
      mode: 'request',
      reasonIfBlocked: 'Bu alt sipariş daha önce iptal edildi.',
    };
  }
  if (sub.status === 'İptal talebi oluşturuldu') {
    return {
      allowed: false,
      mode: 'request',
      reasonIfBlocked: 'Bu alt sipariş için açık bir iptal talebi bulunuyor.',
    };
  }

  const immediateStatuses: OrderStatus[] = [
    'Ödeme bekleniyor',
    'Ödeme doğrulandı',
    'Sipariş alındı',
    'Üretici onayı bekleniyor',
    'Sipariş onaylandı',
    'Üretim bekliyor',
  ];
  return {
    allowed: true,
    mode: immediateStatuses.includes(sub.status) ? 'immediate' : 'request',
  };
}

export function canCustomerReturnSubOrder(
  order: MasterOrder,
  sub: SubOrder
): {
  allowed: boolean;
  reasonIfBlocked?: string;
} {
  if (order.paymentGateway.status !== 'demo_simulated') {
    return {
      allowed: false,
      reasonIfBlocked:
        'Ödeme doğrulanmamış siparişlerde iade talebi oluşturulamaz.',
    };
  }
  const activeUnits = sub.items.reduce(
    (s, i) => s + getOrderItemQuantityBreakdown(i).activeQty,
    0
  );
  if (activeUnits === 0) {
    return {
      allowed: false,
      reasonIfBlocked: 'İade edilebilir aktif ürün adedi kalmadı.',
    };
  }
  if (
    sub.status === 'Teslim edildi' ||
    sub.status === 'İade talebi oluşturuldu' ||
    sub.status === 'İade sürecinde'
  ) {
    return { allowed: true };
  }
  return {
    allowed: false,
    reasonIfBlocked:
      'İade talebi yalnızca teslim edilen alt siparişler için başlatılabilir.',
  };
}

export function estimateCancellationImpact(
  order: MasterOrder,
  targetSubOrderIds: string[]
): {
  selectedSubOrders: SubOrder[];
  estimatedRefundKurus: number;
  shippingIncludedKurus: number;
  hasVendorReviewRequired: boolean;
  untouchedStoreCount: number;
} {
  const idSet = new Set(targetSubOrderIds);
  const selectedSubOrders = order.subOrders.filter((s) => {
    if (!idSet.has(s.id)) return false;
    return canCustomerCancelSubOrder(order, s).allowed;
  });

  let estimatedRefundKurus = 0;
  let shippingIncludedKurus = 0;
  let hasVendorReviewRequired = false;

  for (const sub of selectedSubOrders) {
    const check = canCustomerCancelSubOrder(order, sub);
    if (check.mode === 'request') {
      hasVendorReviewRequired = true;
    }
    estimatedRefundKurus += sub.financials.adjustedPayableTotalKurus;
    shippingIncludedKurus += sub.financials.adjustedShippingFeeKurus;
  }

  return {
    selectedSubOrders,
    estimatedRefundKurus,
    shippingIncludedKurus,
    hasVendorReviewRequired,
    untouchedStoreCount: Math.max(
      0,
      order.subOrders.length - selectedSubOrders.length
    ),
  };
}

export function applyMasterOrMultiSubOrderCancel(
  order: MasterOrder,
  targetSubOrderIds: string[],
  reason: string,
  explanation: string
): MasterOrder {
  const idSet = new Set(targetSubOrderIds);
  const nowLabel = formatTurkishDateTime(new Date());
  const baseSeq = Math.floor(1000 + Math.random() * 8900);

  const updated: MasterOrder = {
    ...order,
    subOrders: order.subOrders.map((sub, idx) => {
      if (!idSet.has(sub.id)) return sub;
      const check = canCustomerCancelSubOrder(order, sub);
      if (!check.allowed) return sub;

      const isImmediate = check.mode === 'immediate';
      const nextSubStatus: OrderStatus = isImmediate
        ? 'İptal edildi'
        : 'İptal talebi oluşturuldu';
      const derived = deriveProductionAndShippingStatus(nextSubStatus);

      const activeItems = sub.items.filter(
        (i) => getOrderItemQuantityBreakdown(i).activeQty > 0
      );
      if (activeItems.length === 0) return sub;

      const reqNumber = `IPT-2026-${baseSeq + idx}`;
      const affectedAmountKurus = sub.financials.adjustedPayableTotalKurus;
      const cleanExplanation = explanation.trim() || reason;

      const request: AfterSalesRequest = {
        id: `asr-${Date.now()}-${idx}-${baseSeq}`,
        requestNumber: reqNumber,
        type: 'cancel',
        scope: 'suborder',
        reason,
        explanation: cleanExplanation,
        status: isImmediate ? 'Onaylandı' : 'Üretici inceliyor',
        requestedAt: nowLabel,
        affectedAmountKurus,
        isEstimatedAmount: !isImmediate,
        history: isImmediate
          ? [
              {
                timestamp: nowLabel,
                status: 'Talep alındı',
                note: `${sub.storeName} alt siparişi için kargo öncesi iptal talebi oluşturuldu: ${reason}.`,
              },
              {
                timestamp: nowLabel,
                status: 'Onaylandı',
                note: 'Üretim/paketleme henüz başlamadığı için alt sipariş iptal edildi; diğer üreticilerin alt siparişleri etkilenmedi.',
              },
            ]
          : [
              {
                timestamp: nowLabel,
                status: 'Talep alındı',
                note: `${sub.storeName} alt siparişi (${sub.status}) için iptal talebi oluşturuldu: ${reason}.`,
              },
              {
                timestamp: nowLabel,
                status: 'Üretici inceliyor',
                note: 'Üretim/paketleme başladığı için üretici onayı bekleniyor; onaylanana kadar tutar tahmini olarak gösterilir.',
              },
            ],
      };

      const nextItems: OrderItem[] = sub.items.map((item) => {
        const qtyInfo = getOrderItemQuantityBreakdown(item);
        if (qtyInfo.activeQty === 0) return item;
        if (isImmediate) {
          return {
            ...item,
            itemStatus: 'İptal edildi',
            cancelledQuantity: item.quantity - qtyInfo.returnedQty,
            afterSalesRequest: request,
            afterSalesRequests: [request, ...(item.afterSalesRequests || [])],
          };
        }
        return {
          ...item,
          afterSalesRequest: request,
          afterSalesRequests: [request, ...(item.afterSalesRequests || [])],
        };
      });

      return {
        ...sub,
        items: nextItems,
        status: nextSubStatus,
        productionStatus: derived.productionStatus,
        shippingStatus: derived.shippingStatus,
        cancelReason: `${reason}${explanation.trim() ? ` — ${explanation.trim()}` : ''}`,
        afterSalesRequests: [request, ...(sub.afterSalesRequests || [])],
        statusHistory: [
          ...sub.statusHistory,
          {
            status: nextSubStatus,
            timestamp: nowLabel,
            note: isImmediate
              ? `Alt sipariş iptali (${reqNumber}): ${reason}. Diğer üreticiler etkilenmedi.`
              : `İptal talebi oluşturuldu (${reqNumber}): ${reason}. Üretici incelemesi bekleniyor.`,
            actorLabel: 'Müşteri Talebi',
          },
        ],
      };
    }),
  };

  return recalculateMasterOrderFinancials(updated);
}

export function estimatePartialReturnImpact(
  order: MasterOrder,
  subOrderId: string,
  selections: Array<{ orderItemId: string; quantity: number }>
): {
  subOrder: SubOrder | null;
  itemEstimates: AfterSalesItemSelection[];
  estimatedProductRefundKurus: number;
  shippingAdjustmentKurus: number;
  totalEstimatedRefundKurus: number;
  willCloseSubOrder: boolean;
  isEstimatedAmount: boolean;
} {
  const sub = order.subOrders.find((s) => s.id === subOrderId) ?? null;
  if (!sub) {
    return {
      subOrder: null,
      itemEstimates: [],
      estimatedProductRefundKurus: 0,
      shippingAdjustmentKurus: 0,
      totalEstimatedRefundKurus: 0,
      willCloseSubOrder: false,
      isEstimatedAmount: true,
    };
  }

  const selectionMap = new Map(
    selections
      .filter((s) => s.quantity > 0)
      .map((s) => [s.orderItemId, Math.floor(s.quantity)])
  );

  const itemEstimates: AfterSalesItemSelection[] = [];
  let estimatedProductRefundKurus = 0;
  let remainingUnitsAfterReturn = 0;

  for (const item of sub.items) {
    const qtyInfo = getOrderItemQuantityBreakdown(item);
    const reqQty = Math.min(
      qtyInfo.activeQty,
      Math.max(0, selectionMap.get(item.id) ?? 0)
    );
    remainingUnitsAfterReturn += Math.max(0, qtyInfo.activeQty - reqQty);

    if (reqQty > 0) {
      const weights = [
        reqQty,
        Math.max(0, qtyInfo.totalQty - reqQty),
      ];
      const [retLineKurus] = allocateProportionalKurus(item.lineTotalKurus, weights);
      const [retDiscKurus] = allocateProportionalKurus(
        item.discountShareKurus,
        weights
      );
      const netEst = Math.max(0, retLineKurus - retDiscKurus);
      estimatedProductRefundKurus += netEst;
      itemEstimates.push({
        orderItemId: item.id,
        productTitle: item.productTitle,
        quantity: reqQty,
        estimatedAmountKurus: netEst,
      });
    }
  }

  const willCloseSubOrder =
    itemEstimates.length > 0 && remainingUnitsAfterReturn === 0;
  const shippingAdjustmentKurus = willCloseSubOrder
    ? sub.financials.adjustedShippingFeeKurus
    : 0;

  return {
    subOrder: sub,
    itemEstimates,
    estimatedProductRefundKurus,
    shippingAdjustmentKurus,
    totalEstimatedRefundKurus:
      estimatedProductRefundKurus + shippingAdjustmentKurus,
    willCloseSubOrder,
    isEstimatedAmount: true,
  };
}

export function applyPartialReturnRequest(params: {
  order: MasterOrder;
  subOrderId: string;
  selections: Array<{ orderItemId: string; quantity: number }>;
  reason: string;
  explanation: string;
  attachments?: AfterSalesAttachment[];
}): MasterOrder {
  const { order, subOrderId, selections, reason, explanation, attachments } =
    params;

  const impact = estimatePartialReturnImpact(order, subOrderId, selections);
  if (!impact.subOrder || impact.itemEstimates.length === 0) {
    return order;
  }

  const subCheck = canCustomerReturnSubOrder(order, impact.subOrder);
  if (!subCheck.allowed) {
    return order;
  }

  const nowLabel = formatTurkishDateTime(new Date());
  const shortDate = formatTurkishDate(new Date());
  const reqSeq = Math.floor(1000 + Math.random() * 8900);
  const estimateMap = new Map(
    impact.itemEstimates.map((e) => [e.orderItemId, e])
  );

  const totalReturnedQtyInReq = impact.itemEstimates.reduce(
    (s, e) => s + e.quantity,
    0
  );
  const scope: AfterSalesRequest['scope'] = impact.willCloseSubOrder
    ? 'suborder'
    : impact.itemEstimates.length > 1
      ? 'multi-item'
      : 'item';

  const derived = deriveProductionAndShippingStatus('İade talebi oluşturuldu');

  const updated: MasterOrder = {
    ...order,
    subOrders: order.subOrders.map((sub) => {
      if (sub.id !== subOrderId) return sub;

      const summaryLabels = impact.itemEstimates
        .map((e) => `${e.quantity} adet ${e.productTitle}`)
        .join(', ');

      const request: AfterSalesRequest = {
        id: `asr-${Date.now()}-${reqSeq}`,
        requestNumber: `IAD-2026-${reqSeq}`,
        type: 'return',
        scope,
        reason,
        explanation: explanation.trim() || reason,
        status: 'Üretici inceliyor',
        requestedAt: nowLabel,
        affectedAmountKurus: impact.totalEstimatedRefundKurus,
        requestedQuantity: totalReturnedQtyInReq,
        attachments: attachments && attachments.length > 0 ? attachments : undefined,
        itemSelections: impact.itemEstimates,
        includesEstimatedShipping: impact.shippingAdjustmentKurus > 0,
        isEstimatedAmount: true,
        history: [
          {
            timestamp: nowLabel,
            status: 'Talep alındı',
            note: `${summaryLabels} için iade talebi oluşturuldu (${reason}).`,
          },
          {
            timestamp: nowLabel,
            status: 'Üretici inceliyor',
            note: `${sub.storeName} atölyesine iletildi. İade talebi otomatik onaylanmaz; üretici incelemesi sonrası kesinleşir.`,
          },
        ],
      };

      const nextItems: OrderItem[] = sub.items.map((item) => {
        const est = estimateMap.get(item.id);
        if (!est) return item;

        const qtyInfo = getOrderItemQuantityBreakdown(item);
        const nextReturnedQty = qtyInfo.returnedQty + est.quantity;
        const remainingAfter = Math.max(
          0,
          qtyInfo.totalQty - qtyInfo.cancelledQty - nextReturnedQty
        );

        return {
          ...item,
          returnedQuantity: nextReturnedQty,
          itemStatus:
            remainingAfter === 0 ? ('İade talebi oluşturuldu' as const) : 'Aktif',
          afterSalesRequest: request,
          afterSalesRequests: [request, ...(item.afterSalesRequests || [])],
        };
      });

      return {
        ...sub,
        items: nextItems,
        status: 'İade talebi oluşturuldu',
        productionStatus: derived.productionStatus,
        shippingStatus: derived.shippingStatus,
        returnReason: `${reason}${explanation.trim() ? ` — ${explanation.trim()}` : ''}`,
        returnRequestedAt: shortDate,
        afterSalesRequests: [request, ...(sub.afterSalesRequests || [])],
        statusHistory: [
          ...sub.statusHistory,
          {
            status: 'İade talebi oluşturuldu',
            timestamp: nowLabel,
            note: `İade talebi (${request.requestNumber}) · ${summaryLabels} (${reason}). Diğer üretici siparişleri etkilenmedi.`,
            actorLabel: 'Müşteri Talebi',
          },
        ],
      };
    }),
  };

  return recalculateMasterOrderFinancials(updated);
}

export function buildOrderNotifications(
  orders: MasterOrder[]
): OrderNotificationItem[] {
  const list: OrderNotificationItem[] = [];

  for (const order of orders) {
    if (order.paymentGateway.status === 'demo_pending') {
      list.push({
        id: `notif-pay-pend-${order.id}`,
        masterOrderId: order.id,
        orderNumber: order.orderNumber,
        title: 'Ödeme onayı bekleniyor',
        message: `${order.orderNumber} numaralı siparişinizde havale/doğrulama onayı bekleniyor.`,
        timestamp: order.createdAt,
        kind: 'payment',
      });
    } else if (order.paymentGateway.status === 'demo_failed') {
      list.push({
        id: `notif-pay-fail-${order.id}`,
        masterOrderId: order.id,
        orderNumber: order.orderNumber,
        title: 'Ödeme tamamlanamadı',
        message: `${order.orderNumber} siparişinde ödeme sağlayıcı yanıtı başarısız oldu; çekim yapılmadı.`,
        timestamp: order.createdAt,
        kind: 'payment',
      });
    }

    for (const sub of order.subOrders) {
      for (let idx = 0; idx < sub.statusHistory.length; idx++) {
        const ev = sub.statusHistory[idx];
        let title = '';
        let kind: OrderNotificationItem['kind'] = 'order';

        switch (ev.status) {
          case 'Sipariş alındı':
            title = 'Siparişiniz alındı';
            kind = 'order';
            break;
          case 'Sipariş onaylandı':
          case 'Ödeme doğrulandı':
            title = 'Üretici siparişinizi onayladı';
            kind = 'order';
            break;
          case 'Üretim bekliyor':
          case 'Üretimde':
          case 'Hazırlandı':
            title = 'Ürününüz hazırlanıyor';
            kind = 'order';
            break;
          case 'Kargoya verildi':
          case 'Dağıtımda':
            title = 'Siparişiniz kargoya verildi';
            kind = 'shipping';
            break;
          case 'Teslim edildi':
            title = 'Teslimat tamamlandı';
            kind = 'delivered';
            break;
          case 'İptal talebi oluşturuldu':
          case 'İptal edildi':
            title =
              ev.status === 'İptal edildi'
                ? 'İptal işleminiz tamamlandı'
                : 'İptal talebiniz alındı';
            kind = 'cancel';
            break;
          case 'İade talebi oluşturuldu':
          case 'İade sürecinde':
            title = 'İade talebiniz alındı';
            kind = 'return';
            break;
          case 'İade tamamlandı':
            title = 'İade talebiniz sonuçlandı';
            kind = 'return';
            break;
          default:
            title = ev.status;
        }

        list.push({
          id: `notif-${order.id}-${sub.id}-${idx}-${ev.status}`,
          masterOrderId: order.id,
          orderNumber: order.orderNumber,
          subOrderId: sub.id,
          subOrderNumber: sub.subOrderNumber,
          storeName: sub.storeName,
          title,
          message: `${sub.storeName} (${sub.subOrderNumber}): ${ev.note}`,
          timestamp: ev.timestamp,
          kind,
        });
      }
    }
  }

  return list.reverse();
}

export function computeAccountSummaryStats(params: {
  orders: MasterOrder[];
  favoriteProductCount: number;
  followedStoreCount: number;
  messageThreads: CustomerMessageThread[];
}): {
  activeOrdersCount: number;
  completedOrdersCount: number;
  favoriteProductsCount: number;
  followedStoresCount: number;
  unreadMessagesCount: number;
  pendingReturnsCount: number;
} {
  let activeOrdersCount = 0;
  let completedOrdersCount = 0;
  let pendingReturnsCount = 0;

  for (const order of params.orders) {
    const derived = deriveMasterOrderStatus(order);
    if (derived === 'Teslim Edildi') {
      completedOrdersCount += 1;
    } else if (
      derived !== 'İptal Edildi' &&
      derived !== 'Ödeme Başarısız' &&
      derived !== 'İade Tamamlandı'
    ) {
      activeOrdersCount += 1;
    }

    for (const sub of order.subOrders) {
      if (
        sub.status === 'İade talebi oluşturuldu' ||
        sub.status === 'İade sürecinde' ||
        sub.afterSalesRequests.some(
          (r) =>
            r.type === 'return' &&
            (r.status === 'Talep alındı' || r.status === 'Üretici inceliyor')
        )
      ) {
        pendingReturnsCount += 1;
      }
    }
  }

  const unreadMessagesCount = params.messageThreads.reduce(
    (sum, t) => sum + Math.max(0, t.unreadCount),
    0
  );

  return {
    activeOrdersCount,
    completedOrdersCount,
    favoriteProductsCount: params.favoriteProductCount,
    followedStoresCount: params.followedStoreCount,
    unreadMessagesCount,
    pendingReturnsCount,
  };
}

export function buildAccountNotifications(params: {
  orders: MasterOrder[];
  messageThreads: CustomerMessageThread[];
  followedStores: ArtisanStore[];
  profile: CustomerProfile;
  preferences?: CustomerAccountPreferences;
}): AccountNotificationItem[] {
  const { orders, messageThreads, followedStores, profile, preferences } = params;
  const unified: AccountNotificationItem[] = [];

  // 1. Order, shipping, and cancel/return notifications — directly reused from buildOrderNotifications
  const orderNotifs = buildOrderNotifications(orders);
  for (const n of orderNotifs) {
    let category: AccountNotificationItem['category'] = 'siparis';
    let categoryLabel = 'Sipariş';
    if (n.kind === 'shipping' || n.kind === 'delivered') {
      category = 'teslimat';
      categoryLabel = 'Teslimat';
    } else if (n.kind === 'cancel' || n.kind === 'return') {
      category = 'iptal_iade';
      categoryLabel = 'İptal ve İade';
    }

    unified.push({
      id: n.id,
      category,
      categoryLabel,
      title: n.title,
      message: n.message,
      timestamp: n.timestamp,
      priority: n.kind === 'payment' || n.kind === 'return' ? 'high' : 'normal',
      targetRoute: { kind: 'order', orderNumber: n.orderNumber },
    });
  }

  // 2. Artisan message notifications from real messageThreads state
  for (const thread of messageThreads) {
    const lastVendorMsg = [...thread.messages]
      .reverse()
      .find((m) => m.sender === 'vendor');
    if (thread.unreadCount > 0 || lastVendorMsg) {
      unified.push({
        id: `notif-msg-${thread.id}-${lastVendorMsg?.id ?? 'thread'}`,
        category: 'mesajlar',
        categoryLabel: 'Üretici Mesajları',
        title:
          thread.unreadCount > 0
            ? `${thread.storeName} (${thread.unreadCount} okunmamış yanıt)`
            : `${thread.storeName} mesaj kaydı`,
        message: lastVendorMsg
          ? `${thread.artisanName}: ${lastVendorMsg.text}`
          : `${thread.orderNumber} ref. konuşma güncel.`,
        timestamp: thread.lastMessageAt,
        priority: thread.unreadCount > 0 ? 'high' : 'normal',
        targetRoute: { kind: 'thread', threadId: thread.id },
      });
    }
  }

  // 3. Followed artisan workshop announcements & updates
  if (preferences?.followedStoreAnnouncements !== false) {
    for (const store of followedStores) {
      const activeAnnouncements = (store.announcements ?? []).filter((a) => a.active);
      if (activeAnnouncements.length > 0) {
        for (const ann of activeAnnouncements.slice(0, 2)) {
          unified.push({
            id: `notif-store-${store.id}-${ann.id}`,
            category: 'takip_atolye',
            categoryLabel: 'Takip Edilen Atölye',
            title: `${store.storeName}: ${ann.title}`,
            message: ann.body,
            timestamp: ann.date,
            priority: 'normal',
            targetRoute: { kind: 'store', storeId: store.id },
          });
        }
      } else {
        unified.push({
          id: `notif-store-follow-${store.id}`,
          category: 'takip_atolye',
          categoryLabel: 'Takip Edilen Atölye',
          title: `${store.storeName} koleksiyonu güncel`,
          message: `${store.artisanName} (${store.city}) atölyesindeki yeni ürünleri inceleyebilirsiniz.`,
          timestamp: 'Güncel',
          priority: 'normal',
          targetRoute: { kind: 'store', storeId: store.id },
        });
      }
    }
  }

  // 4. Honest system / account notifications
  if (!isValidTurkishPhone(profile.phone)) {
    unified.push({
      id: 'notif-sys-missing-phone',
      category: 'sistem',
      categoryLabel: 'Sistem Bildirimi',
      title: 'Telefon numaranızı tamamlayın',
      message:
        'Sipariş ve kargo bilgilendirmelerinde aksama yaşamamak için profilinizde geçerli bir telefon numarası kaydedin.',
      timestamp: 'Hesap Uyarısı',
      priority: 'high',
      targetRoute: { kind: 'account', tab: 'profil' },
    });
  }

  if (profile.emailVerificationStatus === 'pending_demo' && profile.pendingEmail) {
    unified.push({
      id: `notif-sys-email-pending-${profile.pendingEmail}`,
      category: 'sistem',
      categoryLabel: 'Sistem Bildirimi',
      title: 'E-posta değişikliği yerel önizlemede kaydedildi',
      message: `${profile.pendingEmail} adresi yerel oturumda güncellendi; canlı doğrulama e-postası gönderimi bu prototipte kapalıdır.`,
      timestamp: 'Az önce',
      priority: 'normal',
      targetRoute: { kind: 'account', tab: 'profil' },
    });
  }

  if (profile.closureRequest) {
    unified.push({
      id: `notif-sys-closure-${profile.closureRequest.requestedAt}`,
      category: 'sistem',
      categoryLabel: 'Sistem Bildirimi',
      title: 'Hesap kapatma talebi kaydedildi (Yerel Demo)',
      message: `${profile.closureRequest.requestedAt} tarihli kapatma talebiniz yerel oturumda kayıtlıdır.`,
      timestamp: profile.closureRequest.requestedAt,
      priority: 'high',
      targetRoute: { kind: 'account', tab: 'ayarlar' },
    });
  }

  unified.push({
    id: 'notif-sys-session-mode',
    category: 'sistem',
    categoryLabel: 'Sistem Bildirimi',
    title: 'Yerel Demo Oturumu Bilgilendirmesi',
    message:
      'Profil, adresler, favoriler, mesajlar ve sipariş hareketleriniz bu tarayıcıdaki yerel depolamada güvenle tutulur.',
    timestamp: 'Sistem Notu',
    priority: 'normal',
    targetRoute: { kind: 'account', tab: 'ayarlar' },
  });

  return unified;
}


