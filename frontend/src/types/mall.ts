export type CategorySlug =
  | 'kadin-emegi-ve-el-isleri'
  | 'dugun-nisan-ve-ozel-gunler'
  | 'bebek-ve-cocuk'
  | 'ev-ve-yasam'
  | 'moda-ve-aksesuar'
  | 'ahsap-seramik-ve-cam'
  | 'geleneksel-ve-yoresel-urunler'
  | 'ozel-tasarim-ve-hediyeler';

export type ProductionType =
  | 'Hazır ürün'
  | 'Sipariş üzerine üretim'
  | 'Kişiye özel üretim'
  | 'Toplu sipariş'
  | 'Ön sipariş'
  | 'Sınırlı üretim';

export type DeliverySpeed = 'fast' | 'week' | 'custom';

export interface CategoryItem {
  id: string;
  parentCategoryId?: string | null;
  slug: CategorySlug;
  name: string;
  subtitle: string;
  count: number;
  featuredCrafts: string[];
  image: string;
  children?: CategoryItem[];
}

export interface StoreCollectionItem {
  id: string;
  name: string;
  coverImage: string;
  description: string;
  story: string;
  productIds: string[];
  seasonLabel?: string;
}

export interface WorkshopMaterial {
  name: string;
  origin: string;
  detail: string;
}

export interface WorkshopTechnique {
  name: string;
  description: string;
}

export interface MakerMilestone {
  year: string;
  title: string;
  detail: string;
}

export interface StoreQuestion {
  id: string;
  senderName: string;
  date: string;
  topic: string;
  question: string;
  reply?: string;
}

export type StoreHeroLayout =
  | 'classic-editorial'
  | 'warm-split'
  | 'atelier-framed'
  | 'craft-spotlight';

export interface StoreVisualIdentity {
  heroLayout: StoreHeroLayout;
  atmosphereLabel?: string;
  pageBgHex?: string;
  surfaceTint: string;
  accentHex: string;
  accentSoftHex?: string;
  secondaryHex?: string;
  tagline: string;
  welcomeNote: string;
  artisanBioSummary?: string;
  featuredSectionTitle?: string;
  collectionsSectionTitle?: string;
  shopHighlights: Array<{ label: string; detail: string }>;
}

export interface StoreProductionVideo {
  id: string;
  title: string;
  duration: string;
  coverImage: string;
  steps: string[];
}

export interface ArtisanStore {
  id: string;
  slug: string;
  monogram: string;
  storeName: string;
  artisanName: string;
  title: string;
  city: string;
  yearsOfCraft: number;
  specialty: string;
  expertiseAreas?: string[];
  shortDescription: string;
  categorySlug: CategorySlug;
  coverImage: string;
  profileImage: string;
  workshopImages: string[];
  workshopCaptions?: string[];
  story: string;
  originStory?: string;
  productionPhilosophy?: string;
  manifesto: string;
  collections: string[];
  storeCollections?: StoreCollectionItem[];
  workshopStory?: string;
  workshopMaterials?: WorkshopMaterial[];
  workshopTechniques?: WorkshopTechnique[];
  milestones?: MakerMilestone[];
  storeReviews?: ProductReview[];
  initialQuestions?: StoreQuestion[];
  videoPreviewTitle: string;
  videoDuration: string;
  videoSteps: string[];
  productionVideos?: StoreProductionVideo[];
  quote: string;
  followerCount: number;
  completedOrders: number;
  responseTime: string;
  visualIdentity?: StoreVisualIdentity;
  isDemoFlagship?: boolean;
  isNew?: boolean;
  announcements?: StoreAnnouncement[];
  dailyProductionCapacity?: number;
}

export interface Collection {
  id: string;
  title: string;
  subtitle: string;
  curatorNote: string;
  categorySlug: CategorySlug;
  image: string;
  itemCount: number;
  editorPick: boolean;
  storeId: string;
  season: string;
}

