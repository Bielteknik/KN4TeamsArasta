# ARASTA — Geliştirme Günlüğü

Bu dosya, ARASTA projesinde tamamlanan mimari geçişler, veritabanı migration'ları, güvenlik sertleştirmeleri ve doğrulama sonuçlarının kronolojik kaydını tutar.

---

## 27 Aralık 2026 — PHASE 09.2 Kapanış ve Frontend Katalog Entegrasyonu (Tamamlandı)
- **Backend Görünürlük ve Hiyerarşi Sertleştirmesi:**
  - `CollectionsController.GetBySlugOrId` ve `CategoriesController.GetBySlugOrId` uçlarına anonim erişimde `IsActive` / `IsPublished` / `IsArchived` kontrolü eklendi (Admin olmayan kullanıcılar için `404`).
  - `ProductsController.GetPublicProducts` `categorySlug` filtresi üst kategori seçildiğinde alt kategorideki ürünleri de kapsayacak şekilde (`ParentCategory.Slug`) genişletildi.
- **Frontend Gerçek Katalog API Entegrasyonu (`frontend/src/`):**
  - Merkezi `apiClient.ts` ve `catalogApi.ts` üzerinden `NEXT_PUBLIC_USE_BACKEND_CATALOG=true` modunda kategori, koleksiyon, mağaza, ürün listeleme ve ürün detayı uçları bağlandı (`App.tsx`, `CategoriesAndBazaarSection.tsx`, `FeaturedCollectionsSection.tsx`, `FeaturedStoresSection.tsx`, `ProductListingPage.tsx`, `ProductDetailPage.tsx`, `Navbar.tsx`, `HeroSection.tsx`, `SearchModal.tsx`, `SearchResultsPage.tsx`).
  - `USE_BACKEND_CATALOG=true` iken mock verilere sessiz fallback kapatıldı; tüm katalog ekranlarında `loading`, `error` (tekrar dene butonlu), `empty` ve `success` durumları ele alındı.
  - `types/mall.ts` ve `catalogApi.ts` içinde alt kategoriler (`children`), ürün galeri görselleri ve varyant stok/fiyat farkı (`variantDetails`) eşlemeleri tamamlandı.
- **Mod Seçimi (Demo vs Gerçek Backend):**
  - `frontend/.env.local` (veya ortam değişkeni) içinde `NEXT_PUBLIC_USE_BACKEND_CATALOG=false` ayarlandığında mevcut yerel demo akışı çalışmaya devam eder.
  - `NEXT_PUBLIC_USE_BACKEND_CATALOG=true` ve `NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1` ayarlandığında tüm katalog verisi ASP.NET Core .NET 10 API'den okunur.
- **Sonraki Faz Hazırlığı:** `docs/ARASTA_PHASE_09_3_PREPARATION_REPORT.md` oluşturuldu (kodlamaya başlanmadı).
- **Doğrulama:**
  - `dotnet build backend/Arasta.slnx`: **0 hata**
  - `Arasta.UnitTests`: **5/5 geçti**
  - `frontend` (`tsc --noEmit` + `next build`): **hatasız geçti**
  - `Arasta.IntegrationTests`: `ARASTA_TEST_CONNECTION_STRING` / `ARASTA_DESIGNTIME_CONNECTION_STRING` ortam değişkeni tanımlı olmadığı için bu oturumda **0/10** (çalıştırılabilmesi için PostgreSQL test bağlantı dizesi gerekir).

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
