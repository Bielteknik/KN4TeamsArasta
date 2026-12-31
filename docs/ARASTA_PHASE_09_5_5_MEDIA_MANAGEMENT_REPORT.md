# ARASTA — PHASE 09.5.5: Medya Yönetimi, MediaPicker ve Ürün Görseli Entegrasyonu Raporu

**Tarih:** 31 Aralık 2026  
**Faz:** PHASE 09.5.5  
**Durum:** Tamamlandı

---

## 1. Başlangıç Denetiminde Tespit Edilen Eksikler

1. **`ProductsController`:** Ürün görseli yükleme hazırlığı (`POST /api/v1/products/{id}/images`) mevcuttu ancak `ProductImage` kayıtlarını kalıcı olarak `MediaAssetId`, sıra (`DisplayOrder`), kapak (`IsPrimary`) ve alt metin (`AltText`) ile güncelleyen ve `MediaUsage` kayıtlarını senkronize eden bir endpoint bulunmuyordu.
2. **`Collection` & `CollectionsController`:** Koleksiyonlarda yalnızca düz `CoverImageUrl` metin alanı vardı; `CoverMediaAssetId`, `CardMediaAssetId`, `CardImageUrl`, `CoverAltText` ve `MediaUsage` senkronizasyonu mevcut değildi.
3. **`AdminMediaController.Archive`:** Ürün ve CMS referanslarını kontrol ediyordu ancak koleksiyon kapak/kart referanslarını kontrol etmiyor ve `DELETE /api/v1/admin/media/{id}` yolunu sunmuyordu.
4. **Frontend `MediaPickerModal` & `MediaLibraryPanel`:** Tekli seçim destekleniyordu; çoklu seçim (`multiple`), kart üzerinde canlı görsel önizleme ve `AdminDetailDrawer` (`z-[70]`) üzerinde doğru `z-index` katmanı (`z-[80]`) eksikti.
5. **Ürün & Koleksiyon Formları:** `VendorProductFormView` demo `CURATED_CRAFT_MEDIA` ile çalışıyor, kapak seçimi/sıralama/alt text/backend sync içermiyordu; `AdminBazaarCollectionsView` ise `MediaPickerModal` ve backend `collections` API kaydıyla bağlı değildi.

---

## 2. Yapılan Backend Değişiklikleri

- **`backend/Arasta.Domain/Catalog/CollectionAndModerationEntities.cs` & `CatalogContracts.cs`:**
  - `Collection` modeline `CoverMediaAssetId`, `CardImageUrl`, `CardMediaAssetId`, `CoverAltText` eklendi.
  - `ProductImageDto` içine `MediaAssetId` eklendi; `ProductImageSyncItem` ve `SyncProductImagesRequest` tanımlandı.
- **PostgreSQL Migration:** `20261231071857_AddCollectionMediaReferences` üretildi ve `ejdercom_arastaDB` veritabanına ileri yönde uygulandı (`DROP` / `TRUNCATE` yok).
- **`backend/Arasta.Api/Controllers/ProductsController.cs`:**
  - `PUT /api/v1/products/{id:guid}/images` (`SyncImages`): Sahiplik/Admin yetkisi doğrulaması, `MediaAsset` varlık ve arşiv kontrolü, `ProductImage` güncellemesi (kapak + sıra + alt metin) ve `MediaUsage` (`MediaUsageTargetType.ProductImage`) atomik senkronizasyonu eklendi.
- **`backend/Arasta.Api/Controllers/CollectionsController.cs`:**
  - `Create` ve `Update` uçlarında `CoverMediaAssetId` / `CardMediaAssetId` doğrulaması, `/api/v1/public/media/file?key=...` URL çözümlemesi ve `MediaUsage` (`MediaUsageTargetType.CollectionCover`) senkronizasyonu eklendi.
- **`backend/Arasta.Api/Controllers/AdminMediaController.cs`:**
  - `Archive` (`POST .../archive` ve `DELETE .../media/{id}`): `hasCollectionRef` kontrolü eklendi; aktif ürün, koleksiyon veya CMS kaydında kullanılan medyanın silinmesi/arşivlenmesi `422 media-in-use` ile engellendi.

---

## 3. Frontend Entegrasyonları ve MediaPicker Özellikleri