export interface ProductGalleryItem {
  src: string;
  caption: string;
  type: 'Ana Görünüm' | 'Detay' | 'Atölye' | 'Ambalaj';
  framing?: 'full' | 'detail-center' | 'detail-top' | 'detail-corner';
  mediaAssetId?: string | null;
}

export interface ProductReview {
  id: string;
  author: string;
  city: string;
  date: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  variantNote?: string;
}

export interface ProductVariantDetail {
  id: string;
  name: string;
  sku: string;
  priceDeltaKurus: number;
  quantityOnHand: number;
  isActive: boolean;
}

export interface Product {
  id: string;
  slug?: string;
  title: string;
  storeId: string;
  storeName: string;
  artisanName: string;
  artisanPortrait: string;
  artisanCity: string;
  categorySlug: CategorySlug;
  categoryLabel: string;
  subCraft: string;
  craftTags: string[];
  collectionName: string;
  productionType: ProductionType;
  isReadyToShip: boolean;
  deliverySpeed: DeliverySpeed;
  deliveryDays: number;
  craftPrepTime: string;
  shippingTime: string;
  productionTime: string;
  material: string;
  materialTag?: string;
  ageGroups?: string[];
  price: number;
  dimensions: string;
  sizeOptions?: string[];
  edition: string;
  personalizationInfo: string;
  isCustomizable?: boolean;
  supportsBulkOrder?: boolean;
  availableColors?: string[];
  careInfo: string;
  technique?: string;
  shippingInfo?: string;
  returnPolicy?: string;
  image: string;
  gallery?: ProductGalleryItem[];
  description: string;
  productionNote: string;
  makerStory: string;
  reviews?: ProductReview[];
  complementaryIds?: string[];
  isNew?: boolean;
  stock?: number;
  videoUrl?: string;
  variants?: string[];
  variantDetails?: ProductVariantDetail[];
  listingStatus?: 'Yayında' | 'Taslak' | 'Tükendi';
}

export interface GalleryWork {
  id: string;
  accessionNumber: string;
  title: string;
  artist: string;
  storeId: string;
  medium: string;
  year: string;
  dimensions: string;
  exhibition: string;
  price: number;
  availability: string;
  image: string;
  provenance: string;
}

export type StoryCategory =
  | 'Ustaların Hikâyesi'
  | "Anadolu'nun El Sanatları"
  | 'Üreticilerin Dünyası'
  | 'Bir Ürünün Yolculuğu'
  | 'Atölyeden Notlar'
  | 'Gelenek ve Modern Yaşam'
  | 'Genç Ustalar'
  | 'Malzeme ve Teknikler';

export interface StoryPhotoItem {
  src: string;
  caption: string;
}

export interface StorySectionBlock {
  heading: string;
  paragraphs: string[];
  quote?: {
    text: string;
    attribution: string;
  };
  photos?: StoryPhotoItem[];
  photoLayout?: 'wide' | 'diptych';
}

export interface EditorialStory {
  id: string;
  slug: string;
  kicker: string;
  title: string;
  spot: string;
  excerpt: string;
  author: string;
  authorRole: string;
  readTime: string;
  date: string;
  location: string;
  image: string;
  coverCaption: string;
  category: StoryCategory;
  isEditorPick?: boolean;
  popularityRank?: number;
  pullQuote: string;
  pullQuoteAuthor: string;
  bodyParagraphs: string[];
  sections: StorySectionBlock[];
  workshopGallery: StoryPhotoItem[];
  featuredStoreId: string;
  featuredArtisanName: string;
  relatedProductIds: string[];
  relatedStorySlugs: string[];
}

export type CraftLearningLevel =
  | 'Meraklı ve Acemi'
  | 'Çırak'
  | 'Kalfa'
  | 'Usta';

