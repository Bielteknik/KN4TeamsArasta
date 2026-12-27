# ARASTA — Sistem Mimarisi ve Tam Veri Modeli Envanteri

**Faz:** PHASE 09.1.1 (Gerçek Backend Altyapısı, PostgreSQL 17 Doğrulaması ve Güvenlik Sertleştirmesi)  
**Hedef Backend Yığını:** ASP.NET Core (.NET 10) + Entity Framework Core 10 + PostgreSQL 17  
**Mevcut Ön Yüz Durumu:** Next.js 15 App Router + React 19 + TypeScript + Tailwind CSS v4 (`frontend/`, istemci tarafı `localStorage` prototip katmanı)

### Repository ve Solution Yapısı
- `frontend/`: Next.js 15 App Router (`frontend/src/app/`), mevcut React bileşenleri (`frontend/src/components/`), tipler (`frontend/src/types/`), yardımcılar (`frontend/src/utils/`) ve merkezi API istemcisi (`frontend/src/services/apiClient.ts`, `NEXT_PUBLIC_API_URL`).
- `backend/Arasta.slnx`: Clean Architecture .NET 10 çözümü (`Arasta.Domain`, `Arasta.Application`, `Arasta.Infrastructure`, `Arasta.Api`, `Arasta.UnitTests`, `Arasta.IntegrationTests`).

---

## 1. Sistem Bağlamı ve Üç Çalışma Alanının Kesin İzolasyonu

ARASTA, tek kod tabanı ve ortak domain kuralları üzerinde çalışan **üç kesin olarak ayrılmış çalışma alanından** oluşur (`src/utils/router.ts`, `src/App.tsx`):

| Çalışma Alanı | Rotalar | Kimlik / Yetki Sınırı (Mevcut -> Hedef .NET 10) | Paylaşılan Çekirdek Servisler |
| :--- | :--- | :--- | :--- |
| **1. Müşteri Vitrini & Hesabım** | `/`, `/carsi`, `/kategori/:slug`, `/urun/:id`, `/magaza/:slugOrId`, `/hikayeler`, `/hikayeler/:slug`, `/ogrenme`, `/favorilerim`, `/arama`, `/sepet`, `/odeme`, `/siparislerim`, `/hesabim/*` | Demo müşteri profili (`INITIAL_CUSTOMER_PROFILE`) -> JWT Bearer (`Customer` rolü + `customer_id` sahiplik kontrolü) | `commerce.ts`, `marketplaceSearch.ts`, `paymentAdapter.ts` |
| **2. Üretici Paneli** | `/uretici-paneli` | Aktif mağaza seçicili üretici kabuğu (`VendorDashboardPage`) -> JWT Bearer (`Vendor` rolü + `store_id` kiracı izolasyonu) | `commerce.ts` (sipariş/teklif durum geçişleri), ürün/koleksiyon/atölye yönetimi |
| **3. Platform Yönetim Merkezi** | `/yonetim`, `/yonetim/:moduleId`, `/yonetim/:moduleId/:subView` | `AdminAccessGate` + `DEMO_ADMIN_ACCOUNTS` (`client_demo_session`) -> JWT Bearer + ASP.NET Core Authorization Policies (`Arasta.Policy.*` / `Arasta.Permission.*`) | `adminRbac.ts`, `adminOperations.ts`, `adminSecondaryServices.ts` |

