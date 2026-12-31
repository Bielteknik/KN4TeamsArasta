'use client';

import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  ARTISAN_STORES,
  CATEGORIES,
  FEATURED_COLLECTIONS,
  PRODUCTS,
} from './data/mallData';
import { ArastaApiError, getInMemoryAccessToken } from './services/apiClient';
import {
  loginWithBackend,
  logoutFromBackend,
  refreshBackendSession,
} from './services/authApi';
import { BackendAuthenticatedUser } from './utils/authSession';
import {
  USE_BACKEND_CATALOG,
  fetchCatalogCategories,
  fetchCatalogCollections,
  fetchProductBySlugOrId,
  fetchPublicProducts,
  fetchPublicStores,
  getBackendCatalogErrorMessage,
  mapBackendCategoryToFrontend,
  mapBackendCollectionToFrontend,
  mapBackendProductToFrontend,
  mapBackendStoreToFrontend,
} from './services/catalogApi';
import {
  USE_BACKEND_CMS,
  PublicContentItemDto,
  listPublicCmsContent,
  mapPublicCmsToEditorialStory,
  mapPublicCmsToLearningItem,
  resolveCmsMediaUrl,
  safeParseJsonRecord,
} from './services/cmsApi';
import {
  USE_BACKEND_ACCOUNT,
  getBackendAccountProfile,
  mapBackendProfileToFrontend,
  updateBackendAccountPreferences,
  updateBackendAccountProfile,
} from './services/accountApi';
import {
  createBackendAddress,
  deleteBackendAddress,
  listBackendAddresses,
  mapBackendAddressToFrontend,
  updateBackendAddress,
} from './services/addressApi';
import {
  addBackendFavorite,
  listBackendFavorites,
  removeBackendFavorite,
} from './services/favoritesApi';
import {
  SearchHistoryItemDto,
  USE_BACKEND_SEARCH,
  clearSearchHistoryApi,
  deleteSearchHistoryApi,
  listSearchHistoryApi,
  saveSearchHistoryApi,
} from './services/searchApi';
import {
  getBackendMessageThread,
  listBackendMessageThreads,
  mapBackendThreadToFrontend,
  markBackendMessageThreadRead,
  replyBackendMessageThread,
} from './services/messagesApi';
import {
  listBackendNotifications,
  mapBackendNotificationToFrontend,
  markAllBackendNotificationsRead,
  markBackendNotificationRead,
} from './services/notificationsApi';
import {
  BackendCartDto,
  TR_STATUS_TO_BACKEND,
  USE_BACKEND_COMMERCE,
  addBackendCartItem,
  clearBackendCart,
  createBackendAfterSalesRequest,
  fetchAdminBackendOrders,
  fetchAdminFinanceLedger,
  fetchBackendCart,
  fetchMyBackendOrderById,
  fetchMyBackendOrders,
  fetchVendorBackendOrders,
  mapBackendMasterOrderToFrontend,
  removeBackendCartItem,
  submitBackendCheckout,
  transitionAdminBackendOrder,
  transitionVendorBackendOrder,
  updateBackendCartItem,
} from './services/commerceApi';
import {
  CRAFT_LEARNING_ITEMS,
  EDITORIAL_STORIES,
  INITIAL_CUSTOMER_LEARNING_PROGRESS,
  INITIAL_CUSTOMER_MESSAGE_THREADS,
  INITIAL_CUSTOMER_PREFERENCES,
  INITIAL_CUSTOMER_PROFILE,
} from './data/editorialData';
import {
  INITIAL_DEMO_ADDRESSES,
  INITIAL_DEMO_BULK_QUOTES,
  INITIAL_DEMO_ORDERS,
  createInitialThreeVendorCart,
} from './data/demoOrders';
import {
  AfterSalesAttachment,
  ArtisanStore,
  BulkQuoteRequest,
  CartItem,
  CategoryItem,
  CategorySlug,
  Collection,
  CraftLearningStep,
  CustomerAccountPreferences,
  CustomerAddress,
  CustomerChatAttachment,
  CustomerLearningProgress,
  CustomerMessageThread,
  CustomerProfile,
  CustomOrderDetails,
  InvoiceInfo,
  AccountNotificationItem,
  MasterOrder,
  PaymentGatewaySlot,
  PaymentMethod,
  Product,
  StoreCollectionItem,
} from './types/mall';
import {
  applyMasterOrMultiSubOrderCancel,
  applyPartialReturnRequest,
  buildAccountNotifications,
  calculateCartPricing,
  clampCartQuantity,
  createMasterOrderFromCheckout,
  isBulkQuoteItem,
} from './utils/commerce';
import {
  AppRoute,
  buildPathFromRoute,
  CustomerAccountTab,
  FavoritesTab,
  LearningHubTab,
  parseRouteFromPath,
  SearchScopeTab,
} from './utils/router';
import {
  addTermToHistory,
  clearAllSearchHistory,
  loadSearchHistory,
  removeTermFromHistory,
} from './utils/marketplaceSearch';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { CategoriesAndBazaarSection } from './components/CategoriesAndBazaarSection';
import {
  NewArrivalsSection,
  SpecialShowcasesSection,
} from './components/SpecialShowcasesSection';
import { FeaturedCollectionsSection } from './components/FeaturedCollectionsSection';
import { FeaturedStoresSection } from './components/FeaturedStoresSection';
import { StoriesAndSocialSection } from './components/StoriesAndSocialSection';
import { StoryDetailPage } from './components/StoryDetailPage';
import { StoriesHubPage } from './components/StoriesHubPage';
import { CraftLearningPage } from './components/CraftLearningPage';
import { CustomerAccountPage } from './components/CustomerAccountPage';
import { ProductListingPage } from './components/ProductListingPage';
import { ProductDetailPage } from './components/ProductDetailPage';
import { StorefrontPage, StoreTab } from './components/StorefrontPage';
import { CartPage } from './components/CartPage';
import { CheckoutPage } from './components/CheckoutPage';
import { OrdersPage } from './components/OrdersPage';
import { SearchModal } from './components/SearchModal';
import { SearchResultsPage } from './components/SearchResultsPage';
import { FavoritesDrawer } from './components/FavoritesDrawer';
import {
  FavoritesPage,
  LastRemovedFavoriteInfo,
} from './components/FavoritesPage';
import { CartDrawer } from './components/CartDrawer';
import { AccountModal } from './components/AccountModal';
import { VendorDashboardPage } from './components/VendorDashboardPage';
import { PlatformAdminCenter } from './components/admin/PlatformAdminCenter';
import {
  buildInitialProductModerationRecords,
  buildInitialVendorGovernanceRecords,
  DEMO_ADMIN_ACCOUNTS,
  INITIAL_ADMIN_AUDIT_LOGS,
} from './data/adminDemoData';
import {
  buildInitialAdminCampaigns,
  buildInitialAdminCategories,
  buildInitialAdminCollections,
  buildInitialAdminCustomers,
  buildInitialCampaignUsages,
  buildInitialCmsContentItems,
  buildInitialCommissionConfig,
  buildInitialPayoutPeriods,
  buildInitialSupportTickets,
} from './data/adminSecondaryDemoData';
import {
  AdminAuditLogEntry,
  AdminCampaignCoupon,
  AdminCampaignUsageRecord,
  AdminCategoryConfig,
  AdminCmsContentItem,
  AdminCollectionRecord,
  AdminCommissionConfig,
  AdminContentStatus,
  AdminCustomerAccountStatus,
  AdminCustomerRecord,
  AdminModuleId,
  AdminPayoutPeriod,
  AdminProductModerationRecord,
  AdminReportResult,
  AdminRoleId,
  AdminSupportTicket,
  AdminSupportTicketStatus,
  AdminUserSession,
  AdminVendorGovernanceRecord,
} from './types/admin';
import {
  buildAdminProductRows,
  buildAdminVendorRows,
  buildAuditLogCsv,
  executeAdminOrderStatusMutation,
  executeProductModerationMutation,
  executeVendorStatusMutation,
} from './utils/adminOperations';
import {
  buildFinanceLedgerFromOrders,
  buildReconciliationRecords,
  buildVendorBalances,
  derivePublishedEditorialStories,
  derivePublishedLearningItems,
  executeAddCustomerAdminNote,
  executeAddSupportMessageOrNote,
  executeCmsStatusTransition,
  executeCustomerStatusMutation,
  executeDeleteAdminCategory,
  executeDeleteAdminCollection,
  executeDeleteCampaign,
  executeDeleteCmsContent,
  executeReorderCategories,
  executeSimulatePayoutPeriodApproval,
  executeUpdateCommissionConfig,
  executeUpdateSupportTicket,
  executeUpsertAdminCategory,
  executeUpsertAdminCollection,
  executeUpsertCampaign,
  executeUpsertCmsContent,
  exportReportToCsv,
  syncCampaignsToCommerceEngine,
} from './utils/adminSecondaryServices';
import { ADMIN_ROLES, getModuleLabel } from './utils/adminRbac';
import { formatTurkishDateTime, setRuntimeCommissionRate } from './utils/commerce';
import {
  applyMonthlyThemeToRoot,
  MonthlyThemeConfig,
  resolveActiveMonthlyTheme,
} from './theme/monthlyThemes';

const STORAGE_KEYS = {
  cart: 'arasta_v51_cart',
  addresses: 'arasta_v51_addresses',
  orders: 'arasta_v51_orders',
  quotes: 'arasta_v51_quotes',
  favorites: 'arasta_v7_favorite_products',
  followedStores: 'arasta_v7_followed_stores',
  favoriteCollections: 'arasta_v7_favorite_collections',
  customerProfile: 'arasta_v7_customer_profile',
  customerPrefs: 'arasta_v7_customer_prefs',
  messageThreads: 'arasta_v7_message_threads',
  readNotifications: 'arasta_v7_read_order_notifs',
  learningProgress: 'arasta_v7_learning_progress',
  adminVendorGov: 'arasta_v8_admin_vendor_gov',
  adminProductMod: 'arasta_v8_admin_product_mod',
  adminAuditLogs: 'arasta_v8_admin_audit_logs',
  adminCommissionConfig: 'arasta_v82_admin_commission',
  adminPayoutPeriods: 'arasta_v82_admin_payout_periods',
  adminCustomers: 'arasta_v82_admin_customers',
  adminCmsContent: 'arasta_v82_admin_cms_content',
  adminCategories: 'arasta_v82_admin_categories',
  adminCollections: 'arasta_v82_admin_collections',
  adminCampaigns: 'arasta_v82_admin_campaigns',
  adminCampaignUsages: 'arasta_v82_admin_campaign_usages',
  adminSupportTickets: 'arasta_v82_admin_support_tickets',
};

