# ARASTA — PHASE 09.5.1 Platform Genel Entegrasyon, Güvenlik ve Regresyon Denetim Raporu

**Tarih:** 30 Aralık 2026  
**Faz:** PHASE 09.5.1 — Platform Genel Entegrasyon, Güvenlik ve Regresyon Denetimi  
**Denetlenen Commit:** `7daed831d27c31f5cb3df32a5f427a028b8cca91`  

---

## 1. Git ve Çalışma Alanı Durumu

- **HEAD Commit:** `7daed831d27c31f5cb3df32a5f427a028b8cca91` (`feat(admin): integrate CMS media and finance management with backend (09.4.4)`)
- **Son Zincir:** `5c7de4b` (09.3.5.1) → `4d8b063` (09.4.1 CMS) → `e4f477a` (09.4.2 Media) → `df6183d` (09.4.3 Finance/Payout) → `7daed83` (09.4.4 Admin UI).

---

## 2. 21 Modüllü Mimari ve Entegrasyon Envanteri

| Modül | Frontend Ekranları | Backend Endpoint'leri | Veritabanı Tabloları | API Servisi | Durum | Açık Eksikler |
|---|---|---|---|---|---|---|
| **Authentication** | `AccountModal`, `AdminAccessGate` | `/api/v1/auth/*` (`register`, `login`, `refresh`, `logout`) | `identity_users`, `identity_refresh_tokens` | `authApi.ts`, `apiClient.ts` | **Tamamlandı** | E-posta gönderici (`UnconfiguredEmailSender`) canlı SMTP bekler; SMS kapalı |
| **Authorization / RBAC** | `PlatformAdminCenter`, `adminRbac.ts` | `RbacMatrix` + `/api/v1/admin/permissions`, `/users` | `identity_roles`, `identity_user_roles` | `authApi.ts`, `apiClient.ts` | **Tamamlandı** | 9 rol / 14 modül / 8 aksiyon backend ve frontend'de uyumlu |
| **Customer Account** | `CustomerAccountPage`, `Account*Panel` | `/api/v1/auth/*` | `identity_users` | `authApi.ts` | **Kısmi** | Adresler, favoriler, bildirimler ve mesajlar hâlâ `localStorage` kullanıyor |
| **Vendor Management** | `VendorDashboardPage`, `AdminVendorsView` | `/api/v1/vendors/me`, `/api/v1/admin/moderation/stores*` | `catalog_vendors`, `catalog_store_moderations` | `catalogApi.ts` | **Kısmi** | `AdminVendorsView` listesi büyük ölçüde demo state kullanıyor; backend moderasyon uçları mevcut |
| **Store Management** | `StorefrontPage`, `FeaturedStoresSection` | `/api/v1/stores`, `/api/v1/stores/{slugOrId}` | `catalog_stores` | `catalogApi.ts` | **Tamamlandı (Public)** | Mağaza görselleri için `MediaPicker` bağlantısı isteğe bağlı |
| **Catalog** | `CategoriesAndBazaarSection`, `FeaturedCollectionsSection` | `/api/v1/catalog/categories`, `/api/v1/catalog/collections` | `catalog_categories`, `catalog_collections`, `catalog_collection_products` | `catalogApi.ts` | **Tamamlandı (Public)** | `AdminBazaarCollectionsView` tam CRUD bağlaması ileriki iş |
| **Product / Variant / Stock** | `ProductListingPage`, `ProductDetailPage` | `/api/v1/products*` | `catalog_products`, `catalog_product_variants`, `catalog_product_stocks`, `catalog_stock_movements`, `catalog_product_images` | `catalogApi.ts` | **Tamamlandı** | `AdminProductsView` moderasyon aksiyonları tam backend senkronizasyonuna genişletilebilir |
| **Shopping Cart** | `CartDrawer`, `CartPage` | `/api/v1/cart*` | `commerce_carts`, `commerce_cart_items` | `commerceApi.ts` | **Tamamlandı** | Demo modda `localStorage`, backend modda `USE_BACKEND_COMMERCE` |
| **Checkout** | `CheckoutPage` | `POST /api/v1/checkout` (`Idempotency-Key`) | `commerce_idempotency_records`, `commerce_master_orders`, `commerce_sub_orders`, `commerce_order_items` | `commerceApi.ts` | **Tamamlandı** | Yok (integer kuruş + stok rezervasyonu aktif) |
| **Payment** | `CheckoutPage`, `paymentAdapter.ts` | `/api/v1/payments/callback/{provider}`, `/webhooks/payments/{provider}` | `commerce_payment_transactions`, `commerce_payment_webhook_events` | `commerceApi.ts` | **Kısmi (Demo Aktif)** | iyzico & PayTR adaptörleri hazır; canlı sandbox kimlik bilgileri bekleniyor |
| **Orders** | `OrdersPage`, `OrderDetailView`, `VendorOrdersView`, `AdminOrdersView` | `/api/v1/orders*`, `/api/v1/vendor/orders*`, `/api/v1/admin/orders*` | `commerce_master_orders`, `commerce_sub_orders`, `commerce_order_items` | `commerceApi.ts` | **Tamamlandı** | Yok |
| **After Sales** | `OrderAfterSalesModals` | `/api/v1/orders/{id}/after-sales`, `/api/v1/vendor/after-sales*` | `commerce_after_sales_requests` | `commerceApi.ts` | **Tamamlandı** | Yok |
| **CMS** | `AdminContentView` → `AdminContentBackendView` | `/api/v1/admin/cms/*`, `/api/v1/public/cms/*` | `cms_content_items`, `cms_content_revisions`, `cms_content_publications`, `cms_content_pages`, `cms_content_sections` | `cmsApi.ts` | **Admin Tam / Public Hazır** | Vitrin (`HeroSection`, `StoriesHubPage`, `StoryDetailPage`) henüz `editorialData.ts` kullanıyor |
| **Media** | `MediaLibraryPanel`, `MediaPickerModal` | `/api/v1/admin/media/*`, `/api/v1/public/media/file` | `media_folders`, `media_assets`, `media_variants`, `media_usages`, `media_upload_sessions` | `mediaApi.ts` | **Backend + Admin Tam** | Canlı S3/Azure kimlik bilgileri ve native WebP/AVIF transcoding motoru bekleniyor |
| **Finance Ledger** | `AdminFinanceBackendView` | `/api/v1/admin/finance/ledger` | `finance_ledger_transactions` | `financeApi.ts` | **Tamamlandı** | Append-only DB trigger aktif |
| **Vendor Payout** | `AdminFinanceBackendView` | `/api/v1/admin/finance/payout-periods`, `/payouts*`, `/api/v1/vendor/finance/*` | `finance_payout_periods`, `finance_vendor_payouts`, `finance_vendor_payout_items` | `financeApi.ts` | **Admin Tam / Vendor Hazır** | Gerçek banka/EFT entegrasyonu yok; `VendorFinanceView` henüz `/vendor/finance/*`'e bağlanmadı |
| **Reconciliation** | `AdminFinanceBackendView` | `/api/v1/admin/finance/reconciliations*` | `finance_reconciliations` | `financeApi.ts` | **Tamamlandı** | Banka ekstresi (MT940/API) entegrasyonu yok |
| **Platform Administration** | `PlatformAdminCenter`, `AdminSecondaryModulesView` | `/api/v1/admin/*` | `audit_logs`, `identity_users` | `cmsApi.ts`, `mediaApi.ts`, `financeApi.ts` | **Kısmi** | İkincil modüller (Kampanyalar, Destek, Raporlar, Ayarlar) demo veriyle çalışıyor |
| **Notifications** | `AccountNotificationsPanel` | Yok | Yok | Yok | **Demo / Local** | Backend bildirim servisi henüz yok |
| **Search** | `SearchModal`, `SearchResultsPage` | Katalog uçları üzerinden client-side | `catalog_products`, `catalog_stores` | `marketplaceSearch.ts` | **Client-Side** | Backend full-text search ucu henüz yok (`localStorage` arama geçmişi) |
| **Learning / Workshops** | `CraftLearningPage`, `CraftLearningDetailView` | Backend CMS `Workshop` türü hazır | `cms_content_items` | `cmsApi.ts` | **Statik / Local** | `CraftLearningPage` henüz `/api/v1/public/cms/content` ile bağlı değil |