### İletişim Kanalı Politikası (Sabit Mimari Kural)
- **E-posta Kanalı (Aktif Kanal):** Müşteri doğrulama (`CustomerProfile.email`, `emailVerified`, `pendingEmail`), sipariş/destek bildirimleri (`AdminPlatformSettings.notificationChannels.email`), üretici iletişim e-postası (`AdminVendorGovernanceRecord.contactEmail`) ve yönetici kimlik doğrulaması (`AdminUserAccount.email`, `AdminUserSession.verificationChannel: 'email'`) için **tek aktif doğrulama ve bildirim kanalıdır**. Backend geçişinde SMTP sağlayıcısı bağlanacaktır.
- **Telefon Alanı:** Profil ve teslimat adresi kayıtlarında iletişim/kargo amacıyla saklanır (`CustomerProfile.phone`, `CustomerAddress.phone`, `AdminCustomerRecord.phone`).
- **SMS Kanalı (Kalıcı Olarak Devre Dışı):** `AdminCustomerRecord.smsEnabled` tipi sabit `false` değerine kilitlidir (`smsEnabled: false`). `AdminPlatformSettings.notificationChannels.sms` altında `enabled: false` ve `lockedDisabled: true` tanımlıdır. **Hiçbir aşamada SMS OTP veya SMS bildirimi kullanılmayacaktır.**

---

## 2. 21 Alanlı Tam Veri Modeli Envanteri

Tüm tipler `src/types/mall.ts`, `src/types/admin.ts`, `src/utils/commerce.ts` ve `src/data/*.ts` dosyalarından bire bir çıkarılmıştır.

