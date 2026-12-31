import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Bell,
  Building2,
  Camera,
  Check,
  Edit3,
  Heart,
  Info,
  LayoutDashboard,
  LifeBuoy,
  MapPin,
  MessageSquare,
  Package,
  Plus,
  RotateCcw,
  Settings,
  Sparkles,
  Store,
  Trash2,
  User,
} from 'lucide-react';
import {
  AccountNotificationItem,
  ArtisanStore,
  BulkQuoteRequest,
  CategorySlug,
  Collection,
  CraftLearningItem,
  CustomerAccountPreferences,
  CustomerAddress,
  CustomerChatAttachment,
  CustomerLearningProgress,
  CustomerMessageThread,
  CustomerProfile,
  InvoiceType,
  MasterOrder,
  Product,
} from '../types/mall';
import { CustomerAccountTab, FavoritesTab, LearningHubTab } from '../utils/router';
import {
  buildAccountNotifications,
  computeAccountSummaryStats,
  formatKurusTRY,
  isSafeImageSource,
  isValidEmailAddress,
  isValidTurkishPhone,
  validateCustomerAddressDraft,
} from '../utils/commerce';
import { MediaFrame } from './MediaFrame';
import { ProductCard } from './ProductCard';
import { AccountDashboardOverview } from './account/AccountDashboardOverview';
import { AccountMessagesPanel } from './account/AccountMessagesPanel';
import { AccountNotificationsPanel } from './account/AccountNotificationsPanel';
import { AccountSettingsPanel } from './account/AccountSettingsPanel';
import { AccountSupportPanel } from './account/AccountSupportPanel';

interface CustomerAccountPageProps {
  activeTab: CustomerAccountTab;
  profile: CustomerProfile;
  preferences: CustomerAccountPreferences;
  addresses: CustomerAddress[];
  orders: MasterOrder[];
  bulkQuotes: BulkQuoteRequest[];
  allStores: ArtisanStore[];
  favoriteProducts: Product[];
  followedStores: ArtisanStore[];
  favoriteCollections: Collection[];
  favoriteIds: string[];
  messageThreads: CustomerMessageThread[];
  activeThreadId: string | null;
  readNotificationIds: string[];
  emailDeliveryNote?: string | null;
  useBackendAccount?: boolean;
  emailVerified?: boolean;
  smsEnabled?: boolean;
  accountLoading?: boolean;
  accountError?: string | null;
  onRetryAccountLoad?: () => void;
  learningProgress?: CustomerLearningProgress;
  learningItems?: CraftLearningItem[];
  onSelectTab: (tab: CustomerAccountTab) => void;
  onUpdateProfile: (profile: CustomerProfile) => void;
  onUpdatePreferences: (prefs: CustomerAccountPreferences) => void;
  onSaveAddress: (address: CustomerAddress) => void;
  onDeleteAddress: (addressId: string) => void;
  onSetDefaultShippingAddress: (addressId: string) => void;
  onSetDefaultBillingAddress: (addressId: string) => void;
  onToggleFavoriteProduct: (product: Product) => void;
  onToggleFollowStore: (storeId: string) => void;
  onToggleFavoriteCollection: (collectionId: string) => void;
  onAddToCart: (product: Product) => void;
  onSelectProduct: (product: Product) => void;
  onOpenStore: (storeId: string) => void;
  onSelectCollectionCategory: (slug: CategorySlug) => void;
  onOpenFavoritesPage: (tab?: FavoritesTab) => void;
  onOpenFullOrders: (tab?: 'orders' | 'quotes', orderId?: string) => void;
  onOpenLearningHub?: (slug?: string, tab?: LearningHubTab) => void;
  onSelectThread: (threadId: string) => void;
  onSendMessage: (
    threadId: string,
    text: string,
    attachments: CustomerChatAttachment[]
  ) => void;
  onStartStoreThread: (
    store: ArtisanStore,
    orderNumber?: string,
    subOrderNumber?: string,
    productTitle?: string,
    productImage?: string
  ) => void;
  onMarkNotificationRead: (notifId: string) => void;
  onMarkAllNotificationsRead: (allIds: string[]) => void;
  onOpenVendorPanel: () => void;
  onOpenArtisanStudioModal: () => void;
  onNavigateHome: () => void;
}

const ACCOUNT_TABS: {
  key: CustomerAccountTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { key: 'ozet', label: 'Hesabım (Genel)', icon: LayoutDashboard },
  { key: 'profil', label: 'Profil Bilgilerim', icon: User },
  { key: 'adresler', label: 'Adreslerim', icon: MapPin },
  { key: 'siparisler', label: 'Siparişlerim', icon: Package },
  { key: 'iadeler', label: 'İade ve İptal', icon: RotateCcw },
  { key: 'destek', label: 'Destek Taleplerim', icon: LifeBuoy },
  { key: 'ustalar', label: 'Takip Edilen Ustalar', icon: Store },
  { key: 'favoriler', label: 'Favorilerim', icon: Heart },
  { key: 'mesajlar', label: 'Mesajlarım', icon: MessageSquare },
  { key: 'bildirimler', label: 'Bildirimler', icon: Bell },
  { key: 'ayarlar', label: 'Hesap Ayarları', icon: Settings },
];

const ALLOWED_AVATAR_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

function splitNameParts(profile: CustomerProfile): {
  firstName: string;
  lastName: string;
} {
  if (profile.firstName && profile.lastName) {
    return { firstName: profile.firstName, lastName: profile.lastName };
  }
  const tokens = profile.fullName.trim().split(/\s+/).filter(Boolean);
  if (tokens.length <= 1) {
    return { firstName: tokens[0] ?? '', lastName: '' };
  }
  return {
    firstName: tokens.slice(0, -1).join(' '),
    lastName: tokens[tokens.length - 1] ?? '',
  };
}

function getInitials(fullName: string): string {
  const tokens = fullName.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return 'AR';
  if (tokens.length === 1) return tokens[0].slice(0, 2).toUpperCase();
  return `${tokens[0][0] ?? ''}${tokens[tokens.length - 1][0] ?? ''}`.toUpperCase();
}

