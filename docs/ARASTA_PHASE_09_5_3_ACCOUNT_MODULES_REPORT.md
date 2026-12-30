# ARASTA — PHASE 09.5.3: Müşteri Hesabı, Adres, Favori, Mesaj ve Bildirim Entegrasyonu Raporu

**Tarih:** 30 Aralık 2026  
**Faz:** PHASE 09.5.3  
**Durum:** Tamamlandı

---

## 1. Amaç ve Kapsam

PHASE 09.5.1 denetiminde `localStorage` / demo verisine bağımlı olduğu tespit edilen müşteri hesap modülleri (Profil ve Tercihler, Teslimat/Fatura Adresleri, Favoriler, Mesaj Dizileri, Uygulama İçi Bildirimler) gerçek ASP.NET Core + PostgreSQL (`ejdercom_arastaDB`) backend API altyapısına taşındı ve frontend `apiClient.ts` üzerinden entegre edildi.

---

## 2. Backend Domain, Migration ve API Özeti

### 2.1 Domain Modeli ve İş Kuralları
- `backend/Arasta.Domain/Account/AccountEntities.cs`:
  - `CustomerProfileRecord` (`account_customer_profiles`)
  - `CustomerAddressRecord` (`account_customer_addresses`)
  - `CustomerFavorite` (`account_customer_favorites`)
  - `MessageThread` (`account_message_threads`)
  - `MessageEntry` (`account_message_entries`)
  - `UserNotification` (`account_user_notifications`)
- `backend/Arasta.Domain/Account/AccountRules.cs`:
  - `ValidateAddress`: Adres başlığı, alıcı adı, telefon, il, ilçe ve en az 10 karakter açık adres doğrulaması.
  - `ApplyDefaultAddressFlags` & `ReassignDefaultsAfterDelete`: Tek varsayılan teslimat / fatura adresi kuralı ve silme sonrası otomatik yeniden atama.
  - `CanAccessThread` & `CanAccessNotification`: JWT kimliğine dayalı kaynak sahipliği ve izolasyon kuralları.

### 2.2 PostgreSQL Migration
- `backend/Arasta.Infrastructure/Persistence/Configurations/Account/AccountConfigurations.cs` ve `ArastaDbContext.cs` güncellendi.
- Migration: `20261230180923_AddCustomerAccountModules` üretildi ve `ejdercom_arastaDB` veritabanına ileri yönde uygulandı (`dotnet ef database update`). Mevcut veriler korundu; `DROP` veya `TRUNCATE` yapılmadı.

### 2.3 Application & API Controller'ları
- `backend/Arasta.Application/Account/AccountContracts.cs`
- JWT tabanlı kullanıcı izolasyonu (`ClaimTypes.NameIdentifier` üzerinden kimlik okuma, istemciden gelen `userId` değerine güvenmeme) ile 5 controller oluşturuldu:
  - `AccountProfileController`: `/api/v1/account/profile`, `/api/v1/account/profile/preferences`
  - `AccountAddressesController`: `/api/v1/account/addresses`, `/api/v1/account/addresses/{id}`
  - `AccountFavoritesController`: `/api/v1/account/favorites`, `/api/v1/account/favorites/{productId}`
  - `AccountMessagesController`: `/api/v1/account/messages`, `/api/v1/account/messages/{id}`, `/api/v1/account/messages/{id}/reply`, `/api/v1/account/messages/{id}/read`
  - `AccountNotificationsController`: `/api/v1/account/notifications`, `/api/v1/account/notifications/{id}/read`, `/api/v1/account/notifications/read-all`

---

## 3. Frontend Servisleri ve Entegrasyon

Merkezi `apiClient.ts` yapısını kullanan 5 yeni servis oluşturuldu ve `frontend/src/App.tsx` içine entegre edildi:
- `frontend/src/services/accountApi.ts`
- `frontend/src/services/addressApi.ts`
- `frontend/src/services/favoritesApi.ts`
- `frontend/src/services/messagesApi.ts`
- `frontend/src/services/notificationsApi.ts`

Gerçek backend modunda `localStorage` sessiz fallback davranışı kaldırıldı; demo modu ise mevcut prototip davranışını korumaya devam etmektedir.

---

## 4. Güvenlik ve Mimari Sınırlar

- **Kullanıcı İzolasyonu:** Tüm profil, adres, favori, mesaj ve bildirim endpoint'lerinde sahiplik kontrolü backend tarafında JWT üzerinden yapılmaktadır; başka bir kullanıcının mesaj veya bildirimine erişim denemesi engellenir.
- **SMS Kapalı:** Telefon numarası yalnızca iletişim/profil alanı olarak tutulmaktadır; `ApplicationUser.SmsEnabled` `false` kalmıştır ve SMS gönderimi/doğrulaması eklenmemiştir.
- **Bildirim ve E-posta Ayrımı:** Uygulama içi bildirimler (`in_app_only`) veritabanı üzerinden yönetilmektedir; SMTP/e-posta servisi yapılandırılmadığı için gerçek e-posta gönderildiği iddia edilmemektedir.
- **Mesajlaşma Modeli:** Mesajlaşma gerçek zamanlı WebSocket/SignalR değil, istek/yenileme (polling / manuel yenileme) modeliyle çalışmaktadır.

---

## 5. Doğrulama ve Test Sonuçları

| Test / Kontrol | Kapsam | Sonuç |
|---|---|---|
| Backend Unit Testleri (`AccountUnitTests.cs` dahil) | `dotnet test backend/Arasta.UnitTests/Arasta.UnitTests.csproj --no-build` | **28/28 geçti** (0 başarısız, 0 atlanan) |
| Backend Integration Testleri (`AccountRealIntegrationTests.cs` dahil, gerçek PostgreSQL `ejdercom_arastaDB`) | `dotnet test backend/Arasta.IntegrationTests/Arasta.IntegrationTests.csproj -m:1` (`xunit.runner.json`: `parallelizeTestCollections: false`) | **18/18 geçti** (0 başarısız, 0 atlanan) |
| Frontend TypeScript & Production Build | `npm run lint && npm run build` | `tsc --noEmit` **0 hata**, `next build` **0 çıkış kodu** |
| Playwright Chromium E2E (`frontend/e2e/account-modules.spec.ts`) | Giriş, Profil, Adres oluşturma (`201`), Mesaj yanıtlama (`200`), Bildirim okundu işaretleme, Favori listeleme, `390x844` mobil responsive & yatay taşma kontrolü | **1/1 geçti** (`4.2s`) |
| Test Verisi Temizliği (`cleanup_0953.fsx`) | İzole E2E test kayıtlarının silinmesi | `threads=1 notifs=2 favs=1 addrs=1 profs=1 prods=1 stores=1 vendors=1 cats=1 users=2` temizlendi |

---

## 6. Bilinen Sınırlamalar ve Sonraki Adımlar

- Gerçek zamanlı bildirim/mesaj push (SignalR/WebSocket) ve SMTP e-posta gönderimi bu faz kapsamında değildir; uygulama içi bildirim ve yenileme tabanlı mesajlaşma aktiftir.
- Sıradaki fazlar için hazır durumda.