### Alan 1 — Kullanıcılar ve Müşteri Profilleri
- **Kaynak Tipler:** `CustomerProfile` (`mall.ts`), `AdminCustomerRecord` (`admin.ts`)
- **Birincil Anahtar:** `AdminCustomerRecord.id` (`string`, örn. `cust-live-01`); not: `CustomerProfile` üzerinde henüz `id` alanı bulunmamaktadır (backend'de `customer_id` UUID ile birleştirilmelidir).
- **İlişkiler:** `CustomerAddress[]`, `MasterOrder[]`, `BulkQuoteRequest[]`, `CustomerMessageThread[]`, `AdminSupportTicket[]`, `CustomerLearningProgress`
- **Zorunlu Alanlar:** `fullName`, `email`, `phone`, `city`, `memberSince`, `craftInterests`, `bioNote`; yönetim kaydında ek olarak `id`, `joinedAt`, `emailVerified`, `smsEnabled: false`, `accountStatus`, `isLiveActiveCustomer`, `favoriteProductIds`, `followedStoreIds`, `adminNotes`, `actionHistory`, `isDemoRecord`
- **Opsiyonel Alanlar:** `firstName`, `lastName`, `pendingEmail`, `emailVerificationStatus`, `birthDate`, `avatarUrl`, `closureRequest`, `suspensionReason`
- **Enum / Sabit Değerler:**
  - `emailVerificationStatus`: `'demo_unverified' | 'pending_demo'`
  - `CustomerProfile.accountStatus`: `'Aktif Hesap (Yerel Demo)' | 'Telefon Eksik' | 'Kapatma Talebi Alındı (Demo)'`
  - `AdminCustomerAccountStatus`: `'active' | 'suspended'`
- **Tarih Temsili (Mevcut -> Hedef):** `memberSince` / `joinedAt` metin (`"Ocak 2025"`), `createdAt` / `timestamp` Türkçe metin (`formatTurkishDateTime`) -> PostgreSQL `timestamptz` (UTC)
- **Silme / Arşivleme:** Müşteri kapatma talebi (`closureRequest`) ve yönetim askıya alma (`accountStatus = 'suspended'`), fiziksel silme yapılmaz (`deleted_at` / anonimleştirme).

### Alan 2 — Adresler, Fatura ve İletişim Bilgileri
- **Kaynak Tipler:** `CustomerAddress`, `InvoiceInfo`, `InvoiceType` (`mall.ts`)
- **PK / FK:** `CustomerAddress.id` (PK); hedef FK: `customer_id`. `InvoiceInfo` şu anda `MasterOrder` içinde gömülü değer nesnesidir.
- **Zorunlu Alanlar:** `title`, `fullName`, `phone`, `city`, `district`, `addressLine`, `postalCode`; `InvoiceInfo`: `sameAsShipping`, `invoiceType`, `fullNameOrTitle`, `taxOrIdNumber`, `city`, `district`, `addressLine`
- **Opsiyonel Alanlar:** `isDefault`, `isDefaultBilling`, `addressType`, `companyName`, `taxOrIdNumber`, `taxOffice`
- **Enum:** `InvoiceType = 'individual' | 'corporate'`
- **Silme / Arşivleme:** Sipariş geçmişini bozmamak için `MasterOrder` üzerinde anlık adres/fatura fotoğrafı (`snapshot`) saklanır; adres defteri silinirse soft-delete uygulanır.

### Alan 3 — Üreticiler ve Mağazalar
- **Kaynak Tipler:** `ArtisanStore`, `StoreVisualIdentity`, `StoreHeroLayout`, `StoreCollectionItem`, `StoreProductionVideo`, `StoreAnnouncement`, `WorkshopMaterial`, `WorkshopTechnique`, `MakerMilestone`, `StoreQuestion`, `VendorSettings` (`mall.ts`)
- **PK / FK:** `ArtisanStore.id` (PK), `ArtisanStore.slug` (Benzersiz slug), `VendorSettings.storeId` (FK -> `ArtisanStore.id`)
- **Zorunlu Alanlar (`ArtisanStore`):** `id`, `slug`, `monogram`, `storeName`, `artisanName`, `title`, `city`, `yearsOfCraft`, `specialty`, `shortDescription`, `categorySlug`, `coverImage`, `profileImage`, `workshopImages`, `story`, `manifesto`, `collections`, `videoPreviewTitle`, `videoDuration`, `videoSteps`, `quote`, `followerCount`, `completedOrders`, `responseTime`
- **Opsiyonel Alanlar:** `expertiseAreas`, `workshopCaptions`, `originStory`, `productionPhilosophy`, `storeCollections`, `workshopStory`, `workshopMaterials`, `workshopTechniques`, `milestones`, `storeReviews`, `initialQuestions`, `productionVideos`, `visualIdentity`, `isDemoFlagship`, `isNew`, `announcements`, `dailyProductionCapacity`
- **Güvenlik Alanı (`VendorSettings`):** `payoutIbanMasked` (istemcide düz IBAN veya vergi kimlik no tutulmaz).
- **Enum:** `StoreHeroLayout = 'classic-editorial' | 'warm-split' | 'atelier-framed' | 'craft-spotlight'`
- **Silme / Arşivleme:** Mağazalar fiziksel silinmez; askıya alınır (`AdminVendorStatus = 'suspended'`) veya tatil moduna (`vacationMode`) alınır.

### Alan 4 — Üretici Başvuruları ve Belgeleri
- **Kaynak Tipler:** `AdminVendorGovernanceRecord`, `AdminVendorDocumentCheck`, `AdminVendorStatus`, `AdminVendorViewRow` (`admin.ts`)
- **PK / FK:** `storeId` (PK/FK -> `ArtisanStore.id`), `applicationNumber` (Benzersiz başvuru kodu)
- **Zorunlu Alanlar:** `storeId`, `status`, `applicationNumber`, `appliedAt`, `taxNumberMasked`, `contactEmail`, `applicationNote`, `documents`, `isDemoRecord`
- **Opsiyonel Alanlar:** `reviewedAt`, `reviewedBy`, `rejectionReason`, `suspensionReason`, `applicantProfile`
- **Enum:** `AdminVendorStatus = 'approved' | 'pending' | 'rejected' | 'suspended'`
- **Zorunlu Doğrulama:** `reject` ve `suspend` işlemlerinde en az 8 karakter gerekçe zorunludur (`adminOperations.ts`).

### Alan 5 — Ürünler, Varyantlar, Stoklar ve Yorumlar
- **Kaynak Tipler:** `Product`, `ProductGalleryItem`, `ProductReview`, `ProductionType`, `DeliverySpeed` (`mall.ts`), `AdminProductModerationRecord`, `AdminProductModerationStatus`, `AdminProductModerationRow` (`admin.ts`)
- **PK / FK:** `Product.id` (PK), `Product.storeId` (FK -> `ArtisanStore.id`), `Product.categorySlug` (FK -> `CategoryItem.slug`), `AdminProductModerationRecord.productId`
- **Zorunlu Alanlar (`Product`):** `id`, `title`, `storeId`, `storeName`, `artisanName`, `artisanPortrait`, `artisanCity`, `categorySlug`, `categoryLabel`, `subCraft`, `craftTags`, `collectionName`, `productionType`, `isReadyToShip`, `deliverySpeed`, `deliveryDays`, `craftPrepTime`, `shippingTime`, `productionTime`, `material`, `price`, `dimensions`, `edition`, `personalizationInfo`, `careInfo`, `image`, `description`, `productionNote`, `makerStory`
- **Opsiyonel Alanlar:** `materialTag`, `ageGroups`, `sizeOptions`, `isCustomizable`, `supportsBulkOrder`, `availableColors`, `technique`, `shippingInfo`, `returnPolicy`, `gallery`, `reviews`, `complementaryIds`, `isNew`, `stock`, `videoUrl`, `variants`, `listingStatus`
- **Enumlar:**
  - `ProductionType`: `'Hazır ürün' | 'Sipariş üzerine üretim' | 'Kişiye özel üretim' | 'Toplu sipariş' | 'Ön sipariş' | 'Sınırlı üretim'`
  - `DeliverySpeed`: `'fast' | 'week' | 'custom'`
  - `listingStatus`: `'Yayında' | 'Taslak' | 'Tükendi'`
  - `AdminProductModerationStatus`: `'pending' | 'approved' | 'rejected'`
- **Mevcut Açık:** `Product.price` TL cinsinden ondalıklı sayıdır (`number`); backend'de `unit_price_kurus` (`bigint`) kullanılmalıdır. Varyantlar şu an string dizisidir (`variants`, `availableColors`, `sizeOptions`); hedef şemada ayrı `product_variants` tablosuna normalize edilmelidir.

### Alan 6 — Kategoriler ve Koleksiyonlar
- **Kaynak Tipler:** `CategoryItem`, `CategorySlug`, `Collection`, `StoreCollectionItem` (`mall.ts`), `AdminCategoryConfig`, `AdminCollectionRecord` (`admin.ts`)
- **PK / FK:** `CategoryItem.id` / `AdminCategoryConfig.id`, `slug` (`CategorySlug`), `Collection.id` / `AdminCollectionRecord.id`, `storeId` (FK), `productIds[]`
- **Referans Bütünlüğü Kuralı:** `executeDeleteAdminCategory` aktif ürünü bulunan kategorinin silinmesini engeller (`adminSecondaryServices.ts`). `AdminCollectionRecord` silme öncesinde ürün bağlarını kontrol eder (`forceUnlinkProducts`).
- **Mevcut Açık:** Yönetim panelinde düzenlenen `adminCategories` ve `adminCollections`, `localStorage`'a yazılır ancak ana vitrindeki statik `CATEGORIES` ve `FEATURED_COLLECTIONS` dizilerini henüz canlı projeksiyonla güncellemez (backend API geçişinde tek kaynak haline getirilecektir).

### Alan 7 — Favoriler, Takipler ve Arama Geçmişi
- **Kaynak State / Anahtarlar:** `favoriteIds` (`arasta_v7_favorite_products`), `followedStoreIds` (`arasta_v7_followed_stores`), `favoriteCollectionIds` (`arasta_v7_favorite_collections`), `FAVORITE_STORIES_STORAGE_KEY` (`arasta_v7_favorite_stories`), `SEARCH_HISTORY_STORAGE_KEY` (`arasta_v7_search_history`)
- **Kardinalite:** Müşteri ↔ Ürün (Çoka-çok), Müşteri ↔ Mağaza (Çoka-çok), Müşteri ↔ Koleksiyon (Çoka-çok), Müşteri ↔ Hikâye (Çoka-çok)
- **Silme Kuralı:** Fiziksel kayıt kaldırma (toggle) veya `deleted_at` olmaksızın benzersiz çift `(customer_id, target_id)` silinmesi.

### Alan 8 — Sepet, Sepet Kalemleri ve Fiyatlama Özeti
- **Kaynak Tipler:** `CartItem`, `CustomOrderDetails`, `CartPricingSummary`, `VendorShipmentGroup` (`mall.ts`)
- **PK / FK:** `CartItem.id` (PK), `CartItem.product` (`Product` nesnesi gömülüdür; backend'de `product_id` + `variant_id` + anlık fiyat doğrulaması olacak), `CustomOrderDetails`
- **İş Kuralı:** `splitCartByCheckoutEligibility`, `bulkPackQty >= 20` veya `productionType === 'Toplu sipariş'` olan kalemleri standart ödeme sepetinden ayırıp `BulkQuoteRequest` akışına yönlendirir.
- **Stok Kısıtı:** `clampCartQuantity` `listingStatus === 'Tükendi'` ve `product.stock` üst sınırını kontrol eder.

### Alan 9 — MasterOrder, SubOrder, OrderItem ve Toplu Teklifler
- **Kaynak Tipler:** `MasterOrder`, `MasterOrderFinancials`, `SubOrder`, `VendorFinancialSummary`, `OrderItem`, `SubOrderStatusEvent`, `BulkQuoteRequest` (`mall.ts`)
- **PK / FK:**
  - `MasterOrder.id` (PK), `orderNumber` (Benzersiz: `ARS-YYYY-NNNN`)
  - `SubOrder.id` (PK), `subOrderNumber` (Benzersiz: `ARS-YYYY-NNNN-NN`), `masterOrderId` (FK), `storeId` (FK)
  - `OrderItem.id` (PK), `subOrderId` (FK), `productId` (FK)
  - `BulkQuoteRequest.id` (PK), `requestNumber` (`TKL-YYYY-NNN`), `productId` (FK), `storeId` (FK), `convertedOrderNumber`
- **Enumlar:**
  - `OrderStatus` (16 durum): `'Ödeme bekleniyor' | 'Ödeme doğrulandı' | 'Sipariş alındı' | 'Üretici onayı bekleniyor' | 'Sipariş onaylandı' | 'Üretim bekliyor' | 'Üretimde' | 'Hazırlandı' | 'Kargoya verildi' | 'Dağıtımda' | 'Teslim edildi' | 'İptal talebi oluşturuldu' | 'İptal edildi' | 'İade talebi oluşturuldu' | 'İade sürecinde' | 'İade tamamlandı'`
  - `MasterOrderStatusLabel` (11 türetilmiş durum)
  - `ProductionStatus` (6 durum), `ShippingStatus` (7 durum), `OrderItemStatus` (4 durum)
  - `BulkQuoteStatus` (7 durum)
- **Geçiş Makinesi:** `ALLOWED_SUBORDER_TRANSITIONS` (`commerce.ts`) geçerli durum geçişlerini sınırlar.
- **Silme Kuralı:** Sipariş kayıtları asla fiziksel silinmez; iptal/iade statülerine geçirilir.

### Alan 10 — Ödeme Adaptörü ve İşlem Kayıtları
- **Kaynak Tipler:** `PaymentGatewaySlot`, `PaymentMethod`, `DemoPaymentScenario` (`mall.ts`), `PaymentAuthorizationRequest`, `PaymentAuthorizationResult`, `PaymentProviderAdapter` (`paymentAdapter.ts`)
- **PK / FK:** `transactionRef` (sağlayıcı işlem referansı), `idempotencyKey` (ödeme tekrarı engeli)
- **Enumlar:**
  - `adapterId`: `'demo-adapter' | 'iyzico' | 'paytr' | 'stripe'`
  - `status`: `'demo_simulated' | 'demo_pending' | 'demo_failed'`
  - `PaymentMethod`: `'credit-card' | 'installment-card' | 'bank-transfer'`
  - `DemoPaymentScenario`: `'success' | 'pending_verification' | 'insufficient_funds' | '3ds_rejected' | 'timeout'`
- **Güvenlik Kuralı:** Kart numarası, CVV veya ham ödeme verisi istemci state'inde veya `localStorage`'da tutulmaz.

### Alan 11 — İptal ve İade Talepleri
- **Kaynak Tipler:** `AfterSalesRequest`, `AfterSalesItemSelection`, `AfterSalesAttachment`, `AfterSalesRequestEvent`, `ServiceRequestStatus` (`mall.ts`)
- **PK / FK:** `AfterSalesRequest.id`, `requestNumber`, bağlı olduğu `SubOrder` ve `OrderItem` (`itemSelections[].orderItemId`)
- **Enumlar:**
  - `type`: `'cancel' | 'return'`
  - `scope`: `'item' | 'suborder' | 'multi-item'`
  - `ServiceRequestStatus`: `'Talep alındı' | 'Üretici inceliyor' | 'Onaylandı' | 'Tamamlandı'`
- **Not:** `AfterSalesAttachment.dataUrl` şu an base64 görsel tutar; backend'de nesne depolama (S3 / Azure Blob) URL + MIME/boyut doğrulamasına geçirilecektir.

### Alan 12 — Kampanyalar ve Kupon Kullanımları
- **Kaynak Tipler:** `AdminCampaignCoupon`, `AdminCampaignUsageRecord`, `AdminCampaignDiscountType`, `AdminCampaignScopeType` (`admin.ts`), `RuntimeCampaignDiscountRule` (`commerce.ts`)
- **PK / FK:** `AdminCampaignCoupon.id`, `code` (Benzersiz büyük harf kupon kodu), `AdminCampaignUsageRecord.campaignId` (FK), `orderNumber`
- **Enumlar:** `discountType: 'percentage' | 'fixed_kurus'`, `scopeType: 'all' | 'category' | 'store' | 'product'`
- **İş Kuralı:** Boş kupon girildiğinde 3+ farklı üreticiden ve >= 3.000,00 TL sepette otomatik `CARSI3` (250,00 TL) uygulanır.

### Alan 13 — Komisyon Yapılandırması ve Eklemeli Finansal Defter (Ledger)
- **Kaynak Tipler:** `AdminCommissionConfig`, `AdminFinancialLedgerEntry`, `AdminAppendOnlyLedgerTransaction`, `AdminLedgerTransactionType` (`admin.ts`)
- **PK / Anahtarlar:** `AdminAppendOnlyLedgerTransaction.id`, `idempotencyKey` (`ledtx:{orderId}:{subOrderId}:{type}`), `sequenceNumber`
- **Enum (`AdminLedgerTransactionType`):** `'ORDER_CAPTURE' | 'SHIPPING_FEE' | 'COUPON_DISCOUNT' | 'PLATFORM_COMMISSION' | 'PARTIAL_CANCEL_REVERSAL' | 'PARTIAL_RETURN_REFUND' | 'COMMISSION_REFUND_CREDIT' | 'PAYOUT_BATCH_DEBIT'`
- **Değişmezlik Kuralı:** Defter satırları yalnızca eklemelidir (`append-only`), ters kayıtlar `reversalOfTransactionId` ile ilişkilendirilir.

### Alan 14 — Üretici Hakediş Dönemleri ve Mutabakat
- **Kaynak Tipler:** `AdminPayoutPeriod`, `AdminPayoutPeriodStatus`, `AdminVendorBalanceSummary`, `AdminReconciliationRecord`, `AdminReconciliationStatus` (`admin.ts`), `VendorPayoutRecord` (`mall.ts`)
- **PK / FK:** `AdminPayoutPeriod.id`, `periodCode` (Benzersiz: `HKD-2026-05B`), `storeId`
- **Enumlar:**
  - `AdminPayoutPeriodStatus`: `'Açık Dönem' | 'Simülasyon Onaylandı (Demo)' | 'Beklemede'`
  - `AdminReconciliationStatus`: `'Eşleşti (Demo)' | 'İnceleme Bekliyor' | 'Fark Tespit Edildi'`

### Alan 15 — Üretici Paneli Operasyon Verileri
- **Kaynak Tipler:** `ProductionTask`, `VendorReviewItem`, `VendorOrderFilterKey`, `VendorSectionId` (`mall.ts`)
- **PK / FK:** `ProductionTask.id`, `storeId` (FK), `orderNumber`, `subOrderId`; `VendorReviewItem.id`, `storeId` (FK), `productId` (FK)
- **Enum (`ProductionTask.stage`):** `'Planlandı' | 'Üretimde' | 'Kalite Kontrol' | 'Tamamlandı'`

### Alan 16 — Editoryal İçerik, Dergi ve Galeri Eserleri
- **Kaynak Tipler:** `EditorialStory`, `StorySectionBlock`, `StoryPhotoItem`, `StoryCategory`, `GalleryWork` (`mall.ts`), `AdminCmsContentItem`, `AdminContentType`, `AdminContentStatus` (`admin.ts`)
- **PK / FK:** `EditorialStory.id` / `slug`, `featuredStoreId`, `relatedProductIds[]`, `AdminCmsContentItem.linkedSourceId`
- **Canlı Projeksiyon:** `derivePublishedEditorialStories` yalnızca `status === 'Yayında'` olan CMS içeriklerini vitrine yansıtır.

### Alan 17 — Atölyeler, Eğitim Rehberleri ve Topluluk Etkinlikleri
- **Kaynak Tipler:** `CraftLearningItem`, `CraftLearningStep`, `CraftLearningLevel`, `CraftLearningCategory`, `CraftLearningFormat`, `CustomerLearningProgress`, `LearningSectionBookmark`, `SocialEvent`, `SocialEventType` (`mall.ts`)
- **PK / FK:** `CraftLearningItem.id` / `slug`, `storeId`, `relatedProductIds[]`; `SocialEvent.id`
- **İlerleme Durumu:** `startedIds`, `completedIds`, `savedIds`, `completedStepKeys`, `lastVisitedSections`, `interestedEventIds`

### Alan 18 — Müşteri–Üretici Mesajlaşması ve Mağaza Soruları
- **Kaynak Tipler:** `CustomerMessageThread`, `CustomerChatMessage`, `CustomerChatAttachment`, `VendorConversation`, `VendorChatMessage`, `StoreQuestion` (`mall.ts`)
- **Mevcut Veri İkiliği:** Müşteri tarafında `CustomerMessageThread` (`arasta_v7_message_threads`), üretici tarafında `VendorConversation` (`arasta_v6_vendor_conversations`) ayrı tutulmaktadır. PostgreSQL şemasında tek `message_threads` / `messages` modelinde birleştirilecektir.

### Alan 19 — Bildirimler ve E-posta Tercihleri
- **Kaynak Tipler:** `AccountNotificationItem`, `AccountNotificationCategory`, `OrderNotificationItem`, `CustomerAccountPreferences` (`mall.ts`)
- **Okundu Durumu:** `arasta_v7_read_order_notifs` string ID dizisi.
- **Tercih Alanları:** `orderUpdates`, `editorialNewsletter`, `workshopInvites`, `messageAlerts`, `campaignEmails`, `followedStoreAnnouncements`, `allowArtisanDirectContact`, `showProfileCityInReviews`, `personalizationHistory`

### Alan 20 — Destek Talepleri ve Anlaşmazlık Çözümü
- **Kaynak Tipler:** `AdminSupportTicket`, `AdminSupportMessageItem`, `AdminSupportInternalNote`, `AdminSupportTicketStatus`, `AdminSupportPriority`, `AdminSupportCategory` (`admin.ts`)
- **PK / FK:** `id`, `ticketNumber`, `customerId`, `linkedOrderNumber`, `linkedStoreId`, `linkedThreadId`, `assignedAdminId`
- **Enum (`AdminSupportTicketStatus`):** `'Açık' | 'İşlemde' | 'Yanıt Bekliyor' | 'Çözüldü'`

### Alan 21 — RBAC Rolleri, Yönetici Oturumları, Platform Ayarları ve Denetim Kayıtları
- **Kaynak Tipler:** `AdminRoleDefinition`, `AdminUserAccount`, `AdminUserSession`, `AdminPlatformSettings`, `AdminAuditLogEntry`, `AdminModuleId`, `AdminRoleId`, `AdminPermissionAction`, `AdminAuditSeverity`, `AdminAuditResult`, `IAdminBackendService` (`admin.ts`)
- **Önemli Güncelleme (Phase 08.3):** `AdminUserSession` artık `sessionId`, `authenticatedAtUtc`, `expiresAtUtc` taşır; `AdminAuditLogEntry` artık `timestampUtc`, `correlationId`, `beforeSnapshot`, `afterSnapshot`, `result` taşır; `IAdminBackendService` sayfalı sorgu (`PagedQuery`), eşzamanlılık (`MutationRequestMeta`) ve standart hata (`ApiProblemDetails`) sözleşmelerini içerir.

---

## 3. PHASE 08.3 Denetiminde Tespit Edilen Mimari Açıklar ve Çözüm Durumu

| # | Bulgu | Durum (Phase 08.3) | Backend Faz 09 Eylemi |
| :--- | :--- | :--- | :--- |
| 1 | `AdminAuditLogEntry` içinde UTC ISO zaman damgası, `correlationId`, `beforeSnapshot`, `afterSnapshot`, `result` eksikti | **Çözüldü** (`admin.ts`, `adminOperations.ts`, `adminSecondaryServices.ts`, `adminDemoData.ts`, `App.tsx`) | PostgreSQL `audit_logs` tablosuna `UPDATE/DELETE` yasağı ile kalıcı yazım |
| 2 | `computeSubOrderFinancials` alt sipariş kalemlerinde sabit `PLATFORM_COMMISSION_RATE` kullanıp kilitli oranı ezebiliyordu | **Çözüldü** (`commerce.ts`) | Her `sub_order` ve `order_item` satırında `commission_rate_decimal` veritabanında kilitlenecek |
| 3 | `buildAdminVendorRows` net hakedişte iade/iptal düşülmemiş `vendorNetPayoutKurus` topluyordu | **Çözüldü** (`adminOperations.ts` -> `adjustedVendorNetPayoutKurus`) | PostgreSQL ledger toplamlarından doğrudan okuma |
| 4 | `buildFinanceLedgerFromOrders` kısmi iadede `Math.round` ile 1 kuruş sapma üretebiliyordu | **Çözüldü** (`adminSecondaryServices.ts` -> `allocateProportionalKurus`) | Tam sayı kuruş + Hamilton dağıtımının C# servisine taşınması |
| 5 | `commerce.ts` içinde sabit `'21 Aralık 2026'` tarih dizgeleri bulunuyordu | **Çözüldü** (`formatTurkishDateTime(new Date())`) | Sunucu `DateTimeOffset.UtcNow` kullanımı |
| 6 | Rol atama hiyerarşisi (`platform_owner` vs `super_admin`) fonksiyon seviyesinde eksikti | **Çözüldü** (`canAssignAdminRole`, `assertCanAssignAdminRole`) | `yetki-yonetimi` endpoint'inde sunucu tarafı politika doğrulaması |
| 7 | `adminCategories` / `adminCollections` değişiklikleri vitrin statik `CATEGORIES` / `FEATURED_COLLECTIONS` dizilerini canlı güncellemiyor | **Belgelendi (Açık Kaldı)** | API üzerinden tek katalog kaynağı (`/api/v1/categories`, `/api/v1/collections`) |
| 8 | `VendorDashboardPage` paralel `arasta_v6_vendor_*` ve müşteri `arasta_v51_*` verisi taşıyor | **Belgelendi (Açık Kaldı)** | PostgreSQL'de `orders`, `bulk_quotes`, `message_threads` tablolarında birleştirme |
| 9 | Gerçek kimlik doğrulama, SMTP, ödeme sağlayıcı webhook, dosya depolama ve arka plan işleri yok | **Belgelendi (Backend Bloker)** | Phase 09 yol haritasında adım adım kurulum |
