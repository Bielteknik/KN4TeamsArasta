# ARASTA — PHASE 09.5.2 Public CMS, Vitrin ve Üretici Finans Entegrasyonu Raporu

**Tarih:** 30 Aralık 2026  
**Faz:** PHASE 09.5.2 — Public CMS, Vitrin ve Üretici Finans Entegrasyonu  

---

## 1. Public CMS ve Vitrin Entegrasyonu

- **Servis & Sözleşmeler (`frontend/src/services/cmsApi.ts`):**
  - `USE_BACKEND_CMS` (`NEXT_PUBLIC_USE_BACKEND_CMS === 'true' || NEXT_PUBLIC_USE_BACKEND_CATALOG === 'true'`).
  - `listPublicCmsContent`, `getPublicCmsContentBySlug`, `listPublicCmsPages`, `getPublicCmsPageBySlug` eklendi.
  - Güvenli JSON ayrıştırma (`safeParseJsonRecord`) ve çökme korumalı `mapPublicCmsToEditorialStory`, `mapPublicCmsToLearningItem`, `resolveCmsMediaUrl` eklendi.
- **Vitrin Bileşenleri:**
  - `frontend/src/App.tsx`: `USE_BACKEND_CMS` aktifken `/api/v1/public/cms/content` üzerinden yalnızca `Published` içerikler yüklenir; `HeroSection` (`HomeContent`), `StoriesHubPage` (`Story`, `Editorial`) ve `CraftLearningPage` (`Workshop`) gerçek CMS verisiyle beslenir.
  - `HeroSection.tsx`, `StoriesHubPage.tsx`, `CraftLearningPage.tsx`: Yükleme (`isLoading`), hata (`error` + `Tekrar Dene`) ve boş durum ekranları eklendi; gerçek backend modunda sessiz demo/mock fallback kaldırıldı.

---

## 2. Üretici Finans Entegrasyonu

- **Servis (`frontend/src/services/financeApi.ts`):**
  - `getVendorFinanceSummary` (`/api/v1/vendor/finance/summary`)
  - `listVendorFinancePayouts` (`/api/v1/vendor/finance/payouts`)
  - `getVendorFinancePayoutById` (`/api/v1/vendor/finance/payouts/{id}`)
- **Ekran (`VendorFinanceView.tsx` → `VendorFinanceBackendPanel.tsx`):**
  - `USE_BACKEND_COMMERCE === true` olduğunda gerçek üretici finans API'sine bağlanır (demo grafik/rakam göstermez); boş hakediş listesi, loading ve `Tekrar Dene` hata durumlarını yönetir.
  - Toplam satış, bekleyen hakediş, ödenmiş hakediş, komisyon & iade kesintileri, hakediş tablosu ve kalem detayı modalı (`VendorPayoutItemDto`) sunar; yönetici onay/ödeme aksiyonları içermez.

---

## 3. Build, TypeScript ve Playwright E2E Sonuçları

- **TypeScript (`npm run lint` → `tsc --noEmit`):** **0 Hata**
- **Next.js Production Build (`npm run build` → `next build`):** **Başarılı** (`/_not-found` ve `/[[...slug]]`)
- **Playwright Chromium E2E (`frontend/e2e/public-cms-and-vendor-finance.spec.ts`, `runId: cb6d9292`):**
  - **Sonuç:** **1 passed (5.7s)**
  - Doğrulananlar:
    - Yayınlanmış CMS hikâyesi (`[TEST] Yayınlı Hikaye cb6d9292`) `/hikayeler` sayfasında görüntülendi; taslak hikâye (`[TEST] Taslak Hikaye cb6d9292`) gizlendi ve `/api/v1/public/cms/content/{draftSlug}` `404` döndü.
    - Mobil (`390×844`) görünümde yatay taşma oluşmadı.
    - Üretici girişi sonrası `/uretici-paneli` → `Satış ve Kazançlar` ekranı gerçek `/api/v1/vendor/finance/summary` ve `/payouts` API'lerinden beslendi (`Mağazanıza ait henüz oluşturulmuş hakediş kaydı bulunmuyor`).
    - Üretici token'ı ile `/api/v1/admin/finance/overview` çağrısı `403 Forbidden` ile engellendi.
  - **Temizlik:** `CLEANUP_0952: cms=2 stores=1 vendors=1 cats=1 users=2` ile izole test kayıtları temizlendi.

---

## 4. Açık Sınırlar

- `StoriesHubPage` / `CraftLearningPage` için backend'de yayınlanmış içerik yoksa kullanıcıya boş durum gösterilir; demo içerik uydurulmaz.
- Canlı S3 medya dosyaları yapılandırılmadığı için medya görsel varyantları `IsGenerated=false` durumunda hazırmış gibi sunulmaz.
