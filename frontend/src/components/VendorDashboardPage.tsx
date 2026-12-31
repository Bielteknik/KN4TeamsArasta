import React, { useMemo, useState, useEffect, useRef } from 'react';
import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  PlusCircle,
  CalendarClock,
  Sparkles,
  Layers,
  Store,
  MessageSquare,
  Truck,
  Wallet,
  Star,
  BookOpen,
  Settings,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  ExternalLink,
  ArrowLeft,
  ChevronRight,
  Bell,
  HelpCircle,
  User,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import {
  ArtisanStore,
  BulkQuoteRequest,
  MasterOrder,
  OrderStatus,
  Product,
  ProductionTask,
  StoreAnnouncement,
  StoreCollectionItem,
  SubOrder,
  VendorConversation,
  VendorPayoutRecord,
  VendorReviewItem,
  VendorSectionId,
  VendorSettings,
} from '../types/mall';
import {
  buildInitialVendorReviews,
  FLAGSHIP_VENDOR_IDS,
  INITIAL_PRODUCTION_TASKS,
  INITIAL_STORE_ANNOUNCEMENTS,
  INITIAL_VENDOR_CONVERSATIONS,
  INITIAL_VENDOR_DEMO_ORDERS,
  INITIAL_VENDOR_EXTRA_QUOTES,
  INITIAL_VENDOR_PAYOUTS,
  INITIAL_VENDOR_SETTINGS,
} from '../data/vendorDemoData';
import {
  applyAuthorizedSubOrderStatusChange,
  createMasterOrderFromAcceptedQuote,
  updateSubOrderShippingInfo,
} from '../utils/commerce';
import { extractVendorSubOrders, VendorSubOrderRecord } from './vendor/vendorUiHelpers';
import { ArastaApiError, getInMemoryAccessToken } from '../services/apiClient';
import {
  BackendProductDto,
  BackendStoreDto,
  fetchCatalogCategories,
  mapBackendProductToFrontend,
  mapBackendStoreToFrontend,
  syncBackendProductImages,
} from '../services/catalogApi';
import {
  BackendVendorSubOrderDto,
  USE_BACKEND_VENDOR,
  VendorDashboardDto,
  createVendorProductApi,
  getMyStoreApi,
  getVendorDashboardApi,
  listVendorOrdersApi,
  listVendorProductsApi,
  submitVendorProductModerationApi,
  transitionVendorOrderApi,
  updateVendorProductApi,
} from '../services/vendorApi';
import { VendorBackendOverviewPanel } from './vendor/VendorBackendOverviewPanel';
import { VendorBackendStorePanel } from './vendor/VendorBackendStorePanel';
import { VendorOverviewView } from './vendor/VendorOverviewView';
import { VendorOrdersView } from './vendor/VendorOrdersView';
import { VendorShippingView } from './vendor/VendorShippingView';
import { VendorProductsView } from './vendor/VendorProductsView';
import { VendorProductFormView } from './vendor/VendorProductFormView';
import { VendorCalendarView } from './vendor/VendorCalendarView';
import { VendorQuotesView } from './vendor/VendorQuotesView';
import {
  VendorCollectionsView,
  VendorMyStoreView,
  VendorStoryView,
} from './vendor/VendorStoreViews';
import { VendorMessagesView } from './vendor/VendorMessagesView';
import { VendorFinanceView } from './vendor/VendorFinanceView';
import {
  VendorReviewsView,
  VendorSettingsView,
} from './vendor/VendorReviewsSettingsView';
import { MediaFrame } from './MediaFrame';

interface VendorDashboardPageProps {
  stores: ArtisanStore[];
  products: Product[];
  customerOrders: MasterOrder[];
  customerBulkQuotes: BulkQuoteRequest[];
  initialStoreId?: string;
  onUpdateCustomerOrder: (updatedOrder: MasterOrder) => void;
  onUpdateCustomerBulkQuote: (
    quoteId: string,
    patch: Partial<BulkQuoteRequest>
  ) => void;
  onUpsertProduct: (product: Product, isEdit: boolean) => void;
  onDeleteProduct: (productId: string) => void;
  onUpdateStore: (storeId: string, patch: Partial<ArtisanStore>) => void;
  onCreateCollection: (storeId: string, collection: StoreCollectionItem) => void;
  onDeleteCollection: (
    storeId: string,
    collectionId: string,
    collectionName: string
  ) => void;
  onPreviewStorefront: (storeId: string) => void;
  onExitVendorPanel: () => void;
  onNotify: (msg: string) => void;
}

interface NavItemConfig {
  id: VendorSectionId;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  group: 'Operasyon' | 'Ürün & Vitrin' | 'İletişim & Finans';
}

const NAV_ITEMS: NavItemConfig[] = [
  { id: 'overview', label: 'Genel Bakış', icon: LayoutDashboard, group: 'Operasyon' },
  { id: 'orders', label: 'Siparişler', icon: ShoppingBag, group: 'Operasyon' },
  { id: 'calendar', label: 'Üretim Takvimi', icon: CalendarClock, group: 'Operasyon' },
  { id: 'custom-quotes', label: 'Özel Sipariş Talepleri', icon: Sparkles, group: 'Operasyon' },
  { id: 'shipping', label: 'Kargo Yönetimi', icon: Truck, group: 'Operasyon' },
  { id: 'products', label: 'Ürünlerim', icon: Package, group: 'Ürün & Vitrin' },
  { id: 'add-product', label: 'Ürün Ekle', icon: PlusCircle, group: 'Ürün & Vitrin' },
  { id: 'collections', label: 'Koleksiyonlar', icon: Layers, group: 'Ürün & Vitrin' },
  { id: 'my-store', label: 'Mağazam', icon: Store, group: 'Ürün & Vitrin' },
  { id: 'story', label: 'Atölye Hikâyem', icon: BookOpen, group: 'Ürün & Vitrin' },
  { id: 'messages', label: 'Müşteriler ve Mesajlar', icon: MessageSquare, group: 'İletişim & Finans' },
  { id: 'finance', label: 'Satış ve Kazançlar', icon: Wallet, group: 'İletişim & Finans' },
  { id: 'reviews', label: 'Değerlendirmeler', icon: Star, group: 'İletişim & Finans' },
  { id: 'settings', label: 'Ayarlar', icon: Settings, group: 'İletişim & Finans' },
];

const NAV_GROUPS: Array<'Operasyon' | 'Ürün & Vitrin' | 'İletişim & Finans'> = [
  'Operasyon',
  'Ürün & Vitrin',
  'İletişim & Finans',
];

const VENDOR_STORAGE_PREFIX = 'arasta_v6_vendor_';

function loadVendorStorage<T>(key: string, fallback: () => T): T {
  try {
    const raw = window.localStorage.getItem(`${VENDOR_STORAGE_PREFIX}${key}`);
    if (!raw) return fallback();
    return JSON.parse(raw) as T;
  } catch {
    return fallback();
  }
}

