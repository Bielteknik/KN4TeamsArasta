# ARASTA — PHASE 09.5.4: Gerçek Arama, Keşif ve Arama Altyapısı Raporu

**Tarih:** 30 Aralık 2026  
**Faz:** PHASE 09.5.4  
**Durum:** Tamamlandı

---

## 1. Amaç ve Kapsam

Mevcut ARASTA arama ve keşif deneyimi (`SearchModal`, `SearchResultsPage`, arama geçmişi) `localStorage` ve istemci taraflı filtreleme bağımlılığından çıkarılarak gerçek ASP.NET Core + PostgreSQL (`ejdercom_arastaDB`) backend API altyapısına taşındı. Harici arama motorlarına (Elasticsearch/Meilisearch/OpenSearch) ihtiyaç duyulmadan ileride değiştirilebilir `ISearchEngineService` soyutlaması kuruldu.

---

## 2. Backend Arama Mimarisi ve Migration

### 2.1 Domain ve Türkçe Normalizasyon
- `backend/Arasta.Domain/Search/SearchEntities.cs`:
  - `SearchHistoryRecord` (`search_history`): Kullanıcıya özel arama geçmişi.
  - `SearchQueryStat` (`search_query_stats`): Kişisel veri (PII) içermeyen anonim popüler arama sayacı.
- `backend/Arasta.Domain/Search/SearchTextNormalizer.cs`:
  - `NormalizeTurkish`: `I / İ / ı / i` ve `ğ / ü / ş / ö / ç` karakterlerini tek biçime indirger.
  - `StemTurkishToken` ve bounded `LevenshteinDistance` ile Türkçe ek uyumu, yazım hatası toleransı (typo tolerance) ve alan ağırlıklı ilgililik puanlaması (`ScoreMatch`) sağlar.
  - `ValidateQueryParameters`: Minimum 2, maksimum 120 karakter sorgu ve `1..50` sayfa boyutu sınırlarını uygular.

### 2.2 PostgreSQL Migration ve Arama Motoru
- `backend/Arasta.Infrastructure/Persistence/Configurations/Search/SearchConfigurations.cs` ve `ArastaDbContext.cs` güncellendi.
- Migration: `20261230193229_AddSearchAndDiscovery` üretildi ve `ejdercom_arastaDB` veritabanına ileri yönde uygulandı.
- `backend/Arasta.Infrastructure/Search/PostgresSearchEngineService.cs` (`ISearchEngineService`):
  - Parametreli EF Core / Npgsql sorguları kullanır (SQL injection'a kapalı).
  - Yalnızca yayınlanmış, moderasyondan geçmiş, aktif mağaza/üreticiye ait ve stokta bulunan satışa uygun ürünleri (`StockPolicy.TrackInventory` ise `QuantityOnHand - ReservedQuantity > 0`), yayınlanmış mağazaları, aktif/yayınlanmış koleksiyonları ve yayınlanmış CMS içeriklerini (`Story`, `Editorial`, `Workshop`, `Campaign`) döndürür.
  - Taslak, arşivlenmiş, pasif veya stoksuz kayıtlar sonuçlara dahil edilmez.

### 2.3 API Endpoint'leri ve Hız Sınırlama (Rate Limiting)
- `backend/Arasta.Api/Controllers/PublicSearchController.cs`:
  - `GET /api/v1/public/search` (`q`, `contentType`, `category`, `store`, `minPriceKurus`, `maxPriceKurus`, `sort`, `page`, `pageSize`; server-side pagination + `countsByType`).
  - `GET /api/v1/public/search/suggestions` (anlık öneriler + popüler aramalar).
- `backend/Arasta.Api/Controllers/AccountSearchHistoryController.cs` (`[Authorize]`):
  - `GET /api/v1/account/search-history`
  - `POST /api/v1/account/search-history`
  - `DELETE /api/v1/account/search-history/{id}` (kullanıcı izolasyonu doğrulamalı)
  - `DELETE /api/v1/account/search-history`
- `backend/Arasta.Api/Program.cs`:
  - `"search"` sabit pencere hız sınırlama politikası (`AddRateLimiter`, varsayılan dakikada 60 istek, `429 Too Many Requests` `application/problem+json`).

---

## 3. Frontend Entegrasyonu

- `frontend/src/services/searchApi.ts`: Merkezi `apiClient.ts` üzerinde `searchMarketplaceApi`, `getSearchSuggestionsApi`, `listSearchHistoryApi`, `saveSearchHistoryApi`, `deleteSearchHistoryApi`, `clearSearchHistoryApi` ve `mapUnifiedResponseToMarketplaceResults` eklendi.
- `frontend/src/components/SearchModal.tsx` ve `frontend/src/components/SearchResultsPage.tsx`:
  - `USE_BACKEND_SEARCH` (`NEXT_PUBLIC_USE_BACKEND_CATALOG === 'true'`) açıkken 250ms/200ms debounce, `AbortController` ve request sequence koruması ile gerçek API çağrısı yapar.
  - Loading, hata (tekrar dene butonu), minimum karakter uyarısı, kategori/fiyat/sıralama filtreleri, server-side sayfalama ve boş durumları yönetir; sessiz mock fallback yapmaz.
  - Demo modunda (`false`) mevcut istemci taraflı davranış korunur.
- `frontend/src/App.tsx`: Oturum açmış kullanıcıların arama geçmişi backend ile senkronize edildi.

---

## 4. Doğrulama ve Test Sonuçları

| Test / Kontrol | Kapsam | Sonuç |
|---|---|---|
| Backend Unit Testleri (`SearchUnitTests.cs` dahil) | `dotnet test backend/Arasta.UnitTests/Arasta.UnitTests.csproj --no-restore -m:1` | **32/32 geçti** (0 başarısız, 0 atlanan) |
| Backend Search Integration Testleri (`SearchRealIntegrationTests.cs`, gerçek PostgreSQL) | `dotnet test backend/Arasta.IntegrationTests/Arasta.IntegrationTests.csproj --no-restore -m:1 --filter "FullyQualifiedName~SearchRealIntegrationTests"` | **3/3 geçti** (0 başarısız, 0 atlanan) |
| Frontend Lint & Production Build | `npm run lint && npm run build` | `tsc --noEmit` **0 hata**, `next build` **0 çıkış kodu** |
| Playwright Chromium E2E (`frontend/e2e/search-discovery.spec.ts`) | Giriş, Header Arama Modalı, debounced `/public/search`, taslak gizliliği, `/arama` sonuçları, kapsam & fiyat sıralama, arama geçmişi, `390x844` mobil taşma | **1/1 geçti** (`3.5s`) |
| Test Verisi Temizliği (`cleanup_0954.fsx`) | İzole test kayıtlarının silinmesi | `history=1 stats=1 stocks=2 prods=2 stores=1 vendors=1 cats=1 users=2` temizlendi |