---

## 3. Frontend & Backend Bağlantı Denetimi

- **`NEXT_PUBLIC_USE_BACKEND_CATALOG=true`:** `App.tsx`, `Navbar`, `HeroSection`, `CategoriesAndBazaarSection`, `FeaturedCollectionsSection`, `ProductListingPage`, `ProductDetailPage`, `SearchModal`, `SearchResultsPage` içinde mock diziye sessiz fallback yapılmaz; boş liste + yükleniyor/hata durumu korunur.
- **`NEXT_PUBLIC_USE_BACKEND_COMMERCE=true`:** `App.tsx` siparişleri ve sepeti `commerceApi.ts` üzerinden alır (`orders` için `USE_BACKEND_COMMERCE ? [] : ...`).
- **`apiClient.ts` Dayanıklılığı:** 20s `AbortController` timeout (`TIMEOUT`), `401` yanıtlarında single-flight `/auth/refresh` yenileme ve 1 kez tekrar deneme, yenileme başarısızlığında `onSessionExpiredCallback`, `FormData` uyumluluğu ve merkezi `ArastaApiError` doğrulandı.

---

## 4. Regresyon Build ve Test Sonuçları (30 Aralık 2026)

- **`dotnet build backend/Arasta.slnx --no-restore -m:1`:** Başarılı (`0 Hata`)
- **`Arasta.UnitTests` (`dotnet test --no-build`):** **25/25 başarılı** (`0` başarısız, `0` atlanan)
- **`Arasta.IntegrationTests` (Gerçek PostgreSQL `ejdercom_arastaDB`):** **17/17 başarılı** (`0` başarısız, `0` atlanan)
- **Frontend `tsc --noEmit` & `next build`:** **0 Hata**, production build başarılı (`/_not-found`, `/[[...slug]]`)
- **Playwright Chromium E2E (`admin-cms-media-finance.spec.ts`, `runId: 5bd2eb96`):** **1 passed (14.3s)** — Admin login, CMS create/publish/revisions, Media `Unconfigured` dürüst hata davranışı, Finance overview/period/reconciliation/payouts, mobil (`390×844`) responsive ve `ContentEditor` → `/admin/finance/overview` `403 Forbidden` doğrulandı; test kayıtları (`cms=1, media=1, rec=1, period=1, users=2`) temizlendi.

*(Not: Önceki `commerce-e2e.spec.ts` müşteri/sepet/checkout/üretici akışı `5c7de4b` commit'inde doğrulanmıştır; bu koşuda tekrarlanmamıştır.)*
