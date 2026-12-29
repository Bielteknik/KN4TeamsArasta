# ARASTA — PHASE 09.4.2 Merkezi Medya ve Dosya Yönetim Altyapısı Raporu

**Tarih:** 29 Aralık 2026  
**Faz:** PHASE 09.4.2 — Merkezi Medya ve Dosya Yönetim Altyapısı  

---

## 1. Medya Domain Modeli ve Dosya Güvenliği

- **Dosyalar:**
  - `backend/Arasta.Domain/Media/MediaEntities.cs`
  - `backend/Arasta.Domain/Media/MediaEnumsAndRules.cs`
- **Entity'ler:**
  - `MediaFolder`: Hiyerarşik klasör yapısı (`ParentFolderId`, `Name`, unique `Slug`).
  - `MediaAsset`: `Id`, `FolderId`, `FileName`, `OriginalFileName`, `StorageProvider`, `StorageKey` (unique), `ContentType`, `FileSize`, `Width`, `Height`, `Format`, `Checksum` (SHA-256), `AltText`, `Title`, `Status` (`Pending`, `Processing`, `Ready`, `Failed`, `Archived`), `ProcessingError`, `CreatedAtUtc`, `CreatedBy`, `UpdatedAtUtc`, `ArchivedAtUtc`, `RowVersion` (`xmin`).
  - `MediaVariant`: `Original`, `Thumbnail` (320px), `Card` (640px), `Detail` (1200px), `Hero` (1920px) tanımları (`IsGenerated` bayrağı ile gerçek üretilen ve bekleyen varyant ayrımı).
  - `MediaUsage`: `ProductImage`, `StoreLogo`, `StoreCover`, `CollectionCover`, `CmsContentItem`, `CmsContentPage`, `CmsContentSection` referans takibi.
  - `MediaUploadSession`: Presigned / direct yükleme oturumu takibi.