- **`MediaLibraryPanel.tsx` & `MediaPickerModal.tsx`:**
  - Tekli ve çoklu seçim (`multiple`, `initialSelectedIds`, `onSelectMultiple`), klasör ve durum filtreleme, arama, sayfalama, canlı görsel önizleme (`Ready` kayıtlar için `/api/v1/public/media/file`), alt metin düzenleme, kullanım sayısı/alanları gösterimi ve `z-[80]` katman düzeltmesi tamamlandı.
- **`VendorProductFormView.tsx`:**
  - Çoklu görsel galerisi, **Kapak Yap** seçimi, yukarı/aşağı sıralama, görsel bazlı alt metin düzenleme, görsel kaldırma ve backend modunda `syncBackendProductImages` ile kalıcı kayıt entegrasyonu eklendi.
- **`AdminBazaarCollectionsView.tsx`:**
  - Koleksiyon **Kapak Görseli** ve **Kart Görseli** için `MediaPickerModal` seçimi, değiştirme/kaldırma, alt metin alanı ve backend `createBackendCollection` / `updateBackendCollection` entegrasyonu eklendi (`storeId` UUID doğrulama düzeltmesi dahil).
- **`App.tsx`:** Yönetici oturumu açılışında `enrichedSession.role?.name` null güvenliği sağlandı.

---

## 4. Görsel Varyantları ve Yapılandırılmamış Entegrasyonlar

- **Görsel Dönüştürme (Thumbnail / Card / Detail / Hero):** Backend `MediaVariant` tablosu ve `EnsureVariantDescriptors` yapısı metadata düzeyinde tanımlıdır; ancak gerçek WebP/AVIF yeniden boyutlandırma/dönüştürme kütüphanesi (örn. ImageSharp / libvips) henüz kurulu olmadığı için yalnızca `Original` varyantı `IsGenerated = true` olarak işaretlenmektedir. Diğer varyantlar `IsGenerated = false` kalmakta ve hazır görsel gibi sunulmamaktadır.
- **Object Storage (S3 / Azure Blob):** Üretim S3/Azure kimlik bilgileri repo ortamında yapılandırılmamıştır. Geliştirme/E2E doğrulamasında `Storage__Provider=LocalDev` kullanılmıştır; `Unconfigured` modunda sahte upload başarısı veya sahte presigned URL üretilmez.

---

## 5. Güvenlik, Yetkilendirme ve Test Sonuçları

- Dosya yüklemede MIME, magic byte, boyut limiti, SHA256 checksum ve SVG engeli (`MediaSecurityValidator`) korunmuştur.
- Tüm medya yazma ve ürün/koleksiyon görsel senkronizasyon uçları RBAC ve kaynak sahipliği ile korunur; yetkisiz kullanıcı `403 Forbidden` alır.

| Test / Kontrol | Kapsam | Sonuç |
|---|---|---|
| Backend Unit Testleri | `dotnet test backend/Arasta.UnitTests/Arasta.UnitTests.csproj --no-restore -m:1` | **32/32 geçti** (0 başarısız, 0 atlanan) |
| Backend Media Integration Testleri (`MediaCatalogRealIntegrationTests.cs`, gerçek PostgreSQL) | `dotnet test backend/Arasta.IntegrationTests/Arasta.IntegrationTests.csproj --no-restore -m:1 --filter "FullyQualifiedName~MediaCatalogRealIntegrationTests"` | **1/1 geçti** (PNG upload, 403 yetki kontrolü, 2 üründe ortak asset kullanımı, koleksiyon kullanımı, 422 in-use koruma, unlink sonrası arşivleme) |
| Frontend Lint & Production Build | `npm run lint && npm run build` | `tsc --noEmit` **0 hata**, `next build` **0 çıkış kodu** |
| Playwright Chromium E2E (`frontend/e2e/media-management.spec.ts`) | Admin JWT giriş, Medya Kütüphanesi PNG upload (`200`), Koleksiyon `MediaPickerModal` kapak seçimi ve kayıt (`201`), kullanımda olan medyanın arşivlenmesinin engellenmesi (`422`), `390x844` mobil yatay taşma | **1/1 geçti** (`5.0s`) |
| Test Verisi Temizliği (`cleanup_0955.fsx`) | İzole test kayıtlarının silinmesi | `usages=1 variants=5 sessions=1 assets=1 cols=1 users=1` temizlendi |