export type CraftLearningCategory =
  | 'İğne Oyası ve Dantel'
  | 'Dokuma ve Tekstil'
  | 'Seramik ve Çini'
  | 'Ahşap İşçiliği'
  | 'Takı Tasarımı'
  | 'Amigurumi ve Örgü'
  | 'Deri İşçiliği'
  | 'Geleneksel Süsleme Teknikleri';

export type CraftLearningFormat =
  | 'Usta Anlatımı'
  | 'Teknik Gösterim'
  | 'Kısa Atölye Videosu'
  | 'Adım Adım Üretim Rehberi'
  | 'Kalfa ve Çırak Deneyimi'
  | 'Malzeme ve Araç Tanıtımı'
  | 'Söyleşi';

export interface CraftLearningStep {
  stepNumber: string;
  title: string;
  detail: string;
  duration?: string;
}

export interface CraftLearningItem {
  id: string;
  slug: string;
  title: string;
  summary: string;
  level: CraftLearningLevel;
  format: CraftLearningFormat;
  duration: string;
  craftArea: string;
  masterName: string;
  masterRole: string;
  storeId: string;
  city: string;
  coverImage: string;
  videoSourceUrl?: string;
  prerequisites?: string[];
  introParagraphs: string[];
  quote: string;
  toolsAndMaterials: string[];
  steps: CraftLearningStep[];
  relatedProductIds: string[];
}

export interface LearningSectionBookmark {
  stepNumber: string;
  stepTitle: string;
  updatedAt: string;
}

export interface CustomerLearningProgress {
  startedIds: string[];
  completedIds: string[];
  savedIds: string[];
  completedStepKeys: string[];
  lastVisitedSections: Record<string, LearningSectionBookmark>;
  interestedEventIds: string[];
}

export interface CustomerProfile {
  fullName: string;
  firstName?: string;
  lastName?: string;
  email: string;
  pendingEmail?: string;
  emailVerificationStatus?: 'demo_unverified' | 'pending_demo';
  phone: string;
  city: string;
  birthDate?: string;
  avatarUrl?: string;
  memberSince: string;
  accountStatus?:
    | 'Aktif Hesap (Yerel Demo)'
    | 'Telefon Eksik'
    | 'Kapatma Talebi Alındı (Demo)';
  closureRequest?: {
    requestedAt: string;
    reason: string;
    status: 'Talep Alındı (Demo)';
  };
  craftInterests: string[];
  bioNote: string;
}

export interface CustomerAccountPreferences {
  orderUpdates: boolean;
  editorialNewsletter: boolean;
  workshopInvites: boolean;
  messageAlerts: boolean;
  campaignEmails?: boolean;
  followedStoreAnnouncements?: boolean;
  allowArtisanDirectContact?: boolean;
  showProfileCityInReviews?: boolean;
  personalizationHistory?: boolean;
  demoPasswordUpdatedAt?: string;
}

export interface CustomerChatAttachment {
  id: string;
  imageUrl: string;
  caption: string;
}

export interface CustomerChatMessage {
  id: string;
  sender: 'customer' | 'vendor';
  senderName: string;
  text: string;
  timestamp: string;
  deliveryStatus?: 'Yerel demo önizleme' | 'İletildi (Demo)';
  attachments?: CustomerChatAttachment[];
}

export interface CustomerMessageThread {
  id: string;
  storeId: string;
  storeName: string;
  artisanName: string;
  artisanCity: string;
  artisanPortrait: string;
  orderNumber: string;
  subOrderNumber?: string;
  productTitle: string;
  productImage: string;
  unreadCount: number;
  lastMessageAt: string;
  messages: CustomerChatMessage[];
}

export type AccountNotificationCategory =
  | 'siparis'
  | 'teslimat'
  | 'iptal_iade'
  | 'mesajlar'
  | 'takip_atolye'
  | 'sistem';