export const VendorDashboardPage: React.FC<VendorDashboardPageProps> = ({
  stores,
  products,
  customerOrders,
  customerBulkQuotes,
  initialStoreId,
  onUpdateCustomerOrder,
  onUpdateCustomerBulkQuote,
  onUpsertProduct,
  onDeleteProduct,
  onUpdateStore,
  onCreateCollection,
  onDeleteCollection,
  onPreviewStorefront,
  onExitVendorPanel,
  onNotify,
}) => {
  const flagshipStores = useMemo(() => {
    const ordered: ArtisanStore[] = [];
    for (const id of FLAGSHIP_VENDOR_IDS) {
      const found = stores.find((s) => s.id === id);
      if (found) ordered.push(found);
    }
    for (const s of stores) {
      if (!ordered.some((o) => o.id === s.id)) ordered.push(s);
    }
    return ordered;
  }, [stores]);

  const [activeStoreId, setActiveStoreId] = useState<string>(
    initialStoreId && stores.some((s) => s.id === initialStoreId)
      ? initialStoreId
      : flagshipStores[0]?.id || 'store-nallihan'
  );
  const [activeSection, setActiveSection] = useState<VendorSectionId>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 && window.innerWidth < 1024 : false
  );
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [activeFooterPopover, setActiveFooterPopover] = useState<
    'notifications' | 'support' | 'profile' | null
  >(null);
  const [nowDate, setNowDate] = useState<Date>(() => new Date());
  const [lastUpdatedLabel, setLastUpdatedLabel] = useState<string>(() =>
    new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
  );
  const mainScrollRef = useRef<HTMLElement | null>(null);

  const [selectedSubOrderId, setSelectedSubOrderId] = useState<string | null>(null);
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Lock html/body vertical scroll strictly while inside the Vendor Panel shell
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevHtmlHeight = html.style.height;
    const prevBodyOverflow = body.style.overflow;
    const prevBodyHeight = body.style.height;

    html.style.overflow = 'hidden';
    html.style.height = '100%';
    body.style.overflow = 'hidden';
    body.style.height = '100%';

    return () => {
      html.style.overflow = prevHtmlOverflow;
      html.style.height = prevHtmlHeight;
      body.style.overflow = prevBodyOverflow;
      body.style.height = prevBodyHeight;
    };
  }, []);

  // Keep footer clock updated cleanly
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowDate(new Date());
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  // Close footer popovers & mobile drawer with Escape
  useEffect(() => {
    if (!activeFooterPopover && !mobileDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveFooterPopover(null);
        setMobileDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeFooterPopover, mobileDrawerOpen]);

  const markPanelUpdated = () => {
    setLastUpdatedLabel(
      new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
    );
  };

  const notifyVendor = (msg: string) => {
    markPanelUpdated();
    onNotify(msg);
  };

  // Vendor-local operational datasets (disabled in backend mode so demo data never leaks)
  const [vendorDemoOrders, setVendorDemoOrders] = useState<MasterOrder[]>(() =>
    USE_BACKEND_VENDOR ? [] : loadVendorStorage('orders', () => INITIAL_VENDOR_DEMO_ORDERS)
  );
  const [vendorExtraQuotes, setVendorExtraQuotes] = useState<BulkQuoteRequest[]>(() =>
    USE_BACKEND_VENDOR ? [] : loadVendorStorage('quotes', () => INITIAL_VENDOR_EXTRA_QUOTES)
  );
  const [tasks, setTasks] = useState<ProductionTask[]>(() =>
    USE_BACKEND_VENDOR ? [] : loadVendorStorage('tasks', () => INITIAL_PRODUCTION_TASKS)
  );
  const [conversations, setConversations] = useState<VendorConversation[]>(() =>
    USE_BACKEND_VENDOR ? [] : loadVendorStorage('conversations', () => INITIAL_VENDOR_CONVERSATIONS)
  );
  const [payouts] = useState<VendorPayoutRecord[]>(
    USE_BACKEND_VENDOR ? [] : INITIAL_VENDOR_PAYOUTS
  );
  const [announcementsByStore, setAnnouncementsByStore] = useState<
    Record<string, StoreAnnouncement[]>
  >(() =>
    USE_BACKEND_VENDOR ? {} : loadVendorStorage('announcements', () => INITIAL_STORE_ANNOUNCEMENTS)
  );
  const [settingsByStore, setSettingsByStore] = useState<
    Record<string, VendorSettings>
  >(() => (USE_BACKEND_VENDOR ? {} : loadVendorStorage('settings', () => INITIAL_VENDOR_SETTINGS)));
  const [reviews, setReviews] = useState<VendorReviewItem[]>(() =>
    USE_BACKEND_VENDOR ? [] : loadVendorStorage('reviews', () => buildInitialVendorReviews(stores, products))
  );

  // Real backend vendor state (PHASE 09.5.6)
  const [backendStoreDto, setBackendStoreDto] = useState<BackendStoreDto | null>(null);
  const [backendDashboard, setBackendDashboard] = useState<VendorDashboardDto | null>(null);
  const [backendProductDtos, setBackendProductDtos] = useState<BackendProductDto[]>([]);
  const [backendOrders, setBackendOrders] = useState<BackendVendorSubOrderDto[]>([]);
  const [backendCategoryIdBySlug, setBackendCategoryIdBySlug] = useState<Map<string, string>>(
    () => new Map()
  );
  const [backendLoadState, setBackendLoadState] = useState<'idle' | 'loading' | 'success' | 'error'>(
    () => (USE_BACKEND_VENDOR ? 'loading' : 'idle')
  );
  const [backendLoadError, setBackendLoadError] = useState<string | null>(null);

  const loadBackendVendorWorkspace = React.useCallback(async () => {
    if (!USE_BACKEND_VENDOR) return;
    if (!getInMemoryAccessToken()) {
      setBackendLoadState('error');
      setBackendLoadError('Üretici panelini görüntülemek için üretici hesabınızla giriş yapmalısınız.');
      return;
    }
    setBackendLoadState('loading');
    setBackendLoadError(null);
    try {
      const [storeDto, dashDto, prodsPage, ordersPage, cats] = await Promise.all([
        getMyStoreApi(),
        getVendorDashboardApi(),
        listVendorProductsApi({ page: 1, pageSize: 50 }),
        listVendorOrdersApi(1, 30),
        fetchCatalogCategories().catch(() => []),
      ]);
      setBackendStoreDto(storeDto);
      setBackendDashboard(dashDto);
      setBackendProductDtos(prodsPage.items);
      setBackendOrders(ordersPage.items);
      setBackendCategoryIdBySlug(
        new Map<string, string>(cats.map((c) => [c.slug, c.id] as const))
      );
      setBackendLoadState('success');
    } catch (err) {
      setBackendLoadState('error');
      setBackendLoadError(
        err instanceof ArastaApiError
          ? err.message
          : 'Üretici mağaza verileri backend sunucusundan alınamadı.'
      );
    }
  }, []);

  useEffect(() => {
    if (USE_BACKEND_VENDOR) {
      void loadBackendVendorWorkspace();
    }
  }, [loadBackendVendorWorkspace]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        `${VENDOR_STORAGE_PREFIX}orders`,
        JSON.stringify(vendorDemoOrders)
      );
      window.localStorage.setItem(
        `${VENDOR_STORAGE_PREFIX}quotes`,
        JSON.stringify(vendorExtraQuotes)
      );
      window.localStorage.setItem(
        `${VENDOR_STORAGE_PREFIX}tasks`,
        JSON.stringify(tasks)
      );
      window.localStorage.setItem(
        `${VENDOR_STORAGE_PREFIX}conversations`,
        JSON.stringify(conversations)
      );
      window.localStorage.setItem(
        `${VENDOR_STORAGE_PREFIX}announcements`,
        JSON.stringify(announcementsByStore)
      );
      window.localStorage.setItem(
        `${VENDOR_STORAGE_PREFIX}settings`,
        JSON.stringify(settingsByStore)
      );
      window.localStorage.setItem(
        `${VENDOR_STORAGE_PREFIX}reviews`,
        JSON.stringify(reviews)
      );
    } catch {
      // ignore localStorage quota errors
    }
  }, [
    vendorDemoOrders,
    vendorExtraQuotes,
    tasks,
    conversations,
    announcementsByStore,
    settingsByStore,
    reviews,
  ]);

  const activeStore = USE_BACKEND_VENDOR
    ? backendStoreDto
      ? mapBackendStoreToFrontend(backendStoreDto)
      : undefined
    : flagshipStores.find((s) => s.id === activeStoreId) || flagshipStores[0] || stores[0];
  const activeStoreIdSafe = activeStore?.id ?? '';

  const activeSettings: VendorSettings = settingsByStore[activeStoreIdSafe] || {
    storeId: activeStoreIdSafe,
    dailyProductionCapacity: 5,
    defaultCarrier: 'Yurtiçi Sigortalı Atölye Kargo',
    freeShippingThreshold: 3500,
    standardShippingFee: 145,
    packagingNote: 'Özenli atölye kutusu ve bakım kartı ile gönderilir.',
    vacationMode: false,
    vacationMessage: '',
    notifyNewOrder: true,
    notifyCustomQuote: true,
    notifyCustomerMessage: true,
    notifyOverdueTask: true,
    payoutAccountHolder: activeStore
      ? `${activeStore.artisanName} — ${activeStore.storeName}`
      : 'Üretici Hesabı',
    payoutBankName: 'ARASTA Demo Hakediş Hesabı',
    payoutIbanMasked: 'TR00 0000 **** **** **** 0000',
  };

  // Merge customer-created orders + vendor demo orders for active store
  const combinedOrders = useMemo(
    () => [...customerOrders, ...vendorDemoOrders],
    [customerOrders, vendorDemoOrders]
  );
  const backendMappedOrders = useMemo<VendorSubOrderRecord[]>(() => {
    if (!USE_BACKEND_VENDOR || !activeStore) return [];
    const mapBackendStatus = (s: string): OrderStatus => {
      switch (s) {
        case 'PendingPayment':
          return 'Sipariş alındı';
        case 'Paid':
          return 'Sipariş onaylandı';
        case 'Preparing':
          return 'Üretimde';
        case 'ReadyToShip':
          return 'Hazırlandı';
        case 'Shipped':
          return 'Kargoya verildi';
        case 'Delivered':
          return 'Teslim edildi';
        case 'Cancelled':
          return 'İptal edildi';
        case 'ReturnRequested':
        case 'Returned':
        case 'Refunded':
          return 'İade tamamlandı';
        default:
          return 'Sipariş alındı';
      }
    };
    return backendOrders.map((so) => {
      const mappedStatus = mapBackendStatus(so.status);
      const netProdKurus = Math.max(0, so.subtotalKurus - so.discountKurus);
      const payableKurus = Math.max(0, netProdKurus + so.shippingKurus);
      const subOrder: SubOrder = {
        id: so.id,
        subOrderNumber: so.subOrderNumber,
        masterOrderId: so.masterOrderId,
        storeId: so.storeId,
        storeName: activeStore.storeName,
        artisanName: activeStore.artisanName,
        artisanCity: activeStore.city,
        artisanPortrait: activeStore.profileImage,
        status: mappedStatus,
        productionStatus: mappedStatus === 'Üretimde' ? 'Üretimde' : 'Tamamlandı',
        shippingStatus:
          mappedStatus === 'Teslim edildi'
            ? 'Teslim edildi'
            : mappedStatus === 'Kargoya verildi'
              ? 'Kargoya verildi'
              : 'Kargo planlanıyor',
        isConsolidatedShipment: false,
        craftPrepLabel: '3–5 iş günü',
        shippingTimeLabel: '1–2 iş günü',
        estimatedDeliveryDate: '3–5 iş günü',
        shippingFee: Math.round(so.shippingKurus / 100),
        discountShare: Math.round(so.discountKurus / 100),
        subtotal: Math.round(so.subtotalKurus / 100),
        total: Math.round(payableKurus / 100),
        carrierName: so.carrierName ?? 'Anlaşmalı Kargo',
        trackingCode: so.trackingCode ?? undefined,
        items: so.items.map((it) => ({
          id: it.id,
          productId: it.productId,
          productTitle: it.productTitle,
          productImage: '',
          categoryLabel: '',
          subCraft: '',
          unitPrice: Math.round(it.unitPriceKurus / 100),
          unitPriceKurus: it.unitPriceKurus,
          quantity: it.quantity,
          returnedQuantity: 0,
          lineTotal: Math.round(it.lineTotalKurus / 100),
          lineTotalKurus: it.lineTotalKurus,
          discountShareKurus: 0,
          netRevenueKurus: it.lineTotalKurus,
          platformCommissionKurus: 0,
          vendorNetPayoutKurus: it.lineTotalKurus,
          itemStatus: 'Aktif',
          deliveryDays: 3,
          productionType: 'Hazır ürün',
          craftPrepTime: '',
          shippingTime: '',
          selectedColor: it.variantName ?? undefined,
        })),
        financials: {
          subtotalKurus: so.subtotalKurus,
          discountShareKurus: so.discountKurus,
          netProductRevenueKurus: netProdKurus,
          shippingFeeKurus: so.shippingKurus,
          platformCommissionRate: 0.1,
          platformCommissionKurus: so.commissionKurus,
          vendorNetPayoutKurus: so.vendorNetKurus,
          payableTotalKurus: payableKurus,
          cancelledAmountKurus: 0,
          refundedAmountKurus: so.refundedKurus,
          adjustedSubtotalKurus: Math.max(0, so.subtotalKurus - so.refundedKurus),
          adjustedDiscountShareKurus: so.discountKurus,
          adjustedShippingFeeKurus: so.shippingKurus,
          adjustedPlatformCommissionKurus: so.commissionKurus,
          adjustedVendorNetPayoutKurus: so.vendorNetKurus,
          adjustedPayableTotalKurus: Math.max(0, payableKurus - so.refundedKurus),
        },
        statusHistory: [],
        afterSalesRequests: [],
      };
      const masterOrder: MasterOrder = {
        id: so.masterOrderId,
        orderNumber: so.subOrderNumber,
        createdAt: so.createdAtUtc,
        isDemoSample: false,
        demoSourceLabel: 'Gerçek API Siparişi',
        shippingAddress: {
          id: 'addr-backend',
          title: 'Teslimat Adresi',
          fullName: 'Müşteri',
          phone: '',
          city: '',
          district: '',
          addressLine: 'Kayıtlı Teslimat Adresi',
          postalCode: '',
          isDefault: true,
          isDefaultBilling: true,
        },
        invoiceInfo: {
          sameAsShipping: true,
          invoiceType: 'individual',
          fullNameOrTitle: 'Müşteri',
          taxOrIdNumber: '',
          city: '',
          district: '',
          addressLine: 'Kayıtlı Teslimat Adresi',
        },
        paymentMethod: 'credit-card',
        paymentGateway: {
          adapterId: 'demo-adapter',
          provider: 'demo-placeholder',
          status: 'demo_simulated',
          scenario: 'success',
          methodLabel: 'Backend',
          transactionRef: so.masterOrderId,
          currency: 'TRY',
          authorizedAmountKurus: payableKurus,
          integrationNote: 'Backend API Siparişi',
        },
        subOrders: [subOrder],
        subtotal: Math.round(so.subtotalKurus / 100),
        shippingTotal: Math.round(so.shippingKurus / 100),
        discountTotal: Math.round(so.discountKurus / 100),
        grandTotal: Math.round(payableKurus / 100),
        financials: {
          originalSubtotalKurus: so.subtotalKurus,
          originalShippingTotalKurus: so.shippingKurus,
          originalDiscountTotalKurus: so.discountKurus,
          originalGrandTotalKurus: payableKurus,
          platformCommissionRate: 0.1,
          originalPlatformCommissionKurus: so.commissionKurus,
          originalVendorNetPayoutKurus: so.vendorNetKurus,
          cancelledTotalKurus: 0,
          refundedTotalKurus: so.refundedKurus,
          adjustedSubtotalKurus: so.subtotalKurus,
          adjustedShippingTotalKurus: so.shippingKurus,
          adjustedDiscountTotalKurus: so.discountKurus,
          adjustedPlatformCommissionKurus: so.commissionKurus,
          adjustedVendorNetPayoutKurus: so.vendorNetKurus,
          adjustedGrandTotalKurus: Math.max(0, payableKurus - so.refundedKurus),
        },
      };
      return { masterOrder, subOrder };
    });
  }, [backendOrders, activeStore]);

  const storeOrders = useMemo(
    () =>
      USE_BACKEND_VENDOR
        ? backendMappedOrders
        : activeStoreIdSafe
          ? extractVendorSubOrders(combinedOrders, activeStoreIdSafe)
          : [],
    [backendMappedOrders, combinedOrders, activeStoreIdSafe]
  );
  const storeProducts = useMemo(
    () =>
      USE_BACKEND_VENDOR
        ? backendProductDtos.map(mapBackendProductToFrontend)
        : activeStoreIdSafe
          ? products.filter((p) => p.storeId === activeStoreIdSafe)
          : [],
    [backendProductDtos, products, activeStoreIdSafe]
  );
  const storeTasks = useMemo(
    () => (activeStoreIdSafe ? tasks.filter((t) => t.storeId === activeStoreIdSafe) : []),
    [tasks, activeStoreIdSafe]
  );
  const storeConversations = useMemo(
    () => (activeStoreIdSafe ? conversations.filter((c) => c.storeId === activeStoreIdSafe) : []),
    [conversations, activeStoreIdSafe]
  );
  const storeQuotes = useMemo(() => {
    if (!activeStoreIdSafe) return [];
    const map = new Map<string, BulkQuoteRequest>();
    for (const q of [...customerBulkQuotes, ...vendorExtraQuotes]) {
      if (q.storeId === activeStoreIdSafe && !map.has(q.id)) {
        map.set(q.id, q);
      }
    }
    return Array.from(map.values());
  }, [customerBulkQuotes, vendorExtraQuotes, activeStoreIdSafe]);

  const storePayouts = useMemo(
    () => (activeStoreIdSafe ? payouts.filter((p) => p.storeId === activeStoreIdSafe) : []),
    [payouts, activeStoreIdSafe]
  );
  const storeReviews = useMemo(
    () => (activeStoreIdSafe ? reviews.filter((r) => r.storeId === activeStoreIdSafe) : []),
    [reviews, activeStoreIdSafe]
  );
  const storeAnnouncements = announcementsByStore[activeStoreIdSafe] || [];

  const mapFrontendStatusToBackendTarget = (nextStatus: OrderStatus): string => {
    switch (nextStatus) {
      case 'Üretimde':
        return 'Preparing';
      case 'Hazırlandı':
        return 'ReadyToShip';
      case 'Kargoya verildi':
        return 'Shipped';
      case 'Teslim edildi':
        return 'Delivered';
      case 'İptal edildi':
        return 'Cancelled';
      default:
        return 'Preparing';
    }
  };

  // Unified Order Mutators (sync back to customerOrders if owned by customer!)
  const handleUpdateOrderStatus = (
    masterOrderId: string,
    subOrderId: string,
    nextStatus: OrderStatus,
    note?: string
  ) => {
    if (USE_BACKEND_VENDOR) {
      const targetStatus = mapFrontendStatusToBackendTarget(nextStatus);
      void transitionVendorOrderApi(subOrderId, { targetStatus, note })
        .then((updated) => {
          setBackendOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
          notifyVendor(`Sipariş durumu “${nextStatus}” olarak güncellendi.`);
        })
        .catch((err) => {
          notifyVendor(
            err instanceof ArastaApiError
              ? err.message
              : 'Sipariş durum geçişi backend tarafından reddedildi.'
          );
        });
      return;
    }
    const customerTarget = customerOrders.find((o) => o.id === masterOrderId);
    if (customerTarget) {
      const updated = applyAuthorizedSubOrderStatusChange(
        customerTarget,
        subOrderId,
        nextStatus,
        'vendor',
        note
      );
      onUpdateCustomerOrder(updated);
    } else {
      setVendorDemoOrders((prev) =>
        prev.map((o) =>
          o.id === masterOrderId
            ? applyAuthorizedSubOrderStatusChange(
                o,
                subOrderId,
                nextStatus,
                'vendor',
                note
              )
            : o
        )
      );
    }
    // Keep linked ProductionTask stage synchronized with order status
    if (
      nextStatus === 'Üretimde' ||
      nextStatus === 'Hazırlandı' ||
      nextStatus === 'Kargoya verildi' ||
      nextStatus === 'Teslim edildi' ||
      nextStatus === 'İptal edildi'
    ) {
      const syncedStage: ProductionTask['stage'] =
        nextStatus === 'Üretimde'
          ? 'Üretimde'
          : nextStatus === 'Hazırlandı'
            ? 'Kalite Kontrol'
            : 'Tamamlandı';
      setTasks((prev) =>
        prev.map((t) =>
          t.subOrderId === subOrderId
            ? {
                ...t,
                stage: syncedStage,
                isDelayed: syncedStage === 'Tamamlandı' ? false : t.isDelayed,
              }
            : t
        )
      );
    }

    notifyVendor(`Sipariş durumu “${nextStatus}” olarak güncellendi.`);
  };

  const handleUpdateShipping = (
    masterOrderId: string,
    subOrderId: string,
    carrierName: string,
    trackingCode: string,
    markAsShipped = false
  ) => {
    if (USE_BACKEND_VENDOR) {
      void transitionVendorOrderApi(subOrderId, {
        targetStatus: markAsShipped ? 'Shipped' : 'ReadyToShip',
        carrierName,
        trackingCode,
      })
        .then((updated) => {
          setBackendOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
          notifyVendor(
            markAsShipped
              ? `Kargo çıkışı onaylandı · Takip: ${trackingCode}`
              : 'Kargo ve takip bilgileri kaydedildi.'
          );
        })
        .catch((err) => {
          notifyVendor(
            err instanceof ArastaApiError ? err.message : 'Kargo bilgisi güncellenemedi.'
          );
        });
      return;
    }
    const customerTarget = customerOrders.find((o) => o.id === masterOrderId);
    if (customerTarget) {
      const updated = updateSubOrderShippingInfo(
        customerTarget,
        subOrderId,
        carrierName,
        trackingCode,
        markAsShipped
      );
      onUpdateCustomerOrder(updated);
    } else {
      setVendorDemoOrders((prev) =>
        prev.map((o) =>
          o.id === masterOrderId
            ? updateSubOrderShippingInfo(
                o,
                subOrderId,
                carrierName,
                trackingCode,
                markAsShipped
              )
            : o
        )
      );
    }
    if (markAsShipped) {
      setTasks((prev) =>
        prev.map((t) =>
          t.subOrderId === subOrderId
            ? { ...t, stage: 'Tamamlandı', isDelayed: false }
            : t
        )
      );
    }
    notifyVendor(
      markAsShipped
        ? `Kargo çıkışı onaylandı · Takip: ${trackingCode}`
        : 'Kargo ve takip bilgileri kaydedildi.'
    );
  };

  const handleUpdateQuote = (
    quoteId: string,
    patch: Partial<BulkQuoteRequest>
  ) => {
    const isCustomerQuote = customerBulkQuotes.some((q) => q.id === quoteId);
    if (isCustomerQuote) {
      onUpdateCustomerBulkQuote(quoteId, patch);
    } else {
      setVendorExtraQuotes((prev) =>
        prev.map((q) => (q.id === quoteId ? { ...q, ...patch } : q))
      );
    }
    notifyVendor(
      patch.status
        ? `Özel teklif durumu “${patch.status}” olarak güncellendi.`
        : 'Özel teklif detayları kaydedildi.'
    );
  };

  const handleConvertQuoteToOrder = (quote: BulkQuoteRequest) => {
    const matchedProd = products.find((p) => p.id === quote.productId);
    const createdOrder = createMasterOrderFromAcceptedQuote({
      quote,
      artisanPortrait: activeStore.profileImage,
      categoryLabel: matchedProd?.categoryLabel || 'Özel Tasarım ve Hediyeler',
      subCraft: matchedProd?.subCraft || activeStore.specialty,
    });

    setVendorDemoOrders((prev) => [createdOrder, ...prev]);

    handleUpdateQuote(quote.id, {
      status: 'Siparişe dönüştürüldü',
      convertedOrderNumber: createdOrder.orderNumber,
    });

    // Also schedule it automatically on Production Calendar
    const newTask: ProductionTask = {
      id: `pt-quote-${Date.now()}`,
      storeId: activeStore.id,
      orderNumber: createdOrder.orderNumber,
      subOrderId: createdOrder.subOrders[0]?.id,
      productTitle: `${quote.productTitle} (${quote.packQty} Adet)`,
      customerName: quote.customerName,
      scheduledDate: '2026-12-23',
      dueDate: quote.requestedDeliveryDate || '2027-01-05',
      craftHours: Math.max(4, Math.round(quote.packQty / 10)),
      capacityUnits: 2,
      stage: 'Planlandı',
      note: `Tekliften (${quote.requestNumber}) dönüştürülen özel üretim.`,
    };
    setTasks((prev) => [newTask, ...prev]);
    notifyVendor(
      `${quote.requestNumber} siparişe dönüştürüldü (${createdOrder.orderNumber}) ve Üretim Takvimine eklendi.`
    );
  };

  const handleOpenMessageForOrder = (
    orderNumber: string,
    customerName: string,
    productTitle: string
  ) => {
    const existing = conversations.find(
      (c) => c.storeId === activeStore.id && c.orderNumber === orderNumber
    );
    if (existing) {
      setSelectedConversationId(existing.id);
    } else {
      const created: VendorConversation = {
        id: `conv-${Date.now()}`,
        storeId: activeStore.id,
        orderNumber,
        customerName,
        customerCity: 'Türkiye',
        productTitle,
        unreadCount: 0,
        lastMessageAt: 'Az önce',
        messages: [
          {
            id: `m-init-${Date.now()}`,
            sender: 'vendor',
            text: `Merhaba ${customerName}, ${orderNumber} numaralı siparişinizle ilgili iletişime geçiyoruz.`,
            timestamp: '21 Aralık 2026 · Az önce',
          },
        ],
      };
      setConversations((prev) => [created, ...prev]);
      setSelectedConversationId(created.id);
    }
    setActiveSection('messages');
  };

  const handleNavigate = (section: VendorSectionId) => {
    if (section === 'add-product') {
      setEditingProduct(null);
    }
    if (section === 'orders') {
      setSelectedSubOrderId(null);
    }
    setActiveSection(section);
    setMobileDrawerOpen(false);
    setActiveFooterPopover(null);
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Badge counts for left sidebar & footer notifications
  const pendingOrdersBadge = storeOrders.filter((r) =>
    ['Sipariş alındı', 'Sipariş onaylandı', 'Üretim bekliyor'].includes(
      r.subOrder.status
    )
  ).length;
  const unreadMessagesBadge = storeConversations.reduce(
    (s, c) => s + c.unreadCount,
    0
  );
  const openQuotesBadge = storeQuotes.filter((q) =>
    ['Teklif talebi alındı', 'Üretici inceliyor'].includes(q.status)
  ).length;
  const delayedTasksBadge = storeTasks.filter(
    (t) => t.isDelayed && t.stage !== 'Tamamlandı'
  ).length;
  const totalNotificationsCount =
    pendingOrdersBadge + unreadMessagesBadge + delayedTasksBadge + openQuotesBadge;

  const formattedDateDesktop = nowDate.toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const formattedTime = nowDate.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const getBadgeCount = (id: VendorSectionId): number => {
    if (id === 'orders') return pendingOrdersBadge;
    if (id === 'messages') return unreadMessagesBadge;
    if (id === 'custom-quotes') return openQuotesBadge;
    return 0;
  };

  const activeNavMeta =
    NAV_ITEMS.find((n) => n.id === activeSection) || NAV_ITEMS[0];

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full bg-[#20201F] text-[#F5F0E8] select-none">
      {/* Brand + Collapse Header */}
      <div className="h-16 px-4 border-b border-[#34312C] flex items-center justify-between gap-2 shrink-0">
        {(!sidebarCollapsed || isMobile) && (
          <div className="min-w-0">
            <span className="font-editorial text-xl font-semibold tracking-[0.14em] text-[#F5F0E8] block leading-none">
              ARASTA
            </span>
            <span className="text-[10px] uppercase tracking-[0.16em] text-[#A58B68] font-semibold mt-1 block">
              Üretici Paneli
            </span>
          </div>
        )}
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(false)}
            aria-label="Menüyü kapat"
            className="w-9 h-9 rounded-[6px] flex items-center justify-center text-[#D5C6AE] hover:bg-[#34312C]"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Menüyü genişlet' : 'Menüyü daralt'}
            className="w-8 h-8 rounded-[6px] flex items-center justify-center text-[#D5C6AE] hover:bg-[#34312C] mx-auto"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

      {/* Active Store Compact Identity */}
      {(!sidebarCollapsed || isMobile) && (
        <div className="px-4 py-3.5 border-b border-[#34312C] flex items-center gap-3 shrink-0">
          <MediaFrame
            src={activeStore.profileImage}
            alt={activeStore.artisanName}
            className="w-9 h-9 rounded-[6px] border border-[#A58B68]/50 shrink-0"
          />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#F5F0E8] truncate">
              {activeStore.storeName}
            </p>
            <p className="text-[11px] text-[#D5C6AE]/75 truncate">
              {activeStore.artisanName} · {activeStore.city}
            </p>
          </div>
        </div>
      )}

      {/* 14 Navigation Links */}
      <nav
        aria-label="Üretici yönetim menüsü"
        className="flex-1 min-h-0 overflow-y-auto px-2.5 py-3 space-y-4"
      >
        {NAV_GROUPS.map((group) => {
          const items = NAV_ITEMS.filter((i) => i.group === group);
          return (
            <div key={group}>
              {(!sidebarCollapsed || isMobile) && (
                <p className="px-2.5 pb-1.5 text-[10px] uppercase tracking-[0.14em] text-[#A58B68] font-semibold">
                  {group}
                </p>
              )}
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  const badge = getBadgeCount(item.id);
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleNavigate(item.id)}
                        title={sidebarCollapsed && !isMobile ? item.label : undefined}
                        className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-[6px] text-xs font-medium transition-colors ${
                          active
                            ? 'bg-[#A58B68] text-[#20201F] font-semibold'
                            : 'text-[#D5C6AE] hover:bg-[#34312C] hover:text-[#F5F0E8]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              active ? 'text-[#20201F]' : 'text-[#A58B68]'
                            }`}
                            strokeWidth={1.75}
                          />
                          {(!sidebarCollapsed || isMobile) && (
                            <span className="truncate">{item.label}</span>
                          )}
                        </span>
                        {(!sidebarCollapsed || isMobile) && badge > 0 && (
                          <span
                            className={`tabular-nums px-1.5 py-0.5 rounded-[4px] text-[10px] font-semibold ${
                              active
                                ? 'bg-[#20201F] text-[#F5F0E8]'
                                : 'bg-[#34312C] text-[#F5F0E8]'
                            }`}
                          >
                            {badge}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      {/* Bottom Return to Marketplace CTA */}
      <div className="p-3 border-t border-[#34312C] shrink-0">
        <button
          type="button"
          onClick={onExitVendorPanel}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-[6px] bg-[#34312C] text-[#F5F0E8] hover:bg-[#A58B68] hover:text-[#20201F] text-xs font-semibold transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
          {(!sidebarCollapsed || isMobile) && <span>Müşteri Çarşısına Dön</span>}
        </button>
      </div>
    </div>
  );

  if (USE_BACKEND_VENDOR && backendLoadState === 'loading') {
    return (
      <div className="min-h-screen bg-[#F5F0E8] text-[#20201F] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-[8px] border border-[#D9CEBE] bg-[#FFFFFF] p-8 text-center space-y-3">
          <p className="text-sm font-semibold">Üretici paneli verileri yükleniyor...</p>
        </div>
      </div>
    );
  }

  if (USE_BACKEND_VENDOR && (backendLoadState === 'error' || !activeStore)) {
    return (
      <div className="min-h-screen bg-[#F5F0E8] text-[#20201F] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-[8px] border border-[#D9CEBE] bg-[#FFFFFF] p-8 text-center space-y-4">
          <h1 className="text-xl font-bold">Üretici Mağazası Erişimi</h1>
          <p className="text-sm text-[#6B6257]">
            {backendLoadError ||
              'Gerçek backend modunda üretici mağazanız doğrulanamadı veya henüz mağaza kaydınız bulunmuyor.'}
          </p>
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => void loadBackendVendorWorkspace()}
              className="px-4 py-2.5 rounded-[8px] border border-[#D5C6AE] text-xs font-semibold hover:border-[#20201F]"
            >
              Tekrar Dene
            </button>
            <button
              type="button"
              onClick={onExitVendorPanel}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[8px] bg-[#20201F] text-[#F5F0E8] text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Müşteri Çarşısına Dön</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!activeStore) {
    return (
      <div className="min-h-screen bg-[#F5F0E8] text-[#20201F] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-[8px] border border-[#D9CEBE] bg-[#FFFFFF] p-8 text-center space-y-4">
          <h1 className="text-xl font-bold">Henüz aktif üretici mağazanız yok</h1>
          <p className="text-sm text-[#6B6257]">
            Gerçek katalog modunda mağaza kaydınız oluşturulduğunda sipariş, ürün ve hakediş yönetimi burada görünecektir.
          </p>
          <button
            type="button"
            onClick={onExitVendorPanel}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[8px] bg-[#20201F] text-[#F5F0E8] text-xs font-semibold hover:opacity-90 transition-opacity"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Müşteri Çarşısına Dön</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-dvh w-full overflow-hidden bg-[#F5F0E8] text-[#20201F] flex">
      {/* Desktop & Tablet Fixed / Collapsible Left Sidebar */}
      <aside
        className={`hidden md:flex flex-col h-full shrink-0 border-r border-[#34312C] z-30 transition-[width] duration-200 ${
          sidebarCollapsed ? 'w-[68px]' : 'w-64'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Navigation Drawer (< 768px) */}
      {mobileDrawerOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#20201F]/60"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Workspace Column — Independent Header + Scrolling Content + Fixed Footer */}
      <div className="flex-1 min-w-0 min-h-0 h-full flex flex-col overflow-hidden relative">
        {/* Pinned Top Utility Header */}
        <header className="shrink-0 z-20 h-16 bg-[#FFFDF9]/95 backdrop-blur-sm border-b border-[#D5C6AE] px-4 sm:px-6 lg:px-7 xl:px-8 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Yönetim menüsünü aç"
              className="md:hidden w-9 h-9 rounded-[6px] border border-[#D5C6AE] flex items-center justify-center text-[#20201F] shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>

            {/* Breadcrumbs */}
            <div className="flex items-center gap-1.5 text-xs min-w-0">
              <span className="hidden sm:inline text-[#34312C]/70 font-medium truncate">
                Üretici Paneli
              </span>
              <ChevronRight className="hidden sm:inline w-3.5 h-3.5 text-[#A58B68] shrink-0" />
              <span className="font-semibold text-[#20201F] truncate">
                {activeNavMeta.label}
              </span>
            </div>
          </div>

          {/* Right Controls: Active Vendor Switcher + Primary Actions */}
          <div className="flex items-center gap-2 shrink-0 min-w-0">
            <select
              value={activeStore.id}
              onChange={(e) => {
                setActiveStoreId(e.target.value);
                setSelectedSubOrderId(null);
                setSelectedConversationId(null);
                setEditingProduct(null);
                setActiveFooterPopover(null);
                markPanelUpdated();
              }}
              aria-label="Aktif demo üretici mağazasını değiştir"
              className="w-full max-w-[148px] sm:max-w-[230px] lg:max-w-[260px] px-2.5 py-2 rounded-[6px] bg-[#F5F0E8] border border-[#D5C6AE] text-xs font-semibold text-[#20201F] truncate focus:outline-none focus:border-[#A58B68]"
            >
              {flagshipStores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.storeName}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => onPreviewStorefront(activeStore.id)}
              className="hidden lg:inline-flex items-center gap-1.5 px-3 py-2 rounded-[6px] border border-[#D5C6AE] bg-[#FFFDF9] text-xs font-semibold text-[#20201F] hover:border-[#20201F] whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#A58B68]" />
              <span>Mağazayı Önizle</span>
            </button>

            <button
              type="button"
              onClick={() => handleNavigate('add-product')}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-[6px] bg-[#20201F] text-[#F5F0E8] text-xs font-semibold hover:bg-[#34312C] whitespace-nowrap shrink-0"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Ürün Ekle</span>
            </button>
          </div>
        </header>

        {/* Independent Vertically Scrollable Main Area (Bottom Padding Clears Fixed Footer) */}
        <main
          ref={mainScrollRef}
          className="flex-1 min-h-0 w-full min-w-0 overflow-y-auto overflow-x-hidden px-4 pt-5 pb-16 sm:px-6 sm:pt-6 lg:px-7 xl:px-8 lg:pt-7 sm:pb-16"
        >
          {activeSection === 'overview' && (
            USE_BACKEND_VENDOR && backendDashboard ? (
              <VendorBackendOverviewPanel
                dashboard={backendDashboard}
                onNavigate={handleNavigate}
              />
            ) : (
              <VendorOverviewView
                store={activeStore}
                vendorOrders={storeOrders}
                products={storeProducts}
                tasks={storeTasks}
                conversations={storeConversations}
                quotes={storeQuotes}
                reviews={storeReviews}
                settings={activeSettings}
                onNavigate={handleNavigate}
                onSelectOrder={(subOrderId) => {
                  setSelectedSubOrderId(subOrderId);
                  setActiveSection('orders');
                }}
                onSelectConversation={(convId) => {
                  setSelectedConversationId(convId);
                  setActiveSection('messages');
                }}
              />
            )
          )}

          {activeSection === 'orders' && (
            <VendorOrdersView
              store={activeStore}
              vendorOrders={storeOrders}
              products={storeProducts}
              tasks={storeTasks}
              settings={activeSettings}
              initialSelectedSubOrderId={selectedSubOrderId}
              onClearInitialSelection={() => setSelectedSubOrderId(null)}
              onUpdateOrderStatus={handleUpdateOrderStatus}
              onUpdateShippingInfo={handleUpdateShipping}
              onOpenMessageForOrder={handleOpenMessageForOrder}
            />
          )}

          {activeSection === 'shipping' && (
            <VendorShippingView
              store={activeStore}
              vendorOrders={storeOrders}
              settings={activeSettings}
              onUpdateShippingInfo={handleUpdateShipping}
              onUpdateSettings={(next) =>
                setSettingsByStore((prev) => ({
                  ...prev,
                  [activeStore.id]: next,
                }))
              }
              onNotify={notifyVendor}
            />
          )}

          {activeSection === 'products' && (
            <div className="space-y-4">
              {USE_BACKEND_VENDOR && backendProductDtos.some((p) => p.moderationStatus === 'Rejected' || p.moderationStatus === 'Draft') && (
                <div className="rounded-[8px] border border-[#D5C6AE] bg-[#FFFDF9] p-4 space-y-2 text-xs">
                  <p className="font-semibold text-[#20201F]">
                    Taslak ve Moderasyon Durumları (Backend)
                  </p>
                  <div className="space-y-1.5">
                    {backendProductDtos
                      .filter((p) => p.moderationStatus !== 'Published')
                      .map((bp) => (
                        <div
                          key={bp.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-1.5 border-t border-[#D5C6AE]/50"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-[#20201F]">{bp.title}</span>{' '}
                            <span className="px-2 py-0.5 rounded-[4px] bg-[#F5F0E8] border border-[#D5C6AE] text-[10px] font-semibold">
                              {bp.moderationStatus}
                            </span>
                            {bp.rejectionReason && (
                              <p className="text-[11px] text-[#B91C1C] mt-0.5">
                                Red Gerekçesi: {bp.rejectionReason}
                              </p>
                            )}
                          </div>
                          {(bp.moderationStatus === 'Draft' || bp.moderationStatus === 'Rejected') && (
                            <button
                              type="button"
                              onClick={() => {
                                void submitVendorProductModerationApi(bp.id)
                                  .then((updated) => {
                                    setBackendProductDtos((prev) =>
                                      prev.map((x) => (x.id === updated.id ? updated : x))
                                    );
                                    notifyVendor(`“${bp.title}” moderasyona gönderildi.`);
                                  })
                                  .catch((err) => {
                                    notifyVendor(
                                      err instanceof ArastaApiError
                                        ? err.message
                                        : 'Moderasyona gönderilemedi.'
                                    );
                                  });
                              }}
                              className="px-3 py-1 rounded-[6px] bg-[#20201F] text-[#F5F0E8] text-[11px] font-semibold"
                            >
                              Moderasyona Gönder
                            </button>
                          )}
                        </div>
                      ))}
                  </div>
                </div>
              )}
              <VendorProductsView
                products={storeProducts}
                collections={activeStore.collections}
                onAddNew={() => {
                  setEditingProduct(null);
                  setActiveSection('add-product');
                }}
                onEditProduct={(prod) => {
                  setEditingProduct(prod);
                  setActiveSection('add-product');
                }}
                onQuickUpdateProduct={(productId, patch) => {
                  const target = storeProducts.find((p) => p.id === productId);
                  if (!target) return;
                  onUpsertProduct({ ...target, ...patch }, true);
                }}
                onDuplicateProduct={(prod) => {
                  const copy: Product = {
                    ...prod,
                    id: `prod-copy-${Date.now()}`,
                    title: `${prod.title} (Kopya)`,
                    listingStatus: 'Taslak',
                  };
                  onUpsertProduct(copy, false);
                  notifyVendor(`“${prod.title}” taslak olarak çoğaltıldı.`);
                }}
                onDeleteProduct={(productId) => {
                  onDeleteProduct(productId);
                }}
              />
            </div>
          )}

          {activeSection === 'add-product' && (
            <VendorProductFormView
              store={activeStore}
              editingProduct={editingProduct}
              onSaveProduct={(prod, isEdit) => {
                if (USE_BACKEND_VENDOR && backendStoreDto) {
                  const catId =
                    backendCategoryIdBySlug.get(prod.categorySlug) ??
                    backendStoreDto.primaryCategoryId;
                  const payload = {
                    storeId: backendStoreDto.id,
                    categoryId: catId,
                    title: prod.title,
                    shortDescription: prod.productionNote || prod.description.slice(0, 140),
                    description: prod.description,
                    subCraft: prod.subCraft,
                    material: prod.material,
                    dimensions: prod.dimensions,
                    productionTime: prod.craftPrepTime,
                    productionType: 'ReadyToShip',
                    deliverySpeed:
                      prod.deliverySpeed === 'week'
                        ? 'Week'
                        : prod.deliverySpeed === 'custom'
                          ? 'Custom'
                          : 'Fast',
                    deliveryDays: prod.deliveryDays,
                    stockPolicy: 'TrackInventory',
                    priceKurus: Math.round(prod.price * 100),
                    initialStock: prod.stock ?? 10,
                  };
                  const op =
                    isEdit &&
                    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
                      prod.id
                    )
                      ? updateVendorProductApi(prod.id, payload)
                      : createVendorProductApi(payload);
                  void op
                    .then(async (saved) => {
                      if (prod.gallery && prod.gallery.length > 0) {
                        const synced = await syncBackendProductImages(
                          saved.id,
                          prod.gallery.map((g, idx) => ({
                            mediaAssetId: g.mediaAssetId ?? null,
                            url: g.src,
                            altText: g.caption || saved.title,
                            imageType: g.type,
                            displayOrder: idx,
                            isPrimary: idx === 0,
                          }))
                        );
                        setBackendProductDtos((prev) => [
                          synced,
                          ...prev.filter((x) => x.id !== synced.id),
                        ]);
                      } else {
                        setBackendProductDtos((prev) => [
                          saved,
                          ...prev.filter((x) => x.id !== saved.id),
                        ]);
                      }
                      notifyVendor(`“${saved.title}” backend üzerinde kaydedildi.`);
                      setEditingProduct(null);
                      setActiveSection('products');
                    })
                    .catch((err) => {
                      notifyVendor(
                        err instanceof ArastaApiError
                          ? err.message
                          : 'Ürün backend kaydı başarısız.'
                      );
                    });
                  return;
                }
                onUpsertProduct(prod, isEdit);
                setEditingProduct(null);
                setActiveSection('products');
              }}
              onCancel={() => {
                setEditingProduct(null);
                setActiveSection('products');
              }}
            />
          )}

          {activeSection === 'calendar' && (
            <VendorCalendarView
              storeId={activeStore.id}
              tasks={storeTasks}
              settings={activeSettings}
              onUpdateCapacity={(cap) => {
                setSettingsByStore((prev) => ({
                  ...prev,
                  [activeStore.id]: {
                    ...activeSettings,
                    dailyProductionCapacity: cap,
                  },
                }));
                notifyVendor(`Günlük üretim kapasitesi ${cap} iş birimi olarak güncellendi.`);
              }}
              onUpdateTask={(taskId, patch) => {
                setTasks((prev) =>
                  prev.map((t) => (t.id === taskId ? { ...t, ...patch } : t))
                );
                notifyVendor('Üretim takvimi güncellendi.');
              }}
              onAddTask={(newTask) => {
                setTasks((prev) => [newTask, ...prev]);
                notifyVendor(`“${newTask.productTitle}” üretim takvimine eklendi.`);
              }}
            />
          )}

          {activeSection === 'custom-quotes' && (
            <VendorQuotesView
              quotes={storeQuotes}
              onUpdateQuote={handleUpdateQuote}
              onConvertQuoteToOrder={handleConvertQuoteToOrder}
            />
          )}

          {activeSection === 'collections' && (
            <VendorCollectionsView
              store={activeStore}
              products={storeProducts}
              onCreateCollection={(storeId, col) => {
                onCreateCollection(storeId, col);
                notifyVendor(`“${col.name}” koleksiyonu oluşturuldu ve vitrine eklendi.`);
              }}
              onDeleteCollection={(storeId, colId, colName) => {
                onDeleteCollection(storeId, colId, colName);
                notifyVendor(`“${colName}” koleksiyonu kaldırıldı.`);
              }}
            />
          )}

          {activeSection === 'my-store' && (
            USE_BACKEND_VENDOR && backendStoreDto ? (
              <VendorBackendStorePanel
                storeDto={backendStoreDto}
                onStoreUpdated={(next) => setBackendStoreDto(next)}
                onNotify={notifyVendor}
              />
            ) : (
              <VendorMyStoreView
                store={activeStore}
                announcements={storeAnnouncements}
                onUpdateStore={(storeId, patch) => {
                  onUpdateStore(storeId, patch);
                  notifyVendor('Mağaza profili ve vitrin görselleri güncellendi.');
                }}
                onUpdateAnnouncements={(next) => {
                  setAnnouncementsByStore((prev) => ({
                    ...prev,
                    [activeStore.id]: next,
                  }));
                  notifyVendor('Mağaza duyuruları güncellendi.');
                }}
                onPreviewStore={() => onPreviewStorefront(activeStore.id)}
              />
            )
          )}

          {activeSection === 'story' && (
            <VendorStoryView
              store={activeStore}
              onUpdateStore={(storeId, patch) => {
                onUpdateStore(storeId, patch);
                notifyVendor('Atölye hikâyesi, galeri ve video bilgileri güncellendi.');
              }}
            />
          )}

          {activeSection === 'messages' && (
            <VendorMessagesView
              conversations={storeConversations}
              initialConversationId={selectedConversationId}
              onSendMessage={(convId, text, imageUrl, imageCaption) => {
                setConversations((prev) =>
                  prev.map((c) =>
                    c.id === convId
                      ? {
                          ...c,
                          lastMessageAt: 'Az önce',
                          messages: [
                            ...c.messages,
                            {
                              id: `msg-${Date.now()}`,
                              sender: 'vendor',
                              text,
                              timestamp: '21 Aralık 2026 · Az önce',
                              imageUrl,
                              imageCaption,
                            },
                          ],
                        }
                      : c
                  )
                );
                notifyVendor('Mesajınız müşteriye iletildi.');
              }}
              onMarkRead={(convId) => {
                setConversations((prev) =>
                  prev.map((c) =>
                    c.id === convId ? { ...c, unreadCount: 0 } : c
                  )
                );
              }}
            />
          )}

          {activeSection === 'finance' && (
            <VendorFinanceView
              store={activeStore}
              vendorOrders={storeOrders}
              payouts={storePayouts}
              onNotify={notifyVendor}
            />
          )}

          {activeSection === 'reviews' && (
            <VendorReviewsView
              reviews={storeReviews}
              onReplyReview={(reviewId, replyText) => {
                setReviews((prev) =>
                  prev.map((r) =>
                    r.id === reviewId
                      ? {
                          ...r,
                          vendorReply: replyText,
                          vendorReplyDate: '21 Aralık 2026',
                        }
                      : r
                  )
                );
                notifyVendor('Değerlendirmeye üretici yanıtınız yayınlandı.');
              }}
            />
          )}

          {activeSection === 'settings' && (
            <VendorSettingsView
              settings={activeSettings}
              onSaveSettings={(next) => {
                setSettingsByStore((prev) => ({
                  ...prev,
                  [activeStore.id]: next,
                }));
                notifyVendor('Atölye ayarları kaydedildi.');
              }}
            />
          )}
        </main>

        {/* Click-Away Backdrop for Footer Popovers */}
        {activeFooterPopover && (
          <div
            className="fixed inset-0 z-30"
            onClick={() => setActiveFooterPopover(null)}
          />
        )}

        {/* Fixed Bottom Utility Footer Bar — Offset Exactly by Sidebar Width */}
        <footer
          aria-label="Üretici paneli durum ve araç çubuğu"
          className={`fixed bottom-0 right-0 left-0 z-30 h-11 bg-[#FFFDF9]/95 backdrop-blur-sm border-t border-[#D5C6AE] px-3 sm:px-5 lg:px-7 xl:px-8 flex items-center justify-between gap-2 text-[11px] text-[#34312C] transition-[left] duration-200 ${
            sidebarCollapsed ? 'md:left-[68px]' : 'md:left-64'
          }`}
        >
          {/* Left: Brand, System Connection Status, Last Updated */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <span className="font-semibold text-[#20201F] truncate">
              <span className="hidden sm:inline">ARASTA Üretici Paneli</span>
              <span className="sm:hidden">ARASTA Panel</span>
            </span>

            <span className="hidden sm:inline text-[#D5C6AE]">|</span>

            <span className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
              <span
                className="w-2 h-2 rounded-full bg-[#16A34A] shrink-0"
                aria-hidden="true"
              />
              <span className="hidden lg:inline text-[#34312C]/80">Sistem durumu:</span>
              <span className="font-semibold text-[#15803D]">Bağlantı aktif</span>
            </span>

            <span className="hidden xl:inline text-[#D5C6AE]">|</span>

            <span className="hidden xl:inline-flex items-center gap-1 text-[#34312C]/75 whitespace-nowrap tabular-nums">
              <span>Son güncelleme:</span>
              <strong className="font-semibold text-[#20201F]">{lastUpdatedLabel}</strong>
            </span>
          </div>

          {/* Right: Notifications, Help & Support, User Profile, Date & Time */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0 relative">
            {/* Bildirimler */}
            <button
              type="button"
              onClick={() =>
                setActiveFooterPopover((prev) =>
                  prev === 'notifications' ? null : 'notifications'
                )
              }
              aria-label="Bildirimler"
              aria-expanded={activeFooterPopover === 'notifications'}
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-[5px] transition-colors whitespace-nowrap ${
                activeFooterPopover === 'notifications'
                  ? 'bg-[#20201F] text-[#F5F0E8]'
                  : 'hover:bg-[#F5F0E8] text-[#20201F]'
              }`}
            >
              <Bell className="w-3.5 h-3.5 text-[#A58B68] shrink-0" />
              <span className="hidden lg:inline font-medium">Bildirimler</span>
              {totalNotificationsCount > 0 && (
                <span
                  className={`tabular-nums px-1.5 py-0.5 rounded-[4px] text-[10px] font-semibold leading-none ${
                    activeFooterPopover === 'notifications'
                      ? 'bg-[#A58B68] text-[#20201F]'
                      : 'bg-[#20201F] text-[#F5F0E8]'
                  }`}
                >
                  {totalNotificationsCount}
                </span>
              )}
            </button>

            {/* Yardım ve Destek */}
            <button
              type="button"
              onClick={() =>
                setActiveFooterPopover((prev) =>
                  prev === 'support' ? null : 'support'
                )
              }
              aria-label="Yardım ve destek"
              aria-expanded={activeFooterPopover === 'support'}
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-[5px] transition-colors whitespace-nowrap ${
                activeFooterPopover === 'support'
                  ? 'bg-[#20201F] text-[#F5F0E8]'
                  : 'hover:bg-[#F5F0E8] text-[#20201F]'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5 text-[#A58B68] shrink-0" />
              <span className="hidden lg:inline font-medium">Yardım ve Destek</span>
            </button>

            {/* Kullanıcı Profili */}
            <button
              type="button"
              onClick={() =>
                setActiveFooterPopover((prev) =>
                  prev === 'profile' ? null : 'profile'
                )
              }
              aria-label="Kullanıcı profili"
              aria-expanded={activeFooterPopover === 'profile'}
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-[5px] transition-colors whitespace-nowrap max-w-[140px] ${
                activeFooterPopover === 'profile'
                  ? 'bg-[#20201F] text-[#F5F0E8]'
                  : 'hover:bg-[#F5F0E8] text-[#20201F]'
              }`}
            >
              <User className="w-3.5 h-3.5 text-[#A58B68] shrink-0" />
              <span className="hidden sm:inline font-medium truncate">
                {activeStore.artisanName}
              </span>
            </button>

            <span className="hidden sm:inline text-[#D5C6AE]">|</span>

            {/* Tarih ve Saat */}
            <span className="inline-flex items-center gap-1 text-[#34312C] tabular-nums whitespace-nowrap pl-0.5">
              <Clock className="w-3.5 h-3.5 text-[#A58B68] hidden sm:inline shrink-0" />
              <span className="hidden lg:inline">{formattedDateDesktop} ·</span>
              <strong className="font-semibold text-[#20201F]">{formattedTime}</strong>
            </span>

            {/* Anchored Footer Popovers */}
            {activeFooterPopover === 'notifications' && (
              <div className="fixed bottom-13 right-3 sm:right-6 z-40 w-[300px] sm:w-[340px] max-w-[calc(100vw-24px)] rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] shadow-xl p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-[#D5C6AE]/70">
                  <span className="font-editorial text-base font-semibold text-[#20201F]">
                    Atölye Bildirimleri
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveFooterPopover(null)}
                    aria-label="Kapat"
                    className="text-[#34312C]/70 hover:text-[#20201F]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => handleNavigate('orders')}
                    className="w-full text-left p-2.5 rounded-[6px] bg-[#F5F0E8]/70 hover:bg-[#F5F0E8] border border-[#D5C6AE]/70 flex items-center justify-between gap-2"
                  >
                    <span className="font-medium text-[#20201F]">
                      Onay &amp; üretim sırasındaki siparişler
                    </span>
                    <span className="tabular-nums font-semibold text-[#A58B68]">
                      {pendingOrdersBadge}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavigate('calendar')}
                    className="w-full text-left p-2.5 rounded-[6px] bg-[#DC2626]/[0.06] hover:bg-[#DC2626]/10 border border-[#DC2626]/25 flex items-center justify-between gap-2"
                  >
                    <span className="font-medium text-[#991B1B] inline-flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      Geciken üretim görevleri
                    </span>
                    <span className="tabular-nums font-semibold text-[#B91C1C]">
                      {delayedTasksBadge}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavigate('messages')}
                    className="w-full text-left p-2.5 rounded-[6px] bg-[#F5F0E8]/70 hover:bg-[#F5F0E8] border border-[#D5C6AE]/70 flex items-center justify-between gap-2"
                  >
                    <span className="font-medium text-[#20201F]">
                      Okunmamış müşteri mesajları
                    </span>
                    <span className="tabular-nums font-semibold text-[#A58B68]">
                      {unreadMessagesBadge}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavigate('custom-quotes')}
                    className="w-full text-left p-2.5 rounded-[6px] bg-[#F5F0E8]/70 hover:bg-[#F5F0E8] border border-[#D5C6AE]/70 flex items-center justify-between gap-2"
                  >
                    <span className="font-medium text-[#20201F]">
                      İnceleme bekleyen özel teklifler
                    </span>
                    <span className="tabular-nums font-semibold text-[#A58B68]">
                      {openQuotesBadge}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {activeFooterPopover === 'support' && (
              <div className="fixed bottom-13 right-3 sm:right-6 z-40 w-[300px] sm:w-[340px] max-w-[calc(100vw-24px)] rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] shadow-xl p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-[#D5C6AE]/70">
                  <span className="font-editorial text-base font-semibold text-[#20201F]">
                    Üretici Yardım ve Destek
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveFooterPopover(null)}
                    aria-label="Kapat"
                    className="text-[#34312C]/70 hover:text-[#20201F]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="space-y-2 text-[#34312C]">
                  <p className="leading-relaxed">
                    Sipariş operasyonu, sigortalı atölye kargosu veya hakediş süreçleri için
                    ARASTA Zanaatkâr Destek Ekibi hafta içi 09:00–19:00 saatleri arasında
                    yanınızdadır.
                  </p>
                  <div className="p-2.5 rounded-[6px] bg-[#F5F0E8]/80 border border-[#D5C6AE]/70 space-y-1">
                    <p>
                      <strong className="text-[#20201F]">Destek E-posta:</strong>{' '}
                      usta-destek@arasta.example
                    </p>
                    <p>
                      <strong className="text-[#20201F]">Kargo &amp; Hakediş:</strong> 15
                      günlük düzenli aktarım · %12 sabit komisyon
                    </p>
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleNavigate('shipping')}
                      className="flex-1 py-2 px-2.5 rounded-[6px] border border-[#D5C6AE] text-[#20201F] font-semibold hover:border-[#20201F]"
                    >
                      Kargo Rehberi
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNavigate('settings')}
                      className="flex-1 py-2 px-2.5 rounded-[6px] bg-[#20201F] text-[#F5F0E8] font-semibold hover:bg-[#34312C]"
                    >
                      Panel Ayarları
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeFooterPopover === 'profile' && (
              <div className="fixed bottom-13 right-3 sm:right-6 z-40 w-[280px] sm:w-[300px] max-w-[calc(100vw-24px)] rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] shadow-xl p-4 space-y-3 text-xs">
                <div className="flex items-center gap-3 pb-2.5 border-b border-[#D5C6AE]/70">
                  <MediaFrame
                    src={activeStore.profileImage}
                    alt={activeStore.artisanName}
                    className="w-10 h-10 rounded-[6px] border border-[#D5C6AE] shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-[#20201F] truncate">
                      {activeStore.artisanName}
                    </p>
                    <p className="text-[11px] text-[#34312C]/75 truncate">
                      {activeStore.storeName} · {activeStore.city}
                    </p>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => handleNavigate('my-store')}
                    className="w-full text-left px-3 py-2 rounded-[6px] hover:bg-[#F5F0E8] font-medium text-[#20201F]"
                  >
                    Mağaza Profilim ve Vitrin
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavigate('settings')}
                    className="w-full text-left px-3 py-2 rounded-[6px] hover:bg-[#F5F0E8] font-medium text-[#20201F]"
                  >
                    Atölye ve Ödeme Ayarları
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveFooterPopover(null);
                      onExitVendorPanel();
                    }}
                    className="w-full text-left px-3 py-2 rounded-[6px] bg-[#F5F0E8] hover:bg-[#D5C6AE]/50 font-semibold text-[#20201F]"
                  >
                    Müşteri Çarşısına Dön
                  </button>
                </div>
              </div>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
};
