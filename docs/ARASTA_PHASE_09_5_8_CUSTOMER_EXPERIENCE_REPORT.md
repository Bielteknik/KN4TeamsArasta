# ARASTA — PHASE 09.5.8: Müşteri Deneyimi, Hesap Merkezi ve Satış Sonrası Süreçler Raporu

**Tarih:** 31 Aralık 2026  
**Hedef Ortam:** `ejdercom_arastaDB` (gerçek PostgreSQL geliştirme veritabanı), .NET 10 API (`http://localhost:5132/api/v1`), Next.js 15 App Router (`http://localhost:3000`)

---

## 1. Başlangıç Denetimi ve Alan Sınıflandırması

| `/hesabim` Alanı | Önceki Durum | PHASE 09.5.8 Sonrası Durum | Açıklama |
| --- | --- | --- | --- |
| `/hesabim` (Genel Özet) | Gerçek Backend | **Gerçek Backend** | Profil, sipariş, favori, mesaj ve bildirim verileri backend'den yüklenir; hata/loading banner'ı ve Tekrar Dene eklendi. |
| `/hesabim/profil` | Kısmi Backend | **Gerçek Backend** | `GET/PUT /api/v1/account/profile` ile senkron; zorunlu telefon kuralı (`AccountRules.IsValidTurkishPhone`) eklendi; eski eksik telefonlu hesaplar okunabilir ve tamamlamaya yönlendirilir. |
| `/hesabim/adresler` | Gerçek Backend | **Gerçek Backend** | `AccountAddressesController` + `addressApi.ts` üzerinden teslimat/fatura varsayılanı yönetimi. |
| `/hesabim/siparisler` | Gerçek Backend | **Gerçek Backend** | `MasterOrder` / `SubOrder` / `OrderItem` ayrımı, durum geçmişi, ödeme durumu ve üretici bazlı alt sipariş takibi. |
| `/hesabim/iadeler` | Kısmi Backend | **Gerçek Backend** | `AfterSalesController` + `commerceApi.ts`; `handleCancelSubOrders` ve `handleSubmitPartialReturn` artık API cevabını bekleyip siparişleri yeniler, Demo vs gerçek ödeme sağlayıcısı ayrımını açıkça gösterir. |
| `/hesabim/destek` | Eksik (UI yoktu) | **Gerçek Backend** | `AccountSupportPanel.tsx` + `AdminSupportController` müşteri uçları (`/account/support/tickets`, `{id}`, `/reply`, `/reopen`), 14 gün `Resolved` yeniden açma ve `Closed` engel kuralları. |
| `/hesabim/favoriler` | Kısmi Backend | **Gerçek Backend (Ürün)** | Ürün favorileri `AccountFavoritesController` üzerinden gerçek PostgreSQL'de; mağaza/koleksiyon takibi müşteri tarayıcı tercihi olarak kalır. |
| `/hesabim/mesajlar` | Gerçek Backend | **Gerçek Backend (Polling/Manuel)** | `AccountMessagesController` + `messagesApi.ts`; gerçek zamanlı WebSocket/SignalR iddiası yoktur. |
| `/hesabim/bildirimler` | Gerçek Backend | **Gerçek Backend (`in_app_only`)** | `AccountNotificationsController` + `AfterSalesController` / `AdminSupportController` bildirim üretimi; SMTP yapılandırılmadığı açıkça gösterilir, SMS kapalıdır. |
| `/hesabim/ayarlar` | Kısmi Backend | **Gerçek Backend (Tercihler & Politika)** | Tercihler `PUT /api/v1/account/preferences`; e-posta tek doğrulama kanalı ve SMS kapalı politikası backend modunda net gösterilir. |

---

## 2. Yapılan Değişiklikler

### Backend (.NET 10)
- `backend/Arasta.Domain/Account/AccountRules.cs`: `IsValidTurkishPhone(string? phone)` ortak doğrulama yardımcısı eklendi.
- `backend/Arasta.Api/Controllers/AuthController.cs`: `Register` işleminde geçerli cep telefonu zorunlu hale getirildi (mevcut eski hesaplar etkilenmez).
- `backend/Arasta.Api/Controllers/AccountProfileController.cs`: `UpdateProfile` işleminde geçerli cep telefonu zorunluluğu eklendi; `GET /account/profile` eski eksik telefonlu hesapları korur.
- `backend/Arasta.Api/Controllers/AdminSupportController.cs`:
  - `GET /api/v1/account/support/tickets/{id:guid}` (IDOR korumalı 403/404)
  - `POST /api/v1/account/support/tickets/{id:guid}/reply` (`Closed` ve `Resolved` durum kuralları)
  - `POST /api/v1/account/support/tickets/{id:guid}/reopen` (`Resolved` -> `Open` 14 gün içinde; `Closed` -> 422)
  - Yönetici güncelleme ve yanıtlarında müşteriye `in_app_only` `UserNotification` üretimi.