export interface AccountNotificationItem {
  id: string;
  category: AccountNotificationCategory;
  categoryLabel: string;
  title: string;
  message: string;
  timestamp: string;
  priority?: 'high' | 'normal';
  targetRoute:
    | { kind: 'order'; orderNumber: string }
    | { kind: 'thread'; threadId: string }
    | { kind: 'store'; storeId: string }
    | { kind: 'account'; tab: 'profil' | 'adresler' | 'ayarlar' | 'siparisler' };
}

export type SocialEventType = 'soylesi' | 'topluluk' | 'etkinlik' | 'atolye';

export interface SocialEvent {
  id: string;
  type: SocialEventType;
  typeLabel: string;
  title: string;
  host: string;
  date: string;
  time: string;
  location: string;
  capacity: string;
  priceLabel: string;
  summary: string;
}

export interface CustomOrderDetails {
  customName?: string;
  eventDate?: string;
  selectedColor?: string;
  selectedSize?: string;
  requestedDeliveryDate?: string;
  bulkPackQty?: number;
  computedUnitPrice?: number;
  specialNote?: string;
}

export interface CartItem {
  id: string;
  product: Product;
  quantity: number;
  customNote?: string;
  orderDetails?: CustomOrderDetails;
}

export type InvoiceType = 'individual' | 'corporate';

export interface CustomerAddress {
  id: string;
  title: string;
  fullName: string;
  phone: string;
  city: string;
  district: string;
  addressLine: string;
  postalCode: string;
  isDefault?: boolean;
  isDefaultBilling?: boolean;
  addressType?: InvoiceType;
  companyName?: string;
  taxOrIdNumber?: string;
  taxOffice?: string;
}

export interface InvoiceInfo {
  sameAsShipping: boolean;
  invoiceType: InvoiceType;
  fullNameOrTitle: string;
  taxOrIdNumber: string;
  taxOffice?: string;
  city: string;
  district: string;
  addressLine: string;
}

export type PaymentMethod = 'credit-card' | 'installment-card' | 'bank-transfer';

export type DemoPaymentScenario =
  | 'success'
  | 'pending_verification'
  | 'insufficient_funds'
  | '3ds_rejected'
  | 'timeout';

export type OrderActorRole = 'customer' | 'vendor' | 'admin';

export interface PaymentGatewaySlot {
  adapterId: 'demo-adapter' | 'iyzico' | 'paytr' | 'stripe';
  provider: 'demo-placeholder';
  status: 'demo_simulated' | 'demo_pending' | 'demo_failed';
  environment?: 'sandbox' | 'live';
  scenario: DemoPaymentScenario;
  methodLabel: string;
  transactionRef: string;
  currency: 'TRY';
  authorizedAmountKurus: number;
  integrationNote: string;
  installmentCount?: number;
}

export type OrderStatus =
  | 'Ödeme bekleniyor'
  | 'Ödeme doğrulandı'
  | 'Sipariş alındı'
  | 'Üretici onayı bekleniyor'
  | 'Sipariş onaylandı'
  | 'Üretim bekliyor'
  | 'Üretimde'
  | 'Hazırlandı'
  | 'Kargoya verildi'
  | 'Dağıtımda'
  | 'Teslim edildi'
  | 'İptal talebi oluşturuldu'
  | 'İptal edildi'
  | 'İade talebi oluşturuldu'
  | 'İade sürecinde'
  | 'İade tamamlandı';

export type MasterOrderStatusLabel =
  | 'Ödeme Bekleniyor'
  | 'Ödeme Başarısız'
  | 'Hazırlanıyor'
  | 'Kısmen Kargoya Verildi'
  | 'Kargoya Verildi'
  | 'Kısmen Teslim Edildi'
  | 'Teslim Edildi'
  | 'İptal Talebi'
  | 'İptal Edildi'
  | 'İade İşlemleri'
  | 'İade Tamamlandı';

export type OrderFilterTab =
  | 'all'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'returns';

export type ProductionStatus =
  | 'Stoktan hazır'
  | 'Üretim bekliyor'
  | 'Üretimde'
  | 'Kalite kontrol ve paketleme'
  | 'Tamamlandı'
  | 'İptal edildi';

