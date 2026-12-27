# ARASTA — Backend (ASP.NET Core .NET 10) Uygulama Yol Haritası ve Geçiş Öncesi Blokerler

**Referans:** PHASE 08.3 Mimari Denetim Çıktısı  
**Hedef:** Mevcut React 19 SPA vitrini, Üretici Paneli ve Platform Yönetim Merkezi deneyimini bozmadan `localStorage` katmanını **ASP.NET Core (.NET 10) + EF Core 10 + PostgreSQL 17** arkasına aşamalı olarak bağlamak.

---

## 1. Backend Öncesi Tespit Edilen Kalan Açıklar (Faz 09 Ön Koşulları)

PHASE 08.3'te kod tabanında çözülen sözleşme, kuruş yuvarlama, komisyon kilitleme, audit log ve rol hiyerarşisi iyileştirmelerinin **dışında**, yalnızca gerçek backend altyapısıyla kapatılabilecek 7 açık madde aşağıdadır:

| # | Açık / Bloker | Etki Alanı | Faz 09 Çözüm Sorumluluğu |
| :---: | :--- | :--- | :--- |
| **1** | **Gerçek Kimlik Doğrulama & Oturum Yok** (`authMode: 'client_demo_session'`, müşteri/üretici login yok) | Güvenlik | ASP.NET Core Identity + JWT Bearer + `HttpOnly` Refresh Token + E-posta doğrulama (SMS kapalı) |
| **2** | **Kategoriler & Koleksiyonlar Çift Kaynağı** (`adminCategories`/`adminCollections` vitrin statik dizilerini güncellemiyor) | Katalog | Tek kaynak `/api/v1/categories` ve `/api/v1/collections` endpoint'leri |
| **3** | **Müşteri Askıya Alma Vitrinde Yaptırımsız** (`adminCustomers[].accountStatus === 'suspended'` checkout/oturumu kilitlemiyor) | Risk / Güvenlik | JWT claim doğrulama & checkout middleware'de `account_status == 'active'` zorunluluğu |
| **4** | **Paralel Üretici Paneli State'i** (`VendorDashboardPage` `arasta_v6_vendor_*` ayrı verisi taşıyor) | Operasyon | Tek PostgreSQL `sub_orders`, `bulk_quote_requests` ve `message_threads` kaynakları |
| **5** | **Gerçek Ödeme Sağlayıcı & Webhook Yok** (`DemoPaymentAdapter` simülasyonu) | Ödeme | `PaymentProviderAdapter` için sunucu tarafı `iyzico` / `PayTR` 3DS + HMAC webhook |
| **6** | **SMTP E-posta Altyapısı Yok** (`email.mode: 'demo_placeholder'`) | İletişim | Transactional SMTP (`MailKit` / SendGrid / SES) + Outbox kuyruğu (SMS kalıcı kapalı) |
| **7** | **Medya Yükleme Base64 (`dataUrl`) & Arka Plan İşleri Yok** | Depolama / Performans | Presigned S3 / Azure Blob yükleme + Hangfire/Quartz zamanlanmış işler (hakediş dönemi, içerik zamanlama, taslak temizliği) |

---

## 2. Önerilen Faz 09 Sprint Sırası (ASP.NET Core .NET 10)

### Sprint 1 — Çekirdek Çözüm, Veritabanı, Kimlik & RBAC (Hafta 1–2)
- .NET 10 Clean Architecture çözüm iskeleti (`Arasta.Domain`, `Arasta.Application`, `Arasta.Infrastructure`, `Arasta.Api`).
- PostgreSQL 17 + EF Core 10 `DbContext`, şema migration'ları (`identity`, `catalog`, `commerce`, `finance`, `cms`, `support`, `audit`), `xmin` concurrency token ve `audit.audit_logs` immutability trigger.
- JWT + Refresh Cookie kimlik doğrulama, **9 rol × 14 modül** ASP.NET Core Policy handler (`Arasta.Permission.<mod>.<act>`), `platform_owner` rol atama hiyerarşisi.
- `X-Correlation-Id` middleware + RFC 9457 `ApiProblemDetails` hata işleyici + `audit_logs` yazıcı interceptor.
- **Kabul Kriteri:** Tüm admin endpoint'leri yetkisiz/yanlış rolde `401`/`403` dönüp `audit_logs` içine `result: 'rejected'` yazmalı; SMS ile ilgili hiçbir endpoint olmamalı.

