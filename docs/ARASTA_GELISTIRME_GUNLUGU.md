# ARASTA — Geliştirme Günlüğü

Bu dosya, ARASTA projesinde tamamlanan mimari geçişler, veritabanı migration'ları, güvenlik sertleştirmeleri ve doğrulama sonuçlarının kronolojik kaydını tutar.

---

## 31 Aralık 2026 — PHASE 09.5.8: Müşteri Deneyimi, Hesap Merkezi ve Satış Sonrası Süreçlerin Tamamlanması

- **Backend Hesap, Destek ve Satış Sonrası İyileştirmeleri:**
  - `AccountRules.IsValidTurkishPhone` ile `AuthController.Register` ve `AccountProfileController.UpdateProfile` için cep telefonu zorunluluğu eklendi; eski eksik telefonlu hesapların `GET /api/v1/account/profile` üzerinden profil tamamlama akışı korundu.
  - `AdminSupportController` içine müşteri izolasyonlu (`403`/`404`) `GET /api/v1/account/support/tickets/{id}`, `POST .../reply` ve `POST .../reopen` (`Resolved` 14 gün kuralı, `Closed` 422 engeli) uçları ve admin işlemlerinde `in_app_only` bildirim üretimi eklendi.
  - `AfterSalesController` içinde `Cancel` alt sipariş geçişi ve talep/inceleme/iade adımlarında `in_app_only` müşteri bildirimleri (Demo ödeme sağlayıcısı ayrımıyla) eklendi.
- **Frontend `/hesabim` Entegrasyonu:**
  - `/hesabim/destek` rotası ve `AccountSupportPanel.tsx` bileşeni eklendi (`accountApi.ts` üzerinden gerçek CRUD, yanıt, yeniden açma, loading/error/empty durumları).
  - `App.tsx` içindeki `handleCancelSubOrders` ve `handleSubmitPartialReturn` işlemleri backend cevabını bekleyip siparişleri yenileyecek şekilde güncellendi; `AccountNotificationsPanel`, `AccountSettingsPanel` ve `CustomerAccountPage` içinde `in_app_only`, SMS kapalı ve Demo ödeme sağlayıcısı sınırları netleştirildi.
- **Doğrulamalar:**
  - `Arasta.UnitTests`: **40/40 geçti**
  - `CustomerExperienceRealIntegrationTests` + `AccountRealIntegrationTests` + `CommerceRealIntegrationTests` (gerçek PostgreSQL): **4/4 geçti**
  - Frontend `npm run lint && npm run build`: **0 hata**
  - Playwright E2E (`e2e/customer-experience.spec.ts`): **1/1 geçti** (`4.8s`, `390x844` mobil dahil; test verileri temizlendi)
- **Rapor:** `docs/ARASTA_PHASE_09_5_8_CUSTOMER_EXPERIENCE_REPORT.md`

---

## 31 Aralık 2026 — PHASE 09.5.7: Platform Yönetimi, Moderasyon ve Operasyon Merkezinin Backend Entegrasyonu Tamamlandı

- **Backend Platform Operasyonları:** `CampaignCoupon`, `SupportTicket`, `SupportTicketMessage` varlıkları ve `Category` SEO alanları (`SeoTitle`, `SeoDescription`) eklendi (`20261231162706_AddPlatformOperations` migration'ı `ejdercom_arastaDB` üzerine uygulandı). `AdminCampaignsController`, `AdminSupportController`, `AdminReportsController`, `AdminNotificationsController` oluşturuldu ve `ModerationController` içine üretici `in_app_only` moderasyon bildirimi eklendi.
- **Frontend Yönetim Merkezi Entegrasyonu:** `adminOperationsApi.ts` ve `AdminBackendOperationsPanels.tsx` eklendi; `PlatformAdminCenter.tsx` (`genel-bakis`, `ureticiler`, `urunler`, `kampanyalar`, `mesajlar-destek`, `raporlar`) ve `AdminBazaarCollectionsView.tsx` (kategoriler) `backend_jwt` modunda gerçek API'lere bağlandı.
- **Açık Sınırlar:** Banka/EFT (`bankTransferConfigured: false`), SMTP (`emailDeliveryConfigured: false`) ve SMS (`smsEnabled: false`) kapalıdır.
- **Doğrulamalar:**
  - `Arasta.UnitTests`: **33/33 geçti**
  - `PlatformOperationsRealIntegrationTests` (gerçek PostgreSQL): **1/1 geçti** (RBAC `403`, moderasyon, kategori SEO, kampanya, destek, raporlar)
  - Frontend `npm run lint && npm run build`: **0 hata**
  - Playwright E2E (`e2e/platform-operations.spec.ts`): **1/1 geçti** (`12.7s`, yetkisiz rol testi ve `390x844` mobil responsive dahil; test verileri temizlendi)
- **Rapor:** `docs/ARASTA_PHASE_09_5_7_PLATFORM_OPERATIONS_REPORT.md`

---

## 31 Aralık 2026 — PHASE 09.5.6: Üretici Mağazası, Satıcı Operasyonları ve Backend Entegrasyonu Tamamlandı

- **Backend Mağaza & Operasyon API'leri:** `Store` modeline logo/kapak medya referansları, destek telefonu/e-postası, adres, kargo politikası, sosyal bağlantılar ve SEO alanları eklendi (`20261231111014_AddVendorStoreExtendedFields` migration'ı `ejdercom_arastaDB` üzerine uygulandı). `StoresController` (`/stores/me`, medya usage sync + audit log), `VendorOperationsController` (`/vendor/dashboard`, `/vendor/products`, `/vendor/notifications`) ve kullanıcı izolasyonlu `VendorMediaController` (`/vendor/media/*`) oluşturuldu.
- **Frontend Üretici Paneli Entegrasyonu:** `vendorApi.ts`, `VendorBackendOverviewPanel.tsx` ve `VendorBackendStorePanel.tsx` eklendi; `VendorDashboardPage.tsx` ve `VendorProductFormView.tsx` gerçek backend API'leriyle bağlandı. Backend modunda demo sipariş/ödeme dizileri devre dışı bırakıldı.
- **Açık Sınırlar:** Banka/EFT (`bankTransferConfigured: false`), SMTP (`emailDeliveryConfigured: false`) ve SMS (`smsEnabled: false`) kapalıdır; bildirimler uygulama içi (`in_app_only`) sunulur.
- **Doğrulamalar:**
  - `Arasta.UnitTests`: **32/32 geçti**
  - `VendorOperationsRealIntegrationTests` (gerçek PostgreSQL): **1/1 geçti** (cross-vendor IDOR koruması dahil)
  - Frontend `npm run lint && npm run build`: **0 hata**
  - Playwright E2E (`e2e/vendor-operations.spec.ts`): **1/1 geçti** (`5.6s`, `390x844` mobil responsive dahil; test verileri temizlendi)
- **Rapor:** `docs/ARASTA_PHASE_09_5_6_VENDOR_OPERATIONS_REPORT.md`

---

## 31 Aralık 2026 — PHASE 09.5.5: Medya Yönetimi, MediaPicker ve Ürün Görseli Entegrasyonu Tamamlandı