export type ShippingStatus =
  | 'Kargo planlanıyor'
  | 'Paketleme aşamasında'
  | 'Kargoya verildi'
  | 'Dağıtımda'
  | 'Teslim edildi'
  | 'İade sürecinde'
  | 'İptal edildi';

export type OrderItemStatus =
  | 'Aktif'
  | 'İptal edildi'
  | 'İade talebi oluşturuldu'
  | 'İade tamamlandı';

export type ServiceRequestStatus =
  | 'Talep alındı'
  | 'Üretici inceliyor'
  | 'Onaylandı'
  | 'Tamamlandı';

export interface AfterSalesRequestEvent {
  timestamp: string;
  status: ServiceRequestStatus;
  note: string;
}

export interface AfterSalesAttachment {
  id: string;
  name: string;
  dataUrl: string;
}

export interface AfterSalesItemSelection {
  orderItemId: string;
  productTitle: string;
  quantity: number;
  estimatedAmountKurus: number;
}

export interface AfterSalesRequest {
  id: string;
  requestNumber: string;
  type: 'cancel' | 'return';
  scope: 'item' | 'suborder' | 'multi-item';
  reason: string;
  explanation: string;
  status: ServiceRequestStatus;
  requestedAt: string;
  affectedAmountKurus: number;
  requestedQuantity?: number;
  attachments?: AfterSalesAttachment[];
  itemSelections?: AfterSalesItemSelection[];
  includesEstimatedShipping?: boolean;
  isEstimatedAmount?: boolean;
  history: AfterSalesRequestEvent[];
}

export interface SubOrderStatusEvent {
  status: OrderStatus;
  timestamp: string;
  note: string;
  actorLabel?: string;
}

export interface OrderNotificationItem {
  id: string;
  masterOrderId: string;
  orderNumber: string;
  subOrderId?: string;
  subOrderNumber?: string;
  storeName?: string;
  title: string;
  message: string;
  timestamp: string;
  kind: 'order' | 'shipping' | 'delivered' | 'cancel' | 'return' | 'payment';
}

export interface OrderItem {
  id: string;
  productId: string;
  productTitle: string;
  productImage: string;
  categoryLabel: string;
  subCraft: string;
  unitPrice: number;
  unitPriceKurus: number;
  quantity: number;
  cancelledQuantity?: number;
  returnedQuantity?: number;
  lineTotal: number;
  lineTotalKurus: number;
  discountShareKurus: number;
  netRevenueKurus: number;
  platformCommissionKurus: number;
  vendorNetPayoutKurus: number;
  itemStatus: OrderItemStatus;
  productionType: ProductionType;
  craftPrepTime: string;
  shippingTime: string;
  deliveryDays: number;
  selectedColor?: string;
  selectedSize?: string;
  customNote?: string;
  orderDetails?: CustomOrderDetails;
  afterSalesRequest?: AfterSalesRequest;
  afterSalesRequests?: AfterSalesRequest[];
  userReview?: {
    rating: number;
    comment: string;
    date: string;
  };
}

export interface VendorFinancialSummary {
  subtotalKurus: number;
  discountShareKurus: number;
  netProductRevenueKurus: number;
  shippingFeeKurus: number;
  platformCommissionRate: number;
  platformCommissionKurus: number;
  vendorNetPayoutKurus: number;
  payableTotalKurus: number;
  cancelledAmountKurus: number;
  refundedAmountKurus: number;
  adjustedSubtotalKurus: number;
  adjustedDiscountShareKurus: number;
  adjustedShippingFeeKurus: number;
  adjustedPlatformCommissionKurus: number;
  adjustedVendorNetPayoutKurus: number;
  adjustedPayableTotalKurus: number;
}

