# ARASTA — PHASE 09.4.1 CMS Backend ve İçerik Yönetim Altyapısı Raporu

**Tarih:** 29 Aralık 2026  
**Faz:** PHASE 09.4.1 — CMS Backend ve İçerik Yönetim Altyapısı  

---

## 1. Domain Modeli ve Doğrulama Kuralları

- **Dosyalar:**
  - `backend/Arasta.Domain/Cms/CmsEntities.cs`
  - `backend/Arasta.Domain/Cms/CmsEnumsAndRules.cs`
- **Entity'ler:**
  - `ContentItem`: `Id`, `ContentType`, `Title`, `Slug` (unique), `Summary`, `Content`, `Status`, `CoverImageId`, `Category`, `TagsJson`, `MetadataJson`, `CurrentRevisionNumber`, `PublishedRevisionId`, `CreatedAtUtc`, `UpdatedAtUtc`, `CreatedBy`, `UpdatedBy`, `PublishedAtUtc`, `ScheduledAtUtc`, `RowVersion` (`xmin`).
  - `ContentRevision`: İçerik güncellemeleri ve geri yüklemeler için tam sürüm geçmişi (`RevisionNumber`, `StatusAtRevision`, `ChangeNote`, `CreatedByName`).
  - `ContentPublication`: Yayınlama, zamanlama ve arşivleme işlemlerinin yayın kaydı.
  - `ContentPage` & `ContentSection`: Bölüm tabanlı sayfa mimarisi (`Hero`, `FeaturedCollections`, `FeaturedProducts`, `BrandStory`, `WorkshopHighlights`, `EditorialContent`, `Custom`), `SortOrder`, `IsActive`, `SettingsJson` (`jsonb`), `ContentDataJson` (`jsonb`).
- **İçerik Türleri (`CmsContentType`):** `HomeContent`, `PageContent`, `Story`, `Editorial`, `Workshop`, `Announcement`, `Campaign`, `CollectionShowcase`.
- **Durum Makinesi (`CmsContentTransitions`):** `Draft`, `InReview`, `Approved`, `Published`, `Scheduled`, `Archived`, `Rejected` durumları ve geçersiz atlamaların engellenmesi.
- **Taslak / Yayın Ayrımı:** Yayınlanmış bir içerik güncellendiğinde yeni `ContentRevision` oluşturulur; `PublishedRevisionId` yeniden yayınlanana kadar önceki yayındaki revizyonu göstermeye devam eder.
- **Güvenlik Doğrulaması (`CmsContentValidator`):** Tüm metin, `SettingsJson`, `ContentDataJson`, `TagsJson` ve `MetadataJson` alanları geçerli JSON ve `<script>`, `<iframe`, `<object>`, `<embed>`, `<svg>`, `<style>`, `javascript:`, `vbscript:`, `data:text/html`, `on*=` desenlerine karşı doğrulanır.
- **Türkçe Slug Düzeltmesi:** `SlugHelper.Normalize` içindeki `'İ'` / `'I'` büyük harf dönüşümü düzeltilerek saf ASCII slug üretimi sağlandı.

---

## 2. Zamanlanmış Yayınlama Altyapısı

- **Dosya:** `backend/Arasta.Infrastructure/Cms/CmsScheduledPublisher.cs`
- `CmsScheduledPublisher.PublishDueScheduledAsync` (`Scheduled` durumundaki ve `ScheduledAtUtc <= UtcNow` olan `ContentItem` ve `ContentPage` kayıtlarını yayınlayıp `ContentPublication` + `AuditLogEntry` üretir).
- `CmsScheduledPublishingWorker` (`BackgroundService`, `Testing` ortamı dışında 60 saniyelik periyodik tarama; `Cms:EnableScheduledPublisher=false` ile devre dışı bırakılabilir).

---

## 3. Veritabanı ve Migration

- **Konfigürasyon:** `backend/Arasta.Infrastructure/Persistence/Configurations/Cms/CmsConfigurations.cs`
- **DbContext:** `backend/Arasta.Infrastructure/Persistence/ArastaDbContext.cs`
- **Migration:** `20261229193229_AddCmsContentManagement`
- **Tablolar:** `cms_content_items`, `cms_content_revisions`, `cms_content_publications`, `cms_content_pages`, `cms_content_sections`.
- **Kısıtlar & İndeksler:** `Slug` unique indeksleri, `(ContentItemId, RevisionNumber)` unique indeksi, `ck_cms_content_item_revision_positive`, `ck_cms_revision_number_positive`, `ck_cms_section_sort_order_non_negative`, `xmin` optimistic concurrency tokenları ve Cascade/Restrict/SetNull FK kuralları.
- **Veritabanı Uygulama Durumu:** `ejdercom_arastaDB` üzerinde ileri yönde başarıyla uygulandı (`Done.`). Mevcut veriler ve append-only `audit_logs` / `finance_ledger_transactions` korundu.

---

## 4. API ve RBAC Entegrasyonu

- **DTO & Sözleşmeler:** `backend/Arasta.Application/Cms/CmsContracts.cs`
- **Controller'lar:**
  - `AdminCmsContentController` (`/api/v1/admin/cms/content`): listeleme/filtreleme/sayfalama (`icerik.view`), detay (`icerik.view`), oluşturma (`icerik.create`), revizyonlu güncelleme & `RowVersion` çakışma kontrolü (`icerik.edit`), durum geçişleri (`edit` / `approve` / `reject` / `delete` aksiyon bazlı RBAC), revizyon geri yükleme (`icerik.edit`), revizyon geçmişi (`icerik.view`).
  - `AdminCmsPagesController` (`/api/v1/admin/cms/pages`): sayfa listesi/detayı/oluşturma/güncelleme, bölüm değiştirme (`PUT .../sections`), sayfa durum geçişleri.
  - `AdminCmsRevisionsController` (`/api/v1/admin/cms/revisions`): revizyon listeleme ve tekil revizyon okuma.
  - `PublicCmsController` (`/api/v1/public/cms`): anonim erişimli salt-okunur uçlar (`content`, `content/{slugOrId}`, `pages`, `pages/{slugOrId}`). Yalnızca `Status == Published` içerikleri ve yalnızca aktif sayfa bölümlerini döndürür; taslaklar `404` alır.
- **Audit Log:** Oluşturma, güncelleme, durum geçişi (yayınlama/arşivleme dahil) ve revizyon geri yükleme işlemleri append-only `audit_logs` tablosuna kaydedilir.

---

## 5. Build ve Test Sonuçları

- **`dotnet build backend/Arasta.slnx --no-restore -m:1`:** Başarılı (`0 Hata`)
- **`Arasta.UnitTests` (`dotnet test --no-build`):** **18/18 başarılı** (`0` başarısız, `0` atlanan) — `CmsUnitTests` dahil
- **`Arasta.IntegrationTests` (`dotnet test --no-build`):** **14/14 başarılı** (`0` başarısız, `0` atlanan) — `CmsRealIntegrationTests` dahil, gerçek PostgreSQL (`ejdercom_arastaDB`) üzerinde

---

## 6. Sonraki Adım (PHASE 09.4.4 Hazırlığı)

Frontend CMS yönetim ekranlarının (`AdminContentView`, hikâyeler/atölyeler/vitrinler) bu API sözleşmelerine bağlanması PHASE 09.4.4 kapsamına bırakılmıştır.