- `backend/Arasta.Api/Controllers/AfterSalesController.cs`:
  - `Cancel` talebinde alt sipariş durumunun `SubOrderStatus.Cancelled` geçişi
  - Talep oluşturma, üretici inceleme ve yönetici iade/red işlemlerinde müşteriye `in_app_only` `UserNotification` üretimi (`DemoPaymentProviderAdapter` simülasyon notu ile).

### Frontend (Next.js 15 App Router)
- `frontend/src/utils/router.ts`: `CustomerAccountTab` ve `VALID_ACCOUNT_TABS` içine `'destek'` eklendi.
- `frontend/src/services/accountApi.ts`: Müşteri destek merkezi API istemci fonksiyonları (`listCustomerSupportTickets`, `getCustomerSupportTicket`, `createCustomerSupportTicket`, `replyCustomerSupportTicket`, `reopenCustomerSupportTicket`).
- `frontend/src/components/account/AccountSupportPanel.tsx`: Destek talebi oluşturma, sipariş/alt sipariş seçimi, liste/detay görünümü, yanıt gönderme, `Resolved` talebi yeniden açma ve `Closed` talebi kilitleme ekranı (8px radius, loading/error/empty/retry durumları).
- `frontend/src/components/account/AccountNotificationsPanel.tsx`: `emailDeliveryNote` (`in_app_only` / SMS kapalı) bilgilendirmesi.
- `frontend/src/components/account/AccountSettingsPanel.tsx`: Backend modunda demo metinleri yerine gerçek e-posta doğrulama ve SMS kapalı politikası görünümü.
- `frontend/src/components/CustomerAccountPage.tsx` & `frontend/src/App.tsx`: `/hesabim/destek` sekmesi, `accountLoading`/`accountError` tekrar deneme banner'ı, `handleCancelSubOrders` ve `handleSubmitPartialReturn` için optimistic sahte başarı yerine gerçek backend yanıtını bekleme ve sipariş yenileme.

---

## 3. Güvenlik, İletişim ve Ödeme Sınırları
- **SMS Kapalı:** `SmsEnabled = false`; kayıt, profil ve bildirim akışlarında SMS doğrulaması/gönderimi yoktur.
- **E-posta Kanalı:** Tek aktif doğrulama kanalı e-postadır; SMTP yapılandırılmadığı için bildirimler `in_app_only` olarak sunulur ve sahte e-posta gönderildi iddiası yapılmaz.
- **Ödeme Sağlayıcısı:** Demo ödeme sağlayıcısı (`DemoPaymentProviderAdapter`) ile yapılan siparişlerin iadesinde gerçek banka transferi yapıldığı iddia edilmez.
- **Kullanıcı İzolasyonu (IDOR):** Sipariş, satış sonrası talep, profil, adres, mesaj, bildirim ve destek taleplerinde JWT `sub`/`NameIdentifier` sahipliği backend tarafında doğrulanır.

---

## 4. Test ve Doğrulama Sonuçları

| Test / Kontrol | Kapsam | Sonuç |
| --- | --- | --- |
| `dotnet test backend/Arasta.UnitTests --no-restore -m:1` | `AccountRules.IsValidTurkishPhone` dahil tüm domain/uygulama birim testleri | **40/40 geçti** (0 hata, 0 atlanan) |
| `dotnet test backend/Arasta.IntegrationTests --no-restore -m:1 --filter "FullyQualifiedName~CustomerExperienceRealIntegrationTests"` | Gerçek `ejdercom_arastaDB` üzerinde telefon kuralları, destek talebi oluşturma/detay/yanıt/reopen/closed kuralı ve IDOR (`403`) | **1/1 geçti** (0 hata, 0 atlanan) |
| `dotnet test backend/Arasta.IntegrationTests --no-restore -m:1 --filter "FullyQualifiedName~AccountRealIntegrationTests\|FullyQualifiedName~CommerceRealIntegrationTests"` | Mevcut hesap ve ticaret PostgreSQL entegrasyon testleri | **3/3 geçti** (0 hata, 0 atlanan) |
| `cd frontend; npm run lint && npm run build` | TypeScript tip kontrolü (`tsc --noEmit`) ve Next.js production derlemesi | **Başarılı (0 hata)** |
| Playwright E2E (`frontend/e2e/customer-experience.spec.ts`) | Gerçek API (`http://localhost:5132/api/v1`) + `NEXT_PUBLIC_USE_BACKEND_CATALOG=true` + `NEXT_PUBLIC_USE_BACKEND_COMMERCE=true` ile giriş, `/hesabim/profil`, `/hesabim/destek` talep açma & yanıtlama, `/hesabim/iadeler`, `/hesabim/bildirimler`, `/hesabim/ayarlar` ve `390x844` mobil taşma kontrolü | **1/1 geçti (`4.8s`)**, geçici test kayıtları (`CLEANUP_ROWS=8`) veritabanından temizlendi |