export interface VendorShipmentGroup {
  storeId: string;
  storeName: string;
  artisanName: string;
  artisanCity: string;
  artisanPortrait: string;
  items: CartItem[];
  totalItemCount: number;
  subtotal: number;
  subtotalKurus: number;
  shippingFee: number;
  shippingFeeKurus: number;
  discountShare: number;
  discountShareKurus: number;
  platformCommissionRate: number;
  platformCommissionKurus: number;
  vendorNetPayoutKurus: number;
  payableTotalKurus: number;
  freeShippingThreshold: number;
  remainingForFreeShipping: number;
  isConsolidatedShipment: boolean;
  craftPrepLabel: string;
  shippingTimeLabel: string;
  estimatedDeliveryRange: string;
  estimatedDeliveryDays: number;
  carrierName: string;
}

export interface CartPricingSummary {
  standardItems: CartItem[];
  bulkQuoteItems: CartItem[];
  vendorGroups: VendorShipmentGroup[];
  standardItemCount: number;
  subtotalKurus: number;
  subtotal: number;
  shippingTotalKurus: number;
  shippingTotal: number;
  discountTotalKurus: number;
  discountTotal: number;
  discountCode: string;
  discountLabel: string;
  isAutoMultiVendorDiscount: boolean;
  discountMessage?: string;
  platformCommissionRate: number;
  platformCommissionTotalKurus: number;
  vendorNetPayoutTotalKurus: number;
  grandTotalKurus: number;
  grandTotal: number;
}

export interface SubOrder {
  id: string;
  subOrderNumber: string;
  masterOrderId: string;
  storeId: string;
  storeName: string;
  artisanName: string;
  artisanCity: string;
  artisanPortrait: string;
  items: OrderItem[];
  subtotal: number;
  shippingFee: number;
  discountShare: number;
  total: number;
  financials: VendorFinancialSummary;
  status: OrderStatus;
  productionStatus: ProductionStatus;
  shippingStatus: ShippingStatus;
  isConsolidatedShipment: boolean;
  craftPrepLabel: string;
  shippingTimeLabel: string;
  estimatedDeliveryDate: string;
  carrierName: string;
  trackingCode?: string;
  statusHistory: SubOrderStatusEvent[];
  afterSalesRequests: AfterSalesRequest[];
  cancelReason?: string;
  returnReason?: string;
  returnRequestedAt?: string;
}

export interface MasterOrderFinancials {
  originalSubtotalKurus: number;
  originalShippingTotalKurus: number;
  originalDiscountTotalKurus: number;
  originalGrandTotalKurus: number;
  platformCommissionRate: number;
  originalPlatformCommissionKurus: number;
  originalVendorNetPayoutKurus: number;
  cancelledTotalKurus: number;
  refundedTotalKurus: number;
  adjustedSubtotalKurus: number;
  adjustedShippingTotalKurus: number;
  adjustedDiscountTotalKurus: number;
  adjustedPlatformCommissionKurus: number;
  adjustedVendorNetPayoutKurus: number;
  adjustedGrandTotalKurus: number;
}

export interface MasterOrder {
  id: string;
  orderNumber: string;
  createdAt: string;
  isDemoSample: boolean;
  demoSourceLabel: string;
  shippingAddress: CustomerAddress;
  invoiceInfo: InvoiceInfo;
  paymentMethod: PaymentMethod;
  paymentGateway: PaymentGatewaySlot;
  subtotal: number;
  shippingTotal: number;
  discountTotal: number;
  discountCode?: string;
  discountLabel?: string;
  grandTotal: number;
  financials: MasterOrderFinancials;
  subOrders: SubOrder[];
  orderNote?: string;
}

export type BulkQuoteStatus =
  | 'Teklif talebi alındı'
  | 'Üretici inceliyor'
  | 'Örnek fiyat teklifi hazırlandı'
  | 'Fiyat teklifi gönderildi'
  | 'Kabul edildi'
  | 'Reddedildi'
  | 'Siparişe dönüştürüldü';