export const CustomerAccountPage: React.FC<CustomerAccountPageProps> = ({
  activeTab,
  profile,
  preferences,
  addresses,
  orders,
  bulkQuotes,
  allStores,
  favoriteProducts,
  followedStores,
  favoriteCollections,
  favoriteIds,
  messageThreads,
  activeThreadId,
  readNotificationIds,
  emailDeliveryNote,
  useBackendAccount = false,
  emailVerified = false,
  smsEnabled = false,
  accountLoading = false,
  accountError = null,
  onRetryAccountLoad,
  learningProgress,
  learningItems,
  onSelectTab,
  onUpdateProfile,
  onUpdatePreferences,
  onSaveAddress,
  onDeleteAddress,
  onSetDefaultShippingAddress,
  onSetDefaultBillingAddress,
  onToggleFavoriteProduct,
  onToggleFollowStore,
  onToggleFavoriteCollection,
  onAddToCart,
  onSelectProduct,
  onOpenStore,
  onSelectCollectionCategory,
  onOpenFavoritesPage,
  onOpenFullOrders,
  onOpenLearningHub,
  onSelectThread,
  onSendMessage,
  onStartStoreThread,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onOpenVendorPanel,
  onOpenArtisanStudioModal,
  onNavigateHome,
}) => {
  // Profile Form State
  const initialParts = splitNameParts(profile);
  const [firstName, setFirstName] = useState(initialParts.firstName);
  const [lastName, setLastName] = useState(initialParts.lastName);
  const [emailInput, setEmailInput] = useState(profile.email);
  const [phoneInput, setPhoneInput] = useState(profile.phone);
  const [cityInput, setCityInput] = useState(profile.city);
  const [birthDateInput, setBirthDateInput] = useState(profile.birthDate ?? '');
  const [avatarUrlInput, setAvatarUrlInput] = useState(profile.avatarUrl ?? '');
  const [bioNoteInput, setBioNoteInput] = useState(profile.bioNote);
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [profileSaved, setProfileSaved] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const parts = splitNameParts(profile);
    setFirstName(parts.firstName);
    setLastName(parts.lastName);
    setEmailInput(profile.email);
    setPhoneInput(profile.phone);
    setCityInput(profile.city);
    setBirthDateInput(profile.birthDate ?? '');
    setAvatarUrlInput(profile.avatarUrl ?? '');
    setBioNoteInput(profile.bioNote);
  }, [profile]);

  // Address Form State (Shared Validation with CheckoutPage)
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [addrTitle, setAddrTitle] = useState('');
  const [addrFullName, setAddrFullName] = useState(profile.fullName);
  const [addrPhone, setAddrPhone] = useState(profile.phone);
  const [addrCity, setAddrCity] = useState('İstanbul');
  const [addrDistrict, setAddrDistrict] = useState('');
  const [addrLine, setAddrLine] = useState('');
  const [addrPostal, setAddrPostal] = useState('34000');
  const [addrType, setAddrType] = useState<InvoiceType>('individual');
  const [addrCompanyName, setAddrCompanyName] = useState('');
  const [addrTaxNumber, setAddrTaxNumber] = useState('');
  const [addrTaxOffice, setAddrTaxOffice] = useState('');
  const [addrDefaultShipping, setAddrDefaultShipping] = useState(false);
  const [addrDefaultBilling, setAddrDefaultBilling] = useState(false);
  const [addrFieldErrors, setAddrFieldErrors] = useState<
    Partial<Record<keyof CustomerAddress, string>>
  >({});
  const [addrSummaryError, setAddrSummaryError] = useState<string | null>(null);

  // Favorites sub-tab & Messaging mobile drawer state
  const [favSubTab, setFavSubTab] = useState<'products' | 'stores' | 'collections'>(
    'products'
  );
  const [mobileChatOpen, setMobileChatOpen] = useState(Boolean(activeThreadId));

  // Real-State Computed Metrics & Unified Notifications
  const summaryStats = useMemo(
    () =>
      computeAccountSummaryStats({
        orders,
        favoriteProductCount: favoriteProducts.length,
        followedStoreCount: followedStores.length,
        messageThreads,
      }),
    [orders, favoriteProducts.length, followedStores.length, messageThreads]
  );

  const notifications = useMemo(
    () =>
      buildAccountNotifications({
        orders,
        messageThreads,
        followedStores,
        profile,
        preferences,
      }),
    [orders, messageThreads, followedStores, profile, preferences]
  );

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !readNotificationIds.includes(n.id)).length,
    [notifications, readNotificationIds]
  );

  const afterSalesEntries = useMemo(() => {
    const entries: {
      id: string;
      requestNumber: string;
      orderNumber: string;
      subOrderNumber: string;
      storeName: string;
      type: 'cancel' | 'return';
      scopeLabel: string;
      reason: string;
      explanation: string;
      status: string;
      requestedAt: string;
    }[] = [];

    for (const order of orders) {
      for (const sub of order.subOrders) {
        if (sub.afterSalesRequests && sub.afterSalesRequests.length > 0) {
          for (const req of sub.afterSalesRequests) {
            entries.push({
              id: req.id,
              requestNumber: req.requestNumber,
              orderNumber: order.orderNumber,
              subOrderNumber: sub.subOrderNumber,
              storeName: sub.storeName,
              type: req.type,
              scopeLabel: 'Mağaza Alt Siparişi',
              reason: req.reason,
              explanation: req.explanation,
              status: req.status,
              requestedAt: req.requestedAt,
            });
          }
        }
        for (const item of sub.items) {
          if (item.afterSalesRequest) {
            const req = item.afterSalesRequest;
            const duplicate = entries.some((e) => e.id === req.id);
            if (!duplicate) {
              entries.push({
                id: req.id,
                requestNumber: req.requestNumber,
                orderNumber: order.orderNumber,
                subOrderNumber: sub.subOrderNumber,
                storeName: sub.storeName,
                type: req.type,
                scopeLabel: item.productTitle,
                reason: req.reason,
                explanation: req.explanation,
                status: req.status,
                requestedAt: req.requestedAt,
              });
            }
          }
        }
      }
    }
    return entries;
  }, [orders]);

  const hasValidPhone = isValidTurkishPhone(profile.phone);
  const displayAccountStatus =
    profile.closureRequest
      ? 'Kapatma Talebi Alındı (Demo)'
      : !hasValidPhone
        ? 'Telefon Bilgisi Eksik'
        : profile.accountStatus ?? 'Aktif Hesap (Yerel Demo)';

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_AVATAR_MIME.has(file.type)) {
      setProfileErrors((prev) => ({
        ...prev,
        avatarUrl: 'Profil fotoğrafı için yalnızca JPG, PNG, WEBP veya GIF dosyası yükleyin.',
      }));
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setProfileErrors((prev) => ({
        ...prev,
        avatarUrl: 'Profil fotoğrafı en fazla 2 MB olabilir.',
      }));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (
        typeof reader.result === 'string' &&
        isSafeImageSource(reader.result)
      ) {
        setAvatarUrlInput(reader.result);
        setProfileErrors((prev) => {
          const next = { ...prev };
          delete next.avatarUrl;
          return next;
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const cleanFirst = firstName.trim();
    const cleanLast = lastName.trim();
    const cleanEmail = emailInput.trim();
    const cleanPhone = phoneInput.trim();
    const cleanCity = cityInput.trim();

    if (cleanFirst.length < 2) {
      errs.firstName = 'Ad alanı en az 2 karakter olmalıdır.';
    }
    if (cleanLast.length < 2) {
      errs.lastName = 'Soyad alanı en az 2 karakter olmalıdır.';
    }
    if (!isValidEmailAddress(cleanEmail)) {
      errs.email = 'Geçerli bir e-posta adresi girin (örn. ad@alan.com).';
    }
    if (!isValidTurkishPhone(cleanPhone)) {
      errs.phone =
        'Telefon numarası zorunludur (örn. 0532 418 72 90, en az 10 hane).';
    }
    if (cleanCity.length < 2) {
      errs.city = 'Şehir bilgisini girin.';
    }

    setProfileErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const emailChanged =
      cleanEmail.toLowerCase() !== profile.email.trim().toLowerCase();

    const nextProfile: CustomerProfile = {
      ...profile,
      firstName: cleanFirst,
      lastName: cleanLast,
      fullName: `${cleanFirst} ${cleanLast}`.trim(),
      email: cleanEmail,
      pendingEmail: emailChanged ? cleanEmail : profile.pendingEmail,
      emailVerificationStatus: emailChanged
        ? 'pending_demo'
        : profile.emailVerificationStatus ?? 'demo_unverified',
      phone: cleanPhone,
      city: cleanCity,
      birthDate: birthDateInput.trim() || undefined,
      avatarUrl: isSafeImageSource(avatarUrlInput) ? avatarUrlInput : undefined,
      bioNote: bioNoteInput.trim(),
      accountStatus: profile.closureRequest
        ? 'Kapatma Talebi Alındı (Demo)'
        : 'Aktif Hesap (Yerel Demo)',
    };

    onUpdateProfile(nextProfile);
    setProfileSaved(true);
    window.setTimeout(() => setProfileSaved(false), 3000);
  };

  const openNewAddressForm = () => {
    setEditingAddressId(null);
    setAddrTitle('');
    setAddrFullName(profile.fullName);
    setAddrPhone(profile.phone);
    setAddrCity(profile.city || 'İstanbul');
    setAddrDistrict('');
    setAddrLine('');
    setAddrPostal('34000');
    setAddrType('individual');
    setAddrCompanyName('');
    setAddrTaxNumber('');
    setAddrTaxOffice('');
    setAddrDefaultShipping(addresses.length === 0);
    setAddrDefaultBilling(addresses.length === 0);
    setAddrFieldErrors({});
    setAddrSummaryError(null);
    setShowAddressForm(true);
  };

  const openEditAddressForm = (addr: CustomerAddress) => {
    setEditingAddressId(addr.id);
    setAddrTitle(addr.title);
    setAddrFullName(addr.fullName);
    setAddrPhone(addr.phone);
    setAddrCity(addr.city);
    setAddrDistrict(addr.district);
    setAddrLine(addr.addressLine);
    setAddrPostal(addr.postalCode);
    setAddrType(addr.addressType ?? 'individual');
    setAddrCompanyName(addr.companyName ?? '');
    setAddrTaxNumber(addr.taxOrIdNumber ?? '');
    setAddrTaxOffice(addr.taxOffice ?? '');
    setAddrDefaultShipping(Boolean(addr.isDefault));
    setAddrDefaultBilling(Boolean(addr.isDefaultBilling));
    setAddrFieldErrors({});
    setAddrSummaryError(null);
    setShowAddressForm(true);
  };

  const handleAddressSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const draft: Omit<CustomerAddress, 'id'> = {
      title: addrTitle,
      fullName: addrFullName,
      phone: addrPhone,
      city: addrCity,
      district: addrDistrict,
      addressLine: addrLine,
      postalCode: addrPostal,
      isDefault: addrDefaultShipping,
      isDefaultBilling: addrDefaultBilling,
      addressType: addrType,
      companyName: addrType === 'corporate' ? addrCompanyName : undefined,
      taxOrIdNumber: addrType === 'corporate' ? addrTaxNumber : undefined,
      taxOffice: addrType === 'corporate' ? addrTaxOffice : undefined,
    };

    const validation = validateCustomerAddressDraft(draft);
    if (!validation.valid) {
      setAddrFieldErrors(validation.errors);
      setAddrSummaryError(
        validation.summaryMessage ?? 'Lütfen işaretli adres alanlarını kontrol edin.'
      );
      return;
    }

    onSaveAddress({
      id: editingAddressId ?? `addr-${Date.now()}`,
      title: addrTitle.trim(),
      fullName: addrFullName.trim(),
      phone: addrPhone.trim(),
      city: addrCity.trim(),
      district: addrDistrict.trim(),
      addressLine: addrLine.trim(),
      postalCode: addrPostal.trim() || '34000',
      isDefault: addrDefaultShipping,
      isDefaultBilling: addrDefaultBilling,
      addressType: addrType,
      companyName: addrType === 'corporate' ? addrCompanyName.trim() : undefined,
      taxOrIdNumber: addrType === 'corporate' ? addrTaxNumber.trim() : undefined,
      taxOffice: addrType === 'corporate' ? addrTaxOffice.trim() : undefined,
    });
    setShowAddressForm(false);
    setAddrFieldErrors({});
    setAddrSummaryError(null);
  };

  const handleNotificationAction = (notif: AccountNotificationItem) => {
    onMarkNotificationRead(notif.id);
    switch (notif.targetRoute.kind) {
      case 'order':
        onOpenFullOrders('orders', notif.targetRoute.orderNumber);
        break;
      case 'thread':
        onSelectThread(notif.targetRoute.threadId);
        setMobileChatOpen(true);
        onSelectTab('mesajlar');
        break;
      case 'store':
        onOpenStore(notif.targetRoute.storeId);
        break;
      case 'account':
        onSelectTab(notif.targetRoute.tab);
        break;
    }
  };

  const safeAvatar = isSafeImageSource(profile.avatarUrl)
    ? profile.avatarUrl
    : undefined;

  return (
    <div className="bg-[var(--theme-background)] min-h-screen">
      {/* Top Account Identity Banner */}
      <section className="border-b border-[var(--theme-border)] bg-[var(--theme-surface)]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-10">
          <button
            type="button"
            onClick={onNavigateHome}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] mb-4 min-h-[36px]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Alışverişe Dön</span>
          </button>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="flex items-start sm:items-center gap-4 sm:gap-5">
              {/* Customer Avatar or Initials */}
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] flex items-center justify-center overflow-hidden shrink-0">
                {safeAvatar ? (
                  <img
                    src={safeAvatar}
                    alt={profile.fullName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="font-editorial text-2xl sm:text-3xl font-semibold tracking-wider">
                    {getInitials(profile.fullName)}
                  </span>
                )}
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="uppercase tracking-[0.16em] text-[var(--theme-accent)] font-semibold">
                    ARASTA Hesabım Merkezi
                  </span>
                  <span className="text-[var(--theme-border)]">·</span>
                  <span
                    className={`font-semibold ${
                      !hasValidPhone || profile.closureRequest
                        ? 'text-[var(--theme-warning)]'
                        : 'text-[var(--theme-success)]'
                    }`}
                  >
                    {displayAccountStatus}
                  </span>
                </div>

                <h1 className="font-editorial text-2xl sm:text-3xl lg:text-4xl font-semibold text-[var(--theme-text)] mt-1">
                  {profile.fullName}
                </h1>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-[var(--theme-text-muted)] mt-1">
                  <span>{profile.email}</span>
                  <span>·</span>
                  <span>{profile.city}</span>
                  <span>·</span>
                  <span className="tabular-nums">Üyelik: {profile.memberSince}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <button
                type="button"
                onClick={() => onSelectTab('profil')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] font-semibold text-[var(--theme-text)] hover:border-[var(--theme-accent)]"
              >
                <Edit3 className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                <span>Profili Düzenle</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('bildirimler')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] font-semibold text-[var(--theme-text)] hover:border-[var(--theme-accent)] tabular-nums"
              >
                <Bell className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                <span>Bildirimler ({unreadNotificationsCount})</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenFullOrders('orders')}
                className="px-4 py-2.5 min-h-[44px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] font-semibold hover:bg-[var(--theme-primary-hover)]"
              >
                Sipariş Takibi ({orders.length})
              </button>
            </div>
          </div>

          {/* Mobile Horizontal Tab Navigation */}
          <div className="lg:hidden mt-6 pt-4 border-t border-[var(--theme-border)] flex items-center gap-2 overflow-x-auto pb-1">
            {ACCOUNT_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => onSelectTab(tab.key)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-[8px] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                      : 'bg-[var(--theme-background)] text-[var(--theme-text-muted)] border border-[var(--theme-border)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  {tab.key === 'mesajlar' && summaryStats.unreadMessagesCount > 0 && (
                    <span className="tabular-nums font-bold">
                      ({summaryStats.unreadMessagesCount})
                    </span>
                  )}
                  {tab.key === 'bildirimler' && unreadNotificationsCount > 0 && (
                    <span className="tabular-nums font-bold">
                      ({unreadNotificationsCount})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Content Layout */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block lg:col-span-3 sticky top-24 space-y-4">
          <nav
            aria-label="Hesap menüsü"
            className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-3 space-y-1"
          >
            {ACCOUNT_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.key;
              const badgeCount =
                tab.key === 'mesajlar'
                  ? summaryStats.unreadMessagesCount
                  : tab.key === 'bildirimler'
                    ? unreadNotificationsCount
                    : tab.key === 'favoriler'
                      ? favoriteProducts.length +
                        followedStores.length +
                        favoriteCollections.length
                      : 0;

              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => onSelectTab(tab.key)}
                  className={`w-full flex items-center justify-between gap-2 px-3.5 py-3 min-h-[44px] rounded-[8px] text-sm font-semibold transition-colors ${
                    isActive
                      ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                      : 'text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface-muted)] hover:text-[var(--theme-text)]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    <span>{tab.label}</span>
                  </span>
                  {badgeCount > 0 && (
                    <span
                      className={`px-2 py-0.5 rounded-[6px] text-[11px] tabular-nums font-bold ${
                        isActive
                          ? 'bg-[var(--theme-on-primary)] text-[var(--theme-primary)]'
                          : 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent)]'
                      }`}
                    >
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={onOpenVendorPanel}
            className="w-full flex items-center justify-between px-4 py-3 min-h-[44px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-accent)]"
          >
            <span>Üretici Paneli’ne Geç</span>
            <ArrowUpRight className="w-4 h-4 text-[var(--theme-accent)]" />
          </button>
        </aside>

        {/* Active Panel Content */}
        <div className="lg:col-span-9 min-w-0 space-y-4">
          {accountError && (
            <div
              role="alert"
              className="p-4 rounded-[8px] border border-[var(--theme-danger)] bg-[var(--theme-surface)] flex items-center justify-between gap-3 text-xs"
            >
              <span className="text-[var(--theme-danger)] font-semibold">
                {accountError}
              </span>
              {onRetryAccountLoad && (
                <button
                  type="button"
                  onClick={onRetryAccountLoad}
                  className="px-3 py-1.5 rounded-[8px] border border-[var(--theme-border)] font-semibold text-[var(--theme-text)] hover:border-[var(--theme-accent)]"
                >
                  Tekrar Dene
                </button>
              )}
            </div>
          )}
          {accountLoading && (
            <div className="p-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs text-[var(--theme-text-muted)]">
              Hesap verileri sunucudan yükleniyor...
            </div>
          )}
          {/* 0. HESABIM KONTROL MERKEZİ (/hesabim) */}
          {activeTab === 'ozet' && (
            <AccountDashboardOverview
              profile={profile}
              addresses={addresses}
              orders={orders}
              favoriteProductsCount={favoriteProducts.length}
              followedStoresCount={followedStores.length}
              messageThreads={messageThreads}
              notifications={notifications}
              readNotificationIds={readNotificationIds}
              learningProgress={learningProgress}
              learningItems={learningItems}
              summaryStats={summaryStats}
              onSelectTab={onSelectTab}
              onOpenFullOrders={onOpenFullOrders}
              onOpenLearningHub={onOpenLearningHub}
              onSelectThread={(threadId) => {
                onSelectThread(threadId);
                setMobileChatOpen(true);
              }}
              onNotificationAction={handleNotificationAction}
            />
          )}

          {/* 1. PROFİL BİLGİLERİM (/hesabim/profil) */}
          {activeTab === 'profil' && (
            <section className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 sm:p-8 space-y-6">
              <div className="pb-4 border-b border-[var(--theme-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl sm:text-2xl font-bold text-[var(--theme-text)]">
                    Profil Bilgilerim
                  </h2>
                  <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] mt-1">
                    {useBackendAccount
                      ? `Sipariş bilgilendirmeleri, fatura ve üretici iletişimi için kullanılan hesabınız. E-posta: ${emailVerified ? 'Doğrulandı' : 'Doğrulanmadı'} · SMS: ${smsEnabled ? 'Aktif' : 'Kapalı'}`
                      : 'Sipariş bilgilendirmeleri, fatura ve üretici iletişimi için kullanılan kişisel hesabınız (yerel tarayıcı profilinde saklanır).'}
                  </p>
                </div>
                <span className="text-xs font-semibold text-[var(--theme-accent)] whitespace-nowrap">
                  Üyelik: {profile.memberSince}
                </span>
              </div>

              {!hasValidPhone && (
                <div
                  role="alert"
                  className="p-4 rounded-[8px] border border-[var(--theme-warning)] bg-[var(--theme-background)] flex items-start gap-3 text-xs"
                >
                  <AlertTriangle className="w-4 h-4 text-[var(--theme-warning)] shrink-0 mt-0.5" />
                  <p className="text-[var(--theme-text)] leading-relaxed">
                    <strong>Zorunlu Telefon Bilgisi:</strong> Teslimat ve kargo bilgilendirmeleri için profilinizde geçerli bir telefon numarası kayıtlı olmalıdır.
                  </p>
                </div>
              )}

              {/* Avatar Picker / Upload */}
              <div className="p-4 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] flex items-center justify-center overflow-hidden shrink-0">
                    {isSafeImageSource(avatarUrlInput) ? (
                      <img
                        src={avatarUrlInput}
                        alt={profile.fullName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="font-editorial text-2xl font-semibold">
                        {getInitials(`${firstName} ${lastName}`)}
                      </span>
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[var(--theme-text)]">
                      Profil Fotoğrafı
                    </p>
                    <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">
                      {useBackendAccount
                        ? 'JPG, PNG, WEBP veya GIF (en fazla 2 MB).'
                        : 'JPG, PNG, WEBP veya GIF (en fazla 2 MB). Görsel yalnızca bu tarayıcıda tutulur.'}
                    </p>
                    {profileErrors.avatarUrl && (
                      <p className="text-xs text-[var(--theme-danger)] mt-1">
                        {profileErrors.avatarUrl}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-accent)]"
                  >
                    <Camera className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                    <span>Fotoğraf Seç</span>
                  </button>
                  {avatarUrlInput && (
                    <button
                      type="button"
                      onClick={() => setAvatarUrlInput('')}
                      className="px-3 py-2 min-h-[40px] rounded-[8px] border border-[var(--theme-border)] text-xs font-semibold text-[var(--theme-text-muted)] hover:text-[var(--theme-danger)]"
                    >
                      Kaldır
                    </button>
                  )}
                </div>
              </div>

              <form
                onSubmit={handleProfileSubmit}
                noValidate
                className="grid grid-cols-1 sm:grid-cols-2 gap-5"
              >
                <div>
                  <label className="block text-xs font-semibold text-[var(--theme-text)] mb-1.5">
                    Ad *
                  </label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className={`w-full px-3.5 py-2.5 min-h-[44px] rounded-[8px] border bg-[var(--theme-background)] text-sm text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-accent)] ${
                      profileErrors.firstName
                        ? 'border-[var(--theme-danger)]'
                        : 'border-[var(--theme-border)]'
                    }`}
                  />
                  {profileErrors.firstName && (
                    <p className="text-xs text-[var(--theme-danger)] mt-1">
                      {profileErrors.firstName}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--theme-text)] mb-1.5">
                    Soyad *
                  </label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className={`w-full px-3.5 py-2.5 min-h-[44px] rounded-[8px] border bg-[var(--theme-background)] text-sm text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-accent)] ${
                      profileErrors.lastName
                        ? 'border-[var(--theme-danger)]'
                        : 'border-[var(--theme-border)]'
                    }`}
                  />
                  {profileErrors.lastName && (
                    <p className="text-xs text-[var(--theme-danger)] mt-1">
                      {profileErrors.lastName}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--theme-text)] mb-1.5">
                    E-posta Adresi *
                  </label>
                  <input
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    className={`w-full px-3.5 py-2.5 min-h-[44px] rounded-[8px] border bg-[var(--theme-background)] text-sm text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-accent)] ${
                      profileErrors.email
                        ? 'border-[var(--theme-danger)]'
                        : 'border-[var(--theme-border)]'
                    }`}
                  />
                  {profileErrors.email && (
                    <p className="text-xs text-[var(--theme-danger)] mt-1">
                      {profileErrors.email}
                    </p>
                  )}
                  <p className="text-[11px] text-[var(--theme-text-muted)] mt-1.5 flex items-start gap-1 leading-relaxed">
                    <Info className="w-3.5 h-3.5 text-[var(--theme-accent)] shrink-0 mt-0.5" />
                    <span>
                      {profile.emailVerificationStatus === 'pending_demo'
                        ? 'E-posta değişikliği yerel önizlemede kaydedildi; bu prototipte gerçek doğrulama e-postası gönderilmez.'
                        : 'E-posta iletişim ve bildirim kanalı olarak kayıtlıdır (canlı doğrulama sunucusu bağlı değildir).'}
                    </span>
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--theme-text)] mb-1.5">
                    Telefon Numarası (Zorunlu) *
                  </label>
                  <input
                    type="tel"
                    placeholder="0532 418 72 90"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    className={`w-full px-3.5 py-2.5 min-h-[44px] rounded-[8px] border bg-[var(--theme-background)] text-sm text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-accent)] ${
                      profileErrors.phone
                        ? 'border-[var(--theme-danger)]'
                        : 'border-[var(--theme-border)]'
                    }`}
                  />
                  {profileErrors.phone && (
                    <p className="text-xs text-[var(--theme-danger)] mt-1">
                      {profileErrors.phone}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--theme-text)] mb-1.5">
                    Doğum Tarihi
                  </label>
                  <input
                    type="date"
                    value={birthDateInput}
                    onChange={(e) => setBirthDateInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-sm text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-accent)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--theme-text)] mb-1.5">
                    Şehir *
                  </label>
                  <input
                    type="text"
                    value={cityInput}
                    onChange={(e) => setCityInput(e.target.value)}
                    className={`w-full px-3.5 py-2.5 min-h-[44px] rounded-[8px] border bg-[var(--theme-background)] text-sm text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-accent)] ${
                      profileErrors.city
                        ? 'border-[var(--theme-danger)]'
                        : 'border-[var(--theme-border)]'
                    }`}
                  />
                  {profileErrors.city && (
                    <p className="text-xs text-[var(--theme-danger)] mt-1">
                      {profileErrors.city}
                    </p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[var(--theme-text)] mb-1.5">
                    Zanaat İlgi Notu
                  </label>
                  <textarea
                    rows={2}
                    value={bioNoteInput}
                    onChange={(e) => setBioNoteInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-sm text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-accent)]"
                  />
                </div>

                <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-4 pt-2">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-6 py-3 min-h-[44px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-sm font-semibold hover:bg-[var(--theme-primary-hover)]"
                  >
                    <Check className="w-4 h-4" />
                    <span>Profili Güncelle</span>
                  </button>
                  {profileSaved && (
                    <span className="text-xs font-semibold text-[var(--theme-success)]">
                      Profil bilgileriniz doğrulandı ve güncellendi.
                    </span>
                  )}
                </div>
              </form>
            </section>
          )}

          {/* 2. ADRESLERİM (/hesabim/adresler) */}
          {activeTab === 'adresler' && (
            <section className="space-y-6">
              <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 sm:p-8">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[var(--theme-border)]">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-bold text-[var(--theme-text)]">
                      Teslimat ve Fatura Adreslerim
                    </h2>
                    <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] mt-1">
                      Bireysel veya kurumsal adresleriniz ve varsayılan teslimat/fatura seçimleriniz ödeme adımıyla (Checkout) doğrudan senkronize çalışır.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openNewAddressForm}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] self-start sm:self-auto"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Yeni Adres Ekle</span>
                  </button>
                </div>

                {showAddressForm && (
                  <form
                    onSubmit={handleAddressSubmit}
                    noValidate
                    className="mt-6 p-5 sm:p-6 rounded-[8px] border border-[var(--theme-accent)] bg-[var(--theme-background)] space-y-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="text-base font-bold text-[var(--theme-text)]">
                        {editingAddressId ? 'Adresi Düzenle' : 'Yeni Adres Ekle'}
                      </h3>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setAddrType('individual')}
                          className={`px-3 py-1.5 rounded-[8px] border text-xs font-semibold ${
                            addrType === 'individual'
                              ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                              : 'border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text)]'
                          }`}
                        >
                          Bireysel
                        </button>
                        <button
                          type="button"
                          onClick={() => setAddrType('corporate')}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border text-xs font-semibold ${
                            addrType === 'corporate'
                              ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                              : 'border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text)]'
                          }`}
                        >
                          <Building2 className="w-3.5 h-3.5" />
                          <span>Kurumsal</span>
                        </button>
                      </div>
                    </div>

                    {addrSummaryError && (
                      <div
                        role="alert"
                        className="p-3 rounded-[8px] border border-[var(--theme-danger)] bg-[var(--theme-surface)] text-xs text-[var(--theme-danger)]"
                      >
                        {addrSummaryError}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-[var(--theme-text)] mb-1">
                          Adres Başlığı *
                        </label>
                        <input
                          type="text"
                          placeholder="Örn: Ev Adresi, Atölye / Ofis"
                          value={addrTitle}
                          onChange={(e) => setAddrTitle(e.target.value)}
                          className={`w-full px-3 py-2.5 min-h-[42px] rounded-[8px] border bg-[var(--theme-surface)] text-sm text-[var(--theme-text)] ${
                            addrFieldErrors.title
                              ? 'border-[var(--theme-danger)]'
                              : 'border-[var(--theme-border)]'
                          }`}
                        />
                        {addrFieldErrors.title && (
                          <p className="text-[11px] text-[var(--theme-danger)] mt-1">
                            {addrFieldErrors.title}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[var(--theme-text)] mb-1">
                          Alıcı Ad Soyad *
                        </label>
                        <input
                          type="text"
                          value={addrFullName}
                          onChange={(e) => setAddrFullName(e.target.value)}
                          className={`w-full px-3 py-2.5 min-h-[42px] rounded-[8px] border bg-[var(--theme-surface)] text-sm text-[var(--theme-text)] ${
                            addrFieldErrors.fullName
                              ? 'border-[var(--theme-danger)]'
                              : 'border-[var(--theme-border)]'
                          }`}
                        />
                        {addrFieldErrors.fullName && (
                          <p className="text-[11px] text-[var(--theme-danger)] mt-1">
                            {addrFieldErrors.fullName}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[var(--theme-text)] mb-1">
                          Telefon *
                        </label>
                        <input
                          type="tel"
                          placeholder="0532 418 72 90"
                          value={addrPhone}
                          onChange={(e) => setAddrPhone(e.target.value)}
                          className={`w-full px-3 py-2.5 min-h-[42px] rounded-[8px] border bg-[var(--theme-surface)] text-sm text-[var(--theme-text)] ${
                            addrFieldErrors.phone
                              ? 'border-[var(--theme-danger)]'
                              : 'border-[var(--theme-border)]'
                          }`}
                        />
                        {addrFieldErrors.phone && (
                          <p className="text-[11px] text-[var(--theme-danger)] mt-1">
                            {addrFieldErrors.phone}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-xs font-semibold text-[var(--theme-text)] mb-1">
                            İl *
                          </label>
                          <input
                            type="text"
                            value={addrCity}
                            onChange={(e) => setAddrCity(e.target.value)}
                            className={`w-full px-3 py-2.5 min-h-[42px] rounded-[8px] border bg-[var(--theme-surface)] text-sm text-[var(--theme-text)] ${
                              addrFieldErrors.city
                                ? 'border-[var(--theme-danger)]'
                                : 'border-[var(--theme-border)]'
                            }`}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[var(--theme-text)] mb-1">
                            İlçe *
                          </label>
                          <input
                            type="text"
                            value={addrDistrict}
                            onChange={(e) => setAddrDistrict(e.target.value)}
                            className={`w-full px-3 py-2.5 min-h-[42px] rounded-[8px] border bg-[var(--theme-surface)] text-sm text-[var(--theme-text)] ${
                              addrFieldErrors.district
                                ? 'border-[var(--theme-danger)]'
                                : 'border-[var(--theme-border)]'
                            }`}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[var(--theme-text)] mb-1">
                            Posta Kodu
                          </label>
                          <input
                            type="text"
                            maxLength={5}
                            value={addrPostal}
                            onChange={(e) => setAddrPostal(e.target.value)}
                            className={`w-full px-3 py-2.5 min-h-[42px] rounded-[8px] border bg-[var(--theme-surface)] text-sm text-[var(--theme-text)] ${
                              addrFieldErrors.postalCode
                                ? 'border-[var(--theme-danger)]'
                                : 'border-[var(--theme-border)]'
                            }`}
                          />
                        </div>
                      </div>

                      {addrType === 'corporate' && (
                        <>
                          <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)]">
                            <div>
                              <label className="block text-xs font-semibold text-[var(--theme-text)] mb-1">
                                Firma Ünvanı *
                              </label>
                              <input
                                type="text"
                                value={addrCompanyName}
                                onChange={(e) => setAddrCompanyName(e.target.value)}
                                placeholder="Örn. Arslan Tasarım Ltd. Şti."
                                className={`w-full px-3 py-2 min-h-[40px] rounded-[8px] border bg-[var(--theme-background)] text-xs text-[var(--theme-text)] ${
                                  addrFieldErrors.companyName
                                    ? 'border-[var(--theme-danger)]'
                                    : 'border-[var(--theme-border)]'
                                }`}
                              />
                              {addrFieldErrors.companyName && (
                                <p className="text-[11px] text-[var(--theme-danger)] mt-1">
                                  {addrFieldErrors.companyName}
                                </p>
                              )}
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-[var(--theme-text)] mb-1">
                                Vergi No (10) / TCKN (11) *
                              </label>
                              <input
                                type="text"
                                value={addrTaxNumber}
                                onChange={(e) => setAddrTaxNumber(e.target.value)}
                                placeholder="10 haneli vergi no"
                                className={`w-full px-3 py-2 min-h-[40px] rounded-[8px] border bg-[var(--theme-background)] text-xs text-[var(--theme-text)] ${
                                  addrFieldErrors.taxOrIdNumber
                                    ? 'border-[var(--theme-danger)]'
                                    : 'border-[var(--theme-border)]'
                                }`}
                              />
                              {addrFieldErrors.taxOrIdNumber && (
                                <p className="text-[11px] text-[var(--theme-danger)] mt-1">
                                  {addrFieldErrors.taxOrIdNumber}
                                </p>
                              )}
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-[var(--theme-text)] mb-1">
                                Vergi Dairesi *
                              </label>
                              <input
                                type="text"
                                value={addrTaxOffice}
                                onChange={(e) => setAddrTaxOffice(e.target.value)}
                                placeholder="Örn. Kadıköy V.D."
                                className={`w-full px-3 py-2 min-h-[40px] rounded-[8px] border bg-[var(--theme-background)] text-xs text-[var(--theme-text)] ${
                                  addrFieldErrors.taxOffice
                                    ? 'border-[var(--theme-danger)]'
                                    : 'border-[var(--theme-border)]'
                                }`}
                              />
                              {addrFieldErrors.taxOffice && (
                                <p className="text-[11px] text-[var(--theme-danger)] mt-1">
                                  {addrFieldErrors.taxOffice}
                                </p>
                              )}
                            </div>
                          </div>
                        </>
                      )}

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-[var(--theme-text)] mb-1">
                          Açık Adres *
                        </label>
                        <textarea
                          rows={2}
                          placeholder="Mahalle, sokak, bina ve daire numarası (en az 10 karakter)..."
                          value={addrLine}
                          onChange={(e) => setAddrLine(e.target.value)}
                          className={`w-full px-3 py-2.5 rounded-[8px] border bg-[var(--theme-surface)] text-sm text-[var(--theme-text)] ${
                            addrFieldErrors.addressLine
                              ? 'border-[var(--theme-danger)]'
                              : 'border-[var(--theme-border)]'
                          }`}
                        />
                        {addrFieldErrors.addressLine && (
                          <p className="text-[11px] text-[var(--theme-danger)] mt-1">
                            {addrFieldErrors.addressLine}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-5 pt-1">
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--theme-text)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={addrDefaultShipping}
                          onChange={(e) => setAddrDefaultShipping(e.target.checked)}
                          className="w-4 h-4 accent-[var(--theme-primary)]"
                        />
                        <span>Varsayılan teslimat adresi olarak belirle</span>
                      </label>
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--theme-text)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={addrDefaultBilling}
                          onChange={(e) => setAddrDefaultBilling(e.target.checked)}
                          className="w-4 h-4 accent-[var(--theme-primary)]"
                        />
                        <span>Varsayılan fatura adresi olarak belirle</span>
                      </label>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="submit"
                        className="px-5 py-2.5 min-h-[42px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold"
                      >
                        {editingAddressId ? 'Adresi Güncelle' : 'Adresi Kaydet'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAddressForm(false)}
                        className="px-4 py-2.5 min-h-[42px] rounded-[8px] border border-[var(--theme-border)] text-xs font-semibold text-[var(--theme-text-muted)]"
                      >
                        Vazgeç
                      </button>
                    </div>
                  </form>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
                  {addresses.map((addr) => (
                    <div
                      key={addr.id}
                      className={`rounded-[8px] border p-5 flex flex-col justify-between ${
                        addr.isDefault || addr.isDefaultBilling
                          ? 'border-[var(--theme-accent)] bg-[var(--theme-background)]'
                          : 'border-[var(--theme-border)] bg-[var(--theme-background)]'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-base font-bold text-[var(--theme-text)]">
                              {addr.title}
                            </h3>
                            <p className="text-[11px] font-semibold text-[var(--theme-text-muted)] mt-0.5">
                              {addr.addressType === 'corporate'
                                ? `Kurumsal · ${addr.companyName ?? ''}`
                                : 'Bireysel Adres'}
                            </p>
                          </div>
                          <div className="text-right text-[11px] font-semibold space-y-0.5">
                            {addr.isDefault && (
                              <p className="text-[var(--theme-accent)]">
                                Varsayılan Teslimat
                              </p>
                            )}
                            {addr.isDefaultBilling && (
                              <p className="text-[var(--theme-success)]">
                                Varsayılan Fatura
                              </p>
                            )}
                          </div>
                        </div>

                        <p className="text-xs font-semibold text-[var(--theme-text)] mt-2.5">
                          {addr.fullName} · {addr.phone}
                        </p>
                        <p className="text-xs text-[var(--theme-text-muted)] mt-1 leading-relaxed">
                          {addr.addressLine}
                        </p>
                        <p className="text-xs text-[var(--theme-text-muted)] mt-1">
                          {addr.district} / {addr.city} {addr.postalCode}
                        </p>
                        {addr.addressType === 'corporate' && addr.taxOrIdNumber && (
                          <p className="text-[11px] text-[var(--theme-text-muted)] mt-2 pt-2 border-t border-[var(--theme-border)] tabular-nums">
                            VKN/TCKN: {addr.taxOrIdNumber}
                            {addr.taxOffice ? ` · ${addr.taxOffice}` : ''}
                          </p>
                        )}
                      </div>

                      <div className="mt-4 pt-3 border-t border-[var(--theme-border)] space-y-2.5">
                        <div className="flex flex-wrap items-center gap-3 text-[11px]">
                          {!addr.isDefault && (
                            <button
                              type="button"
                              onClick={() => onSetDefaultShippingAddress(addr.id)}
                              className="font-semibold text-[var(--theme-accent)] hover:underline"
                            >
                              Varsayılan Teslimat Yap
                            </button>
                          )}
                          {!addr.isDefaultBilling && (
                            <button
                              type="button"
                              onClick={() => onSetDefaultBillingAddress(addr.id)}
                              className="font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] hover:underline"
                            >
                              Varsayılan Fatura Yap
                            </button>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => openEditAddressForm(addr)}
                            className="font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] min-h-[36px]"
                          >
                            Düzenle
                          </button>
                          {addresses.length > 1 && (
                            <button
                              type="button"
                              onClick={() => onDeleteAddress(addr.id)}
                              className="inline-flex items-center gap-1 text-[var(--theme-text-muted)] hover:text-[var(--theme-danger)] min-h-[36px]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Sil</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* 3. SİPARİŞLERİM (/hesabim/siparisler) */}
          {activeTab === 'siparisler' && (
            <section className="space-y-6">
              <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 sm:p-8">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[var(--theme-border)]">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-bold text-[var(--theme-text)]">
                      Siparişlerim ({orders.length}) &amp; Toplu Teklifler ({bulkQuotes.length})
                    </h2>
                    <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] mt-1">
                      Tüm siparişlerinizin özet durumu ve ilgili üretici atölyelerle doğrudan mesajlaşma bağlantıları.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenFullOrders('orders')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] self-start sm:self-auto"
                  >
                    <span>Detaylı Sipariş Sayfası</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-4 mt-6">
                  {orders.map((order) => (
                    <div
                      key={order.id}
                      className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--theme-border)]">
                        <div>
                          <p className="text-xs font-bold text-[var(--theme-accent)] tabular-nums">
                            {order.orderNumber}
                          </p>
                          <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">
                            {order.createdAt} · {order.subOrders.length} Üretici Atölye
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-base font-bold text-[var(--theme-text)] tabular-nums">
                            {formatKurusTRY(order.financials.adjustedGrandTotalKurus)}
                          </p>
                          <p className="text-[11px] text-[var(--theme-text-muted)]">
                            {order.paymentGateway.methodLabel}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-3">
                        {order.subOrders.map((sub) => (
                          <div
                            key={sub.id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-[8px] bg-[var(--theme-surface)] border border-[var(--theme-border)]"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[var(--theme-text)]">
                                {sub.storeName}
                              </p>
                              <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">
                                {sub.items
                                  .map((i) => `${i.quantity}x ${i.productTitle}`)
                                  .join(', ')}
                              </p>
                              <p className="text-xs font-semibold text-[var(--theme-accent)] mt-1">
                                Durum: {sub.status} · Tahmini Teslim: {sub.estimatedDeliveryDate}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  const matchedStore = allStores.find(
                                    (s) => s.id === sub.storeId
                                  );
                                  if (matchedStore) {
                                    onStartStoreThread(
                                      matchedStore,
                                      order.orderNumber,
                                      sub.subOrderNumber,
                                      sub.items.map((i) => i.productTitle).join(', '),
                                      sub.items[0]?.productImage
                                    );
                                    setMobileChatOpen(true);
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-accent)]"
                              >
                                <MessageSquare className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                                <span>Üreticiye Mesaj</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenFullOrders('orders', order.orderNumber)}
                                className="px-3 py-2 min-h-[40px] rounded-[8px] bg-[var(--theme-surface-muted)] text-xs font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)]"
                              >
                                Takip Et
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* 4. İADE VE İPTAL TALEPLERİ (/hesabim/iadeler) */}
          {activeTab === 'iadeler' && (
            <section className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 sm:p-8 space-y-6">
              {useBackendAccount && (
                <div className="p-3.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs text-[var(--theme-text-muted)]">
                  Ödeme/iade durumları backend üzerinden izlenir. Demo ödeme sağlayıcısı ile tamamlanan siparişlerdeki iadeler simülasyon kaydıdır; gerçek banka kartı iadesi değildir.
                </div>
              )}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[var(--theme-border)]">
                <div>
                  <h2 className="text-xl sm:text-2xl font-bold text-[var(--theme-text)]">
                    İade ve İptal Talepleri
                  </h2>
                  <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] mt-1">
                    Siparişleriniz üzerinden oluşturduğunuz iptal veya iade kayıtları burada listelenir.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenFullOrders('orders')}
                  className="px-4 py-2.5 min-h-[44px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-accent)] self-start sm:self-auto"
                >
                  Siparişten Yeni Talep Oluştur
                </button>
              </div>

              {afterSalesEntries.length === 0 ? (
                <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] p-8 text-center">
                  <RotateCcw className="w-8 h-8 text-[var(--theme-accent)] mx-auto mb-3" />
                  <p className="text-base font-bold text-[var(--theme-text)]">
                    Aktif iade veya iptal talebiniz bulunmuyor.
                  </p>
                  <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] mt-1.5 max-w-md mx-auto leading-relaxed">
                    Siparişlerim ekranındaki ilgili alt sipariş veya ürün satırından kargo öncesi iptal ya da teslimat sonrası iade talebi başlatabilirsiniz.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {afterSalesEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-bold text-[var(--theme-accent)]">
                          {entry.type === 'cancel' ? 'İptal Talebi' : 'İade Talebi'} ·{' '}
                          {entry.requestNumber} · {entry.orderNumber} / {entry.subOrderNumber}
                        </p>
                        <span className="text-xs font-semibold text-[var(--theme-text)]">
                          {entry.status}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-[var(--theme-text)] mt-1.5">
                        {entry.storeName} — {entry.scopeLabel}
                      </p>
                      <p className="text-xs text-[var(--theme-text-muted)] mt-1">
                        Gerekçe: {entry.reason}
                        {entry.explanation ? ` · ${entry.explanation}` : ''}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[11px] text-[var(--theme-text-muted)]">
                          Talep Tarihi: {entry.requestedAt}
                        </p>
                        <button
                          type="button"
                          onClick={() => onOpenFullOrders('orders', entry.orderNumber)}
                          className="text-xs font-semibold text-[var(--theme-accent)] hover:underline"
                        >
                          Sipariş Detayını Gör
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 4B. MÜŞTERİ DESTEK MERKEZİ (/hesabim/destek) */}
          {activeTab === 'destek' && (
            <AccountSupportPanel
              orders={orders}
              onOpenFullOrders={onOpenFullOrders}
            />
          )}

          {/* 5. TAKİP EDİLEN USTALAR (/hesabim/ustalar) */}
          {activeTab === 'ustalar' && (
            <section className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--theme-border)]">
                <div>
                  <h2 className="text-xl sm:text-2xl font-bold text-[var(--theme-text)]">
                    Takip Ettiğim Üreticiler ({followedStores.length})
                  </h2>
                  <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] mt-1">
                    Favori atölyelerinize hızlıca ulaşın veya yeni özel sipariş için mesaj başlatın.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenFavoritesPage('ureticiler')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-accent)] self-start sm:self-auto"
                >
                  <span>Tam Favoriler Sayfasında Aç</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {followedStores.length === 0 ? (
                <div className="p-8 text-center rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)]">
                  <Store className="w-8 h-8 text-[var(--theme-border)] mx-auto mb-3" />
                  <p className="text-base font-bold text-[var(--theme-text)]">
                    Henüz takip ettiğiniz bir usta bulunmuyor.
                  </p>
                  <button
                    type="button"
                    onClick={onNavigateHome}
                    className="mt-4 px-5 py-2.5 min-h-[44px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold"
                  >
                    Usta Mağazalarını Keşfet
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {followedStores.map((store) => (
                    <div
                      key={store.id}
                      className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] overflow-hidden flex flex-col justify-between"
                    >
                      <div>
                        <MediaFrame
                          src={store.coverImage}
                          alt={store.storeName}
                          className="aspect-[16/9]"
                        />
                        <div className="p-5">
                          <p className="text-xs font-semibold text-[var(--theme-accent)]">
                            {store.city} · {store.yearsOfCraft} Yıllık Ustalık
                          </p>
                          <h3 className="text-lg font-bold text-[var(--theme-text)] mt-1">
                            {store.storeName}
                          </h3>
                          <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">
                            {store.artisanName} — {store.title}
                          </p>
                        </div>
                      </div>
                      <div className="px-5 pb-5 pt-3 border-t border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenStore(store.id)}
                            className="px-3.5 py-2 min-h-[40px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold"
                          >
                            Mağazaya Git
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onStartStoreThread(store);
                              setMobileChatOpen(true);
                            }}
                            className="px-3 py-2 min-h-[40px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs font-semibold text-[var(--theme-text)]"
                          >
                            Mesaj Yaz
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => onToggleFollowStore(store.id)}
                          className="text-xs text-[var(--theme-text-muted)] hover:text-[var(--theme-danger)] min-h-[36px]"
                        >
                          Takibi Bırak
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 6. FAVORİLERİM (/hesabim/favoriler) */}
          {activeTab === 'favoriler' && (
            <section className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[var(--theme-border)]">
                <div>
                  <h2 className="text-xl sm:text-2xl font-bold text-[var(--theme-text)]">
                    Favorilerim &amp; Takip Ettiklerim
                  </h2>
                  <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] mt-1">
                    Favori Ürünlerim, Takip Ettiğim Üreticiler ve Favori Koleksiyonlarım mevcut favori/takip durumunuzla anlık senkronizedir.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFavSubTab('products')}
                    className={`px-3.5 py-2 min-h-[40px] rounded-[8px] text-xs font-semibold tabular-nums ${
                      favSubTab === 'products'
                        ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                        : 'bg-[var(--theme-background)] text-[var(--theme-text-muted)] border border-[var(--theme-border)]'
                    }`}
                  >
                    Favori Ürünlerim ({favoriteProducts.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFavSubTab('stores')}
                    className={`px-3.5 py-2 min-h-[40px] rounded-[8px] text-xs font-semibold tabular-nums ${
                      favSubTab === 'stores'
                        ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                        : 'bg-[var(--theme-background)] text-[var(--theme-text-muted)] border border-[var(--theme-border)]'
                    }`}
                  >
                    Takip Ettiğim Üreticiler ({followedStores.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFavSubTab('collections')}
                    className={`px-3.5 py-2 min-h-[40px] rounded-[8px] text-xs font-semibold tabular-nums ${
                      favSubTab === 'collections'
                        ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                        : 'bg-[var(--theme-background)] text-[var(--theme-text-muted)] border border-[var(--theme-border)]'
                    }`}
                  >
                    Favori Koleksiyonlarım ({favoriteCollections.length})
                  </button>
                </div>
              </div>

              {favSubTab === 'products' &&
                (favoriteProducts.length === 0 ? (
                  <p className="text-sm text-[var(--theme-text-muted)] py-6 text-center">
                    Henüz favori ürün eklemediniz.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {favoriteProducts.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        isFavorite={favoriteIds.includes(product.id)}
                        onToggleFavorite={onToggleFavoriteProduct}
                        onAddToCart={onAddToCart}
                        onSelectProduct={onSelectProduct}
                        onOpenStore={onOpenStore}
                      />
                    ))}
                  </div>
                ))}

              {favSubTab === 'stores' &&
                (followedStores.length === 0 ? (
                  <p className="text-sm text-[var(--theme-text-muted)] py-6 text-center">
                    Henüz takip edilen mağaza bulunmuyor.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {followedStores.map((st) => (
                      <div
                        key={st.id}
                        className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] p-4 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <MediaFrame
                            src={st.coverImage}
                            alt={st.storeName}
                            className="w-16 h-16 rounded-[8px] shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[var(--theme-text)] truncate">
                              {st.storeName}
                            </p>
                            <p className="text-xs text-[var(--theme-text-muted)] truncate">
                              {st.artisanName} · {st.city}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onOpenStore(st.id)}
                            className="px-3 py-2 min-h-[40px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold"
                          >
                            Ziyaret Et
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleFollowStore(st.id)}
                            className="px-2.5 py-2 min-h-[40px] rounded-[8px] border border-[var(--theme-border)] text-xs text-[var(--theme-text-muted)] hover:text-[var(--theme-danger)]"
                          >
                            Çıkar
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ))}

              {favSubTab === 'collections' &&
                (favoriteCollections.length === 0 ? (
                  <p className="text-sm text-[var(--theme-text-muted)] py-6 text-center">
                    Henüz favori koleksiyon eklemediniz.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {favoriteCollections.map((col) => (
                      <div
                        key={col.id}
                        className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] overflow-hidden"
                      >
                        <MediaFrame
                          src={col.image}
                          alt={col.title}
                          className="aspect-[16/10]"
                        />
                        <div className="p-4">
                          <p className="text-xs font-semibold text-[var(--theme-accent)]">
                            {col.curatorNote}
                          </p>
                          <h3 className="text-base font-bold text-[var(--theme-text)] mt-1">
                            {col.title}
                          </h3>
                          <div className="mt-3 pt-3 border-t border-[var(--theme-border)] flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                onSelectCollectionCategory(col.categorySlug)
                              }
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)]"
                            >
                              <Sparkles className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                              <span>Ürünleri Gör</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onToggleFavoriteCollection(col.id)}
                              className="text-xs text-[var(--theme-text-muted)] hover:text-[var(--theme-danger)]"
                            >
                              Kaldır
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ))}

              <div className="pt-4 border-t border-[var(--theme-border)] flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    onOpenFavoritesPage(
                      favSubTab === 'stores'
                        ? 'ureticiler'
                        : favSubTab === 'collections'
                          ? 'koleksiyonlar'
                          : 'urunler'
                    )
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-accent)] hover:underline"
                >
                  <span>Geniş Favorilerim Sayfasında Filtrele</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </section>
          )}

          {/* 7. MESAJLARIM (/hesabim/mesajlar) */}
          {activeTab === 'mesajlar' && (
            <AccountMessagesPanel
              messageThreads={messageThreads}
              activeThreadId={activeThreadId}
              mobileChatOpen={mobileChatOpen}
              onSetMobileChatOpen={setMobileChatOpen}
              onSelectThread={onSelectThread}
              onSendMessage={onSendMessage}
              onOpenStore={onOpenStore}
              onOpenFullOrders={onOpenFullOrders}
            />
          )}

          {/* 8. BİLDİRİM MERKEZİ (/hesabim/bildirimler) */}
          {activeTab === 'bildirimler' && (
            <AccountNotificationsPanel
              notifications={notifications}
              readNotificationIds={readNotificationIds}
              emailDeliveryNote={emailDeliveryNote}
              onMarkRead={onMarkNotificationRead}
              onMarkAllRead={() =>
                onMarkAllNotificationsRead(notifications.map((n) => n.id))
              }
              onOpenNotificationTarget={handleNotificationAction}
            />
          )}

          {/* 9. HESAP AYARLARI (/hesabim/ayarlar) */}
          {activeTab === 'ayarlar' && (
            <AccountSettingsPanel
              profile={profile}
              preferences={preferences}
              useBackendAccount={useBackendAccount}
              emailVerified={emailVerified}
              smsEnabled={smsEnabled}
              onUpdatePreferences={onUpdatePreferences}
              onUpdateProfile={onUpdateProfile}
              onOpenVendorPanel={onOpenVendorPanel}
              onOpenArtisanStudioModal={onOpenArtisanStudioModal}
            />
          )}
        </div>
      </div>
    </div>
  );
};