### Sprint 2 — Katalog, Mağaza, CMS & Yönetişim API'leri (Hafta 3–4)
- `categories`, `collections`, `stores`, `products`, `product_variants` ve `cms.content_items` CRUD + moderasyon (`approve`/`reject`/`suspend`) endpoint'leri.
- Vitrin `CATEGORIES` / `FEATURED_COLLECTIONS` / `EDITORIAL_STORIES` / `CRAFT_LEARNING_ITEMS` verilerinin statik TS dizileri yerine API'den beslenmesi ve `AdminCmsContentItem` / `AdminCategoryConfig` değişikliklerinin anında vitrine yansıması.
- Nesne depolama (S3/Blob) ile ürün ve iade ek görsellerinin presigned URL yüklemesi.
- **Kabul Kriteri:** Ürünü olan kategori silme isteği `422 BUSINESS_RULE_VIOLATION` dönmeli; askıdaki mağaza ürünleri vitrin aramasında gizlenmeli.

### Sprint 3 — Çok Satıcılı Sepet, Checkout, Ödeme Adaptörü & Sipariş Durum Makinesi (Hafta 5–7)
- Sunucu tarafı `CalculateCartPricing` (tam sayı kuruş + `AllocateProportionalKurus` C# portu, 3.500 TL kargo eşiği, `CARSI3` / kampanya kupon doğrulama).
- `Idempotency-Key` korumalı `POST /api/v1/checkout` + `iyzico` / `PayTR` sandbox 3DS başlatma ve imza doğrulamalı webhook ile `MasterOrder` -> `SubOrder` -> `OrderItem` oluşturma.
- `ALLOWED_SUBORDER_TRANSITIONS` durum makinesi, kısmi iptal / kısmi iade (`AfterSalesRequest`) ve `BulkQuoteRequest` -> `MasterOrder` dönüşümü.
- **Kabul Kriteri:** Aynı `Idempotency-Key` ile iki kez checkout yapıldığında tek sipariş oluşmalı; kısmi iadede kuruş toplam sapması `0` olmalı.

### Sprint 4 — Eklemeli Finansal Defter, Hakediş, Destek, Mesajlaşma & Cutover (Hafta 8–9)
- `finance.ledger_transactions` append-only yazıcısı (tüm 8 işlem tipi), `payout_periods` kapatma/onay iş akışı ve otomatik mutabakat işi.
- Birleşik `support.message_threads` (Müşteri Hesabım + Üretici Paneli tek kaynak) ve `support_tickets`.
- SMTP e-posta bildirim işçisi (sipariş onayı, kargo takip, iade durumu, e-posta doğrulama).
- Ön yüz `IAdminBackendService` HTTP istemci implementasyonunun (`ApiAdminBackendService`) `localStorage` yerine devreye alınması; seed/göç scriptlerinin Staging üzerinde kuruş & satır sayısı doğrulaması ile çalıştırılması.
- **Kabul Kriteri:** Ön yüz mevcut tüm müşteri, üretici ve admin akışları gerçek API üzerinden E2E geçer; `localStorage` yalnızca UI tema/filtre tercihleri ve arama geçmişi için kalır.

---

## 3. Ön Yüz Geçiş Stratejisi (Kesintisiz Entegrasyon)
1. **Aşama A (Feature Flag / Adapter Swap):** `IAdminBackendService`, `PaymentProviderAdapter` ve yeni müşteri/üretici `apiClient` (`frontend/src/services/apiClient.ts`) sınıfları `NEXT_PUBLIC_API_URL` yapılandırmasıyla kademeli olarak ASP.NET Core HTTP uçlarına yönlendirilir.
2. **Aşama B (Çift Doğrulama):** Geçiş sürecinde `commerce.ts` kuruş hesapları sunucunun döndürdüğü `MasterOrderFinancials` ve `VendorFinancialSummary` ile karşılaştırılır; her zaman **sunucu tutarı** kesin kabul edilir.
3. **Aşama C (Demo Katman Temizliği):** `DEMO_ADMIN_ACCOUNTS` hızlı rol geçişi ve `DemoPaymentAdapter` yalnızca `Development` profilinde bırakılır; `Production` build'de devre dışı tutulur.