- **Güvenlik Kontrolleri (`MediaSecurityValidator`):**
  - 10 MB dosya boyutu sınırı (`MaxImageBytes`).
  - Yalnızca `image/jpeg`, `image/png`, `image/webp`, `image/avif` ve eşleşen uzantılar kabul edilir.
  - **SVG kapalı:** Güvenli SVG sanitizasyonu eklenene kadar `image/svg+xml` / `.svg` yüklemeleri engellenmiştir.
  - Path traversal (`..`, `/`, `\`, `\0`), dosya adı sanitizasyonu ve rastgele `StorageKey` üretimi (`{scope}/{ownerId:N}/{guid:N}{ext}`).
  - **Magic-byte imza doğrulaması (`ValidateBinarySignature`)** ve başlık boyut okuma (`TryReadDimensions` — PNG/JPEG/WebP).

---

## 2. Nesne Depolama (Object Storage) ve Dürüst Durum Bildirimi

- **Arayüz & Konfigürasyon:** `IObjectStorageService` ([IObjectStorageService.cs](file:///e:/KN4Teams/KN4TeamsArasta/backend/Arasta.Application/Storage/IObjectStorageService.cs)), `StorageOptions` ([StorageOptions.cs](file:///e:/KN4Teams/KN4TeamsArasta/backend/Arasta.Infrastructure/Storage/StorageOptions.cs)).
- **Sağlayıcılar:**
  1. **`UnconfiguredObjectStorageService`:** Varsayılan güvenli sağlayıcı (`IsConfigured = false`). Kimlik bilgisi yokken sahte presigned URL üretmez (`UploadSupported = false`, `Status = "object_storage_not_configured"`).
  2. **`LocalDevObjectStorageService`:** Geliştirme ve test ortamları için path-traversal korumalı yerel disk depolama sağlayıcısı.
  3. **`S3ObjectStorageService`:** AWS Signature Version 4 (`AWS4-HMAC-SHA256`) presigned PUT/GET URL ve HTTP PUT/GET/DELETE desteği uygular.
- **Açık Sınırlamalar (Gerçek Durum):**
  - **Canlı S3 / Azure Blob Bağlantısı:** Bu ortamda gerçek S3 veya Azure Blob kimlik bilgileri yapılandırılmamıştır; dolayısıyla canlı S3 bucket yükleme testi yapılmamıştır (`S3ObjectStorageService` unit testte SigV4 üretimi ve unconfigured koruması olarak doğrulanmıştır).
  - **WebP / AVIF Dönüşümü ve EXIF Temizleme:** Dış görsel işleme kütüphanesi (örn. ImageSharp/libvips) eklenmediği için `Original` varyantı `IsGenerated = true` olarak saklanırken `Thumbnail`/`Card`/`Detail`/`Hero` varyantları en-boy oranı korunmuş boyutlarla `IsGenerated = false` olarak kaydedilir; sahte format dönüşümü yapılmaz.

---

## 3. Veritabanı, Migration ve Modül Entegrasyonu

- **Konfigürasyon:** `MediaConfigurations.cs` (`media_folders`, `media_assets`, `media_variants`, `media_usages`, `media_upload_sessions`).
- **`ProductImage` Entegrasyonu:** `ProductImage.MediaAssetId` nullable FK alanı eklendi; mevcut ürün görselleri (`ObjectKey`, `Url`) korundu.
- **Migration:** `20261229194718_AddMediaAndObjectStorage` `ejdercom_arastaDB` üzerinde başarıyla uygulandı (`Done.`).

---

## 4. API, RBAC ve Audit Log

- **Sözleşmeler:** `backend/Arasta.Application/Media/MediaContracts.cs` (`MediaLibrary`, `MediaPicker`, `MediaUploader`, `ImageVariantSelector` için hazır DTO'lar).
- **Admin Media API (`AdminMediaController` — `/api/v1/admin/media`):**
  - `GET /api/v1/admin/media` (`icerik.view`) — sayfalama, arama, `status`/`folderId`/`format` filtreleri.
  - `GET /api/v1/admin/media/{id}` (`icerik.view`) — detay, varyantlar, kullanımlar ve indirme URL'i.
  - `POST /api/v1/admin/media/upload` (`icerik.create`) — yükleme oturumu başlatma.
  - `POST /api/v1/admin/media/upload/direct` (`icerik.create`) — multipart doğrudan yükleme, magic-byte doğrulama, SHA-256 checksum.
  - `POST /api/v1/admin/media/{id}/complete` (`icerik.create`) — presigned yükleme tamamlama.
  - `PUT /api/v1/admin/media/{id}` (`icerik.edit`) — `Title`/`AltText`/`FolderId` güncelleme (`xmin` concurrency).
  - `GET /api/v1/admin/media/{id}/variants` (`icerik.view`) — varyant listesi.
  - `POST /api/v1/admin/media/{id}/usages` (`icerik.edit`) — modül referansı kaydetme.
  - `POST /api/v1/admin/media/{id}/archive` (`icerik.delete`) — `MediaUsage`, `ProductImage.MediaAssetId` veya `ContentItem.CoverImageId` referansı varsa `422 media-in-use` ile korur; yoksa arşivler ve audit log yazar.
  - `GET/POST /api/v1/admin/media/folders` — klasör yönetimi.
- **Public Media API (`PublicMediaController` — `/api/v1/public/media/file`):** Yalnızca `Status == Ready` varlıkları path-traversal doğrulamasıyla sunar; `Archived` veya `Pending` varlıklara `404` döner.

---

## 5. Build ve Test Sonuçları

- **`dotnet build backend/Arasta.slnx --no-restore -m:1`:** Başarılı (`0 Hata`)
- **`Arasta.UnitTests` (`MediaUnitTests` dahil):** **23/23 başarılı** (`0` başarısız, `0` atlanan)
- **`Arasta.IntegrationTests` (`MediaRealIntegrationTests` dahil, gerçek PostgreSQL):** **16/16 başarılı** (`0` başarısız, `0` atlanan)
