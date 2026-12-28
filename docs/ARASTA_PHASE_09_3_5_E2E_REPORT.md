# ARASTA — PHASE 09.3.5 E2E ve Ticari Akış Doğrulama Raporu

**Tarih:** 28 Aralık 2026  
**Esas Alınan Commit'ler:** `ddc07b6011715e98c118e95ce2aa3cc117fcba66`, `e4d3bbc1c68bb7724d5dedeca1368d0876c8ae02`

---

## 1. Test Ortamı
- **Frontend:** `http://localhost:3000` (`NEXT_PUBLIC_USE_BACKEND_CATALOG=true`, `NEXT_PUBLIC_USE_BACKEND_COMMERCE=true`, `NEXT_PUBLIC_API_URL=http://localhost:5132/api/v1`)
- **Backend:** `http://localhost:5132` (`ASPNETCORE_ENVIRONMENT=Development`, `DemoPaymentProviderAdapter` aktif)
- **Veritabanı:** Mevcut geliştirme PostgreSQL (`51.38.96.162:5432`, `ejdercom_arastaDB`)

## 2. Test Çalışma Kimliği
- **Run ID:** `2d6d1e61`

## 3. Oluşturulan Test Kayıtları (İzole Manifest)
- **Test Müşterisi:** `e2e.cust.2d6d1e61@arasta-test.org.tr` (`3787d400-ba2f-4ee4-8aac-5e6e4d3e50b1`)
- **Test Üretici 1 + Mağaza 1 + Ürün 1:** `e2e.v1.2d6d1e61@arasta-test.org.tr` / Mağaza `6978463c-58fc-4f29-84c2-569dfdff9ea7` / Ürün `b596c6e5-4eb9-49e6-ad42-7a4adacbf495` (`200.000` kuruş) / Varyant `c9d1e7c1-a43f-47c2-b291-0c5505e0c72a` (`Doğal Krem`, stok `10`)
- **Test Üretici 2 + Mağaza 2 + Ürün 2:** `e2e.v2.2d6d1e61@arasta-test.org.tr` / Mağaza `b71040b0-6754-4842-b434-ec4d862575f8` / Ürün `8201210a-bde7-4451-af28-074aa401ed80` (`180.000` kuruş) / Varyant `bf896cb4-5776-40fb-ad66-ffa052b835bd` (`Doğal Ceviz`, stok `8`)
- **Kategori:** `9588bf6a-4331-4507-9b61-7c33dd8c5ef8` (`Test Zanaat 2d6d1e61`)
- **Test Ana Siparişi:** `acc485d5-a8d8-41ed-96a0-e89d059d968c` (`GrandTotalKurus: 565.500`)

## 4. Başarılı ve Başarısız Senaryolar
- **Başarılı (Gerçek API + PostgreSQL Seviyesi):**
  - Müşteri, 2 üretici ve yönetici kimlik doğrulaması (`POST /auth/register`, `POST /auth/login`)
  - 2 mağaza ve 2 ürün oluşturma, onaya gönderme ve admin moderasyon onayı
  - Çok satıcılı sepet (`2` mağaza grubu, kupon `CARSI3`, kargo hesaplama)
  - `Idempotency-Key` korumalı `POST /checkout` (`201 Created`) + tekrarlı istek (`201`, aynı `MasterOrderId`) + farklı payload çakışması (`409`)
  - İmzalı `Demo` webhook ile ödeme kesinleştirme (`Paid`) + replay koruması (`deduplicated: true`)
  - Üretici 1 sipariş durum geçişleri (`Preparing -> ReadyToShip -> Shipped -> Delivered`) + kargo takip bilgisi
  - Müşteri kısmi iade talebi (`Return`, 1/2 adet = `190.000` kuruş) → Üretici onayı → Admin iadesi (`200 OK`) → Finans defterinde `7` kayıt
- **Başarısız / Engellenen (Canlı Chrome Tarayıcı E2E):**
  - 2 üreticili veri seti hazırlandıktan sonra Chrome DevTools bağlantısı (`C:\Users\kenan\AppData\Local\Google\Chrome\User Data\DevToolsActivePort` bulunamadı) koptuğu için tarayıcı tıklama zinciri bu veri seti üzerinde **çalıştırılamadı**.

## 5. HTTP Durum Kodları
- `POST /api/v1/cart/items` (geçerli): **200 OK**
- `POST /api/v1/cart/coupon` (`CARSI3`): **200 OK**
- `POST /api/v1/checkout`: **201 Created** (tekrarda **201 Created**, farklı gövdede **409 Conflict**)
- `POST /api/v1/webhooks/payments/demo` (geçerli): **200 OK** (hatalı imzada **401 Unauthorized**)
- `POST /api/v1/vendor/orders/{id}/transition`: **200 OK**
- `POST /api/v1/orders/{id}/after-sales`: **201 Created**
- `POST /api/v1/vendor/after-sales/{id}/review`: **200 OK**
- `POST /api/v1/admin/after-sales/{id}/review`: **200 OK**