export interface BulkQuoteRequest {
  id: string;
  requestNumber: string;
  createdAt: string;
  isDemoSample: boolean;
  productId: string;
  productTitle: string;
  productImage: string;
  storeId: string;
  storeName: string;
  artisanName: string;
  artisanCity: string;
  packQty: number;
  estimatedUnitPrice: number;
  estimatedTotal: number;
  selectedColor?: string;
  selectedSize?: string;
  customName?: string;
  eventDate?: string;
  requestedDeliveryDate?: string;
  specialNote?: string;
  customerName: string;
  customerContact: string;
  status: BulkQuoteStatus;
  eventType?: 'Düğün' | 'Nişan' | 'Nikâh' | 'Kına' | 'Bebek Mevlidi' | 'Özel Tasarım';
  referencePhotos?: string[];
  quotedUnitPrice?: number;
  quotedTotal?: number;
  quotedPrepDays?: number;
  vendorQuoteNote?: string;
  convertedOrderNumber?: string;
}

// ============================================================
// PHASE 06: VENDOR / ARTISAN MANAGEMENT DASHBOARD TYPES
// ============================================================

export type VendorSectionId =
  | 'overview'
  | 'orders'
  | 'products'
  | 'add-product'
  | 'calendar'
  | 'custom-quotes'
  | 'collections'
  | 'my-store'
  | 'messages'
  | 'shipping'
  | 'finance'
  | 'reviews'
  | 'story'
  | 'settings';

export type VendorOrderFilterKey =
  | 'all'
  | 'yeni'
  | 'onay-bekliyor'
  | 'uretim-bekliyor'
  | 'uretimde'
  | 'hazirlaniyor'
  | 'kargoya-hazir'
  | 'kargoya-verildi'
  | 'teslim-edildi'
  | 'iptal-iade';

export interface StoreAnnouncement {
  id: string;
  title: string;
  body: string;
  date: string;
  active: boolean;
}

export interface ProductionTask {
  id: string;
  storeId: string;
  orderNumber: string;
  subOrderId?: string;
  productTitle: string;
  customerName: string;
  scheduledDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  craftHours: number;
  capacityUnits: number;
  stage: 'Planlandı' | 'Üretimde' | 'Kalite Kontrol' | 'Tamamlandı';
  isDelayed?: boolean;
  note?: string;
}

export interface VendorChatMessage {
  id: string;
  sender: 'customer' | 'vendor';
  text: string;
  timestamp: string;
  imageUrl?: string;
  imageCaption?: string;
}

export interface VendorConversation {
  id: string;
  storeId: string;
  orderNumber: string;
  subOrderId?: string;
  customerName: string;
  customerCity: string;
  productTitle: string;
  unreadCount: number;
  lastMessageAt: string;
  messages: VendorChatMessage[];
}

export interface VendorPayoutRecord {
  id: string;
  storeId: string;
  payoutRef: string;
  periodLabel: string;
  paidAt: string;
  grossSalesKurus: number;
  commissionKurus: number;
  refundDeductionKurus: number;
  netPaidKurus: number;
  status: 'Ödendi' | 'Bekliyor' | 'İşlemde';
}

export interface VendorSettings {
  storeId: string;
  dailyProductionCapacity: number;
  defaultCarrier: string;
  freeShippingThreshold: number;
  standardShippingFee: number;
  packagingNote: string;
  vacationMode: boolean;
  vacationMessage: string;
  notifyNewOrder: boolean;
  notifyCustomQuote: boolean;
  notifyCustomerMessage: boolean;
  notifyOverdueTask: boolean;
  payoutAccountHolder: string;
  payoutBankName: string;
  payoutIbanMasked: string;
}

export interface VendorReviewItem {
  id: string;
  storeId: string;
  productId?: string;
  productTitle: string;
  author: string;
  city: string;
  date: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  variantNote?: string;
  vendorReply?: string;
  vendorReplyDate?: string;
}