function loadFromStorage<T>(key: string, fallback: () => T): T {
  if (typeof window === 'undefined') return fallback();
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback();
    return JSON.parse(raw) as T;
  } catch {
    return fallback();
  }
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>({ page: 'home' });

  useEffect(() => {
    setRoute(parseRouteFromPath(window.location.pathname, window.location.search));
  }, []);

  useEffect(() => {
    applyMonthlyThemeToRoot(resolveActiveMonthlyTheme(new Date()));
  }, []);
  const [previousNonStoreRoute, setPreviousNonStoreRoute] = useState<AppRoute>({
    page: 'home',
  });
  const [storiesInitialCategory, setStoriesInitialCategory] = useState<string | null>(
    null
  );
  const [activeMessageThreadId, setActiveMessageThreadId] = useState<string | null>(
    INITIAL_CUSTOMER_MESSAGE_THREADS[0]?.id ?? null
  );

  const [categories, setCategories] = useState<CategoryItem[]>(() =>
    USE_BACKEND_CATALOG ? [] : CATEGORIES
  );
  const [collections, setCollections] = useState<Collection[]>(() =>
    USE_BACKEND_CATALOG ? [] : FEATURED_COLLECTIONS
  );
  const [stores, setStores] = useState<ArtisanStore[]>(() =>
    USE_BACKEND_CATALOG ? [] : ARTISAN_STORES
  );
  const [products, setProducts] = useState<Product[]>(() =>
    USE_BACKEND_CATALOG ? [] : PRODUCTS
  );
  const [catalogStatus, setCatalogStatus] = useState<
    'idle' | 'loading' | 'error' | 'success'
  >(() => (USE_BACKEND_CATALOG ? 'loading' : 'success'));
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [backendActiveProduct, setBackendActiveProduct] = useState<Product | null>(
    null
  );
  const [productDetailLoading, setProductDetailLoading] = useState(false);
  const [productDetailError, setProductDetailError] = useState<string | null>(null);
  const [backendUser, setBackendUser] = useState<BackendAuthenticatedUser | null>(null);
  const [backendCmsItems, setBackendCmsItems] = useState<PublicContentItemDto[]>([]);
  const [backendNotifications, setBackendNotifications] = useState<AccountNotificationItem[]>([]);
  const [backendNotificationsNote, setBackendNotificationsNote] = useState<string | null>(null);
  const [accountLoading, setAccountLoading] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [cmsStatus, setCmsStatus] = useState<'idle' | 'loading' | 'error' | 'success'>(
    () => (USE_BACKEND_CMS ? 'loading' : 'success')
  );
  const [cmsError, setCmsError] = useState<string | null>(null);

  const loadPublicCms = useCallback(async () => {
    if (!USE_BACKEND_CMS) return;
    setCmsStatus('loading');
    setCmsError(null);
    try {
      const res = await listPublicCmsContent({ page: 1, pageSize: 100 });
      setBackendCmsItems(res.items);
      setCmsStatus('success');
    } catch (err) {
      setBackendCmsItems([]);
      setCmsStatus('error');
      setCmsError(
        err instanceof Error ? err.message : 'CMS içerikleri sunucudan alınamadı.'
      );
    }
  }, []);

  useEffect(() => {
    void loadPublicCms();
  }, [loadPublicCms]);

  const loadBackendCatalog = useCallback(async () => {
    if (!USE_BACKEND_CATALOG) return;
    setCatalogStatus('loading');
    setCatalogError(null);
    try {
      const [catDtos, colDtos, storePage, productPage] = await Promise.all([
        fetchCatalogCategories(false),
        fetchCatalogCollections(false),
        fetchPublicStores({ page: 1, pageSize: 50 }),
        fetchPublicProducts({ page: 1, pageSize: 50 }),
      ]);

      const categorySlugById = new Map<string, CategorySlug>();
      catDtos.forEach((c) => {
        categorySlugById.set(c.id, c.slug as CategorySlug);
      });

      const rootCats = catDtos
        .filter((c) => !c.parentCategoryId)
        .map((c) => mapBackendCategoryToFrontend(c, catDtos));
      const mappedCategories =
        rootCats.length > 0
          ? rootCats
          : catDtos.map((c) => mapBackendCategoryToFrontend(c, catDtos));

      const mappedStores = storePage.items.map((s) =>
        mapBackendStoreToFrontend(s, categorySlugById)
      );
      const storeCategoryMap = new Map<string, CategorySlug>(
        mappedStores.map((s) => [s.id, s.categorySlug])
      );
      const mappedCollections = colDtos.map((col) =>
        mapBackendCollectionToFrontend(
          col,
          (col.storeId && storeCategoryMap.get(col.storeId)) ||
            mappedCategories[0]?.slug ||
            'kadin-emegi-ve-el-isleri'
        )
      );
      const mappedProducts = productPage.items.map(mapBackendProductToFrontend);

      setCategories(mappedCategories);
      setCollections(mappedCollections);
      setStores(mappedStores);
      setProducts(mappedProducts);
      setCatalogStatus('success');
    } catch (err) {
      setCatalogStatus('error');
      setCatalogError(getBackendCatalogErrorMessage(err));
    }
  }, []);

  const syncCartFromBackendDto = useCallback(
    (dto: BackendCartDto, knownProducts: Product[]) => {
      const productById = new Map(knownProducts.map((p) => [p.id, p]));
      const mapped: CartItem[] = [];
      for (const grp of dto.vendorGroups) {
        for (const item of grp.items) {
          const existingProd = productById.get(item.productId);
          const fallbackProd: Product = existingProd ?? {
            id: item.productId,
            title: item.productTitle,
            storeId: item.storeId,
            storeName: grp.storeName,
            artisanName: grp.storeName,
            artisanPortrait: '',
            artisanCity: '',
            categorySlug: 'kadin-emegi-ve-el-isleri',
            categoryLabel: '',
            subCraft: '',
            craftTags: [],
            collectionName: '',
            productionType: 'Hazır ürün',
            isReadyToShip: item.isEligibleForSale,
            deliverySpeed: 'fast',
            deliveryDays: 3,
            craftPrepTime: '',
            shippingTime: '3 gün',
            productionTime: '',
            material: '',
            price: item.unitPriceKurus / 100,
            dimensions: '',
            edition: 'Standart',
            personalizationInfo: '',
            careInfo: '',
            image: '',
            description: '',
            productionNote: '',
            makerStory: '',
            stock: item.isEligibleForSale ? Math.max(1, item.quantity) : 0,
            variants: item.variantName ? [item.variantName] : [],
            listingStatus: item.isEligibleForSale ? 'Yayında' : 'Tükendi',
          };
          mapped.push({
            id: item.id,
            product: {
              ...fallbackProd,
              price: item.unitPriceKurus / 100,
            },
            quantity: item.quantity,
            customNote: item.customNote ?? undefined,
          });
        }
      }
      setCart(mapped);
    },
    []
  );

  useEffect(() => {
    if (!USE_BACKEND_COMMERCE && !USE_BACKEND_CATALOG) return;
    void refreshBackendSession().then((auth) => {
      if (auth) {
        setBackendUser(auth.user);
        if (USE_BACKEND_COMMERCE) {
          void fetchBackendCart().then((dto) => syncCartFromBackendDto(dto, products)).catch(() => {});
          void fetchMyBackendOrders(1, 30)
            .then((res) => setOrders(res.items.map(mapBackendMasterOrderToFrontend)))
            .catch(() => {});
        }
      }
    });
  }, []);

  useEffect(() => {
    if (!USE_BACKEND_COMMERCE) return;
    fetchBackendCart()
      .then((dto) => syncCartFromBackendDto(dto, products))
      .catch(() => {
        // Error surfaced on explicit cart actions; keep empty without silent mock fallback
      });

    if (getInMemoryAccessToken()) {
      fetchMyBackendOrders(1, 30)
        .then((res) => setOrders(res.items.map(mapBackendMasterOrderToFrontend)))
        .catch(() => {});
    }
  }, [products, syncCartFromBackendDto]);

  const loadBackendAccountData = useCallback(async () => {
    if (!USE_BACKEND_ACCOUNT || !backendUser || !getInMemoryAccessToken()) return;
    setAccountLoading(true);
    setAccountError(null);
    try {
      const [profDto, addrDtos, favDtos, threadPage, notifRes, searchHistRes] = await Promise.all([
        getBackendAccountProfile(),
        listBackendAddresses(),
        listBackendFavorites(),
        listBackendMessageThreads(1, 20),
        listBackendNotifications(false, 1, 25),
        USE_BACKEND_SEARCH ? listSearchHistoryApi() : Promise.resolve({ items: [] as SearchHistoryItemDto[] }),
      ]);

      if (USE_BACKEND_SEARCH) {
        setBackendSearchHistoryItems(searchHistRes.items);
        setSearchHistory(searchHistRes.items.map((h) => h.queryText));
      }

      const mappedProf = mapBackendProfileToFrontend(profDto);
      setCustomerProfile(mappedProf.profile);
      setCustomerPreferences(mappedProf.preferences);
      setAddresses(addrDtos.map(mapBackendAddressToFrontend));
      setFavoriteIds(favDtos.map((f) => f.productId));

      const threadDetails = await Promise.all(
        threadPage.items.slice(0, 10).map((t) => getBackendMessageThread(t.id))
      );
      setMessageThreads(threadDetails.map(mapBackendThreadToFrontend));
      if (threadDetails.length > 0) {
        setActiveMessageThreadId((prev) => prev ?? threadDetails[0].id);
      }

      const mappedNotifs = notifRes.items.map(mapBackendNotificationToFrontend);
      setBackendNotifications(mappedNotifs);
      setBackendNotificationsNote(notifRes.emailDeliveryNote ?? null);
      setReadNotificationIds(
        notifRes.items.filter((n) => n.isRead).map((n) => n.id)
      );
    } catch (err) {
      setAccountError(
        err instanceof ArastaApiError
          ? err.problem.detail
          : 'Hesap verileri sunucudan yüklenemedi.'
      );
    } finally {
      setAccountLoading(false);
    }
  }, [backendUser]);

  useEffect(() => {
    void loadBackendAccountData();
  }, [loadBackendAccountData]);

  useEffect(() => {
    if (USE_BACKEND_CATALOG) {
      void loadBackendCatalog();
    }
  }, [loadBackendCatalog]);
  const [vendorPanelStoreId, setVendorPanelStoreId] = useState<string>('store-nallihan');
  const [searchQuery, setSearchQuery] = useState('');

  // Persisted Favorites (3 types: products, stores, collections — strictly deduplicated)
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() =>
    Array.from(
      new Set(
        loadFromStorage<string[]>(STORAGE_KEYS.favorites, () => [
          'prod-kadin-1',
          'prod-ahsap-2',
        ])
      )
    )
  );
  const [followedStoreIds, setFollowedStoreIds] = useState<string[]>(() =>
    Array.from(
      new Set(
        loadFromStorage<string[]>(STORAGE_KEYS.followedStores, () => [
          'store-nallihan',
          'store-milas-ahsap',
        ])
      )
    )
  );
  const [favoriteCollectionIds, setFavoriteCollectionIds] = useState<string[]>(() =>
    Array.from(
      new Set(
        loadFromStorage<string[]>(STORAGE_KEYS.favoriteCollections, () => [
          FEATURED_COLLECTIONS[0]?.id ?? 'col-1',
        ])
      )
    )
  );

  // Customer Account Profile, Preferences & Order-Linked Demo Messaging
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile>(() =>
    loadFromStorage<CustomerProfile>(
      STORAGE_KEYS.customerProfile,
      () => INITIAL_CUSTOMER_PROFILE
    )
  );
  const [customerPreferences, setCustomerPreferences] =
    useState<CustomerAccountPreferences>(() =>
      loadFromStorage<CustomerAccountPreferences>(
        STORAGE_KEYS.customerPrefs,
        () => INITIAL_CUSTOMER_PREFERENCES
      )
    );
  const [messageThreads, setMessageThreads] = useState<CustomerMessageThread[]>(() =>
    loadFromStorage<CustomerMessageThread[]>(
      STORAGE_KEYS.messageThreads,
      () => INITIAL_CUSTOMER_MESSAGE_THREADS
    )
  );
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>(() =>
    loadFromStorage<string[]>(STORAGE_KEYS.readNotifications, () => [])
  );
  const [learningProgress, setLearningProgress] =
    useState<CustomerLearningProgress>(() =>
      loadFromStorage<CustomerLearningProgress>(
        STORAGE_KEYS.learningProgress,
        () => INITIAL_CUSTOMER_LEARNING_PROGRESS
      )
    );

  // Multi-Vendor Cart, Addresses, Master Orders & Bulk Quotes
  const [cart, setCart] = useState<CartItem[]>(() => {
    if (USE_BACKEND_COMMERCE) return [];
    const loaded = loadFromStorage<CartItem[]>(
      STORAGE_KEYS.cart,
      createInitialThreeVendorCart
    );
    return loaded.map((item, idx) => ({
      ...item,
      id: item.id || `ci-${item.product.id}-${idx}`,
    }));
  });
  const [addresses, setAddresses] = useState<CustomerAddress[]>(() =>
    loadFromStorage<CustomerAddress[]>(
      STORAGE_KEYS.addresses,
      () => INITIAL_DEMO_ADDRESSES
    )
  );
  const [orders, setOrders] = useState<MasterOrder[]>(() =>
    USE_BACKEND_COMMERCE
      ? []
      : loadFromStorage<MasterOrder[]>(STORAGE_KEYS.orders, () => INITIAL_DEMO_ORDERS)
  );
  const [bulkQuotes, setBulkQuotes] = useState<BulkQuoteRequest[]>(() =>
    loadFromStorage<BulkQuoteRequest[]>(
      STORAGE_KEYS.quotes,
      () => INITIAL_DEMO_BULK_QUOTES
    )
  );
  const [discountCode, setDiscountCode] = useState<string>('');

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchHistory, setSearchHistory] = useState<string[]>(() =>
    USE_BACKEND_SEARCH ? [] : loadSearchHistory()
  );
  const [backendSearchHistoryItems, setBackendSearchHistoryItems] = useState<SearchHistoryItemDto[]>([]);
  const [favoritesOpen, setFavoritesOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [accountStudioOpen, setAccountStudioOpen] = useState(false);

  const [activeStoreTab, setActiveStoreTab] = useState<StoreTab>('home');
  const [lastViewedProduct, setLastViewedProduct] = useState<Product | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [lastRemovedFavorite, setLastRemovedFavorite] =
    useState<LastRemovedFavoriteInfo | null>(null);
  const [activeTheme, setActiveTheme] = useState<MonthlyThemeConfig>(() =>
    resolveActiveMonthlyTheme(new Date())
  );
  const processedCheckoutOrdersRef = useRef<Map<string, MasterOrder>>(new Map());

  // Platform Management Center (Isolated Admin Session & Demo Governance State)
  // Always defaults to null (unauthorized) so /yonetim requires explicit admin session activation.
  const [adminSession, setAdminSession] = useState<AdminUserSession | null>(null);
  const [adminVendorGov, setAdminVendorGov] = useState<
    AdminVendorGovernanceRecord[]
  >(() =>
    loadFromStorage<AdminVendorGovernanceRecord[]>(
      STORAGE_KEYS.adminVendorGov,
      buildInitialVendorGovernanceRecords
    )
  );
  const [adminProductMod, setAdminProductMod] = useState<
    AdminProductModerationRecord[]
  >(() =>
    loadFromStorage<AdminProductModerationRecord[]>(
      STORAGE_KEYS.adminProductMod,
      buildInitialProductModerationRecords
    )
  );
  const [adminAuditLogs, setAdminAuditLogs] = useState<AdminAuditLogEntry[]>(
    () =>
      loadFromStorage<AdminAuditLogEntry[]>(
        STORAGE_KEYS.adminAuditLogs,
        () => INITIAL_ADMIN_AUDIT_LOGS
      )
  );

  // Phase 08.2 — Secondary Platform Management Modules State (Persisted Demo)
  const [adminCommissionConfig, setAdminCommissionConfig] =
    useState<AdminCommissionConfig>(() =>
      loadFromStorage<AdminCommissionConfig>(
        STORAGE_KEYS.adminCommissionConfig,
        buildInitialCommissionConfig
      )
    );
  const [adminPayoutPeriods, setAdminPayoutPeriods] = useState<
    AdminPayoutPeriod[]
  >(() =>
    loadFromStorage<AdminPayoutPeriod[]>(STORAGE_KEYS.adminPayoutPeriods, () =>
      buildInitialPayoutPeriods(orders)
    )
  );
  const [adminCustomers, setAdminCustomers] = useState<AdminCustomerRecord[]>(
    () =>
      loadFromStorage<AdminCustomerRecord[]>(STORAGE_KEYS.adminCustomers, () =>
        buildInitialAdminCustomers(favoriteIds, followedStoreIds)
      )
  );
  const [adminCmsContent, setAdminCmsContent] = useState<AdminCmsContentItem[]>(
    () =>
      loadFromStorage<AdminCmsContentItem[]>(
        STORAGE_KEYS.adminCmsContent,
        buildInitialCmsContentItems
      )
  );
  const [adminCategories, setAdminCategories] = useState<AdminCategoryConfig[]>(
    () =>
      loadFromStorage<AdminCategoryConfig[]>(
        STORAGE_KEYS.adminCategories,
        buildInitialAdminCategories
      )
  );
  const [adminCollections, setAdminCollections] = useState<
    AdminCollectionRecord[]
  >(() =>
    loadFromStorage<AdminCollectionRecord[]>(
      STORAGE_KEYS.adminCollections,
      buildInitialAdminCollections
    )
  );
  const [adminCampaigns, setAdminCampaigns] = useState<AdminCampaignCoupon[]>(
    () =>
      loadFromStorage<AdminCampaignCoupon[]>(
        STORAGE_KEYS.adminCampaigns,
        buildInitialAdminCampaigns
      )
  );
  const [adminCampaignUsages, setAdminCampaignUsages] = useState<
    AdminCampaignUsageRecord[]
  >(() =>
    loadFromStorage<AdminCampaignUsageRecord[]>(
      STORAGE_KEYS.adminCampaignUsages,
      () => buildInitialCampaignUsages(orders)
    )
  );
  const [adminSupportTickets, setAdminSupportTickets] = useState<
    AdminSupportTicket[]
  >(() =>
    loadFromStorage<AdminSupportTicket[]>(
      STORAGE_KEYS.adminSupportTickets,
      buildInitialSupportTickets
    )
  );

  // History navigation helper with browser Back/Forward support
  const navigateTo = useCallback(
    (nextRoute: AppRoute, options?: { replace?: boolean; preserveScroll?: boolean }) => {
      const targetPath = buildPathFromRoute(nextRoute);
      const currentPath = `${window.location.pathname}${window.location.search}`;
      if (currentPath !== targetPath) {
        if (options?.replace) {
          window.history.replaceState(null, '', targetPath);
        } else {
          window.history.pushState(null, '', targetPath);
        }
      }
      setRoute(nextRoute);
      setSearchOpen(false);
      setFavoritesOpen(false);
      setCartOpen(false);
      setAccountStudioOpen(false);
      if (!options?.preserveScroll) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    []
  );

  // Canonicalize legacy /siparisler URLs to /siparislerim
  useEffect(() => {
    if (
      window.location.pathname === '/siparisler' ||
      window.location.pathname.startsWith('/siparisler/')
    ) {
      const canonicalPath = buildPathFromRoute(route);
      if (`${window.location.pathname}${window.location.search}` !== canonicalPath) {
        window.history.replaceState(null, '', canonicalPath);
      }
    }
  }, [route]);

  // Sync browser Back / Forward buttons via popstate
  useEffect(() => {
    const handlePopState = () => {
      const parsed = parseRouteFromPath(
        window.location.pathname,
        window.location.search
      );
      setRoute(parsed);
      setSearchOpen(false);
      setFavoritesOpen(false);
      setCartOpen(false);
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Resolve current route entities
  useEffect(() => {
    if (!USE_BACKEND_CATALOG || route.page !== 'product') {
      setBackendActiveProduct(null);
      setProductDetailLoading(false);
      setProductDetailError(null);
      return;
    }

    let cancelled = false;
    setProductDetailLoading(true);
    setProductDetailError(null);
    fetchProductBySlugOrId(route.productId)
      .then((dto) => {
        if (cancelled) return;
        const mapped = mapBackendProductToFrontend(dto);
        setBackendActiveProduct(mapped);
        setProducts((prev) =>
          prev.some((p) => p.id === mapped.id)
            ? prev.map((p) => (p.id === mapped.id ? mapped : p))
            : [...prev, mapped]
        );
        setProductDetailLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setBackendActiveProduct(null);
        setProductDetailError(getBackendCatalogErrorMessage(err));
        setProductDetailLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [route]);

  const activeProduct = useMemo(() => {
    if (route.page !== 'product') return null;
    if (USE_BACKEND_CATALOG && backendActiveProduct?.id === route.productId) {
      return backendActiveProduct;
    }
    return (
      products.find((p) => p.id === route.productId || p.slug === route.productId) ??
      null
    );
  }, [route, products, backendActiveProduct]);

  const activeStore = useMemo(() => {
    if (route.page !== 'store') return null;
    return (
      stores.find(
        (s) => s.id === route.storeSlugOrId || s.slug === route.storeSlugOrId
      ) ?? null
    );
  }, [route, stores]);

  const publishedEditorialStories = useMemo(() => {
    if (USE_BACKEND_CMS) {
      return backendCmsItems
        .filter((i) => i.contentType === 'Story' || i.contentType === 'Editorial')
        .map(mapPublicCmsToEditorialStory);
    }
    return derivePublishedEditorialStories(EDITORIAL_STORIES, adminCmsContent);
  }, [adminCmsContent, backendCmsItems]);

  const publishedLearningItems = useMemo(() => {
    if (USE_BACKEND_CMS) {
      return backendCmsItems
        .filter((i) => i.contentType === 'Workshop')
        .map(mapPublicCmsToLearningItem);
    }
    return derivePublishedLearningItems(CRAFT_LEARNING_ITEMS, adminCmsContent);
  }, [adminCmsContent, backendCmsItems]);

  const backendHeroSlides = useMemo(() => {
    if (!USE_BACKEND_CMS) return undefined;
    return backendCmsItems
      .filter((i) => i.contentType === 'HomeContent')
      .map((i) => {
        const meta = safeParseJsonRecord(i.metadataJson);
        return {
          id: i.id,
          kind: 'photo' as const,
          badge: typeof meta.badge === 'string' ? meta.badge : i.category || 'ARASTA VİTRİN',
          title: i.title,
          description: i.summary || i.content,
          image: resolveCmsMediaUrl(i.coverImageId),
          alt: i.title,
        };
      });
  }, [backendCmsItems]);

  const activeStory = useMemo(() => {
    if (route.page !== 'story') return null;
    return publishedEditorialStories.find((s) => s.slug === route.slug) ?? null;
  }, [route, publishedEditorialStories]);

  const selectedCategory: CategorySlug | 'all' =
    route.page === 'catalog'
      ? route.category
      : activeProduct
        ? activeProduct.categorySlug
        : 'all';

  // Dynamic document title synced with active route
  useEffect(() => {
    const base = 'ARASTA — El Emeği & Göz Nuru';
    switch (route.page) {
      case 'story':
        document.title = activeStory ? `${activeStory.title} | ARASTA Dergi` : `Hikâyeler | ${base}`;
        break;
      case 'stories':
        document.title = `Hikâyeler ve Atölye Günlükleri | ${base}`;
        break;
      case 'learning': {
        const activeGuide = route.slug
          ? CRAFT_LEARNING_ITEMS.find((i) => i.slug === route.slug)
          : undefined;
        const activeMaster = route.masterId
          ? stores.find(
              (s) => s.id === route.masterId || s.slug === route.masterId
            )
          : undefined;
        if (activeGuide) {
          document.title = `${activeGuide.title} | ARASTA Atölyeler`;
        } else if (activeMaster) {
          document.title = `${activeMaster.artisanName} · Usta Profili | ARASTA Atölyeler`;
        } else {
          document.title = `ARASTA Atölyeler · Ustalık ve Üretim Kültürü | ${base}`;
        }
        break;
      }
      case 'store':
        document.title = activeStore ? `${activeStore.storeName} | ${base}` : base;
        break;
      case 'product':
        document.title = activeProduct ? `${activeProduct.title} | ${base}` : base;
        break;
      case 'account': {
        const accountTitles: Record<CustomerAccountTab, string> = {
          ozet: 'Hesabım',
          profil: 'Profil Bilgilerim',
          adresler: 'Adreslerim',
          siparisler: 'Siparişlerim · Hesabım',
          iadeler: 'İade ve İptal · Hesabım',
          destek: 'Destek Taleplerim · Hesabım',
          ustalar: 'Takip Edilen Ustalar',
          favoriler: 'Favorilerim · Hesabım',
          mesajlar: 'Mesajlarım',
          bildirimler: 'Bildirim Merkezi',
          ayarlar: 'Hesap Ayarları',
        };
        document.title = `${accountTitles[route.tab] ?? 'Hesabım'} | ${base}`;
        break;
      }
      case 'cart':
        document.title = `Sepetim | ${base}`;
        break;
      case 'checkout':
        document.title = `Ödeme | ${base}`;
        break;
      case 'orders':
        document.title = route.orderId
          ? `Sipariş ${route.orderId} | ${base}`
          : `Siparişlerim | ${base}`;
        break;
      case 'vendor-panel':
        document.title = `Üretici Yönetim Paneli | ${base}`;
        break;
      case 'admin':
        document.title = `${getModuleLabel(route.module)} | ARASTA Platform Yönetim Merkezi`;
        break;
      default:
        document.title = base;
    }
  }, [route, activeStory, activeStore, activeProduct]);

  // Automatic monthly theme synchronization & vendor-panel corporate protection
  useEffect(() => {
    const syncTheme = () => {
      const next = resolveActiveMonthlyTheme(new Date());
      setActiveTheme((prev) => (prev.id === next.id ? prev : next));
    };

    const intervalId = window.setInterval(syncTheme, 60_000);
    window.addEventListener('focus', syncTheme);
    document.addEventListener('visibilitychange', syncTheme);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', syncTheme);
      document.removeEventListener('visibilitychange', syncTheme);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (route.page === 'admin') {
      root.style.setProperty('--theme-background', '#F4F5F7');
      root.style.setProperty('--theme-text', '#0F172A');
      root.setAttribute('data-arasta-surface', 'platform-admin-corporate');
    } else if (route.page === 'vendor-panel') {
      root.style.setProperty('--theme-background', '#F5F0E8');
      root.style.setProperty('--theme-text', '#20201F');
      root.setAttribute('data-arasta-surface', 'vendor-corporate');
    } else {
      applyMonthlyThemeToRoot(activeTheme, root);
      root.setAttribute('data-arasta-surface', 'storefront-monthly');
    }
  }, [route.page, activeTheme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.adminVendorGov,
        JSON.stringify(adminVendorGov)
      );
    } catch {
      // ignore
    }
  }, [adminVendorGov]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.adminProductMod,
        JSON.stringify(adminProductMod)
      );
    } catch {
      // ignore
    }
  }, [adminProductMod]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.adminAuditLogs,
        JSON.stringify(adminAuditLogs)
      );
    } catch {
      // ignore
    }
  }, [adminAuditLogs]);

  // Sync admin commission rate & dynamic campaign rules directly into commerce engine
  useEffect(() => {
    setRuntimeCommissionRate(adminCommissionConfig.defaultRatePercent / 100);
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.adminCommissionConfig,
        JSON.stringify(adminCommissionConfig)
      );
    } catch {
      // ignore
    }
  }, [adminCommissionConfig]);

  useEffect(() => {
    syncCampaignsToCommerceEngine(adminCampaigns);
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.adminCampaigns,
        JSON.stringify(adminCampaigns)
      );
    } catch {
      // ignore
    }
  }, [adminCampaigns]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.adminPayoutPeriods,
        JSON.stringify(adminPayoutPeriods)
      );
      window.localStorage.setItem(
        STORAGE_KEYS.adminCustomers,
        JSON.stringify(adminCustomers)
      );
      window.localStorage.setItem(
        STORAGE_KEYS.adminCmsContent,
        JSON.stringify(adminCmsContent)
      );
      window.localStorage.setItem(
        STORAGE_KEYS.adminCategories,
        JSON.stringify(adminCategories)
      );
      window.localStorage.setItem(
        STORAGE_KEYS.adminCollections,
        JSON.stringify(adminCollections)
      );
      window.localStorage.setItem(
        STORAGE_KEYS.adminCampaignUsages,
        JSON.stringify(adminCampaignUsages)
      );
      window.localStorage.setItem(
        STORAGE_KEYS.adminSupportTickets,
        JSON.stringify(adminSupportTickets)
      );
    } catch {
      // ignore
    }
  }, [
    adminPayoutPeriods,
    adminCustomers,
    adminCmsContent,
    adminCategories,
    adminCollections,
    adminCampaignUsages,
    adminSupportTickets,
  ]);

  // LocalStorage persistence effects
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.cart, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.addresses, JSON.stringify(addresses));
    } catch {
      // ignore
    }
  }, [addresses]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(orders));
    } catch {
      // ignore
    }
  }, [orders]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.quotes, JSON.stringify(bulkQuotes));
    } catch {
      // ignore
    }
  }, [bulkQuotes]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(favoriteIds));
    } catch {
      // ignore
    }
  }, [favoriteIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.followedStores,
        JSON.stringify(followedStoreIds)
      );
    } catch {
      // ignore
    }
  }, [followedStoreIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.favoriteCollections,
        JSON.stringify(favoriteCollectionIds)
      );
    } catch {
      // ignore
    }
  }, [favoriteCollectionIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.customerProfile,
        JSON.stringify(customerProfile)
      );
    } catch {
      // ignore
    }
  }, [customerProfile]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.customerPrefs,
        JSON.stringify(customerPreferences)
      );
    } catch {
      // ignore
    }
  }, [customerPreferences]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.messageThreads,
        JSON.stringify(messageThreads)
      );
    } catch {
      // ignore
    }
  }, [messageThreads]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.readNotifications,
        JSON.stringify(readNotificationIds)
      );
    } catch {
      // ignore
    }
  }, [readNotificationIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.learningProgress,
        JSON.stringify(learningProgress)
      );
    } catch {
      // ignore
    }
  }, [learningProgress]);

  const showToast = useCallback(
    (msg: string, options?: { preserveUndo?: boolean }) => {
      if (!options?.preserveUndo) {
        setLastRemovedFavorite(null);
      }
      setToastMessage(msg);
      const duration = options?.preserveUndo ? 5500 : 3000;
      window.setTimeout(() => {
        setToastMessage((curr) => (curr === msg ? null : curr));
      }, duration);
    },
    []
  );

  useEffect(() => {
    if (!USE_BACKEND_COMMERCE || !getInMemoryAccessToken()) return;
    if (route.page === 'admin') {
      fetchAdminBackendOrders(1, 50)
        .then((res) => setOrders(res.items.map(mapBackendMasterOrderToFrontend)))
        .catch((err) => {
          showToast(
            err instanceof ArastaApiError
              ? err.problem.detail
              : 'Yönetici sipariş listesi API’den alınamadı.'
          );
        });
      void fetchAdminFinanceLedger(1, 50).catch(() => {});
    } else if (route.page === 'vendor-panel') {
      fetchVendorBackendOrders(1, 50)
        .then((res) => {
          if (res.items.length === 0) return;
          setOrders((prev) => {
            const byId = new Map(prev.map((o) => [o.id, o]));
            for (const sub of res.items) {
              if (!byId.has(sub.masterOrderId)) {
                byId.set(
                  sub.masterOrderId,
                  mapBackendMasterOrderToFrontend({
                    id: sub.masterOrderId,
                    orderNumber: sub.subOrderNumber.split('-S')[0] ?? sub.subOrderNumber,
                    customerUserId: '',
                    paymentStatus: 'Paid',
                    paymentProvider: 'backend',
                    currency: 'TRY',
                    subtotalKurus: sub.subtotalKurus,
                    shippingTotalKurus: sub.shippingKurus,
                    discountTotalKurus: sub.discountKurus,
                    grandTotalKurus: sub.subtotalKurus + sub.shippingKurus - sub.discountKurus,
                    shippingAddressJson: '{}',
                    createdAtUtc: sub.createdAtUtc,
                    subOrders: [sub],
                  })
                );
              }
            }
            return Array.from(byId.values());
          });
        })
        .catch((err) => {
          showToast(
            err instanceof ArastaApiError
              ? err.problem.detail
              : 'Üretici siparişleri API’den alınamadı.'
          );
        });
    }
  }, [route.page, showToast]);

  const navigateToSection = useCallback(
    (sectionId: string) => {
      if (sectionId === 'catalog') {
        navigateTo({ page: 'catalog', category: 'all' });
        return;
      }

      navigateTo({ page: 'home' }, { preserveScroll: true });
      window.setTimeout(() => {
        if (sectionId === 'hero') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
        const el = document.getElementById(sectionId);
        if (el) {
          const headerOffset = 76;
          const top = el.getBoundingClientRect().top + window.scrollY - headerOffset;
          window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
        }
      }, 60);
    },
    [navigateTo]
  );

  const handleOpenCategoryListing = useCallback(
    (slug: CategorySlug | 'all') => {
      navigateTo({ page: 'catalog', category: slug });
    },
    [navigateTo]
  );

  const handleOpenProduct = useCallback(
    (product: Product) => {
      setLastViewedProduct(product);
      navigateTo({ page: 'product', productId: product.id });
    },
    [navigateTo]
  );

  const handleOpenStory = useCallback(
    (slug: string) => {
      navigateTo({ page: 'story', slug });
    },
    [navigateTo]
  );

  const handleOpenStoriesHub = useCallback(
    (category?: string) => {
      setStoriesInitialCategory(category ?? null);
      navigateTo({ page: 'stories' });
    },
    [navigateTo]
  );

  const handleOpenLearningHub = useCallback(
    (slug?: string, tab?: LearningHubTab, masterId?: string) => {
      navigateTo({ page: 'learning', slug, tab, masterId });
    },
    [navigateTo]
  );

  const handleOpenAccount = useCallback(
    (tab: CustomerAccountTab = 'ozet') => {
      navigateTo({ page: 'account', tab });
    },
    [navigateTo]
  );

  const handleOpenFavoritesPage = useCallback(
    (tab: FavoritesTab = 'urunler') => {
      navigateTo({ page: 'favorites', tab });
    },
    [navigateTo]
  );

  const handleSaveSearchTerm = useCallback(
    (term: string) => {
      const trimmed = term.trim();
      if (!trimmed) return;
      if (USE_BACKEND_SEARCH) {
        if (!backendUser || !getInMemoryAccessToken() || trimmed.length < 2) return;
        void saveSearchHistoryApi(trimmed, 'all', 0)
          .then((saved) => {
            setBackendSearchHistoryItems((prev) => [
              saved,
              ...prev.filter((i) => i.id !== saved.id && i.queryText.toLowerCase() !== saved.queryText.toLowerCase()),
            ]);
            setSearchHistory((prev) => [
              saved.queryText,
              ...prev.filter((t) => t.toLowerCase() !== saved.queryText.toLowerCase()),
            ]);
          })
          .catch(() => {});
        return;
      }
      setSearchHistory((prev) => addTermToHistory(prev, trimmed));
    },
    [backendUser]
  );

  const handleRemoveSearchTerm = useCallback(
    (term: string) => {
      if (USE_BACKEND_SEARCH) {
        const match = backendSearchHistoryItems.find((i) => i.queryText === term);
        setSearchHistory((prev) => prev.filter((t) => t !== term));
        if (match && backendUser && getInMemoryAccessToken()) {
          setBackendSearchHistoryItems((prev) => prev.filter((i) => i.id !== match.id));
          void deleteSearchHistoryApi(match.id).catch(() => {});
        }
        return;
      }
      setSearchHistory((prev) => removeTermFromHistory(prev, term));
    },
    [backendSearchHistoryItems, backendUser]
  );

  const handleClearSearchHistory = useCallback(() => {
    if (USE_BACKEND_SEARCH) {
      setSearchHistory([]);
      setBackendSearchHistoryItems([]);
      if (backendUser && getInMemoryAccessToken()) {
        void clearSearchHistoryApi().catch(() => {});
      }
      return;
    }
    setSearchHistory(clearAllSearchHistory());
  }, [backendUser]);

  const handleOpenSearchPage = useCallback(
    (nextQuery: string, scope: SearchScopeTab = 'all') => {
      const trimmed = nextQuery.trim();
      if (trimmed) {
        if (USE_BACKEND_SEARCH) {
          if (backendUser && getInMemoryAccessToken() && trimmed.length >= 2) {
            void saveSearchHistoryApi(trimmed, scope, 0)
              .then((saved) => {
                setBackendSearchHistoryItems((prev) => [
                  saved,
                  ...prev.filter((i) => i.id !== saved.id && i.queryText.toLowerCase() !== saved.queryText.toLowerCase()),
                ]);
                setSearchHistory((prev) => [
                  saved.queryText,
                  ...prev.filter((t) => t.toLowerCase() !== saved.queryText.toLowerCase()),
                ]);
              })
              .catch(() => {});
          }
        } else {
          setSearchHistory((prev) => addTermToHistory(prev, trimmed));
        }
      }
      navigateTo({ page: 'search', query: trimmed, scope });
    },
    [backendUser, navigateTo]
  );

  const handleSearchScopeChange = useCallback(
    (nextScope: SearchScopeTab) => {
      if (route.page === 'search') {
        navigateTo(
          { page: 'search', query: route.query, scope: nextScope },
          { replace: true, preserveScroll: true }
        );
      }
    },
    [route, navigateTo]
  );

  const handleOpenCartPage = useCallback(() => {
    navigateTo({ page: 'cart' });
  }, [navigateTo]);

  const handleOpenCheckoutPage = useCallback(() => {
    navigateTo({ page: 'checkout' });
  }, [navigateTo]);

  const handleOpenOrdersPage = useCallback(
    (tab: 'orders' | 'quotes' = 'orders', orderId?: string) => {
      navigateTo({ page: 'orders', tab, orderId });
    },
    [navigateTo]
  );

  const handleOpenVendorPanel = useCallback(
    (storeId?: string) => {
      if (storeId) {
        setVendorPanelStoreId(storeId);
      }
      navigateTo({ page: 'vendor-panel' });
    },
    [navigateTo]
  );

  const handleOpenStore = useCallback(
    (storeIdOrSlug: string, tab: StoreTab = 'home') => {
      if (route.page !== 'store') {
        setPreviousNonStoreRoute(route);
      }
      const matched = stores.find(
        (s) => s.id === storeIdOrSlug || s.slug === storeIdOrSlug
      );
      setActiveStoreTab(tab);
      navigateTo({
        page: 'store',
        storeSlugOrId: matched ? matched.slug : storeIdOrSlug,
      });
    },
    [route, stores, navigateTo]
  );

  const handleBackFromStore = useCallback(() => {
    if (previousNonStoreRoute.page !== 'store') {
      navigateTo(previousNonStoreRoute);
    } else {
      navigateTo({ page: 'home' });
    }
  }, [previousNonStoreRoute, navigateTo]);

  const handleToggleFollowStore = useCallback(
    (storeId: string) => {
      const target = stores.find((s) => s.id === storeId);
      setFollowedStoreIds((prev) => {
        const exists = prev.includes(storeId);
        if (exists) {
          const label = target?.storeName ?? 'Üretici';
          setLastRemovedFavorite({ type: 'store', id: storeId, label });
          showToast(`“${label}” takipten çıkarıldı.`, { preserveUndo: true });
          return prev.filter((id) => id !== storeId);
        }
        setLastRemovedFavorite(null);
        if (target) {
          showToast(`“${target.storeName}” takip ediliyor.`);
        }
        return Array.from(new Set([...prev, storeId]));
      });
    },
    [stores, showToast]
  );

  const handleToggleFavoriteCollection = useCallback(
    (collectionId: string) => {
      const col = collections.find((c) => c.id === collectionId);
      setFavoriteCollectionIds((prev) => {
        const exists = prev.includes(collectionId);
        if (exists) {
          const label = col?.title ?? 'Koleksiyon';
          setLastRemovedFavorite({ type: 'collection', id: collectionId, label });
          showToast(`“${label}” koleksiyonu favorilerden çıkarıldı.`, {
            preserveUndo: true,
          });
          return prev.filter((id) => id !== collectionId);
        }
        setLastRemovedFavorite(null);
        if (col) {
          showToast(`“${col.title}” koleksiyonu favorilerinize eklendi.`);
        }
        return Array.from(new Set([...prev, collectionId]));
      });
    },
    [showToast]
  );

  const handleRemoveUnavailableFavoriteId = useCallback(
    (productId: string) => {
      setFavoriteIds((prev) => {
        if (!prev.includes(productId)) return prev;
        setLastRemovedFavorite({
          type: 'product',
          id: productId,
          label: 'Kayıtlı ürün',
        });
        showToast('Satışta olmayan ürün favorilerden kaldırıldı.', {
          preserveUndo: true,
        });
        return prev.filter((id) => id !== productId);
      });
    },
    [showToast]
  );

  const handleUndoLastRemoved = useCallback(() => {
    if (!lastRemovedFavorite) return;
    const item = lastRemovedFavorite;
    if (item.type === 'product') {
      setFavoriteIds((prev) => Array.from(new Set([...prev, item.id])));
    } else if (item.type === 'store') {
      setFollowedStoreIds((prev) => Array.from(new Set([...prev, item.id])));
    } else if (item.type === 'collection') {
      setFavoriteCollectionIds((prev) => Array.from(new Set([...prev, item.id])));
    }
    setLastRemovedFavorite(null);
    showToast(`“${item.label}” geri yüklendi.`);
  }, [lastRemovedFavorite, showToast]);

  const handleSelectMessageThread = useCallback((threadId: string) => {
    setActiveMessageThreadId(threadId);
    setMessageThreads((prev) =>
      prev.map((t) => (t.id === threadId ? { ...t, unreadCount: 0 } : t))
    );
    if (USE_BACKEND_ACCOUNT && getInMemoryAccessToken()) {
      void markBackendMessageThreadRead(threadId).catch(() => {});
      void getBackendMessageThread(threadId)
        .then((detail) => {
          const mapped = mapBackendThreadToFrontend(detail);
          setMessageThreads((prev) =>
            prev.map((t) => (t.id === threadId ? mapped : t))
          );
        })
        .catch(() => {});
    }
  }, []);

  const handleSendCustomerMessage = useCallback(
    (threadId: string, text: string, attachments: CustomerChatAttachment[]) => {
      if (USE_BACKEND_ACCOUNT && getInMemoryAccessToken()) {
        void replyBackendMessageThread(threadId, text)
          .then((detail) => {
            const mapped = mapBackendThreadToFrontend(detail);
            setMessageThreads((prev) =>
              prev.map((t) => (t.id === threadId ? mapped : t))
            );
            showToast('Mesajınız üreticiye iletildi.');
          })
          .catch((err) => {
            showToast(err instanceof Error ? err.message : 'Mesaj gönderilemedi.');
          });
        return;
      }

      const nowLabel = 'Az önce';
      setMessageThreads((prev) =>
        prev.map((thread) =>
          thread.id === threadId
            ? {
                ...thread,
                unreadCount: 0,
                lastMessageAt: nowLabel,
                messages: [
                  ...thread.messages,
                  {
                    id: `cm-${Date.now()}`,
                    sender: 'customer',
                    senderName: customerProfile.fullName,
                    text,
                    timestamp: `Bugün · ${nowLabel}`,
                    deliveryStatus: 'Yerel demo önizleme',
                    attachments: attachments.length > 0 ? attachments : undefined,
                  },
                ],
              }
            : thread
        )
      );
      showToast('Demo mesajınız yerel önizleme geçmişine eklendi.');
    },
    [customerProfile.fullName, showToast]
  );

  const handleStartStoreThread = useCallback(
    (
      store: ArtisanStore,
      orderNumber?: string,
      subOrderNumber?: string,
      productTitle?: string,
      productImage?: string,
      initialMessage?: string
    ) => {
      const existing = messageThreads.find(
        (t) =>
          t.storeId === store.id &&
          (!orderNumber || t.orderNumber === orderNumber)
      );

      const formattedMessageText = initialMessage?.trim()
        ? productTitle
          ? `[${productTitle}] ${initialMessage.trim()}`
          : initialMessage.trim()
        : '';

      if (existing) {
        setActiveMessageThreadId(existing.id);
        setMessageThreads((prev) =>
          prev.map((t) => {
            if (t.id !== existing.id) return t;
            if (!formattedMessageText) {
              return { ...t, unreadCount: 0 };
            }
            return {
              ...t,
              unreadCount: 0,
              lastMessageAt: 'Şimdi',
              productTitle: productTitle ?? t.productTitle,
              productImage: productImage ?? t.productImage,
              messages: [
                ...t.messages,
                {
                  id: `cm-store-${Date.now()}`,
                  sender: 'customer',
                  senderName: customerProfile.fullName,
                  text: formattedMessageText,
                  timestamp: 'Bugün · Şimdi',
                  deliveryStatus: 'Yerel demo önizleme',
                },
              ],
            };
          })
        );
      } else {
        const initialMessages = [
          {
            id: `cm-welcome-${Date.now()}`,
            sender: 'vendor' as const,
            senderName: store.artisanName,
            text: `Merhaba ${customerProfile.fullName}, ${store.storeName} atölyemize hoş geldiniz. Ürün ölçüleri, renk veya özel sipariş detaylarını buradan demo önizleme olarak iletebilirsiniz.`,
            timestamp: 'Şimdi',
          },
          ...(formattedMessageText
            ? [
                {
                  id: `cm-store-${Date.now() + 1}`,
                  sender: 'customer' as const,
                  senderName: customerProfile.fullName,
                  text: formattedMessageText,
                  timestamp: 'Bugün · Şimdi',
                  deliveryStatus: 'Yerel demo önizleme' as const,
                },
              ]
            : []),
        ];
        const newThread: CustomerMessageThread = {
          id: `cust-thread-${Date.now()}`,
          storeId: store.id,
          storeName: store.storeName,
          artisanName: store.artisanName,
          artisanCity: store.city,
          artisanPortrait: store.profileImage,
          orderNumber: orderNumber ?? 'GENEL-SORU',
          subOrderNumber,
          productTitle: productTitle ?? `${store.storeName} Genel / Özel Sipariş Görüşmesi`,
          productImage: productImage ?? store.coverImage,
          unreadCount: 0,
          lastMessageAt: 'Şimdi',
          messages: initialMessages,
        };
        setMessageThreads((prev) => [newThread, ...prev]);
        setActiveMessageThreadId(newThread.id);
      }

      if (formattedMessageText) {
        showToast(`${store.storeName} konuşmasına demo mesajınız eklendi.`);
      }

      navigateTo({ page: 'account', tab: 'mesajlar' });
    },
    [messageThreads, customerProfile.fullName, navigateTo, showToast]
  );

  const handleCreateStoreCollection = useCallback(
    (storeId: string, collection: StoreCollectionItem) => {
      setStores((prev) =>
        prev.map((s) =>
          s.id === storeId
            ? {
                ...s,
                collections: [collection.name, ...s.collections],
                storeCollections: [collection, ...(s.storeCollections || [])],
              }
            : s
        )
      );
    },
    []
  );

  const handleDeleteStoreCollection = useCallback(
    (storeId: string, collectionId: string, collectionName: string) => {
      setStores((prev) =>
        prev.map((s) =>
          s.id === storeId
            ? {
                ...s,
                collections: s.collections.filter((c) => c !== collectionName),
                storeCollections: (s.storeCollections || []).filter(
                  (c) => c.id !== collectionId
                ),
              }
            : s
        )
      );
    },
    []
  );

  const handleUpdateStore = useCallback(
    (storeId: string, patch: Partial<ArtisanStore>) => {
      setStores((prev) =>
        prev.map((s) => (s.id === storeId ? { ...s, ...patch } : s))
      );
    },
    []
  );

  const handleUpsertProduct = useCallback(
    (product: Product, isEdit: boolean) => {
      setProducts((prev) =>
        isEdit
          ? prev.map((p) => (p.id === product.id ? product : p))
          : [product, ...prev]
      );
      showToast(
        isEdit
          ? `“${product.title}” güncellendi.`
          : `“${product.title}” mağazanıza eklendi.`
      );
    },
    [showToast]
  );

  const handleDeleteProduct = useCallback(
    (productId: string) => {
      setProducts((prev) => prev.filter((p) => p.id !== productId));
      showToast('Ürün kataloğunuzdan kaldırıldı.');
    },
    [showToast]
  );

  const handleUpdateCustomerOrder = useCallback(
    (updatedOrder: MasterOrder) => {
      if (USE_BACKEND_COMMERCE && getInMemoryAccessToken()) {
        const previous = orders.find((o) => o.id === updatedOrder.id);
        for (const nextSub of updatedOrder.subOrders) {
          const prevSub = previous?.subOrders.find((s) => s.id === nextSub.id);
          if (
            prevSub &&
            (prevSub.status !== nextSub.status ||
              prevSub.trackingCode !== nextSub.trackingCode)
          ) {
            void transitionVendorBackendOrder(nextSub.id, {
              targetStatus: TR_STATUS_TO_BACKEND[nextSub.status] ?? 'Preparing',
              trackingCode: nextSub.trackingCode,
              carrierName: nextSub.carrierName,
            }).catch((err) => {
              showToast(
                err instanceof ArastaApiError
                  ? err.problem.detail
                  : 'Sipariş durumu API’de güncellenemedi.'
              );
            });
          }
        }
      }
      setOrders((prev) =>
        prev.map((o) => (o.id === updatedOrder.id ? updatedOrder : o))
      );
    },
    [orders, showToast]
  );

  const handleUpdateCustomerBulkQuote = useCallback(
    (quoteId: string, patch: Partial<BulkQuoteRequest>) => {
      setBulkQuotes((prev) =>
        prev.map((q) => (q.id === quoteId ? { ...q, ...patch } : q))
      );
    },
    []
  );

  const handleToggleFavorite = useCallback(
    (product: Product) => {
      if (USE_BACKEND_ACCOUNT && getInMemoryAccessToken()) {
        const exists = favoriteIds.includes(product.id);
        const op = exists
          ? removeBackendFavorite(product.id)
          : addBackendFavorite(product.id);
        void op
          .then(() => {
            setFavoriteIds((prev) =>
              exists ? prev.filter((id) => id !== product.id) : Array.from(new Set([...prev, product.id]))
            );
            showToast(
              exists
                ? `“${product.title}” favorilerden çıkarıldı.`
                : `“${product.title}” favorilerinize eklendi.`
            );
          })
          .catch((err) => {
            showToast(err instanceof Error ? err.message : 'Favori işlemi başarısız.');
          });
        return;
      }

      setFavoriteIds((prev) => {
        const exists = prev.includes(product.id);
        if (exists) {
          setLastRemovedFavorite({
            type: 'product',
            id: product.id,
            label: product.title,
          });
          showToast(`“${product.title}” favorilerden çıkarıldı.`, {
            preserveUndo: true,
          });
          return prev.filter((id) => id !== product.id);
        }
        setLastRemovedFavorite(null);
        showToast(`“${product.title}” favorilerinize eklendi.`);
        return Array.from(new Set([...prev, product.id]));
      });
    },
    [showToast]
  );

  const handleAddToCart = useCallback(
    (
      product: Product,
      customNote?: string,
      quantityToAdd = 1,
      orderDetails?: CustomOrderDetails
    ) => {
      const nextColor = orderDetails?.selectedColor || product.availableColors?.[0];
      const nextSize = orderDetails?.selectedSize || product.dimensions;
      const isBulk =
        product.productionType === 'Toplu sipariş' ||
        Boolean(orderDetails?.bulkPackQty);

      if (USE_BACKEND_COMMERCE) {
        const matchedVariant = product.variantDetails?.find(
          (v) => v.name === nextColor || v.name === nextSize
        ) ?? product.variantDetails?.[0];

        void addBackendCartItem({
          productId: product.id,
          variantId: matchedVariant?.id ?? null,
          quantity: Math.max(1, quantityToAdd),
          customNote,
        })
          .then((dto) => {
            syncCartFromBackendDto(dto, products);
            showToast(`“${product.title}” sepetinize eklendi.`);
          })
          .catch((err) => {
            showToast(
              err instanceof ArastaApiError
                ? err.problem.detail
                : 'Ürün sepete eklenemedi.'
            );
          });
        return;
      }

      const initialCheck = clampCartQuantity(product, quantityToAdd);
      if (initialCheck.outOfStock) {
        showToast(`“${product.title}” şu anda stokta tükendi.`);
        return;
      }

      let wasCapped = false;
      let maxStockReached = initialCheck.maxAllowed;

      setCart((prev) => {
        const existing = prev.find(
          (i) =>
            i.product.id === product.id &&
            (i.orderDetails?.selectedColor || i.product.availableColors?.[0]) ===
              nextColor &&
            (i.orderDetails?.selectedSize || i.product.dimensions) === nextSize &&
            (i.customNote || '') === (customNote || '')
        );

        if (existing) {
          const clamped = clampCartQuantity(
            product,
            existing.quantity + quantityToAdd
          );
          wasCapped = clamped.cappedByStock;
          maxStockReached = clamped.maxAllowed;
          return prev.map((i) =>
            i.id === existing.id ? { ...i, quantity: clamped.quantity } : i
          );
        }

        wasCapped = initialCheck.cappedByStock;
        const newItem: CartItem = {
          id: `ci-${product.id}-${Date.now()}-${Math.floor(Math.random() * 999)}`,
          product,
          quantity: Math.max(1, initialCheck.quantity),
          customNote,
          orderDetails: {
            selectedColor: nextColor,
            selectedSize: nextSize,
            ...orderDetails,
          },
        };
        return [...prev, newItem];
      });

      if (wasCapped && maxStockReached !== null) {
        showToast(
          `“${product.title}” stok sınırı nedeniyle sepette en fazla ${maxStockReached} adet olarak ayarlandı.`
        );
      } else {
        showToast(
          isBulk
            ? `“${product.title}” Toplu Teklif Listesine eklendi.`
            : `“${product.title}” sepetinize eklendi.`
        );
      }
    },
    [products, showToast, syncCartFromBackendDto]
  );

  const handleUpdateCartQty = useCallback(
    (cartItemId: string, delta: number) => {
      if (USE_BACKEND_COMMERCE) {
        const current = cart.find((i) => i.id === cartItemId);
        if (!current) return;
        const nextQty = current.quantity + delta;
        const op =
          nextQty <= 0
            ? removeBackendCartItem(cartItemId)
            : updateBackendCartItem(cartItemId, nextQty, current.customNote);
        void op
          .then((dto) => syncCartFromBackendDto(dto, products))
          .catch((err) => {
            showToast(
              err instanceof ArastaApiError
                ? err.problem.detail
                : 'Sepet miktarı güncellenemedi.'
            );
          });
        return;
      }

      let cappedNotice: string | null = null;
      setCart((prev) =>
        prev
          .map((item) => {
            if (item.id !== cartItemId) return item;
            const requested = item.quantity + delta;
            if (requested <= 0) {
              return { ...item, quantity: 0 };
            }
            const clamped = clampCartQuantity(item.product, requested);
            if (clamped.cappedByStock && clamped.maxAllowed !== null && delta > 0) {
              cappedNotice = `“${item.product.title}” için maksimum stok sınırına (${clamped.maxAllowed} adet) ulaşıldı.`;
            }
            return { ...item, quantity: clamped.quantity };
          })
          .filter((item) => item.quantity > 0)
      );
      if (cappedNotice) {
        showToast(cappedNotice);
      }
    },
    [cart, products, showToast, syncCartFromBackendDto]
  );

  const handleUpdateCartItem = useCallback(
    (cartItemId: string, updates: Partial<CartItem>) => {
      setCart((prev) =>
        prev.map((item) =>
          item.id === cartItemId ? { ...item, ...updates } : item
        )
      );
      showToast('Ürün seçenekleri ve kişiselleştirme bilgileri güncellendi.');
    },
    [showToast]
  );

  const handleRemoveCartItem = useCallback(
    (cartItemId: string) => {
      if (USE_BACKEND_COMMERCE) {
        void removeBackendCartItem(cartItemId)
          .then((dto) => syncCartFromBackendDto(dto, products))
          .catch((err) => {
            showToast(
              err instanceof ArastaApiError
                ? err.problem.detail
                : 'Ürün sepetten kaldırılamadı.'
            );
          });
        return;
      }
      setCart((prev) => prev.filter((item) => item.id !== cartItemId));
    },
    [products, showToast, syncCartFromBackendDto]
  );

  const handleMoveCartItemToFavorites = useCallback(
    (cartItemId: string) => {
      const targetItem = cart.find((item) => item.id === cartItemId);
      if (!targetItem) return;
      setFavoriteIds((prev) => Array.from(new Set([...prev, targetItem.product.id])));
      setCart((prev) => prev.filter((item) => item.id !== cartItemId));
      showToast(`“${targetItem.product.title}” favorilerinize taşındı.`);
    },
    [cart, showToast]
  );

  const handleResetThreeVendorDemoCart = useCallback(() => {
    setCart(createInitialThreeVendorCart());
    setDiscountCode('');
    showToast('3 farklı üreticiden oluşan demo sepet yüklendi.');
  }, [showToast]);

  const handleSaveAddress = useCallback(
    (saved: CustomerAddress) => {
      if (USE_BACKEND_ACCOUNT && getInMemoryAccessToken()) {
        const isExisting = addresses.some((a) => a.id === saved.id);
        const payload = {
          title: saved.title,
          recipientName: saved.fullName,
          phone: saved.phone,
          city: saved.city,
          district: saved.district,
          neighborhood: saved.district,
          addressLine: saved.addressLine,
          postalCode: saved.postalCode,
          isDefaultShipping: Boolean(saved.isDefault),
          isDefaultBilling: Boolean(saved.isDefaultBilling),
          addressType: saved.addressType,
          companyName: saved.companyName,
          taxOrIdNumber: saved.taxOrIdNumber,
          taxOffice: saved.taxOffice,
        };
        const op = isExisting
          ? updateBackendAddress(saved.id, payload)
          : createBackendAddress(payload);
        void op
          .then(() => listBackendAddresses())
          .then((list) => {
            setAddresses(list.map(mapBackendAddressToFrontend));
            showToast(`“${saved.title}” adresi kaydedildi.`);
          })
          .catch((err) => {
            showToast(err instanceof Error ? err.message : 'Adres kaydedilemedi.');
          });
        return;
      }

      setAddresses((prev) => {
        const cleaned = prev.map((a) => ({
          ...a,
          isDefault: saved.isDefault ? false : a.isDefault,
          isDefaultBilling: saved.isDefaultBilling ? false : a.isDefaultBilling,
        }));
        const exists = cleaned.some((a) => a.id === saved.id);
        return exists
          ? cleaned.map((a) => (a.id === saved.id ? saved : a))
          : [saved, ...cleaned];
      });
      showToast(`“${saved.title}” adresi kaydedildi.`);
    },
    [showToast]
  );

  const handleSetDefaultShippingAddress = useCallback(
    (addressId: string) => {
      setAddresses((prev) =>
        prev.map((a) => ({ ...a, isDefault: a.id === addressId }))
      );
      showToast('Varsayılan teslimat adresi güncellendi.');
    },
    [showToast]
  );

  const handleSetDefaultBillingAddress = useCallback(
    (addressId: string) => {
      setAddresses((prev) =>
        prev.map((a) => ({ ...a, isDefaultBilling: a.id === addressId }))
      );
      showToast('Varsayılan fatura adresi güncellendi.');
    },
    [showToast]
  );

  const handleDeleteAddress = useCallback(
    (addressId: string) => {
      if (USE_BACKEND_ACCOUNT && getInMemoryAccessToken()) {
        void deleteBackendAddress(addressId)
          .then(() => listBackendAddresses())
          .then((list) => {
            setAddresses(list.map(mapBackendAddressToFrontend));
            showToast('Kayıtlı adres kaldırıldı.');
          })
          .catch((err) => {
            showToast(err instanceof Error ? err.message : 'Adres silinemedi.');
          });
        return;
      }

      setAddresses((prev) => prev.filter((a) => a.id !== addressId));
      showToast('Kayıtlı adres kaldırıldı.');
    },
    [showToast]
  );

  const handlePlaceDemoOrder = useCallback(
    async (params: {
      shippingAddress: CustomerAddress;
      invoiceInfo: InvoiceInfo;
      paymentMethod: PaymentMethod;
      paymentGateway: PaymentGatewaySlot;
      orderNote?: string;
      idempotencyKey?: string;
    }): Promise<MasterOrder> => {
      if (
        params.idempotencyKey &&
        processedCheckoutOrdersRef.current.has(params.idempotencyKey)
      ) {
        return processedCheckoutOrdersRef.current.get(params.idempotencyKey)!;
      }

      if (USE_BACKEND_COMMERCE) {
        const key = params.idempotencyKey || `chk-${Date.now()}-${Math.random().toString(16).slice(2)}`;
        try {
          const res = await submitBackendCheckout(
            {
              shippingAddress: {
                fullName: params.shippingAddress.fullName,
                phone: params.shippingAddress.phone,
                city: params.shippingAddress.city,
                district: params.shippingAddress.district,
                addressLine: params.shippingAddress.addressLine,
              },
              discountCode: discountCode || null,
              paymentProvider:
                params.paymentGateway.adapterId === 'iyzico'
                  ? 'iyzico'
                  : params.paymentGateway.adapterId === 'paytr'
                    ? 'paytr'
                    : 'demo',
            },
            key
          );
          setCart([]);
          setDiscountCode('');
          showToast(`Sipariş ${res.orderNumber} oluşturuldu (${res.paymentStatus}).`);
          const detail = await fetchMyBackendOrderById(res.masterOrderId);
          const mapped = mapBackendMasterOrderToFrontend(detail);
          setOrders((prev) => [mapped, ...prev.filter((o) => o.id !== mapped.id)]);
          if (params.idempotencyKey) {
            processedCheckoutOrdersRef.current.set(params.idempotencyKey, mapped);
          }
          return mapped;
        } catch (err) {
          const msg =
            err instanceof ArastaApiError
              ? err.problem.detail
              : 'Checkout işlemi başarısız oldu.';
          showToast(msg);
          throw new Error(msg);
        }
      }

      const pricing = calculateCartPricing(cart, discountCode);
      if (pricing.standardItems.length === 0) {
        throw new Error('Sepette siparişe dönüştürülecek ürün bulunamadı.');
      }

      const created = createMasterOrderFromCheckout({
        pricing,
        shippingAddress: params.shippingAddress,
        invoiceInfo: params.invoiceInfo,
        paymentMethod: params.paymentMethod,
        paymentGateway: params.paymentGateway,
        orderNote: params.orderNote,
        existingOrderNumbers: orders.map((o) => o.orderNumber),
      });

      if (params.idempotencyKey) {
        processedCheckoutOrdersRef.current.set(params.idempotencyKey, created);
      }

      setOrders((prev) => [created, ...prev]);

      // Track demo campaign coupon usage when a discount code was applied
      if (
        created.discountCode &&
        created.financials.originalDiscountTotalKurus > 0
      ) {
        const appliedCode = created.discountCode.toUpperCase();
        setAdminCampaigns((prev) =>
          prev.map((c) =>
            c.code.toUpperCase() === appliedCode
              ? { ...c, usedCount: c.usedCount + 1 }
              : c
          )
        );
        setAdminCampaignUsages((prev) => [
          {
            id: `use-${Date.now()}`,
            campaignId:
              adminCampaigns.find((c) => c.code.toUpperCase() === appliedCode)
                ?.id ?? `cmp-${appliedCode.toLowerCase()}`,
            campaignCode: appliedCode,
            orderNumber: created.orderNumber,
            customerName: created.shippingAddress.fullName,
            discountAppliedKurus: created.financials.originalDiscountTotalKurus,
            usedAt: created.createdAt,
            source: 'order_history',
          },
          ...prev,
        ]);
      }

      setCart((prev) => prev.filter((item) => isBulkQuoteItem(item)));
      setDiscountCode('');
      showToast(
        `Demo sipariş ${created.orderNumber} (${created.subOrders.length} alt sipariş) oluşturuldu.`
      );
      return created;
    },
    [cart, discountCode, orders, adminCampaigns, showToast]
  );

  const handleCreateBulkQuote = useCallback(
    (quote: BulkQuoteRequest) => {
      setBulkQuotes((prev) => [quote, ...prev]);
      showToast(`Toplu teklif talebi ${quote.requestNumber} oluşturuldu.`);
    },
    [showToast]
  );

  const handleSubmitBulkQuoteFromCart = useCallback(
    (cartItemId: string, quote: BulkQuoteRequest) => {
      setBulkQuotes((prev) => [quote, ...prev]);
      setCart((prev) => prev.filter((item) => item.id !== cartItemId));
      showToast(`Toplu teklif talebi ${quote.requestNumber} üreticiye iletildi.`);
    },
    [showToast]
  );

  const handleCancelSubOrders = useCallback(
    async (
      masterOrderId: string,
      subOrderIds: string[],
      reason: string,
      explanation: string
    ) => {
      if (USE_BACKEND_COMMERCE && getInMemoryAccessToken()) {
        try {
          for (const subId of subOrderIds) {
            await createBackendAfterSalesRequest(masterOrderId, {
              subOrderId: subId,
              type: 'Cancel',
              reason: `${reason}${explanation ? ` - ${explanation}` : ''}`,
              requestedQuantity: 1,
            });
          }
          const res = await fetchMyBackendOrders(1, 30);
          setOrders(res.items.map(mapBackendMasterOrderToFrontend));
          void loadBackendAccountData();
          showToast(
            'Seçilen alt siparişler için iptal talebi sunucuya kaydedildi; diğer üreticiler etkilenmedi.'
          );
        } catch (err) {
          showToast(
            err instanceof ArastaApiError
              ? err.problem.detail
              : 'İptal talebi API’ye iletilemedi.'
          );
        }
        return;
      }
      setOrders((prev) =>
        prev.map((ord) =>
          ord.id === masterOrderId
            ? applyMasterOrMultiSubOrderCancel(
                ord,
                subOrderIds,
                reason,
                explanation
              )
            : ord
        )
      );
      showToast(
        'Seçilen alt siparişler için iptal kaydı oluşturuldu; diğer üreticiler etkilenmedi.'
      );
    },
    [loadBackendAccountData, showToast]
  );

  const handleSubmitPartialReturn = useCallback(
    async (params: {
      masterOrderId: string;
      subOrderId: string;
      selections: Array<{ orderItemId: string; quantity: number }>;
      reason: string;
      explanation: string;
      attachments: AfterSalesAttachment[];
    }) => {
      if (USE_BACKEND_COMMERCE && getInMemoryAccessToken()) {
        try {
          for (const sel of params.selections) {
            await createBackendAfterSalesRequest(params.masterOrderId, {
              subOrderId: params.subOrderId,
              orderItemId: sel.orderItemId,
              type: 'Return',
              reason: `${params.reason}${params.explanation ? ` - ${params.explanation}` : ''}`,
              requestedQuantity: sel.quantity,
            });
          }
          const res = await fetchMyBackendOrders(1, 30);
          setOrders(res.items.map(mapBackendMasterOrderToFrontend));
          void loadBackendAccountData();
          showToast('İade talebiniz sunucuya kaydedildi.');
        } catch (err) {
          showToast(
            err instanceof ArastaApiError
              ? err.problem.detail
              : 'İade talebi API’ye iletilemedi.'
          );
        }
        return;
      }
      setOrders((prev) =>
        prev.map((ord) =>
          ord.id === params.masterOrderId
            ? applyPartialReturnRequest({
                order: ord,
                subOrderId: params.subOrderId,
                selections: params.selections,
                reason: params.reason,
                explanation: params.explanation,
                attachments: params.attachments,
              })
            : ord
        )
      );
      showToast(
        'İade talebiniz üretici incelemesine iletildi; diğer ürünler ve atölyeler etkilenmedi.'
      );
    },
    [showToast]
  );

  const handleReviewOrderItem = useCallback(
    (
      masterOrderId: string,
      subOrderId: string,
      orderItemId: string,
      rating: number,
      comment: string
    ) => {
      setOrders((prev) =>
        prev.map((ord) => {
          if (ord.id !== masterOrderId) return ord;
          return {
            ...ord,
            subOrders: ord.subOrders.map((sub) => {
              if (sub.id !== subOrderId) return sub;
              return {
                ...sub,
                items: sub.items.map((item) =>
                  item.id === orderItemId
                    ? {
                        ...item,
                        userReview: {
                          rating,
                          comment,
                          date: '21 Aralık 2026',
                        },
                      }
                    : item
                ),
              };
            }),
          };
        })
      );
      showToast('Ürün değerlendirmeniz kaydedildi.');
    },
    [showToast]
  );

  const handleUpdateStoreStory = useCallback(
    (storeId: string, updatedStory: string, updatedManifesto: string) => {
      setStores((prev) =>
        prev.map((s) =>
          s.id === storeId
            ? { ...s, story: updatedStory, manifesto: updatedManifesto }
            : s
        )
      );
      showToast('Mağaza hikâyesi ve manifestosu güncellendi.');
    },
    [showToast]
  );

  const handleStartLearning = useCallback(
    (itemId: string) => {
      setLearningProgress((prev) =>
        prev.startedIds.includes(itemId)
          ? prev
          : { ...prev, startedIds: [...prev.startedIds, itemId] }
      );
      showToast('Atölye rehberi öğrenme listenize başlatıldı.');
    },
    [showToast]
  );

  const handleToggleLearningStep = useCallback(
    (itemId: string, stepIndex: number, step: CraftLearningStep) => {
      const key = `${itemId}-step-${stepIndex}`;
      setLearningProgress((prev) => {
        const exists = prev.completedStepKeys.includes(key);
        const nextSteps = exists
          ? prev.completedStepKeys.filter((k) => k !== key)
          : [...prev.completedStepKeys, key];
        const nextStarted = prev.startedIds.includes(itemId)
          ? prev.startedIds
          : [...prev.startedIds, itemId];
        return {
          ...prev,
          startedIds: nextStarted,
          completedStepKeys: nextSteps,
          lastVisitedSections: {
            ...prev.lastVisitedSections,
            [itemId]: {
              stepNumber: step.stepNumber,
              stepTitle: step.title,
              updatedAt: 'Az önce',
            },
          },
        };
      });
    },
    []
  );

  const handleSetLastLearningSection = useCallback(
    (itemId: string, step: CraftLearningStep) => {
      setLearningProgress((prev) => ({
        ...prev,
        startedIds: prev.startedIds.includes(itemId)
          ? prev.startedIds
          : [...prev.startedIds, itemId],
        lastVisitedSections: {
          ...prev.lastVisitedSections,
          [itemId]: {
            stepNumber: step.stepNumber,
            stepTitle: step.title,
            updatedAt: 'Az önce',
          },
        },
      }));
      showToast(`Son kaldığınız bölüm kaydedildi: Adım ${step.stepNumber}`);
    },
    [showToast]
  );

  const handleToggleSaveLearning = useCallback(
    (itemId: string) => {
      setLearningProgress((prev) => {
        const exists = prev.savedIds.includes(itemId);
        return {
          ...prev,
          savedIds: exists
            ? prev.savedIds.filter((id) => id !== itemId)
            : [...prev.savedIds, itemId],
        };
      });
    },
    []
  );

  const handleToggleCompleteLearning = useCallback(
    (itemId: string) => {
      setLearningProgress((prev) => {
        const isDone = prev.completedIds.includes(itemId);
        return {
          ...prev,
          startedIds: prev.startedIds.includes(itemId)
            ? prev.startedIds
            : [...prev.startedIds, itemId],
          completedIds: isDone
            ? prev.completedIds.filter((id) => id !== itemId)
            : [...prev.completedIds, itemId],
        };
      });
    },
    []
  );

  const handleToggleEventInterest = useCallback(
    (eventId: string) => {
      setLearningProgress((prev) => {
        const exists = prev.interestedEventIds.includes(eventId);
        showToast(
          exists
            ? 'Etkinlik takip listenizden çıkarıldı.'
            : 'Etkinlik demo takip listenize eklendi.'
        );
        return {
          ...prev,
          interestedEventIds: exists
            ? prev.interestedEventIds.filter((id) => id !== eventId)
            : [...prev.interestedEventIds, eventId],
        };
      });
    },
    [showToast]
  );

  const uniqueFavoriteIds = useMemo(
    () => Array.from(new Set(favoriteIds)),
    [favoriteIds]
  );
  const uniqueFollowedStoreIds = useMemo(
    () => Array.from(new Set(followedStoreIds)),
    [followedStoreIds]
  );
  const uniqueFavoriteCollectionIds = useMemo(
    () => Array.from(new Set(favoriteCollectionIds)),
    [favoriteCollectionIds]
  );

  const favoriteProducts = useMemo(() => {
    const publishedMap = new Map<string, Product>();
    products.forEach((p) => {
      if (p.listingStatus !== 'Taslak') {
        publishedMap.set(p.id, p);
      }
    });
    return uniqueFavoriteIds
      .map((id) => publishedMap.get(id))
      .filter((p): p is Product => Boolean(p));
  }, [products, uniqueFavoriteIds]);

  const unavailableFavoriteIds = useMemo(() => {
    const publishedIds = new Set(
      products.filter((p) => p.listingStatus !== 'Taslak').map((p) => p.id)
    );
    return uniqueFavoriteIds.filter((id) => !publishedIds.has(id));
  }, [products, uniqueFavoriteIds]);

  const followedStores = useMemo(() => {
    const storeMap = new Map(stores.map((s) => [s.id, s]));
    return uniqueFollowedStoreIds
      .map((id) => storeMap.get(id))
      .filter((s): s is ArtisanStore => Boolean(s));
  }, [stores, uniqueFollowedStoreIds]);

  const favoriteCollections = useMemo(() => {
    const colMap = new Map(collections.map((c) => [c.id, c]));
    return uniqueFavoriteCollectionIds
      .map((id) => colMap.get(id))
      .filter((c): c is Collection => Boolean(c));
  }, [collections, uniqueFavoriteCollectionIds]);

  const totalFavoriteCount =
    favoriteProducts.length +
    unavailableFavoriteIds.length +
    followedStores.length +
    favoriteCollections.length;
  const unreadMessageCount = useMemo(
    () => messageThreads.reduce((sum, t) => sum + t.unreadCount, 0),
    [messageThreads]
  );
  const accountNotifications = useMemo(() => {
    if (USE_BACKEND_ACCOUNT && getInMemoryAccessToken()) {
      return backendNotifications;
    }
    return buildAccountNotifications({
      orders,
      messageThreads,
      followedStores,
      profile: customerProfile,
      preferences: customerPreferences,
    });
  }, [backendNotifications, orders, messageThreads, followedStores, customerProfile, customerPreferences]);
  const unreadNotificationCount = useMemo(
    () =>
      accountNotifications.filter((n) => !readNotificationIds.includes(n.id))
        .length,
    [accountNotifications, readNotificationIds]
  );
  const handleMarkNotificationRead = useCallback((notifId: string) => {
    setReadNotificationIds((prev) =>
      prev.includes(notifId) ? prev : [...prev, notifId]
    );
    if (USE_BACKEND_ACCOUNT && getInMemoryAccessToken()) {
      void markBackendNotificationRead(notifId).catch(() => {});
    }
  }, []);
  const handleMarkAllNotificationsRead = useCallback((allIds: string[]) => {
    setReadNotificationIds((prev) => Array.from(new Set([...prev, ...allIds])));
    if (USE_BACKEND_ACCOUNT && getInMemoryAccessToken()) {
      void markAllBackendNotificationsRead().catch(() => {});
    }
  }, []);
  const cartTotalCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  // Platform Management Center Aggregators & RBAC-Guarded Handlers
  const adminVendorRows = useMemo(
    () =>
      buildAdminVendorRows({
        stores,
        products,
        orders,
        governanceRecords: adminVendorGov,
      }),
    [stores, products, orders, adminVendorGov]
  );

  const adminProductRows = useMemo(
    () =>
      buildAdminProductRows({
        products,
        moderationRecords: adminProductMod,
      }),
    [products, adminProductMod]
  );

  const handleAdminAuthenticate = useCallback(
    (nextSession: AdminUserSession) => {
      const now = new Date();
      const enrichedSession: AdminUserSession = {
        ...nextSession,
        sessionId:
          nextSession.sessionId ?? `sess-${now.getTime().toString(36)}`,
        authenticatedAtUtc: nextSession.authenticatedAtUtc ?? now.toISOString(),
        expiresAtUtc:
          nextSession.expiresAtUtc ??
          new Date(now.getTime() + 8 * 60 * 60 * 1000).toISOString(),
      };
      setAdminSession(enrichedSession);
      setAdminAuditLogs((prev) => [
        {
          id: `aud-login-${now.getTime()}`,
          timestamp: enrichedSession.authenticatedAt,
          timestampUtc: now.toISOString(),
          correlationId: `corr-auth-${now.getTime().toString(36)}`,
          actorId: enrichedSession.user.id,
          actorName: enrichedSession.user.fullName,
          actorRoleId: enrichedSession.user.roleId,
          actorRoleName: enrichedSession.role?.name ?? enrichedSession.user.roleId,
          moduleId: 'genel-bakis',
          action: 'view',
          targetType: 'session',
          targetId: enrichedSession.user.id,
          targetLabel: 'Platform Yönetim Merkezi Oturumu',
          summary: `${enrichedSession.role?.name ?? enrichedSession.user.roleId} rolü ile yönetici oturumu başlatıldı.`,
          afterSnapshot: {
            roleId: enrichedSession.user.roleId,
            sessionId: enrichedSession.sessionId,
            verificationChannel: enrichedSession.verificationChannel,
          },
          result: 'success',
          severity: 'info',
          source: 'demo_client_session',
        },
        ...prev,
      ]);
      showToast(
        `${enrichedSession.user.fullName} (${enrichedSession.role.name}) olarak yönetim merkezine giriş yapıldı.`
      );
    },
    [showToast]
  );

  const handleAdminSignOut = useCallback(() => {
    setAdminSession(null);
    showToast('Platform Yönetim Merkezi oturumu kapatıldı.');
  }, [showToast]);

  const handleSwitchDemoAdminRole = useCallback(
    (roleId: AdminRoleId) => {
      const targetUser = DEMO_ADMIN_ACCOUNTS.find((a) => a.roleId === roleId);
      if (!targetUser) return;
      const roleDef = ADMIN_ROLES[roleId];
      const now = new Date();
      const prevRoleId = adminSession?.user.roleId;
      const prevActorName = adminSession?.user.fullName;

      const nextSession: AdminUserSession = {
        user: targetUser,
        role: roleDef,
        sessionId: `sess-${now.getTime().toString(36)}`,
        authenticatedAt: formatTurkishDateTime(now),
        authenticatedAtUtc: now.toISOString(),
        expiresAtUtc: new Date(now.getTime() + 8 * 60 * 60 * 1000).toISOString(),
        authMode: 'client_demo_session',
        verificationChannel: 'email',
      };

      setAdminSession(nextSession);
      setAdminAuditLogs((prev) => [
        {
          id: `aud-roleswitch-${now.getTime()}`,
          timestamp: nextSession.authenticatedAt,
          timestampUtc: now.toISOString(),
          correlationId: `corr-rbac-${now.getTime().toString(36)}`,
          actorId: adminSession?.user.id ?? targetUser.id,
          actorName: prevActorName ?? targetUser.fullName,
          actorRoleId: prevRoleId ?? targetUser.roleId,
          actorRoleName: adminSession?.role.name ?? roleDef.name,
          moduleId: 'yetki-yonetimi',
          action: 'edit',
          targetType: 'session',
          targetId: targetUser.id,
          targetLabel: `Demo Rol Geçişi: ${roleDef.name}`,
          summary: `Yönetim önizleme rolü "${prevRoleId ?? 'anon'}" → "${roleId}" olarak değiştirildi.`,
          beforeSnapshot: prevRoleId ? { roleId: prevRoleId } : undefined,
          afterSnapshot: { roleId, sessionId: nextSession.sessionId },
          result: 'success',
          severity: 'info',
          source: 'demo_client_session',
        },
        ...prev,
      ]);
      showToast(`${targetUser.fullName} (${roleDef.name}) demo rolüne geçildi.`);
    },
    [adminSession, showToast]
  );

  const handleAdminVendorOperation = useCallback(
    (
      storeId: string,
      operation: 'approve' | 'reject' | 'suspend' | 'reactivate',
      reason?: string
    ) => {
      try {
        const res = executeVendorStatusMutation({
          session: adminSession,
          storeId,
          operation,
          reason,
          governanceRecords: adminVendorGov,
          stores,
        });
        setAdminVendorGov(res.governanceRecords);
        setStores(res.stores);
        setAdminAuditLogs((prev) => [res.auditEntry, ...prev]);
        showToast(`${res.targetName}: ${res.auditEntry.summary}`);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Üretici işlemi gerçekleştirilemedi.'
        );
      }
    },
    [adminSession, adminVendorGov, stores, showToast]
  );

  const handleAdminProductOperation = useCallback(
    (productId: string, operation: 'approve' | 'reject', reason?: string) => {
      try {
        const res = executeProductModerationMutation({
          session: adminSession,
          productId,
          operation,
          reason,
          moderationRecords: adminProductMod,
          products,
        });
        setAdminProductMod(res.moderationRecords);
        setProducts(res.products);
        setAdminAuditLogs((prev) => [res.auditEntry, ...prev]);
        showToast(`${res.targetTitle}: ${res.auditEntry.summary}`);
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : 'Ürün moderasyon işlemi gerçekleştirilemedi.'
        );
      }
    },
    [adminSession, adminProductMod, products, showToast]
  );

  const handleAdminUpdateSubOrderStatus = useCallback(
    (
      orderId: string,
      subOrderId: string,
      nextStatus: MasterOrder['subOrders'][number]['status'],
      note?: string
    ) => {
      const targetOrder = orders.find((o) => o.id === orderId);
      if (!targetOrder) {
        showToast('Sipariş kaydı bulunamadı.');
        return;
      }
      if (USE_BACKEND_COMMERCE && getInMemoryAccessToken()) {
        void transitionAdminBackendOrder(subOrderId, {
          targetStatus: TR_STATUS_TO_BACKEND[nextStatus] ?? 'Preparing',
          reason: note,
        }).catch((err) => {
          showToast(
            err instanceof ArastaApiError
              ? err.problem.detail
              : 'Yönetici durum geçişi API’de reddedildi.'
          );
        });
      }
      try {
        const res = executeAdminOrderStatusMutation({
          session: adminSession,
          order: targetOrder,
          subOrderId,
          nextStatus,
          note,
        });
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? res.updatedOrder : o))
        );
        setAdminAuditLogs((prev) => [res.auditEntry, ...prev]);
        showToast(res.auditEntry.summary);
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : 'Sipariş durumu güncellenemedi.'
        );
      }
    },
    [adminSession, orders, showToast]
  );

  // Phase 08.2 — Derived Finance Ledger, Balances, Reconciliations & Live Customer Sync
  const adminFinanceLedger = useMemo(
    () => buildFinanceLedgerFromOrders(orders, adminCommissionConfig, products),
    [orders, adminCommissionConfig, products]
  );

  const adminVendorBalances = useMemo(
    () => buildVendorBalances(stores, adminFinanceLedger),
    [stores, adminFinanceLedger]
  );

  const adminReconciliations = useMemo(
    () => buildReconciliationRecords(orders, adminFinanceLedger),
    [orders, adminFinanceLedger]
  );

  const liveSyncedAdminCustomers = useMemo(
    () =>
      adminCustomers.map((c) =>
        c.isLiveActiveCustomer
          ? {
              ...c,
              fullName: customerProfile.fullName,
              email: customerProfile.email,
              phone: customerProfile.phone,
              city: customerProfile.city,
              favoriteProductIds: uniqueFavoriteIds,
              followedStoreIds: uniqueFollowedStoreIds,
            }
          : c
      ),
    [
      adminCustomers,
      customerProfile,
      uniqueFavoriteIds,
      uniqueFollowedStoreIds,
    ]
  );

  const handleUpdateCommissionRate = useCallback(
    (nextRatePercent: number, reason: string) => {
      try {
        const res = executeUpdateCommissionConfig({
          session: adminSession,
          currentConfig: adminCommissionConfig,
          nextDefaultRatePercent: nextRatePercent,
          reason,
        });
        setAdminCommissionConfig(res.config);
        setAdminAuditLogs((prev) => [res.auditEntry, ...prev]);
        showToast(res.auditEntry.summary);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Komisyon oranı güncellenemedi.'
        );
      }
    },
    [adminSession, adminCommissionConfig, showToast]
  );

  const handleApprovePayoutPeriodSimulation = useCallback(
    (periodId: string, reason: string) => {
      try {
        const res = executeSimulatePayoutPeriodApproval({
          session: adminSession,
          periods: adminPayoutPeriods,
          periodId,
          reason,
        });
        setAdminPayoutPeriods(res.periods);
        setAdminAuditLogs((prev) => [res.auditEntry, ...prev]);
        showToast(res.auditEntry.summary);
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : 'Ödeme dönemi simülasyonu onaylanamadı.'
        );
      }
    },
    [adminSession, adminPayoutPeriods, showToast]
  );

  const handleUpdateCustomerStatus = useCallback(
    (
      customerId: string,
      nextStatus: AdminCustomerAccountStatus,
      reason: string
    ) => {
      try {
        const res = executeCustomerStatusMutation({
          session: adminSession,
          customers: liveSyncedAdminCustomers,
          customerId,
          nextStatus,
          reason,
        });
        setAdminCustomers(res.customers);
        setAdminAuditLogs((prev) => [res.auditEntry, ...prev]);
        showToast(res.auditEntry.summary);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Müşteri durumu güncellenemedi.'
        );
      }
    },
    [adminSession, liveSyncedAdminCustomers, showToast]
  );

  const handleAddCustomerNote = useCallback(
    (customerId: string, noteText: string) => {
      try {
        const res = executeAddCustomerAdminNote({
          session: adminSession,
          customers: liveSyncedAdminCustomers,
          customerId,
          noteText,
        });
        setAdminCustomers(res.customers);
        setAdminAuditLogs((prev) => [res.auditEntry, ...prev]);
        showToast(res.auditEntry.summary);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Müşteri notu eklenemedi.'
        );
      }
    },
    [adminSession, liveSyncedAdminCustomers, showToast]
  );

  const handleUpsertCmsContent = useCallback(
    (
      draft: Omit<
        AdminCmsContentItem,
        'updatedAt' | 'updatedBy' | 'isDemoRecord'
      >
    ) => {
      try {
        const res = executeUpsertCmsContent({
          session: adminSession,
          items: adminCmsContent,
          draft,
        });
        setAdminCmsContent(res.items);
        setAdminAuditLogs((prev) => [res.auditEntry, ...prev]);
        showToast(res.auditEntry.summary);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'İçerik kaydedilemedi.'
        );
      }
    },
    [adminSession, adminCmsContent, showToast]
  );

  const handleTransitionCmsStatus = useCallback(
    (itemId: string, nextStatus: AdminContentStatus, reason?: string) => {
      try {
        const res = executeCmsStatusTransition({
          session: adminSession,
          items: adminCmsContent,
          itemId,
          nextStatus,
          reason,
        });
        setAdminCmsContent(res.items);
        setAdminAuditLogs((prev) => [res.auditEntry, ...prev]);
        showToast(res.auditEntry.summary);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'İçerik durumu güncellenemedi.'
        );
      }
    },
    [adminSession, adminCmsContent, showToast]
  );

  const handleDeleteCmsContent = useCallback(
    (itemId: string, reason: string) => {
      try {
        const res = executeDeleteCmsContent({
          session: adminSession,
          items: adminCmsContent,
          itemId,
          reason,
        });
        setAdminCmsContent(res.items);
        setAdminAuditLogs((prev) => [res.auditEntry, ...prev]);
        showToast(res.auditEntry.summary);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'İçerik silinemedi.'
        );
      }
    },
    [adminSession, adminCmsContent, showToast]
  );

  const handleUpsertAdminCategory = useCallback(
    (draft: AdminCategoryConfig) => {
      try {
        const res = executeUpsertAdminCategory({
          session: adminSession,
          categories: adminCategories,
          draft,
        });
        setAdminCategories(res.categories);
        setAdminAuditLogs((prev) => [res.auditEntry, ...prev]);
        showToast(res.auditEntry.summary);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Kategori kaydedilemedi.'
        );
      }
    },
    [adminSession, adminCategories, showToast]
  );

  const handleReorderAdminCategory = useCallback(
    (categoryId: string, direction: 'up' | 'down') => {
      try {
        const res = executeReorderCategories({
          session: adminSession,
          categories: adminCategories,
          categoryId,
          direction,
        });
        setAdminCategories(res.categories);
        setAdminAuditLogs((prev) => [res.auditEntry, ...prev]);
        showToast(res.auditEntry.summary);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Kategori sırası güncellenemedi.'
        );
      }
    },
    [adminSession, adminCategories, showToast]
  );

  const handleDeleteAdminCategory = useCallback(
    (categoryId: string, reason: string) => {
      try {
        const res = executeDeleteAdminCategory({
          session: adminSession,
          categories: adminCategories,
          categoryId,
          products,
          reason,
        });
        setAdminCategories(res.categories);
        setAdminAuditLogs((prev) => [res.auditEntry, ...prev]);
        showToast(res.auditEntry.summary);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Kategori silinemedi.'
        );
      }
    },
    [adminSession, adminCategories, products, showToast]
  );

  const handleUpsertAdminCollection = useCallback(
    (draft: AdminCollectionRecord) => {
      try {
        const res = executeUpsertAdminCollection({
          session: adminSession,
          collections: adminCollections,
          draft,
        });
        setAdminCollections(res.collections);
        setAdminAuditLogs((prev) => [res.auditEntry, ...prev]);
        showToast(res.auditEntry.summary);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Koleksiyon kaydedilemedi.'
        );
      }
    },
    [adminSession, adminCollections, showToast]
  );

  const handleDeleteAdminCollection = useCallback(
    (collectionId: string, reason: string, forceUnlink: boolean) => {
      try {
        const res = executeDeleteAdminCollection({
          session: adminSession,
          collections: adminCollections,
          collectionId,
          reason,
          forceUnlinkProducts: forceUnlink,
        });
        setAdminCollections(res.collections);
        setAdminAuditLogs((prev) => [res.auditEntry, ...prev]);
        showToast(res.auditEntry.summary);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Koleksiyon silinemedi.'
        );
      }
    },
    [adminSession, adminCollections, showToast]
  );

  const handleUpsertCampaign = useCallback(
    (
      draft: Omit<
        AdminCampaignCoupon,
        'createdBy' | 'updatedAt' | 'isDemoCampaign'
      >
    ) => {
      try {
        const res = executeUpsertCampaign({
          session: adminSession,
          campaigns: adminCampaigns,
          draft,
        });
        setAdminCampaigns(res.campaigns);
        setAdminAuditLogs((prev) => [res.auditEntry, ...prev]);
        showToast(res.auditEntry.summary);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Kampanya kaydedilemedi.'
        );
      }
    },
    [adminSession, adminCampaigns, showToast]
  );

  const handleDeleteCampaign = useCallback(
    (campaignId: string, reason: string) => {
      try {
        const res = executeDeleteCampaign({
          session: adminSession,
          campaigns: adminCampaigns,
          campaignId,
          reason,
        });
        setAdminCampaigns(res.campaigns);
        setAdminAuditLogs((prev) => [res.auditEntry, ...prev]);
        showToast(res.auditEntry.summary);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Kampanya silinemedi.'
        );
      }
    },
    [adminSession, adminCampaigns, showToast]
  );

  const handleUpdateSupportTicket = useCallback(
    (params: {
      ticketId: string;
      nextStatus?: AdminSupportTicketStatus;
      assignedAdminId?: string;
      assignedAdminName?: string;
      resolutionNote?: string;
    }) => {
      try {
        const res = executeUpdateSupportTicket({
          session: adminSession,
          tickets: adminSupportTickets,
          ...params,
        });
        setAdminSupportTickets(res.tickets);
        setAdminAuditLogs((prev) => [res.auditEntry, ...prev]);
        showToast(res.auditEntry.summary);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Destek talebi güncellenemedi.'
        );
      }
    },
    [adminSession, adminSupportTickets, showToast]
  );

  const handleAddSupportMessageOrNote = useCallback(
    (params: { ticketId: string; text: string; isInternalNote: boolean }) => {
      try {
        const res = executeAddSupportMessageOrNote({
          session: adminSession,
          tickets: adminSupportTickets,
          ...params,
        });
        setAdminSupportTickets(res.tickets);
        setAdminAuditLogs((prev) => [res.auditEntry, ...prev]);
        showToast(res.auditEntry.summary);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Mesaj / not eklenemedi.'
        );
      }
    },
    [adminSession, adminSupportTickets, showToast]
  );

  const handleExportReportCsv = useCallback(
    (report: AdminReportResult) => {
      try {
        const res = exportReportToCsv({ session: adminSession, report });
        const blob = new Blob([`\uFEFF${res.csv}`], {
          type: 'text/csv;charset=utf-8;',
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `arasta-rapor-${report.type}-demo.csv`;
        link.click();
        URL.revokeObjectURL(url);
        setAdminAuditLogs((prev) => [res.auditEntry, ...prev]);
        showToast(res.auditEntry.summary);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Rapor dışa aktarım yetkisi yok.'
        );
      }
    },
    [adminSession, showToast]
  );

  const handleExportAuditCsv = useCallback(() => {
    try {
      const csv = buildAuditLogCsv(adminSession, adminAuditLogs);
      const blob = new Blob([`\uFEFF${csv}`], {
        type: 'text/csv;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'arasta-denetim-kayitlari-demo.csv';
      link.click();
      URL.revokeObjectURL(url);
      showToast('Denetim kayıtları CSV olarak indirildi (Demo).');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Dışa aktarım yetkisi yok.'
      );
    }
  }, [adminSession, adminAuditLogs, showToast]);

  if (route.page === 'admin') {
    return (
      <>
        <PlatformAdminCenter
          session={adminSession}
          activeModule={route.module}
          activeSubView={route.subView}
          requestedPath={buildPathFromRoute(route)}
          stores={stores}
          products={products}
          vendorRows={adminVendorRows}
          productRows={adminProductRows}
          orders={orders}
          auditLogs={adminAuditLogs}
          messageThreads={messageThreads}
          commissionConfig={adminCommissionConfig}
          financeLedgerEntries={adminFinanceLedger}
          vendorBalances={adminVendorBalances}
          payoutPeriods={adminPayoutPeriods}
          reconciliations={adminReconciliations}
          customers={liveSyncedAdminCustomers}
          cmsContentItems={adminCmsContent}
          categoryConfigs={adminCategories}
          collectionRecords={adminCollections}
          campaigns={adminCampaigns}
          campaignUsages={adminCampaignUsages}
          supportTickets={adminSupportTickets}
          onAuthenticate={handleAdminAuthenticate}
          onSignOut={handleAdminSignOut}
          onSwitchDemoRole={handleSwitchDemoAdminRole}
          onNavigateAdmin={(moduleId: AdminModuleId, subView?: string) =>
            navigateTo(
              { page: 'admin', module: moduleId, subView },
              { preserveScroll: true }
            )
          }
          onReturnToStorefront={() => navigateTo({ page: 'home' })}
          onApproveVendor={(storeId) =>
            handleAdminVendorOperation(storeId, 'approve')
          }
          onRejectVendor={(storeId, reason) =>
            handleAdminVendorOperation(storeId, 'reject', reason)
          }
          onSuspendVendor={(storeId, reason) =>
            handleAdminVendorOperation(storeId, 'suspend', reason)
          }
          onReactivateVendor={(storeId) =>
            handleAdminVendorOperation(storeId, 'reactivate')
          }
          onApproveProduct={(productId) =>
            handleAdminProductOperation(productId, 'approve')
          }
          onRejectProduct={(productId, reason) =>
            handleAdminProductOperation(productId, 'reject', reason)
          }
          onAdminUpdateSubOrderStatus={handleAdminUpdateSubOrderStatus}
          onExportAuditCsv={handleExportAuditCsv}
          onUpdateCommissionRate={handleUpdateCommissionRate}
          onApprovePayoutPeriodSimulation={handleApprovePayoutPeriodSimulation}
          onUpdateCustomerStatus={handleUpdateCustomerStatus}
          onAddCustomerNote={handleAddCustomerNote}
          onUpsertCmsContent={handleUpsertCmsContent}
          onTransitionCmsStatus={handleTransitionCmsStatus}
          onDeleteCmsContent={handleDeleteCmsContent}
          onUpsertCategory={handleUpsertAdminCategory}
          onReorderCategory={handleReorderAdminCategory}
          onDeleteCategory={handleDeleteAdminCategory}
          onUpsertCollection={handleUpsertAdminCollection}
          onDeleteCollection={handleDeleteAdminCollection}
          onUpsertCampaign={handleUpsertCampaign}
          onDeleteCampaign={handleDeleteCampaign}
          onUpdateSupportTicket={handleUpdateSupportTicket}
          onAddSupportMessageOrNote={handleAddSupportMessageOrNote}
          onExportReportCsv={handleExportReportCsv}
        />

        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 right-5 z-[90] max-w-sm bg-[#0F172A] text-[#FFFFFF] border border-[#334155] rounded-[8px] px-4 py-3 text-xs shadow-lg"
          >
            {toastMessage}
          </div>
        )}
      </>
    );
  }

  if (route.page === 'vendor-panel') {
    return (
      <>
        <VendorDashboardPage
          stores={stores}
          products={products}
          customerOrders={orders}
          customerBulkQuotes={bulkQuotes}
          initialStoreId={vendorPanelStoreId}
          onUpdateCustomerOrder={handleUpdateCustomerOrder}
          onUpdateCustomerBulkQuote={handleUpdateCustomerBulkQuote}
          onUpsertProduct={handleUpsertProduct}
          onDeleteProduct={handleDeleteProduct}
          onUpdateStore={handleUpdateStore}
          onCreateCollection={handleCreateStoreCollection}
          onDeleteCollection={handleDeleteStoreCollection}
          onPreviewStorefront={(storeId) => handleOpenStore(storeId, 'home')}
          onExitVendorPanel={() => navigateTo({ page: 'home' })}
          onNotify={showToast}
        />

        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-14 right-5 z-[60] max-w-sm bg-[#20201F] text-[#F5F0E8] border border-[#A58B68] rounded-[8px] px-4 py-3 text-xs sm:text-sm shadow-lg"
          >
            {toastMessage}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--theme-background)] text-[var(--theme-text)] transition-colors duration-200 overflow-x-clip">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:px-4 focus:py-2.5 focus:rounded-[8px] focus:bg-[var(--theme-primary)] focus:text-[var(--theme-on-primary)] focus:text-sm focus:font-semibold focus:shadow-lg"
      >
        Ana içeriğe geç
      </a>
      <Navbar
        favoriteCount={totalFavoriteCount}
        cartCount={cartTotalCount}
        orderCount={orders.length}
        unreadMessageCount={unreadMessageCount}
        unreadNotificationCount={unreadNotificationCount}
        products={products}
        stores={stores}
        categories={categories}
        collections={collections}
        transparentOverHero={route.page === 'home'}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenFavorites={() => handleOpenFavoritesPage('urunler')}
        onOpenCart={handleOpenCartPage}
        onOpenOrders={() => handleOpenOrdersPage('orders')}
        onOpenAccount={(tab = 'ozet') => handleOpenAccount(tab)}
        onOpenVendorPanel={() => handleOpenVendorPanel()}
        onOpenAuthModal={() => setAccountStudioOpen(true)}
        onOpenStoriesHub={() => handleOpenStoriesHub()}
        onOpenLearningHub={() => handleOpenLearningHub()}
        onSelectCategory={handleOpenCategoryListing}
        onOpenStore={handleOpenStore}
        onNavigateSection={navigateToSection}
      />

      {route.page === 'story' && activeStory ? (
        <main id="main-content" tabIndex={-1}>
          <StoryDetailPage
            story={activeStory}
            allStories={publishedEditorialStories}
            stores={stores}
            products={products}
            collections={collections}
            favoriteIds={favoriteIds}
            followedStoreIds={followedStoreIds}
            favoriteCollectionIds={favoriteCollectionIds}
            onNavigateHome={() => navigateTo({ page: 'home' })}
            onOpenStoriesHub={handleOpenStoriesHub}
            onOpenStory={handleOpenStory}
            onOpenStore={handleOpenStore}
            onSelectProduct={handleOpenProduct}
            onSelectCategory={handleOpenCategoryListing}
            onToggleFavorite={handleToggleFavorite}
            onToggleFollowStore={handleToggleFollowStore}
            onToggleFavoriteCollection={handleToggleFavoriteCollection}
            onAddToCart={handleAddToCart}
          />
        </main>
      ) : route.page === 'stories' || (route.page === 'story' && !activeStory) ? (
        <main id="main-content" tabIndex={-1}>
          <StoriesHubPage
            key={storiesInitialCategory ?? 'all'}
            stories={publishedEditorialStories}
            stores={stores}
            products={products}
            initialCategory={storiesInitialCategory}
            isLoading={USE_BACKEND_CMS && cmsStatus === 'loading'}
            error={USE_BACKEND_CMS ? cmsError : null}
            onRetry={() => void loadPublicCms()}
            onOpenStory={handleOpenStory}
            onOpenStore={handleOpenStore}
            onSelectProduct={handleOpenProduct}
            onOpenLearningHub={() => handleOpenLearningHub()}
            onNavigateHome={() => navigateTo({ page: 'home' })}
          />
        </main>
      ) : route.page === 'learning' ? (
        <main id="main-content" tabIndex={-1}>
          <CraftLearningPage
            items={publishedLearningItems}
            activeSlug={route.slug ?? null}
            activeTab={route.tab ?? 'rehberler'}
            activeMasterId={route.masterId ?? null}
            stores={stores}
            products={products}
            favoriteIds={favoriteIds}
            followedStoreIds={uniqueFollowedStoreIds}
            learningProgress={learningProgress}
            customerName={customerProfile.fullName}
            onSelectItem={(slug) =>
              navigateTo({ page: 'learning', slug: slug ?? undefined })
            }
            onSelectTab={(tab) => navigateTo({ page: 'learning', tab })}
            onSelectMaster={(masterId) =>
              navigateTo({
                page: 'learning',
                tab: 'ustalar',
                masterId: masterId ?? undefined,
              })
            }
            onOpenStore={handleOpenStore}
            onToggleFollowStore={handleToggleFollowStore}
            onSelectProduct={handleOpenProduct}
            onToggleFavorite={handleToggleFavorite}
            onAddToCart={handleAddToCart}
            onOpenStoriesHub={() => handleOpenStoriesHub()}
            onOpenAccount={() => handleOpenAccount('ozet')}
            isLoading={USE_BACKEND_CMS && cmsStatus === 'loading'}
            error={USE_BACKEND_CMS ? cmsError : null}
            onRetry={() => void loadPublicCms()}
            onStartLearning={handleStartLearning}
            onToggleLearningStep={handleToggleLearningStep}
            onSetLastLearningSection={handleSetLastLearningSection}
            onToggleSaveLearning={handleToggleSaveLearning}
            onToggleCompleteLearning={handleToggleCompleteLearning}
            onToggleEventInterest={handleToggleEventInterest}
            onNavigateHome={() => navigateTo({ page: 'home' })}
          />
        </main>
      ) : route.page === 'account' ? (
        <main id="main-content" tabIndex={-1}>
          <CustomerAccountPage
            activeTab={route.tab}
            profile={customerProfile}
            preferences={customerPreferences}
            addresses={addresses}
            orders={orders}
            bulkQuotes={bulkQuotes}
            allStores={stores}
            favoriteProducts={favoriteProducts}
            followedStores={followedStores}
            favoriteCollections={favoriteCollections}
            favoriteIds={favoriteIds}
            messageThreads={messageThreads}
            activeThreadId={activeMessageThreadId}
            readNotificationIds={readNotificationIds}
            emailDeliveryNote={backendNotificationsNote}
            useBackendAccount={USE_BACKEND_ACCOUNT && Boolean(getInMemoryAccessToken())}
            emailVerified={backendUser?.emailVerified ?? false}
            smsEnabled={backendUser?.smsEnabled ?? false}
            accountLoading={accountLoading}
            accountError={accountError}
            onRetryAccountLoad={() => void loadBackendAccountData()}
            learningProgress={learningProgress}
            learningItems={CRAFT_LEARNING_ITEMS}
            onSelectTab={(tab) => handleOpenAccount(tab)}
            onUpdateProfile={(next) => {
              if (USE_BACKEND_ACCOUNT && getInMemoryAccessToken()) {
                void updateBackendAccountProfile({
                  fullName: next.fullName,
                  phone: next.phone,
                  city: next.city,
                  birthDate: next.birthDate,
                  avatarUrl: next.avatarUrl,
                  bioNote: next.bioNote,
                  craftInterestsJson: JSON.stringify(next.craftInterests ?? []),
                })
                  .then((dto) => {
                    const mapped = mapBackendProfileToFrontend(dto);
                    setCustomerProfile(mapped.profile);
                    showToast('Profil bilgileriniz sunucuya kaydedildi.');
                  })
                  .catch((err) => {
                    showToast(err instanceof Error ? err.message : 'Profil güncellenemedi.');
                  });
                return;
              }
              setCustomerProfile(next);
              showToast('Profil bilgileriniz kaydedildi.');
            }}
            onUpdatePreferences={(next) => {
              if (USE_BACKEND_ACCOUNT && getInMemoryAccessToken()) {
                void updateBackendAccountPreferences({
                  orderUpdates: next.orderUpdates,
                  editorialNewsletter: next.editorialNewsletter,
                  workshopInvites: next.workshopInvites,
                  messageAlerts: next.messageAlerts,
                  campaignEmails: Boolean(next.campaignEmails),
                  followedStoreAnnouncements: Boolean(next.followedStoreAnnouncements),
                  allowArtisanDirectContact: Boolean(next.allowArtisanDirectContact),
                })
                  .then((dto) => {
                    const mapped = mapBackendProfileToFrontend(dto);
                    setCustomerPreferences(mapped.preferences);
                    showToast('Hesap tercihleri sunucuda güncellendi.');
                  })
                  .catch((err) => {
                    showToast(err instanceof Error ? err.message : 'Tercihler güncellenemedi.');
                  });
                return;
              }
              setCustomerPreferences(next);
              showToast('Hesap tercihleri güncellenemedi.');
            }}
            onSaveAddress={handleSaveAddress}
            onDeleteAddress={handleDeleteAddress}
            onSetDefaultShippingAddress={handleSetDefaultShippingAddress}
            onSetDefaultBillingAddress={handleSetDefaultBillingAddress}
            onToggleFavoriteProduct={handleToggleFavorite}
            onToggleFollowStore={handleToggleFollowStore}
            onToggleFavoriteCollection={handleToggleFavoriteCollection}
            onAddToCart={handleAddToCart}
            onSelectProduct={handleOpenProduct}
            onOpenStore={handleOpenStore}
            onSelectCollectionCategory={handleOpenCategoryListing}
            onOpenFavoritesPage={handleOpenFavoritesPage}
            onOpenFullOrders={handleOpenOrdersPage}
            onOpenLearningHub={handleOpenLearningHub}
            onSelectThread={handleSelectMessageThread}
            onSendMessage={handleSendCustomerMessage}
            onStartStoreThread={handleStartStoreThread}
            onMarkNotificationRead={handleMarkNotificationRead}
            onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
            onOpenVendorPanel={() => handleOpenVendorPanel()}
            onOpenArtisanStudioModal={() => setAccountStudioOpen(true)}
            onNavigateHome={() => navigateTo({ page: 'home' })}
          />
        </main>
      ) : route.page === 'favorites' ? (
        <main id="main-content" tabIndex={-1}>
          <FavoritesPage
            activeTab={route.tab}
            onSelectTab={(tab) => handleOpenFavoritesPage(tab)}
            favoriteIds={uniqueFavoriteIds}
            followedStoreIds={uniqueFollowedStoreIds}
            favoriteCollectionIds={uniqueFavoriteCollectionIds}
            allProducts={products}
            allStores={stores}
            allCollections={collections}
            lastRemovedItem={lastRemovedFavorite}
            onUndoLastRemoved={handleUndoLastRemoved}
            onToggleFavoriteProduct={handleToggleFavorite}
            onRemoveUnavailableFavoriteId={handleRemoveUnavailableFavoriteId}
            onToggleFollowStore={handleToggleFollowStore}
            onToggleFavoriteCollection={handleToggleFavoriteCollection}
            onAddToCart={handleAddToCart}
            onSelectProduct={handleOpenProduct}
            onOpenStore={handleOpenStore}
            onSelectCategory={handleOpenCategoryListing}
            onBackHome={() => navigateTo({ page: 'home' })}
          />
        </main>
      ) : route.page === 'search' ? (
        <main id="main-content" tabIndex={-1}>
          <SearchResultsPage
            query={route.query}
            activeScope={route.scope ?? 'all'}
            categories={categories}
            products={products}
            stores={stores}
            stories={publishedEditorialStories}
            workshops={publishedLearningItems}
            favoriteIds={uniqueFavoriteIds}
            followedStoreIds={uniqueFollowedStoreIds}
            favoriteCollectionIds={uniqueFavoriteCollectionIds}
            searchHistory={searchHistory}
            onSearchSubmit={handleOpenSearchPage}
            onScopeChange={handleSearchScopeChange}
            onRemoveSearchTerm={handleRemoveSearchTerm}
            onClearSearchHistory={handleClearSearchHistory}
            onToggleFavorite={handleToggleFavorite}
            onToggleFollowStore={handleToggleFollowStore}
            onToggleFavoriteCollection={handleToggleFavoriteCollection}
            onAddToCart={handleAddToCart}
            onSelectProduct={handleOpenProduct}
            onSelectCategory={handleOpenCategoryListing}
            onOpenStore={handleOpenStore}
            onOpenStory={handleOpenStory}
            onOpenWorkshop={handleOpenLearningHub}
            onBackHome={() => navigateTo({ page: 'home' })}
          />
        </main>
      ) : route.page === 'cart' ? (
        <main id="main-content" tabIndex={-1}>
          <CartPage
            items={cart}
            discountCode={discountCode}
            favoriteIds={uniqueFavoriteIds}
            onDiscountCodeChange={setDiscountCode}
            onUpdateQuantity={handleUpdateCartQty}
            onUpdateItem={handleUpdateCartItem}
            onRemoveItem={handleRemoveCartItem}
            onMoveToFavorites={handleMoveCartItemToFavorites}
            onClearCart={() => setCart([])}
            onResetThreeVendorDemoCart={handleResetThreeVendorDemoCart}
            onOpenProduct={handleOpenProduct}
            onOpenStore={handleOpenStore}
            onProceedToCheckout={handleOpenCheckoutPage}
            onContinueShopping={() => navigateToSection('hero')}
            onSubmitBulkQuoteFromCart={handleSubmitBulkQuoteFromCart}
            onOpenOrders={handleOpenOrdersPage}
          />
        </main>
      ) : route.page === 'checkout' ? (
        <main id="main-content" tabIndex={-1}>
          <CheckoutPage
            items={cart}
            addresses={addresses}
            discountCode={discountCode}
            onSaveAddress={handleSaveAddress}
            onDeleteAddress={handleDeleteAddress}
            onPlaceDemoOrder={handlePlaceDemoOrder}
            onBackToCart={handleOpenCartPage}
            onOpenOrders={handleOpenOrdersPage}
            onOpenStore={handleOpenStore}
            onContinueShopping={() => navigateToSection('hero')}
          />
        </main>
      ) : route.page === 'orders' ? (
        <main id="main-content" tabIndex={-1}>
          <OrdersPage
            key={`${route.tab}-${route.orderId ?? 'list'}`}
            orders={orders}
            bulkQuotes={bulkQuotes}
            allProducts={products}
            initialTab={route.tab}
            selectedOrderId={route.orderId}
            onSelectOrder={(orderId) => handleOpenOrdersPage('orders', orderId)}
            onCancelSubOrders={handleCancelSubOrders}
            onSubmitPartialReturn={handleSubmitPartialReturn}
            onReviewOrderItem={handleReviewOrderItem}
            onOpenStore={handleOpenStore}
            onContinueShopping={() => navigateToSection('hero')}
            onOpenCart={handleOpenCartPage}
            readNotificationIds={readNotificationIds}
            onMarkNotificationRead={handleMarkNotificationRead}
            onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
          />
        </main>
      ) : route.page === 'store' && activeStore ? (
        <main id="main-content" tabIndex={-1}>
          <StorefrontPage
            store={activeStore}
            allStores={stores}
            products={products}
            favoriteIds={favoriteIds}
            isFollowing={followedStoreIds.includes(activeStore.id)}
            initialTab={activeStoreTab}
            existingThread={
              messageThreads.find((t) => t.storeId === activeStore.id) ?? null
            }
            lastViewedProduct={lastViewedProduct}
            onReturnToProduct={handleOpenProduct}
            onToggleFollow={handleToggleFollowStore}
            onCreateCollection={handleCreateStoreCollection}
            onOpenStoreMessageThread={(targetStore, refProduct, msgText) =>
              handleStartStoreThread(
                targetStore,
                undefined,
                undefined,
                refProduct?.title,
                refProduct?.image,
                msgText
              )
            }
            onToggleFavorite={handleToggleFavorite}
            onAddToCart={handleAddToCart}
            onSelectProduct={handleOpenProduct}
            onOpenStore={handleOpenStore}
            onBackPrevious={handleBackFromStore}
            previousPageLabel={
              previousNonStoreRoute.page === 'product'
                ? 'Ürüne Geri Dön'
                : previousNonStoreRoute.page === 'story'
                  ? 'Hikâyeye Geri Dön'
                  : previousNonStoreRoute.page === 'learning'
                    ? 'Rehbere Geri Dön'
                    : previousNonStoreRoute.page === 'catalog'
                      ? 'Kategoriye Geri Dön'
                      : previousNonStoreRoute.page === 'search'
                        ? 'Arama Sonuçlarına Geri Dön'
                        : previousNonStoreRoute.page === 'favorites'
                          ? 'Favorilerime Geri Dön'
                          : previousNonStoreRoute.page === 'cart'
                            ? 'Sepete Geri Dön'
                            : previousNonStoreRoute.page === 'orders'
                              ? 'Siparişlerime Geri Dön'
                              : previousNonStoreRoute.page === 'account'
                                ? 'Hesabıma Geri Dön'
                                : 'Ana Sayfaya Dön'
            }
            onBackHome={() => navigateToSection('hero')}
            onBackToCatalog={() => handleOpenCategoryListing('all')}
            onNotify={showToast}
          />
        </main>
      ) : route.page === 'product' && activeProduct ? (
        <main id="main-content" tabIndex={-1}>
          <ProductDetailPage
            product={activeProduct}
            allProducts={products}
            allStores={stores}
            collections={collections}
            favoriteIds={favoriteIds}
            isFollowingStore={followedStoreIds.includes(activeProduct.storeId)}
            onToggleFavorite={handleToggleFavorite}
            onToggleFollowStore={handleToggleFollowStore}
            onAddToCart={handleAddToCart}
            onBuyNow={(prod, note, qty, details) => {
              handleAddToCart(prod, note, qty, details);
              handleOpenCheckoutPage();
            }}
            onSelectProduct={handleOpenProduct}
            onSelectCategory={handleOpenCategoryListing}
            onOpenStore={handleOpenStore}
            onCreateBulkQuote={handleCreateBulkQuote}
            onOpenOrders={handleOpenOrdersPage}
            onBackToCatalog={() => handleOpenCategoryListing(activeProduct.categorySlug)}
            onBackHome={() => navigateToSection('hero')}
          />
        </main>
      ) : route.page === 'product' ? (
        <main id="main-content" tabIndex={-1} className="max-w-3xl mx-auto px-4 py-20 text-center">
          {productDetailLoading ? (
            <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-10 animate-pulse space-y-3">
              <div className="h-6 w-1/2 mx-auto rounded bg-[var(--theme-surface-muted)]" />
              <div className="h-4 w-2/3 mx-auto rounded bg-[var(--theme-surface-muted)]" />
            </div>
          ) : (
            <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-10 space-y-4">
              <h1 className="text-xl font-bold text-[var(--theme-text)]">
                {productDetailError ? 'Ürün detayı yüklenemedi' : 'Ürün bulunamadı'}
              </h1>
              <p className="text-sm text-[var(--theme-text-muted)]">
                {productDetailError ?? 'Aradığınız ürün yayından kaldırılmış veya mevcut değil.'}
              </p>
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => handleOpenCategoryListing('all')}
                  className="px-4 py-2 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold"
                >
                  Çarşıya Dön
                </button>
                <button
                  type="button"
                  onClick={() => navigateToSection('hero')}
                  className="px-4 py-2 rounded-[8px] border border-[var(--theme-border)] text-xs font-semibold text-[var(--theme-text)]"
                >
                  Ana Sayfa
                </button>
              </div>
            </div>
          )}
        </main>
      ) : route.page === 'catalog' ? (
        <main id="main-content" tabIndex={-1}>
          <ProductListingPage
            categories={categories}
            collections={collections}
            products={products}
            stores={stores}
            selectedCategory={selectedCategory}
            onSelectCategory={(cat) => navigateTo({ page: 'catalog', category: cat })}
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            favoriteIds={favoriteIds}
            onToggleFavorite={handleToggleFavorite}
            onAddToCart={handleAddToCart}
            onSelectProduct={handleOpenProduct}
            onOpenStore={handleOpenStore}
            onBackHome={() => navigateToSection('hero')}
            isLoading={catalogStatus === 'loading'}
            error={catalogError}
            onRetry={() => void loadBackendCatalog()}
          />
        </main>
      ) : (
        <main id="main-content" tabIndex={-1}>
          {/* 1. HERO — DİJİTAL EL EMEĞİ VE ZANAAT ÇARŞISI */}
          <HeroSection
            productCount={products.length}
            storeCount={stores.length}
            categories={categories}
            slides={backendHeroSlides}
            isLoading={USE_BACKEND_CMS && cmsStatus === 'loading'}
            error={USE_BACKEND_CMS ? cmsError : null}
            onRetry={() => void loadPublicCms()}
            spotlightProduct={
              products.find((p) => p.id === 'prod-kadin-1') ?? products[0]
            }
            allProducts={products}
            onExploreProducts={() => handleOpenCategoryListing('all')}
            onExploreCollections={() => navigateToSection('koleksiyonlar')}
            onSelectCategory={handleOpenCategoryListing}
            onSelectProduct={handleOpenProduct}
            onOpenStore={handleOpenStore}
          />

          {/* 2. KATEGORİ VE ÇARŞI KEŞFİ + 3. ÖNE ÇIKAN ÜRÜNLER */}
          <CategoriesAndBazaarSection
            categories={categories}
            products={products}
            selectedCategory={selectedCategory}
            onOpenCategoryListing={handleOpenCategoryListing}
            favoriteIds={favoriteIds}
            onToggleFavorite={handleToggleFavorite}
            onAddToCart={handleAddToCart}
            onSelectProduct={handleOpenProduct}
            onOpenStore={handleOpenStore}
            isLoading={catalogStatus === 'loading'}
            error={catalogError}
            onRetry={() => void loadBackendCatalog()}
          />

          {/* 4. ÖZEL KOLEKSİYONLAR */}
          <FeaturedCollectionsSection
            collections={collections}
            products={products}
            favoriteCollectionIds={favoriteCollectionIds}
            onToggleFavoriteCollection={handleToggleFavoriteCollection}
            onSelectCollectionCategory={handleOpenCategoryListing}
            onSelectProduct={handleOpenProduct}
            onOpenStore={handleOpenStore}
            isLoading={catalogStatus === 'loading'}
            error={catalogError}
            onRetry={() => void loadBackendCatalog()}
          />

          {/* 5. YENİ GELENLER */}
          <NewArrivalsSection
            products={products}
            favoriteIds={favoriteIds}
            onToggleFavorite={handleToggleFavorite}
            onAddToCart={handleAddToCart}
            onSelectProduct={handleOpenProduct}
            onSelectCategory={handleOpenCategoryListing}
            onOpenStore={handleOpenStore}
          />

          {/* 6. ÜRETİCİLER VE ATÖLYELER */}
          <FeaturedStoresSection
            stores={stores}
            products={products}
            followedStoreIds={followedStoreIds}
            onToggleFollow={handleToggleFollowStore}
            onOpenStore={handleOpenStore}
            onSelectProduct={handleOpenProduct}
            isLoading={catalogStatus === 'loading'}
            error={catalogError}
            onRetry={() => void loadBackendCatalog()}
          />

          {/* 7. ÇOK SATANLAR, USTALARIN SEÇİMİ & ÖZEL VİTRİNLER */}
          <SpecialShowcasesSection
            products={products}
            favoriteIds={favoriteIds}
            onToggleFavorite={handleToggleFavorite}
            onAddToCart={handleAddToCart}
            onSelectProduct={handleOpenProduct}
            onSelectCategory={handleOpenCategoryListing}
            onOpenStore={handleOpenStore}
          />

          {/* 8. ARASTA DERGİ, 9. ATÖLYELER VE ÖĞRENME, 10. MARKA KAPANIŞI & FOOTER */}
          <StoriesAndSocialSection
            stores={stores}
            products={products}
            stories={publishedEditorialStories}
            learningItems={publishedLearningItems}
            interestedEventIds={learningProgress.interestedEventIds}
            onToggleEventInterest={handleToggleEventInterest}
            onOpenStory={handleOpenStory}
            onOpenStoriesHub={handleOpenStoriesHub}
            onOpenLearningHub={handleOpenLearningHub}
            onOpenStore={handleOpenStore}
            onSelectProduct={handleOpenProduct}
            onNavigateSection={navigateToSection}
            onOpenVendorPanel={() => handleOpenVendorPanel()}
            onOpenAdminCenter={() =>
              navigateTo({ page: 'admin', module: 'genel-bakis' })
            }
          />
        </main>
      )}

      {/* Interactive Drawers & Modals (No StoryModal — stories are full pages) */}
      <SearchModal
        open={searchOpen}
        categories={categories}
        products={products}
        stores={stores}
        stories={publishedEditorialStories}
        workshops={publishedLearningItems}
        searchHistory={searchHistory}
        onSaveSearchTerm={handleSaveSearchTerm}
        onRemoveSearchTerm={handleRemoveSearchTerm}
        onClearSearchHistory={handleClearSearchHistory}
        onSubmitFullSearch={handleOpenSearchPage}
        onClose={() => setSearchOpen(false)}
        onSelectProduct={handleOpenProduct}
        onSelectCategory={handleOpenCategoryListing}
        onOpenStore={handleOpenStore}
        onOpenStory={handleOpenStory}
        onOpenWorkshop={handleOpenLearningHub}
      />

      <FavoritesDrawer
        open={favoritesOpen}
        favoriteProducts={favoriteProducts}
        unavailableProductCount={unavailableFavoriteIds.length}
        followedStores={followedStores}
        favoriteCollections={favoriteCollections}
        onClose={() => setFavoritesOpen(false)}
        onRemoveFavoriteProduct={handleToggleFavorite}
        onUnfollowStore={handleToggleFollowStore}
        onRemoveFavoriteCollection={handleToggleFavoriteCollection}
        onMoveToCart={(p) => {
          handleAddToCart(p);
          setFavoritesOpen(false);
          setCartOpen(true);
        }}
        onSelectProduct={handleOpenProduct}
        onOpenStore={handleOpenStore}
        onSelectCollectionCategory={handleOpenCategoryListing}
        onOpenFavoritesPage={handleOpenFavoritesPage}
        onOpenAccountFavorites={() => handleOpenAccount('favoriler')}
      />

      <CartDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        discountCode={discountCode}
        favoriteIds={uniqueFavoriteIds}
        onUpdateQuantity={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onMoveToFavorites={handleMoveCartItemToFavorites}
        onOpenCartPage={handleOpenCartPage}
        onProceedToCheckout={handleOpenCheckoutPage}
        onOpenStore={handleOpenStore}
        onOpenProduct={handleOpenProduct}
        onResetThreeVendorDemoCart={handleResetThreeVendorDemoCart}
      />

      <AccountModal
        isOpen={accountStudioOpen}
        onClose={() => setAccountStudioOpen(false)}
        stores={stores}
        orderCount={orders.length}
        bulkQuoteCount={bulkQuotes.length}
        addressCount={addresses.length}
        followedStoreCount={uniqueFollowedStoreIds.length}
        backendUserEmail={backendUser?.email ?? null}
        backendUserRole={backendUser?.userType ?? null}
        onBackendLogin={
          USE_BACKEND_COMMERCE || USE_BACKEND_CATALOG
            ? async (email, password) => {
                const auth = await loginWithBackend(email, password);
                setBackendUser(auth.user);
                showToast(`Hoş geldiniz, ${auth.user.fullName}`);
                if (USE_BACKEND_COMMERCE) {
                  const [cDto, oRes] = await Promise.all([
                    fetchBackendCart(),
                    fetchMyBackendOrders(1, 30),
                  ]);
                  syncCartFromBackendDto(cDto, products);
                  setOrders(oRes.items.map(mapBackendMasterOrderToFrontend));
                }
              }
            : undefined
        }
        onBackendLogout={
          USE_BACKEND_COMMERCE || USE_BACKEND_CATALOG
            ? async () => {
                await logoutFromBackend();
                setBackendUser(null);
                setCart([]);
                setOrders([]);
                showToast('Oturum kapatıldı.');
              }
            : undefined
        }
        onUpdateStoreStory={handleUpdateStoreStory}
        onOpenStorePreview={handleOpenStore}
        onOpenOrders={handleOpenOrdersPage}
        onOpenVendorPanel={handleOpenVendorPanel}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-md bg-[var(--theme-primary)] text-[var(--theme-on-primary)] border border-[var(--theme-on-primary-border)] rounded-[8px] px-4 py-3 text-xs sm:text-sm shadow-lg flex items-center gap-3"
        >
          <span className="flex-1 leading-snug">{toastMessage}</span>
          {lastRemovedFavorite && (
            <button
              type="button"
              onClick={handleUndoLastRemoved}
              className="shrink-0 px-2.5 py-1.5 rounded-[6px] bg-[var(--theme-on-primary)] text-[var(--theme-primary)] text-xs font-bold hover:opacity-90 transition-opacity"
            >
              Geri Al
            </button>
          )}
        </div>
      )}
    </div>
  );
}
