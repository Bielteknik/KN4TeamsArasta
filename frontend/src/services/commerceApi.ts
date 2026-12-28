import { apiGet, apiPost, apiRequest } from './apiClient';
import {
  CustomerAddress,
  MasterOrder,
  OrderItem,
  OrderStatus,
  SubOrder,
} from '../types/mall';

export const USE_BACKEND_COMMERCE =
  process.env.NEXT_PUBLIC_USE_BACKEND_COMMERCE === 'true';

const GUEST_CART_TOKEN_KEY = 'arasta_v7_guest_cart_token';

export function getGuestCartToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(GUEST_CART_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setGuestCartToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (token) {
      window.localStorage.setItem(GUEST_CART_TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(GUEST_CART_TOKEN_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

function buildGuestHeaders(): Record<string, string> {
  const token = getGuestCartToken();
  return token ? { 'X-Cart-Guest-Token': token } : {};
}

export interface BackendCartItemDto {
  id: string;
  productId: string;
  variantId?: string | null;
  storeId: string;
  productTitle: string;
  variantName?: string | null;
  sku: string;
  unitPriceKurus: number;
  quantity: number;
  lineTotalKurus: number;
  discountShareKurus: number;
  isEligibleForSale: boolean;
  warningMessage?: string | null;
  customNote?: string | null;
}

export interface BackendCartVendorGroupDto {
  storeId: string;
  vendorId: string;
  storeName: string;
  subtotalKurus: number;
  shippingKurus: number;
  remainingForFreeShippingKurus: number;
  discountKurus: number;
  commissionRateBps: number;
  commissionKurus: number;
  vendorNetKurus: number;
  groupGrandTotalKurus: number;
  isEligibleForSale: boolean;
  warnings: string[];
  items: BackendCartItemDto[];
}

export interface BackendCartDto {
  cartId: string;
  currency: string;
  appliedDiscountCode?: string | null;
  subtotalKurus: number;
  shippingTotalKurus: number;
  discountTotalKurus: number;
  grandTotalKurus: number;
  hasIneligibleItems: boolean;
  guestTokenIssued?: string | null;
  vendorGroups: BackendCartVendorGroupDto[];
}

export interface BackendCheckoutAddressDto {
  fullName: string;
  phone: string;
  city: string;
  district: string;
  addressLine: string;
  postalCode?: string | null;
}

export interface BackendCheckoutRequest {
  shippingAddress: BackendCheckoutAddressDto;
  billingAddress?: BackendCheckoutAddressDto | null;
  discountCode?: string | null;
  paymentProvider?: string | null;
  expectedGrandTotalKurus?: number | null;
  acceptPriceChange?: boolean;
}

export interface BackendCheckoutResponse {
  masterOrderId: string;
  orderNumber: string;
  paymentStatus: string;
  paymentProvider: string;
  grandTotalKurus: number;
  currency: string;
  threeDsRedirectUrl?: string | null;
  threeDsHtmlContent?: string | null;
  providerPaymentId?: string | null;
  priceChanged?: boolean;
  previousExpectedTotalKurus?: number | null;
}

export interface BackendOrderItemDto {
  id: string;
  productId: string;
  variantId?: string | null;
  productTitle: string;
  variantName?: string | null;
  sku: string;
  unitPriceKurus: number;
  quantity: number;
  lineTotalKurus: number;
  discountShareKurus: number;
  refundedQuantity: number;
  customNote?: string | null;
}

export interface BackendSubOrderDto {
  id: string;
  masterOrderId: string;
  subOrderNumber: string;
  storeId: string;
  vendorId: string;
  status: string;
  subtotalKurus: number;
  shippingKurus: number;
  discountKurus: number;
  commissionRateBps: number;
  commissionKurus: number;
  vendorNetKurus: number;
  refundedKurus: number;
  trackingCode?: string | null;
  carrierName?: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
  items: BackendOrderItemDto[];
}

export interface BackendMasterOrderDto {
  id: string;
  orderNumber: string;
  customerUserId: string;
  paymentStatus: string;
  paymentProvider: string;
  discountCode?: string | null;
  currency: string;
  subtotalKurus: number;
  shippingTotalKurus: number;
  discountTotalKurus: number;
  grandTotalKurus: number;
  shippingAddressJson: string;
  createdAtUtc: string;
  paidAtUtc?: string | null;
  subOrders: BackendSubOrderDto[];
}

export interface BackendAfterSalesRequestDto {
  id: string;
  masterOrderId: string;
  subOrderId: string;
  orderItemId?: string | null;
  customerUserId: string;
  type: string;
  status: string;
  reason: string;
  requestedQuantity: number;
  requestedRefundKurus: number;
  approvedRefundKurus: number;
  resolutionNote?: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
  refundedAtUtc?: string | null;
}

export interface PagedBackendResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export async function fetchBackendCart(): Promise<BackendCartDto> {
  const res = await apiGet<BackendCartDto>('/cart', { headers: buildGuestHeaders() });
  if (res.guestTokenIssued) setGuestCartToken(res.guestTokenIssued);
  return res;
}

export async function addBackendCartItem(payload: {
  productId: string;
  variantId?: string | null;
  quantity: number;
  customNote?: string | null;
}): Promise<BackendCartDto> {
  const res = await apiPost<BackendCartDto>('/cart/items', payload, {
    headers: buildGuestHeaders(),
  });
  if (res.guestTokenIssued) setGuestCartToken(res.guestTokenIssued);
  return res;
}

export async function updateBackendCartItem(
  itemId: string,
  quantity: number,
  customNote?: string | null
): Promise<BackendCartDto> {
  return apiRequest<BackendCartDto>(`/cart/items/${encodeURIComponent(itemId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ quantity, customNote }),
    headers: buildGuestHeaders(),
  });
}

export async function removeBackendCartItem(itemId: string): Promise<BackendCartDto> {
  return apiRequest<BackendCartDto>(`/cart/items/${encodeURIComponent(itemId)}`, {
    method: 'DELETE',
    headers: buildGuestHeaders(),
  });
}

export async function clearBackendCart(): Promise<void> {
  await apiRequest<void>('/cart', {
    method: 'DELETE',
    headers: buildGuestHeaders(),
  });
}

export async function applyBackendCartCoupon(discountCode: string | null): Promise<BackendCartDto> {
  const res = await apiPost<BackendCartDto>(
    '/cart/coupon',
    { discountCode },
    { headers: buildGuestHeaders() }
  );
  if (res.guestTokenIssued) setGuestCartToken(res.guestTokenIssued);
  return res;
}

export async function mergeBackendGuestCart(guestToken: string): Promise<BackendCartDto> {
  const res = await apiPost<BackendCartDto>('/cart/merge', { guestToken });
  setGuestCartToken(null);
  return res;
}

export function submitBackendCheckout(
  request: BackendCheckoutRequest,
  idempotencyKey: string
): Promise<BackendCheckoutResponse> {
  return apiPost<BackendCheckoutResponse>('/checkout', request, {
    headers: { 'Idempotency-Key': idempotencyKey },
  });
}

export function fetchMyBackendOrders(
  page = 1,
  pageSize = 20
): Promise<PagedBackendResult<BackendMasterOrderDto>> {
  return apiGet<PagedBackendResult<BackendMasterOrderDto>>(
    `/orders?page=${page}&pageSize=${pageSize}`
  );
}

export function fetchMyBackendOrderById(orderId: string): Promise<BackendMasterOrderDto> {
  return apiGet<BackendMasterOrderDto>(`/orders/${encodeURIComponent(orderId)}`);
}

export function fetchVendorBackendOrders(
  page = 1,
  pageSize = 20,
  status?: string
): Promise<PagedBackendResult<BackendSubOrderDto>> {
  const qs = status ? `&status=${encodeURIComponent(status)}` : '';
  return apiGet<PagedBackendResult<BackendSubOrderDto>>(
    `/vendor/orders?page=${page}&pageSize=${pageSize}${qs}`
  );
}

export function transitionVendorBackendOrder(
  subOrderId: string,
  payload: {
    targetStatus: string;
    trackingCode?: string;
    carrierName?: string;
    reason?: string;
  }
): Promise<BackendSubOrderDto> {
  return apiPost<BackendSubOrderDto>(
    `/vendor/orders/${encodeURIComponent(subOrderId)}/transition`,
    payload
  );
}

export function fetchAdminBackendOrders(
  page = 1,
  pageSize = 20,
  paymentStatus?: string
): Promise<PagedBackendResult<BackendMasterOrderDto>> {
  const qs = paymentStatus ? `&paymentStatus=${encodeURIComponent(paymentStatus)}` : '';
  return apiGet<PagedBackendResult<BackendMasterOrderDto>>(
    `/admin/orders?page=${page}&pageSize=${pageSize}${qs}`
  );
}

export function transitionAdminBackendOrder(
  subOrderId: string,
  payload: {
    targetStatus: string;
    trackingCode?: string;
    carrierName?: string;
    reason?: string;
  }
): Promise<BackendSubOrderDto> {
  return apiPost<BackendSubOrderDto>(
    `/admin/orders/${encodeURIComponent(subOrderId)}/transition`,
    payload
  );
}

export function createBackendAfterSalesRequest(
  orderId: string,
  payload: {
    subOrderId: string;
    orderItemId?: string | null;
    type: 'Cancel' | 'Return';
    reason: string;
    requestedQuantity: number;
  }
): Promise<BackendAfterSalesRequestDto> {
  return apiPost<BackendAfterSalesRequestDto>(
    `/orders/${encodeURIComponent(orderId)}/after-sales`,
    payload
  );
}

export function fetchOrderAfterSales(
  orderId: string
): Promise<BackendAfterSalesRequestDto[]> {
  return apiGet<BackendAfterSalesRequestDto[]>(
    `/orders/${encodeURIComponent(orderId)}/after-sales`
  );
}

export function fetchVendorAfterSales(): Promise<BackendAfterSalesRequestDto[]> {
  return apiGet<BackendAfterSalesRequestDto[]>('/vendor/after-sales');
}

export function reviewVendorAfterSales(
  requestId: string,
  action: 'approve' | 'reject',
  resolutionNote?: string
): Promise<BackendAfterSalesRequestDto> {
  return apiPost<BackendAfterSalesRequestDto>(
    `/vendor/after-sales/${encodeURIComponent(requestId)}/review`,
    { action, resolutionNote }
  );
}

export function fetchAdminAfterSales(): Promise<BackendAfterSalesRequestDto[]> {
  return apiGet<BackendAfterSalesRequestDto[]>('/admin/after-sales');
}

export function reviewAdminAfterSales(
  requestId: string,
  action: 'reject' | 'refund',
  resolutionNote?: string,
  overrideRefundKurus?: number
): Promise<BackendAfterSalesRequestDto> {
  return apiPost<BackendAfterSalesRequestDto>(
    `/admin/after-sales/${encodeURIComponent(requestId)}/review`,
    { action, resolutionNote, overrideRefundKurus }
  );
}

export interface BackendFinanceLedgerEntryDto {
  id: string;
  masterOrderId: string;
  subOrderId?: string | null;
  storeId?: string | null;
  transactionType: string;
  direction: string;
  amountKurus: number;
  currency: string;
  referenceKey: string;
  correlationId: string;
  description: string;
  occurredAtUtc: string;
}

export function fetchAdminFinanceLedger(
  page = 1,
  pageSize = 50,
  masterOrderId?: string
): Promise<PagedBackendResult<BackendFinanceLedgerEntryDto>> {
  const qs = masterOrderId ? `&masterOrderId=${encodeURIComponent(masterOrderId)}` : '';
  return apiGet<PagedBackendResult<BackendFinanceLedgerEntryDto>>(
    `/admin/finance/ledger?page=${page}&pageSize=${pageSize}${qs}`
  );
}

export const TR_STATUS_TO_BACKEND: Record<OrderStatus, string> = {
  'Ödeme bekleniyor': 'PendingPayment',
  'Ödeme doğrulandı': 'Paid',
  'Sipariş alındı': 'Paid',
  'Üretici onayı bekleniyor': 'Paid',
  'Sipariş onaylandı': 'Preparing',
  'Üretim bekliyor': 'Preparing',
  'Üretimde': 'Preparing',
  'Hazırlandı': 'ReadyToShip',
  'Kargoya verildi': 'Shipped',
  'Dağıtımda': 'Shipped',
  'Teslim edildi': 'Delivered',
  'İptal talebi oluşturuldu': 'Cancelled',
  'İptal edildi': 'Cancelled',
  'İade talebi oluşturuldu': 'ReturnRequested',
  'İade sürecinde': 'Returned',
  'İade tamamlandı': 'Refunded',
};

const BACKEND_STATUS_TO_TR: Record<string, OrderStatus> = {
  PendingPayment: 'Ödeme bekleniyor',
  Paid: 'Ödeme doğrulandı',
  Preparing: 'Üretimde',
  ReadyToShip: 'Hazırlandı',
  Shipped: 'Kargoya verildi',
  Delivered: 'Teslim edildi',
  Cancelled: 'İptal edildi',
  ReturnRequested: 'İade talebi oluşturuldu',
  Returned: 'İade sürecinde',
  Refunded: 'İade tamamlandı',
};

export function mapBackendMasterOrderToFrontend(
  dto: BackendMasterOrderDto
): MasterOrder {
  const subOrders: SubOrder[] = dto.subOrders.map((s) => {
    const items: OrderItem[] = s.items.map((it) => {
      const netRev = Math.max(0, it.lineTotalKurus - it.discountShareKurus);
      return {
        id: it.id,
        productId: it.productId,
        productTitle: it.productTitle,
        productImage: '',
        categoryLabel: '',
        subCraft: '',
        unitPrice: it.unitPriceKurus / 100,
        unitPriceKurus: it.unitPriceKurus,
        quantity: it.quantity,
        returnedQuantity: it.refundedQuantity,
        lineTotal: it.lineTotalKurus / 100,
        lineTotalKurus: it.lineTotalKurus,
        discountShareKurus: it.discountShareKurus,
        netRevenueKurus: netRev,
        platformCommissionKurus: 0,
        vendorNetPayoutKurus: netRev,
        itemStatus:
          it.refundedQuantity >= it.quantity
            ? 'İade tamamlandı'
            : it.refundedQuantity > 0
              ? 'İade talebi oluşturuldu'
              : 'Aktif',
        productionType: 'Hazır ürün',
        craftPrepTime: '',
        shippingTime: '',
        deliveryDays: 3,
        selectedColor: it.variantName ?? undefined,
        customNote: it.customNote ?? undefined,
      };
    });

    const netProdKurus = Math.max(0, s.subtotalKurus - s.discountKurus);
    const payableKurus = Math.max(0, netProdKurus + s.shippingKurus);

    return {
      id: s.id,
      subOrderNumber: s.subOrderNumber,
      masterOrderId: s.masterOrderId,
      storeId: s.storeId,
      storeName: s.storeId,
      artisanName: '',
      artisanCity: '',
      artisanPortrait: '',
      items,
      subtotal: s.subtotalKurus / 100,
      shippingFee: s.shippingKurus / 100,
      discountShare: s.discountKurus / 100,
      total: payableKurus / 100,
      financials: {
        subtotalKurus: s.subtotalKurus,
        discountShareKurus: s.discountKurus,
        netProductRevenueKurus: netProdKurus,
        shippingFeeKurus: s.shippingKurus,
        platformCommissionRate: s.commissionRateBps / 10000,
        platformCommissionKurus: s.commissionKurus,
        vendorNetPayoutKurus: s.vendorNetKurus,
        payableTotalKurus: payableKurus,
        cancelledAmountKurus: 0,
        refundedAmountKurus: s.refundedKurus,
        adjustedSubtotalKurus: s.subtotalKurus,
        adjustedDiscountShareKurus: s.discountKurus,
        adjustedShippingFeeKurus: s.shippingKurus,
        adjustedPlatformCommissionKurus: s.commissionKurus,
        adjustedVendorNetPayoutKurus: s.vendorNetKurus,
        adjustedPayableTotalKurus: Math.max(0, payableKurus - s.refundedKurus),
      },
      status: BACKEND_STATUS_TO_TR[s.status] ?? 'Sipariş alındı',
      productionStatus: 'Kalite kontrol ve paketleme',
      shippingStatus:
        s.status === 'Shipped'
          ? 'Kargoya verildi'
          : s.status === 'Delivered'
            ? 'Teslim edildi'
            : 'Kargo planlanıyor',
      isConsolidatedShipment: false,
      craftPrepLabel: '',
      shippingTimeLabel: '',
      estimatedDeliveryDate: '',
      carrierName: s.carrierName ?? '',
      trackingCode: s.trackingCode ?? undefined,
      statusHistory: [],
      afterSalesRequests: [],
    };
  });

  let parsedAddr: CustomerAddress = {
    id: 'addr-1',
    title: 'Teslimat Adresi',
    fullName: 'Müşteri',
    phone: '',
    city: '',
    district: '',
    addressLine: '',
    postalCode: '',
    isDefault: true,
    isDefaultBilling: true,
  };
  try {
    const raw = JSON.parse(dto.shippingAddressJson) as Partial<BackendCheckoutAddressDto>;
    parsedAddr = {
      ...parsedAddr,
      fullName: raw.fullName ?? 'Müşteri',
      phone: raw.phone ?? '',
      city: raw.city ?? '',
      district: raw.district ?? '',
      addressLine: raw.addressLine ?? '',
      postalCode: raw.postalCode ?? '',
    };
  } catch {
    // Keep fallback address fields
  }

  const totalRefundedKurus = dto.subOrders.reduce((sum, s) => sum + s.refundedKurus, 0);
  const totalCommKurus = dto.subOrders.reduce((sum, s) => sum + s.commissionKurus, 0);
  const totalVendorNetKurus = dto.subOrders.reduce((sum, s) => sum + s.vendorNetKurus, 0);

  return {
    id: dto.id,
    orderNumber: dto.orderNumber,
    createdAt: dto.createdAtUtc,
    isDemoSample: false,
    demoSourceLabel: 'Gerçek API Siparişi',
    shippingAddress: parsedAddr,
    invoiceInfo: {
      sameAsShipping: true,
      invoiceType: 'individual',
      fullNameOrTitle: parsedAddr.fullName,
      taxOrIdNumber: '',
      city: parsedAddr.city,
      district: parsedAddr.district,
      addressLine: parsedAddr.addressLine,
    },
    paymentMethod: 'credit-card',
    paymentGateway: {
      adapterId:
        dto.paymentProvider === 'iyzico'
          ? 'iyzico'
          : dto.paymentProvider === 'paytr'
            ? 'paytr'
            : 'demo-adapter',
      provider: 'demo-placeholder',
      status: dto.paymentStatus === 'Paid' ? 'demo_simulated' : 'demo_pending',
      scenario: 'success',
      methodLabel: dto.paymentProvider,
      transactionRef: dto.id,
      currency: 'TRY',
      authorizedAmountKurus: dto.grandTotalKurus,
      integrationNote: 'Backend API Siparişi',
    },
    subtotal: dto.subtotalKurus / 100,
    shippingTotal: dto.shippingTotalKurus / 100,
    discountTotal: dto.discountTotalKurus / 100,
    discountCode: dto.discountCode ?? undefined,
    grandTotal: dto.grandTotalKurus / 100,
    financials: {
      originalSubtotalKurus: dto.subtotalKurus,
      originalShippingTotalKurus: dto.shippingTotalKurus,
      originalDiscountTotalKurus: dto.discountTotalKurus,
      originalGrandTotalKurus: dto.grandTotalKurus,
      platformCommissionRate: 0.12,
      originalPlatformCommissionKurus: totalCommKurus,
      originalVendorNetPayoutKurus: totalVendorNetKurus,
      cancelledTotalKurus: 0,
      refundedTotalKurus: totalRefundedKurus,
      adjustedSubtotalKurus: dto.subtotalKurus,
      adjustedShippingTotalKurus: dto.shippingTotalKurus,
      adjustedDiscountTotalKurus: dto.discountTotalKurus,
      adjustedPlatformCommissionKurus: totalCommKurus,
      adjustedVendorNetPayoutKurus: totalVendorNetKurus,
      adjustedGrandTotalKurus: Math.max(0, dto.grandTotalKurus - totalRefundedKurus),
    },
    subOrders,
  };
}