## 6. Müşteri, Üretici ve Yönetim Ekranı Sonuçları
- Frontend tarafına gerçek JWT oturum açma/kapatma ve yenileme desteği ([authApi.ts](file:///e:/KN4Teams/KN4TeamsArasta/frontend/src/services/authApi.ts), [AccountModal.tsx](file:///e:/KN4Teams/KN4TeamsArasta/frontend/src/components/AccountModal.tsx), [AdminAccessGate.tsx](file:///e:/KN4Teams/KN4TeamsArasta/frontend/src/components/admin/AdminAccessGate.tsx), [CheckoutPage.tsx](file:///e:/KN4Teams/KN4TeamsArasta/frontend/src/components/CheckoutPage.tsx), [App.tsx](file:///e:/KN4Teams/KN4TeamsArasta/frontend/src/App.tsx)) eklendi ve `tsc --noEmit` + `next build` doğrulandı.
- Canlı tarayıcıda 2 üreticili veri ile tıklama akışı Chrome DevTools bağlantısı kesildiği için yürütülemedi.

## 7. Finans Hesaplama Doğrulamaları (Tam Sayı Kuruş)
- **Ürün 1 (2 × 200.000):** Ara toplam `400.000`, ücretsiz kargo `0` (≥ 350.000), %5 `CARSI3` indirimi `20.000`, net `380.000`, %12 komisyon `45.600`, üretici hakedişi `334.400`.
- **Ürün 2 (1 × 180.000):** Ara toplam `180.000`, kargo `14.500` (< 350.000), %5 `CARSI3` indirimi `9.000`, net `171.000`, %12 komisyon `20.520`, üretici hakedişi `164.980` (`150.480 + 14.500`).
- **Genel Toplam (`OrderPayment Credit`):** `565.500` kuruş.
- **Kısmi İade (Ürün 1'in 1/2 adedi):** `Refund Debit = 190.000` kuruş, `CommissionReversal Debit = 22.800` kuruş (`0` kuruş sapma; toplam `7` ledger kaydı).

## 8. Negatif Test Sonuçları
- Yetersiz stok (`qty = 999`): **422 Unprocessable Entity**
- Geçersiz varyant: **400 Bad Request**
- Farklı kullanıcı siparişi (`GET /orders/{id}`): **403 Forbidden**
- Farklı üretici alt siparişi (`GET /vendor/orders/{id}`): **403 Forbidden**
- Hatalı webhook imzası: **401 Unauthorized**
- Aynı `Idempotency-Key` + farklı gövde: **409 Conflict**
- Webhook replay: **200 OK** (`deduplicated: true`, mükerrer ledger kaydı yok)

## 9. Responsive Test Sonuçları
- PHASE 09.3.4 kapsamında `1440×900` ve `390×844` görünümleri doğrulandı; bu fazda ürünlü 2 üreticili tarayıcı turu Chrome DevTools kesintisi nedeniyle tekrarlanamadı.

## 10. Temizlik Sonucu ve Korunan Kayıtlar
- Manifest'te yer alan izole test kayıtları temizlendi: `carts=1`, `products=2`, `stores=2`, `categories=1`, `vendors=2`, `users=3` silindi.
- Temizlik sonrası `GET /api/v1/products` (`totalCount = 0`) ve `GET /api/v1/stores` (`totalCount = 0`) doğrulandı.
- **Korunan Append-Only Kayıtlar:** `audit_logs`, `finance_ledger_transactions` (`7` defter kaydı) ve ilişkili `MasterOrder`/`SubOrder` bütünlüğü korunarak silinmedi/değiştirilmedi; mevcut kullanıcı ve verilere dokunulmadı.

## 11. Bilinen Açıklar ve Sonraki İşler
1. Chrome remote debugging aktifken 2 üreticili veri ile tam tarayıcı tıklama E2E turunun tekrarlanması.
2. `iyzico` ve `PayTR` canlı sandbox kimlik bilgileriyle gerçek 3DS/webhook testlerinin yapılması.

## 12. Build ve Test Sonuçları
- `dotnet build backend/Arasta.slnx --no-restore`: **0 hata**
- `Arasta.UnitTests`: **14/14 geçti**
- `Arasta.IntegrationTests` (`ejdercom_arastaDB`): **12/12 geçti**
- `frontend` (`tsc --noEmit` + `next build`): **hatasız geçti**