- **Backend Medya & Katalog Senkronizasyonu:** `Collection` modeline `CoverMediaAssetId`, `CardImageUrl`, `CardMediaAssetId`, `CoverAltText` eklendi (`20261231071857_AddCollectionMediaReferences` migration'ı `ejdercom_arastaDB` üzerine uygulandı). `ProductsController` içine `PUT /api/v1/products/{id}/images`, `CollectionsController` içine medya doğrulama/kullanım senkronizasyonu, `AdminMediaController` içine `DELETE` desteği ve koleksiyon referans koruması (`422 media-in-use`) eklendi.
- **Frontend MediaPicker & Form Entegrasyonları:** `MediaLibraryPanel.tsx` ve `MediaPickerModal.tsx` tekli/çoklu seçim, canlı önizleme ve `z-[80]` katman düzeltmesiyle güncellendi. `VendorProductFormView.tsx` (çoklu görsel, kapak seçimi, sıralama, alt text, `syncBackendProductImages`) ve `AdminBazaarCollectionsView.tsx` (kapak/kart medya seçimi, alt text, backend koleksiyon kaydı) entegre edildi.
- **Açık Sınırlar:** Görsel dönüştürme pipeline'ı (WebP/AVIF resize) ve üretim S3 kimlik bilgileri henüz yapılandırılmamıştır; yalnızca `Original` varyant `IsGenerated=true` olarak işaretlenir.
- **Doğrulamalar:**
  - `Arasta.UnitTests`: **32/32 geçti**
  - `MediaCatalogRealIntegrationTests` (gerçek PostgreSQL): **1/1 geçti**
  - Frontend `npm run lint && npm run build`: **0 hata**
  - Playwright E2E (`e2e/media-management.spec.ts`): **1/1 geçti** (`5.0s`, `390x844` mobil responsive dahil; test verileri temizlendi)
- **Rapor:** `docs/ARASTA_PHASE_09_5_5_MEDIA_MANAGEMENT_REPORT.md`

---

## 30 Aralık 2026 — PHASE 09.5.4: Gerçek Arama, Keşif ve Arama Altyapısı Tamamlandı

- **Backend Arama & Normalizasyon:** `Arasta.Domain/Search/` altında `SearchHistoryRecord`, `SearchQueryStat`, Türkçe karakter normalizasyonu (`I/İ/ı/i`), yazım hatası toleransı (`LevenshteinDistance`) ve sorgu doğrulama eklendi. `ISearchEngineService` soyutlaması ve `PostgresSearchEngineService` oluşturuldu.
- **PostgreSQL Migration:** `20261230193229_AddSearchAndDiscovery` oluşturuldu ve `ejdercom_arastaDB` veritabanına ileri yönde uygulandı.
- **API & Rate Limiting:** `PublicSearchController` (`/api/v1/public/search`, `/suggestions`), kullanıcı izolasyonlu `AccountSearchHistoryController` (`/api/v1/account/search-history`) ve `"search"` rate limiter (`429 Too Many Requests`) eklendi.
- **Frontend Entegrasyonu:** `searchApi.ts` eklendi; `SearchModal.tsx`, `SearchResultsPage.tsx` ve `App.tsx` debounce, `AbortController`, request sequence koruması, server-side sayfalama ve backend arama geçmişi ile entegre edildi.
- **Doğrulamalar:**
  - `Arasta.UnitTests`: **32/32 geçti**
  - `SearchRealIntegrationTests` (gerçek PostgreSQL): **3/3 geçti**
  - Frontend `npm run lint && npm run build`: **0 hata**
  - Playwright E2E (`e2e/search-discovery.spec.ts`): **1/1 geçti** (`3.5s`, `390x844` mobil responsive dahil; test verileri temizlendi)
- **Rapor:** `docs/ARASTA_PHASE_09_5_4_SEARCH_DISCOVERY_REPORT.md`

---

## 30 Aralık 2026 — PHASE 09.5.3: Müşteri Hesabı, Adres, Favori, Mesaj ve Bildirim Entegrasyonu Tamamlandı

- **Backend Domain & Kurallar:** `Arasta.Domain/Account/AccountEntities.cs` (`CustomerProfileRecord`, `CustomerAddressRecord`, `CustomerFavorite`, `MessageThread`, `MessageEntry`, `UserNotification`) ve `AccountRules.cs` (`ValidateAddress`, `ApplyDefaultAddressFlags`, `ReassignDefaultsAfterDelete`, `CanAccessThread`, `CanAccessNotification`) oluşturuldu.
- **PostgreSQL Migration:** `20261230180923_AddCustomerAccountModules` oluşturuldu ve `ejdercom_arastaDB` veritabanına ileri yönde uygulandı.
- **API Controller'ları:** `AccountProfileController`, `AccountAddressesController`, `AccountFavoritesController`, `AccountMessagesController` ve `AccountNotificationsController` JWT kullanıcı izolasyonuyla eklendi.
- **Frontend Entegrasyonu:** `accountApi.ts`, `addressApi.ts`, `favoritesApi.ts`, `messagesApi.ts`, `notificationsApi.ts` servisleri `apiClient.ts` üzerine kurulup `App.tsx` ile bağlandı. Gerçek backend modunda sessiz `localStorage` fallback kaldırıldı.
- **Güvenlik Sınırları:** `SmsEnabled` `false` korundu (SMS yok), SMTP yapılandırılmadığı için bildirimler `in_app_only` olarak ayrıştırıldı, mesajlaşma polling/yenileme tabanlıdır.
- **Doğrulamalar:**
  - `Arasta.UnitTests`: **28/28 geçti**
  - `Arasta.IntegrationTests` (gerçek PostgreSQL, `xunit.runner.json` sıralı koşum): **18/18 geçti**
  - Frontend `npm run lint && npm run build`: **0 hata**
  - Playwright E2E (`e2e/account-modules.spec.ts`): **1/1 geçti** (`4.2s`, `390x844` mobil responsive dahil; test verileri temizlendi)
- **Rapor:** `docs/ARASTA_PHASE_09_5_3_ACCOUNT_MODULES_REPORT.md`

---

## 30 Aralık 2026 — PHASE 09.5.2: Public CMS, Vitrin ve Üretici Finans Entegrasyonu Tamamlandı

- **Public CMS & Vitrin:** [cmsApi.ts](file:///e:/KN4Teams/KN4TeamsArasta/frontend/src/services/cmsApi.ts) içine `USE_BACKEND_CMS`, `listPublicCmsContent`, `listPublicCmsPages` ve güvenli JSON/DTO eşleyicileri eklendi. [App.tsx](file:///e:/KN4Teams/KN4TeamsArasta/frontend/src/App.tsx), [HeroSection.tsx](file:///e:/KN4Teams/KN4TeamsArasta/frontend/src/components/HeroSection.tsx), [StoriesHubPage.tsx](file:///e:/KN4Teams/KN4TeamsArasta/frontend/src/components/StoriesHubPage.tsx) ve [CraftLearningPage.tsx](file:///e:/KN4Teams/KN4TeamsArasta/frontend/src/components/CraftLearningPage.tsx) yalnızca `Published` içerikleri gösterecek şekilde bağlandı; sessiz demo fallback kaldırıldı.
- **Üretici Finans:** [financeApi.ts](file:///e:/KN4Teams/KN4TeamsArasta/frontend/src/services/financeApi.ts) ve [VendorFinanceBackendPanel.tsx](file:///e:/KN4Teams/KN4TeamsArasta/frontend/src/components/vendor/VendorFinanceBackendPanel.tsx) üzerinden `/api/v1/vendor/finance/summary`, `/payouts` ve `/payouts/{id}` gerçek backend entegrasyonu tamamlandı.
- **Build & E2E:** `tsc --noEmit` ve `next build` **0 hata**; Playwright E2E ([public-cms-and-vendor-finance.spec.ts](file:///e:/KN4Teams/KN4TeamsArasta/frontend/e2e/public-cms-and-vendor-finance.spec.ts)) **1 passed (5.7s)** ile tamamlandı ve test kayıtları (`cms=2, stores=1, vendors=1, cats=1, users=2`) temizlendi.
- **Rapor:** [ARASTA_PHASE_09_5_2_PUBLIC_CMS_VENDOR_FINANCE_REPORT.md](file:///e:/KN4Teams/KN4TeamsArasta/docs/ARASTA_PHASE_09_5_2_PUBLIC_CMS_VENDOR_FINANCE_REPORT.md)

---

## 30 Aralık 2026 — PHASE 09.5.1: Platform Genel Entegrasyon, Güvenlik ve Regresyon Denetimi

- **21 Modüllü Envanter:** Authentication, RBAC, Store, Catalog, Product/Variant/Stock, Cart, Checkout, Orders, After-Sales, Admin CMS, Admin Media, Finance Ledger, Vendor Payout ve Reconciliation modüllerinin backend + DB bağlantıları doğrulandı; Public CMS vitrin bağlaması, `VendorFinanceView` backend bağlantısı, canlı S3/SMTP/iyzico/PayTR/banka kimlik bilgileri ve müşteri hesap yan modülleri (adres/bildirim/arama) açık eksikler olarak belgelendi.
- **Regresyon Testleri:** `Arasta.UnitTests` **25/25**, gerçek PostgreSQL üzerinde `Arasta.IntegrationTests` **17/17**, `tsc --noEmit` + `next build` hatasız ve Playwright `admin-cms-media-finance.spec.ts` **1 passed (14.3s)** olarak tamamlandı.
- **Rapor:** [ARASTA_PHASE_09_5_1_PLATFORM_AUDIT_REPORT.md](file:///e:/KN4Teams/KN4TeamsArasta/docs/ARASTA_PHASE_09_5_1_PLATFORM_AUDIT_REPORT.md)

---

## 30 Aralık 2026 — PHASE 09.4.4: CMS, Medya ve Finans Yönetim Merkezi Entegrasyonu Tamamlandı

- **Servis Katmanı:** [apiClient.ts](file:///e:/KN4Teams/KN4TeamsArasta/frontend/src/services/apiClient.ts) içine 20s timeout, `FormData` desteği ve `401` single-flight `/auth/refresh` yenileme eklendi; [cmsApi.ts](file:///e:/KN4Teams/KN4TeamsArasta/frontend/src/services/cmsApi.ts), [mediaApi.ts](file:///e:/KN4Teams/KN4TeamsArasta/frontend/src/services/mediaApi.ts) ve [financeApi.ts](file:///e:/KN4Teams/KN4TeamsArasta/frontend/src/services/financeApi.ts) oluşturuldu.
- **Yönetim Ekranları:** [AdminContentBackendView.tsx](file:///e:/KN4Teams/KN4TeamsArasta/frontend/src/components/admin/AdminContentBackendView.tsx), [MediaLibraryPanel.tsx](file:///e:/KN4Teams/KN4TeamsArasta/frontend/src/components/admin/MediaLibraryPanel.tsx), [MediaPickerModal.tsx](file:///e:/KN4Teams/KN4TeamsArasta/frontend/src/components/admin/shared/MediaPickerModal.tsx) ve [AdminFinanceBackendView.tsx](file:///e:/KN4Teams/KN4TeamsArasta/frontend/src/components/admin/AdminFinanceBackendView.tsx) ile `backend_jwt` oturumlarında gerçek backend entegrasyonu devreye alındı; demo oturumları korundu.
- **Build & E2E:** `tsc --noEmit` ve `next build` hatasız geçti; Playwright E2E ([admin-cms-media-finance.spec.ts](file:///e:/KN4Teams/KN4TeamsArasta/frontend/e2e/admin-cms-media-finance.spec.ts)) **1 passed (10.7s)** ile tamamlandı ve test kayıtları (`cms=1, media=1, rec=1, period=1, users=2`) temizlendi.
- **Rapor:** [ARASTA_PHASE_09_4_4_ADMIN_BACKEND_INTEGRATION_REPORT.md](file:///e:/KN4Teams/KN4TeamsArasta/docs/ARASTA_PHASE_09_4_4_ADMIN_BACKEND_INTEGRATION_REPORT.md)

---

## 29 Aralık 2026 — PHASE 09.4.3: Finans, Üretici Hakedişleri ve Mutabakat Altyapısı Tamamlandı

- **Finans Domain & Hesaplama:** `PayoutPeriod`, `VendorPayout`, `VendorPayoutItem`, `FinanceReconciliation`, `VendorPayoutTransitions` ve tam sayı kuruş tabanlı `PayoutCalculator` (`Arasta.Domain/Finance`) eklendi. Yalnızca teslim edilmiş alt siparişler dahil edilip snapshot komisyon ve kısmi iade/komisyon ters kayıtları düşüldü.
- **PostgreSQL Migration:** `20261229195700_AddFinancePayoutsAndReconciliation` migration'ı (`finance_payout_periods`, `finance_vendor_payouts`, `finance_vendor_payout_items`, `finance_reconciliations`) `ejdercom_arastaDB` üzerine uygulandı; `FinanceLedgerEntryId` unique indeksi ile mükerrer hakediş claim'i DB seviyesinde engellendi. Mevcut append-only `finance_ledger_transactions` korundu.
- **API & RBAC:** `/api/v1/admin/finance/*` (overview, payout-periods, payouts, calculate, submit, idempotent approve & mark-paid, reconciliations) ve üreticiye izole `/api/v1/vendor/finance/*` uçları eklendi. *(Gerçek banka transferi/ekstre entegrasyonu bekleyen iş olarak bırakıldı; `mark-paid` operatör referansı gerektirir.)*
- **Testler:** `Arasta.UnitTests` **25/25**, gerçek PostgreSQL üzerinde `Arasta.IntegrationTests` **17/17** başarılı geçti.
- **Rapor:** [ARASTA_PHASE_09_4_3_FINANCE_PAYOUT_REPORT.md](file:///e:/KN4Teams/KN4TeamsArasta/docs/ARASTA_PHASE_09_4_3_FINANCE_PAYOUT_REPORT.md)

---

## 29 Aralık 2026 — PHASE 09.4.2: Merkezi Medya ve Dosya Yönetim Altyapısı Tamamlandı

- **Medya Domain & Güvenlik:** `MediaFolder`, `MediaAsset`, `MediaVariant`, `MediaUsage` ve `MediaUploadSession` modelleri (`Arasta.Domain/Media`), 10 MB sınırı, MIME/uzantı/magic-byte doğrulaması, path-traversal koruması ve SVG engeli (`MediaSecurityValidator`) eklendi. `ProductImage.MediaAssetId` ilişkisi mevcut görselleri koruyarak eklendi.
- **Depolama Soyutlaması:** `UnconfiguredObjectStorageService`, `LocalDevObjectStorageService` ve SigV4 presigned URL destekli `S3ObjectStorageService` (`IObjectStorageService`) eklendi. *(Canlı S3/Azure kimlik bilgileri tanımlı olmadığından yalnızca LocalDev ve S3 SigV4 unit testleri yürütüldü; yerel `Original` dışındaki WebP/AVIF varyantları `IsGenerated=false` olarak tanımlandı.)*
- **PostgreSQL Migration:** `20261229194718_AddMediaAndObjectStorage` migration'ı `ejdercom_arastaDB` üzerine ileri yönde uygulandı.
- **API & RBAC:** `/api/v1/admin/media/*` (upload, direct upload, complete, metadata, variants, usages, referans korumalı archive, folders) ve `/api/v1/public/media/file` uçları eklendi.
- **Testler:** `Arasta.UnitTests` **23/23**, gerçek PostgreSQL üzerinde `Arasta.IntegrationTests` **16/16** başarılı geçti.
- **Rapor:** [ARASTA_PHASE_09_4_2_MEDIA_STORAGE_REPORT.md](file:///e:/KN4Teams/KN4TeamsArasta/docs/ARASTA_PHASE_09_4_2_MEDIA_STORAGE_REPORT.md)

---

## 29 Aralık 2026 — PHASE 09.4.1: CMS Backend ve İçerik Yönetim Altyapısı Tamamlandı

- **Domain & Doğrulama:** `ContentItem`, `ContentRevision`, `ContentPublication`, `ContentPage` ve `ContentSection` domain modelleri (`Arasta.Domain/Cms`), 8 içerik türü (`CmsContentType`), 7 durumlu geçiş makinesi (`CmsContentTransitions`), taslak/yayın sürüm izolasyonu (`PublishedRevisionId`) ve JSON/XSS doğrulaması (`CmsContentValidator`) oluşturuldu. `SlugHelper.Normalize` için `'İ'`/`'I'` Türkçe büyük harf normalizasyonu düzeltildi.
- **Zamanlanmış Yayınlama:** `CmsScheduledPublisher` ve `CmsScheduledPublishingWorker` (`BackgroundService`) eklendi.
- **PostgreSQL Migration:** `20261229193229_AddCmsContentManagement` migration'ı (`cms_content_items`, `cms_content_revisions`, `cms_content_publications`, `cms_content_pages`, `cms_content_sections`) `ejdercom_arastaDB` üzerine ileri yönde uygulandı.
- **API & RBAC:** `/api/v1/admin/cms/content`, `/api/v1/admin/cms/pages`, `/api/v1/admin/cms/revisions` (RBAC `icerik.*` yetkileri, `xmin` concurrency ve append-only audit log) ile `/api/v1/public/cms/*` (yalnızca yayınlanmış içerik/sayfalar) uçları eklendi.
- **Testler:** `Arasta.UnitTests` **18/18**, gerçek PostgreSQL üzerinde `Arasta.IntegrationTests` **14/14** başarılı geçti.
- **Rapor:** [ARASTA_PHASE_09_4_1_CMS_BACKEND_REPORT.md](file:///e:/KN4Teams/KN4TeamsArasta/docs/ARASTA_PHASE_09_4_1_CMS_BACKEND_REPORT.md)

---

## 29 Aralık 2026 — PHASE 09.3.5.1: Bağımsız Chromium ile Gerçek Tarayıcı E2E Tamamlandı

- **Kapsam:** Chrome DevTools (`DevToolsActivePort`) bağımlılığı kaldırılarak Playwright (`@playwright/test` `1.66.1`, `Chrome for Testing 161.0.8219.4 / chromium-1260`) ile bağımsız headless Chromium E2E test altyapısı kuruldu (`frontend/playwright.config.ts`, `frontend/e2e/commerce-e2e.spec.ts`).
- **Gerçek Tarayıcı Doğrulaması (`runId: 462541f0`):** Müşteri girişi, `/carsi` üzerinden 2 farklı üretici ürününün sepete eklenmesi, `/sepet` çok satıcılı gruplama, `/odeme` 3 adımlı checkout (`POST /api/v1/checkout` → `201`, `ARS-20261229-464D1F`), imzalı demo webhook (`200`), `/siparislerim` (`-S1` ve `-S2` alt siparişleri), `/uretici-paneli` ve `/yonetim` (`/yonetim/siparisler/ana-siparisler`, `/yonetim/finans/ozet`) akışları ile `1440×900` / `390×844` responsive kontrolleri **1 passed (17.7s)** ile tamamlandı.
- **Düzeltilen Hatalar:** `Navbar.tsx` içinde `handleAccountItemClick` → `handleAccountAction` hatası ve `ProductDetailPage.tsx` içinde görselsiz backend ürünleri için `currentGalleryItem` `undefined.caption` `TypeError` hatası giderildi.
- **Temizlik & Build:** Test manifestindeki kayıtlar (`carts=1, products=2, stores=2, categories=1, vendors=2, users=3`) temizlendi (`GET /api/v1/products` ve `GET /api/v1/stores` `totalCount=0`); append-only `audit_logs` ve `finance_ledger_transactions` korundu. `npm run lint` (`tsc --noEmit`) ve `npm run build` (`next build`) hata vermeden tamamlandı.
- **Rapor:** [ARASTA_PHASE_09_3_5_1_BROWSER_E2E_REPORT.md](file:///e:/KN4Teams/KN4TeamsArasta/docs/ARASTA_PHASE_09_3_5_1_BROWSER_E2E_REPORT.md)

---

## 28 Aralık 2026 — PHASE 09.3.5: 2 Üreticili Ticari Akış, Finans/Negatif API Testleri & JWT Auth Entegrasyonu
- **Commit:** `c16a4068cd95b3647e023c805569286ca5dd1026` (Önceki faz commit'leri: `2a90b55`, `afd992b`, `3bcfa44`, `e15e89c`, `74be6b1`, `05613e9`, `ddc07b6`, `e4d3bbc`)
- **Frontend JWT Oturum Entegrasyonu (`frontend/src/services/authApi.ts`, `AccountModal.tsx`, `AdminAccessGate.tsx`, `types/admin.ts`, `CheckoutPage.tsx`, `App.tsx`):**
  - Müşteri, üretici ve yönetici için `POST /api/v1/auth/login`, `/auth/refresh`, `/auth/logout` ve misafir sepeti birleştirme (`/cart/merge`) arayüzleri bağlandı; `CheckoutPage` gerçek `submitBackendCheckout` sonucunu bekleyecek şekilde güncellendi.
- **2 Üreticili İzole Veri & Tam Ticari Akış Doğrulaması (API + Gerçek `ejdercom_arastaDB`):**
  - `runId: 2d6d1e61` ile `1` müşteri, `2` üretici, `2` onaylı mağaza (`6978463c...`, `b71040b0...`), `2` onaylı ürün (`200.000` ve `180.000` kuruş), varyant ve stok API üzerinden oluşturuldu.
  - Çok satıcılı sepet (`580.000` kuruş + `14.500` kargo - `29.000` `CARSI3` = `565.500` kuruş), `Idempotency-Key` (`201` / replay `201` / farklı gövde `409`), imzalı Demo webhook (`200` + replay `deduplicated: true`), üretici durum geçişleri (`Preparing -> ReadyToShip -> Shipped -> Delivered`), kısmi iade (`190.000` kuruş + `22.800` komisyon iadesi) ve `7` append-only `finance_ledger_transactions` kaydı kuruşu kuruşuna doğrulandı.
  - Negatif testler: yetersiz stok (`422`), geçersiz varyant (`400`), başka müşteri siparişi (`403`), başka üretici alt siparişi (`403`), hatalı webhook imzası (`401`) doğrulandı.
  - **Engel (Tarayıcı E2E):** 2 üreticili veri üzerinde canlı Chrome E2E turu `DevToolsActivePort` bağlantısı koptuğu için tarayıcıdan tamamlanamadı; detaylar [ARASTA_PHASE_09_3_5_E2E_REPORT.md](docs/ARASTA_PHASE_09_3_5_E2E_REPORT.md) içinde raporlandı.
- **Temizlik & Doğrulama:** Manifest kayıtları temizlendi (`carts=1, products=2, stores=2, categories=1, vendors=2, users=3`; `/products` ve `/stores` `totalCount = 0`; `audit_logs` ve `finance_ledger_transactions` append-only korundu); `dotnet build` (**0 hata**), `Arasta.UnitTests` (**14/14**), `Arasta.IntegrationTests` (**12/12**), `tsc --noEmit` + `next build` hatasız geçti.

---

## 28 Aralık 2026 — PHASE 09.3.4: Gerçek Backend Tarayıcı E2E Doğrulaması & Kritik UI Hata Düzeltmeleri
- **Canlı Ortam & Ağ Doğrulaması (`http://localhost:3000` → `http://localhost:5132/api/v1`):**
  - `NEXT_PUBLIC_USE_BACKEND_CATALOG=true` ve `NEXT_PUBLIC_USE_BACKEND_COMMERCE=true` modlarında `GET /catalog/categories`, `GET /catalog/collections`, `GET /stores`, `GET /products` ve `GET /cart` uçlarının **200 OK** döndüğü ve `ejdercom_arastaDB` boşken hiçbir mock/demo ürün veya mağazanın sızmadığı doğrulandı.
- **Canlı Tarayıcı E2E ile Tespit Edilip Düzeltilen 4 Hata:**
  1. `Navbar.tsx` (`ddc07b6`): Yayınlanmış koleksiyon yokken `spotlightCollection.image` okunmasından kaynaklanan `TypeError` düzeltildi.
  2. `App.tsx`: `/carsi`, `/sepet`, `/odeme`, `/siparislerim`, `/yonetim` rotalarına doğrudan gidildiğinde oluşan React SSR Hydration Mismatch hatası (`route` başlangıcı `{ page: 'home' }` + `useEffect` senkronizasyonu ile) giderildi.
  3. `VendorDashboardPage.tsx`: Mağaza listesi boşken `activeStore.id` okunmasından kaynaklanan `TypeError` düzeltildi ve temiz boş durum ekranı eklendi.
  4. `PlatformAdminCenter.tsx`: `if (!session)` erken dönüşünden sonra çağrılan `useMemo` hook'ları erken dönüşün üzerine alınarak `Rendered more hooks than during the previous render` hatası giderildi.
- **Responsive & Panel Doğrulaması:**
  - Masaüstü (`1440x900`) ve mobil (`390x844`) görünümlerde Ana Sayfa, `/carsi`, `/sepet`, `/odeme`, `/siparislerim`, `/uretici-paneli` ve `/yonetim` (sipariş/finans görünümleri dahil) sıfır console/hydration hatası ve sıfır yatay taşma ile doğrulandı.
  - **Kalan Riskler:** `ejdercom_arastaDB` içinde henüz yayınlanmış örnek ürün/mağaza kaydı olmadığı için sepete ekleme → checkout → sipariş → iade tam tıklama zinciri tarayıcıdan ürün üzerinden yürütülemedi (API seviyesi `CommerceRealIntegrationTests` 12/12 ile doğrulandı); ayrıca Chrome AdBlock eklentisinin kendi içerik betiği konsol uyarısı üretmektedir.

---

## 28 Aralık 2026 — PHASE 09.3.3: Gerçek PostgreSQL (`ejdercom_arastaDB`) Migration ve Entegrasyon Doğrulaması (Tamamlandı)
- **Hedef Veritabanı:** `51.38.96.162:5432` / `ejdercom_arastaDB` (mevcut geliştirme verileri korunarak ileri yönde doğrulandı).
- **Migration Zinciri:**
  - Önceki 3 migration (`20261227125851_InitialIdentityAndAudit`, `20261227130850_AddAuditAppendOnlyTrigger`, `20261227131829_AddCatalogAndModeration`) doğrulandı.
  - `20261228153234_AddCommerceAndPayments` migration'ı güvenli biçimde uygulandı ve tüm `commerce_*` tabloları ile `finance_ledger_transactions` oluşturuldu.
- **PostgreSQL Şema, Trigger & Veri Koruma Doğrulaması:**
  - 10 yeni tablo, FK, unique index, check constraint, `xmin` concurrency ve `trg_audit_logs_append_only` + `trg_finance_ledger_append_only` trigger'ları doğrulandı (`UPDATE`/`DELETE` denemeleri kontrollü rollback transaction içinde engellendi).
  - `CommerceRealIntegrationTests.cs` temizlik (`finally`) bloğunda izole test `Vendor` kaydının temizlenmesi eklendi.
- **Test Sonuçları:**
  - `Arasta.IntegrationTests` (`PostgresRealIntegrationTests` + `CatalogRealIntegrationTests` + `CommerceRealIntegrationTests`): **12/12 geçti** (0 başarısız, 0 atlanan).

---

## 28 Aralık 2026 — PHASE 09.3.2: Test Ortamı Hazırlığı, Çift Frontend Modu & Ödeme Yapılandırması
- **Yapılandırma Denetimi ve Güvenli Şablonlar (`backend/Arasta.Api/appsettings*.json`):**
  - `appsettings.json` ve `appsettings.Development.json` dosyalarında gizli bilgi bulunmadığı doğrulandı; `CommercePricing` ve `Payments` (`Iyzico`, `PayTr`, `DefaultProvider`) yapısal alanları gizli değer içermeden eklendi (`Production` varsayılanı `iyzico`, `Development` varsayılanı `demo`).
  - [ARASTA_TEST_AND_PAYMENT_ENV_SETUP.md](docs/ARASTA_TEST_AND_PAYMENT_ENV_SETUP.md) oluşturuldu: izole `arasta_test` veritabanı kurulumu, PowerShell ortam değişkenleri (`ARASTA_TEST_CONNECTION_STRING`, `ARASTA_DESIGNTIME_CONNECTION_STRING`), sıralı migration zinciri, `iyzico`/`PayTR` sandbox ayarları ve frontend çift mod kılavuzu belgelendi.
- **Frontend Çift Gerçek Backend Modu Doğrulaması:**
  - `NEXT_PUBLIC_USE_BACKEND_CATALOG=true` ve `NEXT_PUBLIC_USE_BACKEND_COMMERCE=true` birlikte ayarlanarak `tsc --noEmit` + `next build` hatasız çalıştırıldı; merkezi `apiClient.ts` korundu.
- **Test Veritabanı & Entegrasyon Durumu:**
  - `ARASTA_TEST_CONNECTION_STRING` ve `ARASTA_DESIGNTIME_CONNECTION_STRING` ortamda tanımlı olmadığı için `arasta_test` veritabanına bağlanılamadı; üretim veritabanına dokunulmadı; `Arasta.IntegrationTests` (11 test) bu nedenle **koşturulamadı (bekleyen doğrulama)**.
  - `dotnet build backend/Arasta.slnx --no-restore`: **0 hata**; `Arasta.UnitTests`: **14/14 geçti**.

---

## 28 Aralık 2026 — PHASE 09.3.1: Ödeme Sözleşmesi Düzeltmeleri, Panel Entegrasyonları ve Doğrulama Raporu
- **Ödeme Adaptörü Sözleşme Düzeltmeleri (Resmî Dokümantasyon Karşılaştırması Sonucu):**
  - `IyzicoPaymentProviderAdapter`: `X-Iyz-Signature-V3` doğrulama payload'una eksik olan `paymentConversationId` alanı eklendi (`secretKey + iyziEventType + paymentId + paymentConversationId + status`, lowercase hex HMAC-SHA256).
  - `PayTrPaymentProviderAdapter` & `PaymentsController`: Resmî PayTR `application/x-www-form-urlencoded` callback formatı desteği eklendi; başarılı PayTR webhook yanıtında düz metin `"OK"` (`text/plain`) dönülmesi sağlandı.
- **Üretici & Yönetim Paneli API Bağlantıları (`frontend/src/services/commerceApi.ts`, `App.tsx`):**
  - `VendorDashboardPage` için `fetchVendorBackendOrders` ve `transitionVendorBackendOrder` (durum geçişi + kargo takip kodu) bağlantıları eklendi.
  - `PlatformAdminCenter` için `fetchAdminBackendOrders`, `transitionAdminBackendOrder`, `fetchAdminFinanceLedger` ve müşteri iptal/iade aksiyonlarında `createBackendAfterSalesRequest` entegrasyonu tamamlandı.
- **Doğrulama Sonuçları:**
  - `dotnet build backend/Arasta.slnx --no-restore`: **0 hata**
  - `Arasta.UnitTests`: **14/14 geçti** (5 RBAC/Audit + 9 Commerce/Pricing/StateMachine/iyzico/PayTR/Demo)
  - `frontend` (`tsc --noEmit` + `next build`): **hatasız geçti**
  - `Arasta.IntegrationTests`: **0/11 başarısız** — `ARASTA_TEST_CONNECTION_STRING` ve `ARASTA_DESIGNTIME_CONNECTION_STRING` ortam değişkenleri tanımlı olmadığı için `20261228153234_AddCommerceAndPayments` migration'ı ve gerçek PostgreSQL entegrasyon testleri (`PostgresRealIntegrationTests`, `CatalogRealIntegrationTests`, `CommerceRealIntegrationTests`) bu ortamda **çalıştırılamadı**.
  - `iyzico` & `PayTR` canlı sandbox E2E ve tarayıcı E2E: Sandbox API anahtarları ve canlı DB bağlantısı bulunmadığı için **bekleyen doğrulama** olarak işaretlendi.

---

## 28 Aralık 2026 — PHASE 09.3: Çok Satıcılı Sepet, Checkout, Ödeme Adaptörleri, Sipariş & Finans Defteri (Kapsamlı Çekirdek Tamamlandı)
- **Domain & Kuruş Finans Motoru (`Arasta.Domain/Commerce/`, `Arasta.Domain/Finance/`):**
  - `Cart`, `CartItem`, `CheckoutIdempotencyRecord`, `MasterOrder`, `SubOrder`, `OrderItem`, `PaymentTransaction`, `PaymentWebhookEvent`, `AfterSalesRequest`, `FinanceLedgerEntry`.
  - `CartPricingCalculator`: `Int128` tabanlı saf tam sayı kuruş `AllocateProportionalKurus` (Hamilton yöntemi, 0 kuruş sapma), mağaza bazlı kargo eşiği, yapılandırılabilir kuponlar (`CommercePricingOptions`) ve komisyon snapshot'ı (`CommissionRateBps`, `CommissionKurus`, `VendorNetKurus`).
  - `OrderStateMachine`: `MasterPaymentStatus` ve `SubOrderStatus` ayrımı; `Customer`, `Vendor`, `Admin` ve `System` aktör bazlı geçiş kuralları ve `xmin` optimistic concurrency.
- **Veritabanı & Migration:**
  - `20261228153234_AddCommerceAndPayments` migration'ı üretildi (`commerce_*` tabloları, check constraint'ler, unique index'ler ve `trg_finance_ledger_append_only` append-only trigger'ı).
- **Ödeme Adaptörleri & Finans Defteri (`Arasta.Infrastructure/Payments/`, `Finance/`):**
  - `IPaymentProviderAdapter`: `DemoPaymentProviderAdapter` (yalnızca `Development`/`Testing`, `Production` ortamında engelli), `IyzicoPaymentProviderAdapter` (`X-Iyz-Signature-V3` doğrulama + yapılandırma kontrolü), `PayTrPaymentProviderAdapter` (`merchant_oid + merchant_salt + status + total_amount` HMAC-SHA256 doğrulama + yapılandırma kontrolü).
  - `FinanceLedgerService`: `OrderPayment`, `PlatformCommission`, `VendorPayable`, `Refund`, `CommissionReversal` kayıtları (`ReferenceKey` UNIQUE ile çift kayıt koruması).
- **API Uçları (`Arasta.Api/Controllers/`):**
  - `CartController` (`/api/v1/cart*`, misafir token hash + `/merge`), `CheckoutController` (`POST /api/v1/checkout`, zorunlu `Idempotency-Key`, stok rezervasyonu ve başarısız 3DS telafisi), `OrdersController` (müşteri, üretici, admin sipariş & `/api/v1/admin/finance/ledger`), `PaymentsController` (callback + imzalı `/api/v1/webhooks/payments/{provider}` replay & tutar uyuşmazlığı koruması), `AfterSalesController` (iptal/iade talebi, üretici incelemesi, admin iade yürütme).
- **Frontend Entegrasyonu (`frontend/src/services/commerceApi.ts`, `App.tsx`, `.env.example`):**
  - Merkezi `apiClient.ts` üzerinden `NEXT_PUBLIC_USE_BACKEND_COMMERCE=true|false` bayrağı eklendi; demo mod (`false`) korundu, gerçek modda (`true`) sepet/checkout/sipariş akışları backend'e bağlandı.
- **Doğrulama:**
  - `dotnet build backend/Arasta.slnx`: **0 hata**
  - `Arasta.UnitTests`: **13/13 geçti** (5 RBAC/Audit + 8 Commerce/Pricing/StateMachine/Payment)
  - `frontend` (`tsc --noEmit` + `next build`): **hatasız geçti**
  - `Arasta.IntegrationTests` (yeni `CommerceRealIntegrationTests` dahil): `ARASTA_TEST_CONNECTION_STRING` ortam değişkeni tanımlı olmadığı ve `iyzico`/`PayTR` sandbox kimlik bilgileri sağlanmadığı için canlı DB / canlı sandbox E2E testleri bu oturumda **koşturulamadı** (bekleyen doğrulama).

---

## 27 Aralık 2026 — PHASE 09.2 Kapanış, Frontend Katalog Entegrasyonu ve PHASE 09.3 Hazırlığı (Tamamlandı)
- **Commit:** `2a90b5565ba8b0506f04d3b2230d10b05e93830d` (`feat(catalog): close PHASE 09.2 with frontend catalog integration and 09.3 prep`)
- **1. Backend Durum Doğrulaması ve Güvenlik Denetimi:**
  - `Category`, `Vendor`, `Store`, `Product`, `ProductVariant`, `ProductStock` (`xmin` optimistic concurrency ve `ck_stock_non_negative` / `ck_reserved_non_negative`), `StockMovement`, `ProductImage`, `Collection`, `CollectionProduct`, `ProductModerationRecord`, `StoreModerationRecord` entity ve EF Core konfigürasyonları doğrulandı.
  - Soft delete query filter'ları (`DeletedAtUtc == null`), `RequiresReModeration`, üreticinin kendi ürün/mağazasını onaylayamaması (`403`), `Arasta.Permission.*` RBAC politikaları, append-only `audit_logs` ve `sms_enabled = false` kurallarının korunduğu teyit edildi.
  - **Görünürlük & Hiyerarşi Sertleştirmesi:**
    - `CollectionsController.GetBySlugOrId` ve `CategoriesController.GetBySlugOrId` uçlarına anonim erişimde `IsActive` / `IsPublished` / `IsArchived` kontrolü eklendi (Admin olmayan kullanıcılar için `404`).
    - `ProductsController.GetPublicProducts` `categorySlug` filtresi üst kategori seçildiğinde alt kategorideki ürünleri de kapsayacak şekilde (`ParentCategory.Slug`) genişletildi.
- **2. Frontend Gerçek Katalog API Entegrasyonu (`frontend/src/`):**
  - Merkezi `apiClient.ts` ve `catalogApi.ts` üzerinden `NEXT_PUBLIC_USE_BACKEND_CATALOG=true` modunda kategori, koleksiyon, mağaza, ürün listeleme ve ürün detayı uçları bağlandı (yeni bir ikinci API istemcisi oluşturulmadı).
  - `USE_BACKEND_CATALOG=true` iken mock verilere sessiz fallback kapatıldı; tüm katalog ekranlarında `loading`, `error` ("Tekrar Dene" aksiyonlu), `empty` ve `success` durumları ele alındı.
  - `types/mall.ts` (`CategoryItem.children`, `Product.slug`, `Product.variantDetails`) ve `catalogApi.ts` (`mapBackendCategoryToFrontend`, `mapBackendCollectionToFrontend`, `mapBackendStoreToFrontend`, `mapBackendProductToFrontend`, `getBackendCatalogErrorMessage`) güncellendi.
  - Güncellenen bileşenler: `App.tsx`, `CategoriesAndBazaarSection.tsx`, `FeaturedCollectionsSection.tsx`, `FeaturedStoresSection.tsx`, `ProductListingPage.tsx`, `ProductDetailPage.tsx`, `Navbar.tsx`, `HeroSection.tsx`, `SearchModal.tsx`, `SearchResultsPage.tsx`.
- **3. Mod Seçimi (Demo vs Gerçek Backend):**
  - **Demo Modu:** `frontend/.env.local` içinde `NEXT_PUBLIC_USE_BACKEND_CATALOG=false` (veya tanımsız) bırakıldığında mevcut yerel demo akışı çalışmaya devam eder.
  - **Gerçek Backend Modu:** `NEXT_PUBLIC_USE_BACKEND_CATALOG=true` ve `NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1` ayarlandığında tüm katalog verisi ASP.NET Core .NET 10 API'den okunur.
- **4. Değişen / Eklenen Dosyalar (17 dosya) ve Migration Durumu:**
  - **Yeni Migration:** Eklenmedi; mevcut `20261227125851_InitialIdentityAndAudit`, `20261227130850_AddAuditAppendOnlyTrigger`, `20261227131829_AddCatalogAndModeration` migration'ları korundu.
  - **Backend (3):** `backend/Arasta.Api/Controllers/CategoriesController.cs`, `CollectionsController.cs`, `ProductsController.cs`
  - **Frontend (12):** `frontend/src/App.tsx`, `types/mall.ts`, `services/catalogApi.ts`, `components/CategoriesAndBazaarSection.tsx`, `FeaturedCollectionsSection.tsx`, `FeaturedStoresSection.tsx`, `HeroSection.tsx`, `Navbar.tsx`, `ProductDetailPage.tsx`, `ProductListingPage.tsx`, `SearchModal.tsx`, `SearchResultsPage.tsx`
  - **Dokümantasyon (2):** `docs/ARASTA_GELISTIRME_GUNLUGU.md`, `docs/ARASTA_PHASE_09_3_PREPARATION_REPORT.md`
- **5. Doğrulama ve Kalan Riskler:**
  - `dotnet build backend/Arasta.slnx --no-restore`: **0 hata**
  - `Arasta.UnitTests`: **5/5 geçti**
  - `frontend` (`npm install` sonrası `npm run lint` / `tsc --noEmit` + `npm run build` / `next build`): **hatasız geçti**
  - `Arasta.IntegrationTests`: **0/10** — `ARASTA_TEST_CONNECTION_STRING` / `ARASTA_DESIGNTIME_CONNECTION_STRING` ortam değişkeni tanımlı olmadığı için bu oturumda canlı PostgreSQL entegrasyon testleri çalıştırılamadı.
  - **Kalan Riskler:** (1) Uzak PostgreSQL üzerinde 10 entegrasyon testinin `ARASTA_TEST_CONNECTION_STRING` ile tekrar koşturulması gerekir; (2) `NEXT_PUBLIC_USE_BACKEND_CATALOG=true` modunda canlı API + tarayıcı E2E testi henüz yapılmadı; (3) Görsel yükleme (`UnconfiguredObjectStorageService`) ve CMS içerik API'leri sonraki fazlara bırakıldı.

### PHASE 09.3 Teknik Hazırlık Raporu (Kodlamaya Başlanmadı — Detay: `docs/ARASTA_PHASE_09_3_PREPARATION_REPORT.md`)
1. **Cart ve CartItem Veri Modeli:** `commerce_carts` (`CustomerUserId?`, `GuestSessionTokenHash`, `DiscountCode`, `Currency`, `xmin`) ve `commerce_cart_items` (`ProductId`, `VariantId?`, `StoreId`, `Quantity > 0`, `CustomNote`, `CustomOrderDetailsJson`). Fiyat/stok client'tan alınmaz, her okumada DB'den doğrulanır.
2. **Multi-Vendor Cart:** Sepet kalemleri `StoreId` bazında gruplanır; her mağaza için `IsEligibleForSale`, kargo eşiği ve alt toplam ayrı hesaplanır.
3. **`CalculateCartPricing` Kuruş Bazlı Hesaplama:** Tam sayı `long` kuruş aritmetiği (`Arasta.Domain/Commerce/CartPricingCalculator.cs`), 3.500 TL (`350_000` kuruş) ücretsiz kargo eşiği, `AllocateProportionalKurus` ile kupon/indirim dağılımında `0` kuruş sapma ve checkout anında `CommissionRateBps` kilitleme.
4. **`Idempotency-Key` ve Checkout Transaction Sınırları:** `commerce_idempotency_records` (`UserId + Key + RequestHash`, uyuşmazlıkta `409 DUPLICATE_IDEMPOTENCY_KEY`); stok düşümü/rezervasyonu + `MasterOrder`/`SubOrder`/`OrderItem`/`StockMovement` tek DB transaction içinde `PendingPayment` olarak oluşturulur, 3DS ağ çağrısı DB kilidi dışında yürütülür.
5. **`MasterOrder` / `SubOrder` İlişkisi:** `commerce_master_orders` (ödeme birimi) -> `commerce_sub_orders` (satıcı mağaza bazlı teslimat/komisyon/durum makinesi, `OrderStateMachine.cs`) -> `commerce_order_items` (fiyat/SKU/varyant anlık görüntüsü).
6. **Ödeme Sağlayıcı Adaptör Arayüzü:** `IPaymentProviderAdapter` (`Initiate3dsPaymentAsync`, `VerifyWebhookSignature`, `ParseWebhookEvent`, `RefundAsync`); `DemoPaymentAdapter` yalnızca `Development` profilinde.
7. **`iyzico` / `PayTR` Sandbox ve 3DS Akışları:** 3DS başlatma -> callback doğrulama -> kesin onay yalnızca imzalı webhook veya sunucu-sunucu sorgusu ile; başarısız/zaman aşımında stok rezervasyonu telafi hareketiyle geri alınır.
8. **Webhook İmza Doğrulama ve Tekrar İşleme Koruması:** Zorunlu HMAC/imza doğrulaması (hatada `401`/`403` + `audit_logs`), `commerce_payment_webhook_events` (`Provider + ExternalEventId` UNIQUE) ile replay koruması ve `PaidKurus == GrandTotalKurus` tutar kontrolü.
9. **`AfterSalesRequest`, İptal ve İade Durum Makinesi:** `commerce_after_sales_requests` (`Cancel` | `Return`, `Requested` -> `Approved`/`Rejected` -> `Refunded`); kısmi iptal/iadede `AllocateProportionalKurus` ile net ödenen tutar aşımı ve kuruş sapması engellenir.
10. **Sipariş Audit ve Finansal Ledger Bağlantısı:** Kritik geçişler `CorrelationId` ile `audit_logs`'a; kesinleşen ödeme, komisyon, satıcı alacağı ve iadeler append-only `finance_ledger_transactions` defterine işlenir.
11. **Planlanan Migration ve Test Senaryoları:** `AddCommerceAndPayments` migration'ı; kuruş yuvarlama, `Idempotency-Key` paralellik, stok/`xmin` eşzamanlılık, webhook imza/tutar/replay ve kısmi iade `0` kuruş sapma testleri.

---

## 27 Aralık 2026 — PHASE 09.2: Gerçek Katalog Backend'i
- **Katalog Domain Modelleri (`backend/Arasta.Domain/Catalog/`):**
  - `Category` (hiyerarşik `ParentCategoryId`), `Vendor`, `Store` (`IsEligibleForSale`), `Product` (`PriceKurus` bigint, `RequiresReModeration`), `ProductVariant` (benzersiz `Sku`), `ProductStock` (negatif stok engeli ve `xmin` optimistic concurrency), `StockMovement`, `ProductImage`, `Collection`, `CollectionProduct`, `ProductModerationRecord`, `StoreModerationRecord`.
- **Görsel Depolama Sözleşmesi:**
  - `IObjectStorageService` ve `UnconfiguredObjectStorageService` (JPEG/PNG/WebP, 5 MB sınır, güvenli object key üretimi; yapılandırılmadan sahte yükleme başarısı döndürmez).
- **Veritabanı & Migration:**
  - `20261227131829_AddCatalogAndModeration` migration'ı üretildi ve uzak PostgreSQL (`51.38.96.162:5432`, `ejdercom_arastaDB`) üzerine uygulandı.
- **API Uçları:**
  - `CategoriesController` (`/api/v1/catalog/categories`), `CollectionsController` (`/api/v1/catalog/collections`), `VendorsController` (`/api/v1/vendors`), `StoresController` (`/api/v1/stores`), `ProductsController` (`/api/v1/products`), `ModerationController` (`/api/v1/admin/moderation/*`).
- **Frontend Entegrasyon Hazırlığı:**
  - `frontend/src/services/catalogApi.ts` (`USE_BACKEND_CATALOG` bayrağı, DTO tipleri ve `mapBackendProductToFrontend` / `mapBackendStoreToFrontend` eşleyicileri) ve `frontend/.env.example` (`NEXT_PUBLIC_USE_BACKEND_CATALOG=false`) eklendi.
- **Doğrulama:**
  - `Arasta.UnitTests`: **5/5 geçti**
  - `Arasta.IntegrationTests` (gerçek uzak PostgreSQL üzerinde): **10/10 geçti**
  - `frontend` (`tsc --noEmit` + `next build`): **hatasız geçti**

---

## 27 Aralık 2026 — PHASE 09.1.1: PostgreSQL Doğrulaması ve Güvenlik Sertleştirmesi
- **Commit:** `b46e0a3`
- **Audit Append-Only Koruması:**
  - `20261227130850_AddAuditAppendOnlyTrigger` migration'ı ile `trg_audit_logs_append_only` (`BEFORE UPDATE OR DELETE`) trigger'ı ve `REVOKE UPDATE, DELETE ON TABLE audit_logs FROM PUBLIC` eklendi.
  - `AuditSnapshotSanitizer` ile `BeforeSnapshot` / `AfterSnapshot` içindeki e-posta, telefon ve gizli anahtar/parola alanları maskelendi.
- **Kimlik Doğrulama, CSRF & CORS Sertleştirmesi:**
  - Cookie tabanlı `POST /api/v1/auth/refresh` ve `POST /api/v1/auth/logout` uçlarına `Origin` ve `X-Requested-With` CSRF doğrulaması eklendi.
  - CORS politikasında izinli metot/başlıklar sınırlandı; wildcard `*` + `AllowCredentials` engellendi.
  - `PlatformOwnerBootstrapper` (`--bootstrap-platform-owner`) ve `backend/scripts/postgres_roles_and_audit_hardening.sql` (`arasta_migrator` / `arasta_app` rol ayrımı şablonu) eklendi.
- **Dokümantasyon Güncellemesi:**
  - `docs/ARASTA_SYSTEM_ARCHITECTURE.md`, `docs/ARASTA_BACKEND_IMPLEMENTATION_ROADMAP.md` ve `docs/ARASTA_AUDIT_LOG_SPEC.md` Next.js 15 App Router + .NET 10 yapısına göre güncellendi.

---

## 27 Aralık 2026 — PHASE 09.1: .NET 10 Backend, Identity, JWT ve RBAC Temeli
- **Çözüm Yapısı:** `backend/Arasta.slnx` (`Arasta.Domain`, `Arasta.Application`, `Arasta.Infrastructure`, `Arasta.Api`, `Arasta.UnitTests`, `Arasta.IntegrationTests`).
- **Veritabanı & Migration:**
  - `20261227125851_InitialIdentityAndAudit` migration'ı oluşturuldu ve uzak PostgreSQL sunucusuna (`ejdercom_arastaDB`, `public` şeması altında ön ekli tablolarla) uygulandı.
- **Identity & RBAC:**
  - UUID anahtarlı `ApplicationUser`, `ck_users_sms_disabled` (`sms_enabled = false`), `RefreshToken` rotasyonu, `UnconfiguredEmailSender`, 9 rol × 14 modül × 8 aksiyon RBAC matrisi ve `platform_owner` rol atama hiyerarşisi eklendi.
- **Auth & Admin API:**
  - `/api/v1/health`, `/api/v1/auth/*` (`register`, `login`, `refresh`, `logout`, `verify-email`, `forgot-password`, `reset-password`, `me`) ve `/api/v1/admin/*` (`permissions`, `users`, `users/{userId}/role`) uçları geliştirildi.

---

## 27 Aralık 2026 — Altyapı Temizliği ve Next.js Geçişi
- **Commit:** `f347f24`
- Eski AI Studio / Antigravity artifaktları (`.aistudio/`, `.antigravity/`, `metadata.json`, `public/assets/aistudio/`, `@google/genai`) kaldırıldı.
- Mevcut React 19 UI `frontend/` altına **Next.js 15 App Router + Tailwind CSS v4** olarak taşındı; `backend/` için ilk .NET 10 Clean Architecture iskeleti oluşturuldu.
